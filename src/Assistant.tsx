import { inferNutrition } from "./seed";
import { useEffect, useRef, useState } from "react";
import { Sparkles, Copy, Settings2, LoaderCircle } from "lucide-react";
import { type AIConfig, type Dish, uid, duration, fmt } from "./model";
import { useApp, Modal, Picks } from "./ui";
import { promptFor, presets, parseRecipe } from "./parser";
import { Photo } from "./Photos";
import { remaining, emptyAI, matchAvoid } from "./store";
function endpoint(base: string) {
  let url: URL;
  try {
    url = new URL(base.trim());
  } catch {
    throw Error("请填写完整的 API 地址");
  }
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    )
  )
    throw Error("请使用可信 HTTPS 接口或本机地址，不要在地址中写入密钥");
  url.pathname = url.pathname.replace(/\/+$/, "");
  if (!url.pathname.endsWith("/chat/completions"))
    url.pathname = url.pathname.replace(/\/+$/, "") + "/chat/completions";
  return url.href;
}
export function Config() {
  const { data, update, ask } = useApp();
  const [open, set] = useState(false),
    [config, edit] = useState<AIConfig>(data.aiConfig),
    [error, warn] = useState("");
  function save() {
    try {
      endpoint(config.apiBase);
      if (!config.model.trim() || !config.apiKey.trim())
        throw Error("请填写模型和 API Key");
      if (
        update(
          {
            aiConfig: {
              apiBase: config.apiBase.trim(),
              model: config.model.trim(),
              apiKey: config.apiKey.trim(),
            },
          },
          "接口设置已保存",
        )
      )
        set(false);
    } catch (e) {
      warn((e as Error).message);
    }
  }
  return (
    <>
      <button
        className="link"
        onClick={() => {
          set(true);
          edit(data.aiConfig);
          warn("");
        }}
      >
        <Settings2 />
        AI 接口设置
      </button>
      {open && (
        <Modal title="AI 接口设置" close={() => set(false)}>
          <div className="stack">
            <div className="tip">
              密钥仅以明文存于当前浏览器的
              localStorage，不写入备份。在线生成时会将密钥和本次需求发往你指定的接口，请只使用可信服务，不要在公用设备上保存。
            </div>
            <div className="chips">
              {presets.map(({ name, apiBase, model }) => (
                <button
                  key={name}
                  className="chip"
                  onClick={() => {
                    warn("");
                    edit({
                      apiBase,
                      model,
                      apiKey: apiBase === config.apiBase ? config.apiKey : "",
                    });
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            <label>
              API Base
              <input
                placeholder="https://api.example.com/v1"
                value={config.apiBase}
                onChange={(e) =>
                  edit({ ...config, apiBase: e.target.value, apiKey: "" })
                }
              />
            </label>
            <label>
              模型 Model
              <input
                value={config.model}
                onChange={(e) => edit({ ...config, model: e.target.value })}
              />
            </label>
            <label>
              API Key
              <input
                type="password"
                autoComplete="off"
                placeholder="输入自己的密钥"
                value={config.apiKey}
                onChange={(e) => edit({ ...config, apiKey: e.target.value })}
              />
            </label>
            <p>
              更改接口地址会清空密钥输入框。服务端需支持浏览器跨域请求，调用可能产生费用。
            </p>
            {error && (
              <p role="alert" className="accent">
                {error}
              </p>
            )}
            <div className="between">
              <button
                className="link"
                onClick={() =>
                  ask("清除本机的模型地址、模型名和密钥？", () => {
                    if (update({ aiConfig: emptyAI() }, "已清除接口设置")) {
                      edit(emptyAI());
                      set(false);
                    }
                  })
                }
              >
                清除配置
              </button>
              <button className="primary" onClick={save}>
                保存设置
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
export function Assistant() {
  const [open, set] = useState(false);
  return (
    <>
      <button className="soft ai" onClick={() => set(true)}>
        <Sparkles />
        AI 造菜 / 识谱
      </button>
      {open && <Panel close={() => set(false)} />}
    </>
  );
}
function Panel({ close }: { close: () => void }) {
  const { data, update, view, edit, toast } = useApp();
  const available = data.pantryItems
    .filter((i) => remaining(i) >= 0)
    .map((i) => i.name);
  const [mode, select] = useState("本地识谱"),
    [idea, input] = useState(""),
    [raw, paste] = useState(""),
    [preview, show] = useState<Dish>(),
    [loading, busy] = useState(false),
    [error, warn] = useState(""),
    [manual, copyText] = useState("");
  const request = useRef<AbortController | null>(null);
  const { apiBase, model, apiKey } = data.aiConfig;
  useEffect(() => () => request.current?.abort(), []);
  function adjust(d: Dish) {
    close();
    edit(d);
  }
  function parse() {
    try {
      adjust(parseRecipe(raw, idea.trim(), false, data.prefs.customTags));
    } catch (e) {
      warn((e as Error).message);
    }
  }
  async function copy() {
    const prompt = promptFor(idea, data.prefs);
    try {
      await navigator.clipboard.writeText(prompt);
      toast("已复制，可发给外部 AI");
    } catch {
      copyText(prompt);
    }
  }
  async function generate() {
    if (!idea.trim()) return warn("先写下想吃什么吧");
    if (!apiKey || !model || !apiBase) return warn("请先配置 AI 接口");
    const ctrl = new AbortController();
    request.current = ctrl;
    busy(true);
    warn("");
    show(undefined);
    const limit = setTimeout(() => ctrl.abort("timeout"), 45000);
    try {
      const res = await fetch(endpoint(apiBase), {
        method: "POST",
        redirect: "error",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + apiKey,
        },
        signal: ctrl.signal,
        body: JSON.stringify({
          model,
          stream: false,
          messages: [{ role: "user", content: promptFor(idea, data.prefs) }],
        }),
      });
      if ([401, 403].includes(res.status))
        throw Error("鉴权失败，请检查 API Key 和模型权限");
      if (res.status === 429) throw Error("请求过于频繁或额度不足，请稍后重试");
      if (!res.ok)
        throw Error(
          "接口请求失败（" + res.status + "），请检查模型名与接口地址",
        );
      const body = await res.json(),
        content = body?.choices?.[0]?.message?.content;
      if (typeof content !== "string")
        throw Error("未收到有效的菜谱内容，请检查模型响应格式");
      const dish = parseRecipe(content, "", true, data.prefs.customTags);
      if (matchAvoid(dish, data.prefs.avoid))
        throw Error("生成结果含有忌口词，请核对需求或重新生成");
      show(dish);
    } catch (e) {
      warn(
        ctrl.signal.aborted
          ? ctrl.signal.reason === "timeout"
            ? "等待超过 45 秒，请重试"
            : "已停止生成"
          : e instanceof TypeError
            ? "无法连接，请检查网络、接口地址及跨域设置"
            : e instanceof SyntaxError
              ? "接口没有返回有效的 JSON"
              : (e as Error).message,
      );
    } finally {
      clearTimeout(limit);
      request.current = null;
      busy(false);
    }
  }
  function accept() {
    if (!preview) return;
    const d = {
      ...preview,
      id: uid(),
      nutrition: preview.nutrition ?? inferNutrition(preview),
    };
    if (update({ dishes: [d, ...data.dishes] }, "新菜谱已入库")) {
      close();
      view(d);
    }
  }
  const local = mode === "本地识谱";
  return (
    <Modal title="AI 造菜 / 识谱" close={close} wide>
      <div className="stack assistant">
        <Picks
          options={["本地识谱", "在线生成"]}
          value={mode}
          set={(x) => {
            if (!loading) {
              select(x);
              warn("");
              show(undefined);
            }
          }}
        />
        <label>
          想吃什么，或有哪些食材？
          <textarea
            rows={2}
            value={idea}
            disabled={loading}
            placeholder="鸡腿和土豆，微辣下饭，25 分钟内做好"
            onChange={(e) => {
              input(e.target.value);
              show(undefined);
              warn("");
              copyText("");
            }}
          />
        </label>
        {(data.prefs.avoid.length > 0 || data.prefs.customTags.length > 0) && (
          <p>
            提示词会包含全局忌口和自定义标签。在线生成时会一同发给所选服务，请核对配料。
          </p>
        )}
        {available.length > 0 && (
          <button
            className="link"
            disabled={loading}
            onClick={() => {
              input(available.join("、"));
              show(undefined);
              copyText("");
            }}
          >
            使用冰箱食材
          </button>
        )}
        {local ? (
          <>
            <button className="soft" onClick={copy}>
              <Copy />
              复制发给外部 AI 的提示词
            </button>
            {manual && (
              <textarea
                readOnly
                value={manual}
                onFocus={(e) => e.currentTarget.select()}
              />
            )}
            <label>
              粘贴菜谱文本或 JSON
              <textarea
                rows={7}
                value={raw}
                placeholder={
                  "番茄炒蛋\n食材：番茄2个、鸡蛋3个、盐2克\n步骤：1. 鸡蛋打散，炒2分钟。2. 加番茄炒4分钟，调味。"
                }
                onChange={(e) => {
                  paste(e.target.value);
                  warn("");
                }}
              />
            </label>
            <p>
              支持小红书、短视频文案，会在本地清理话题和装饰符号。无需密钥。请在编辑器里核对食材、单位和计时，未标明的用量按一份暂记。
            </p>
            <button className="primary" disabled={!raw.trim()} onClick={parse}>
              识别并编辑
            </button>
          </>
        ) : (
          <>
            <div className="between wrap">
              <p>{apiBase ? model + " · " + apiBase : "尚未配置模型"}</p>
              <Config />
            </div>
            <p>仅在线生成会连接所选服务。请核对生成结果和食材用量。</p>
            {loading ? (
              <button className="soft" onClick={() => request.current?.abort()}>
                <LoaderCircle className="animate-spin" />
                正在生成 · 取消
              </button>
            ) : (
              <button className="primary" onClick={generate}>
                一键生成
              </button>
            )}
            {preview && (
              <>
                <div className="scenic jackpot">
                  <Photo d={preview} />
                  <h2>{preview.name}</h2>
                </div>
                <b>
                  {preview.cuisine} · {preview.serves} 人份 ·{" "}
                  {duration(preview)} · ¥{preview.price}/人
                </b>
                {[false, true].map((extra) => (
                  <p key={+extra}>
                    {extra ? "辅料" : "主料"}　
                    {preview.ingredients
                      .filter((i) => i.extra === extra)
                      .map((i) => i.name + " " + fmt(i.amount) + i.unit)
                      .join("、") || "无"}
                  </p>
                ))}
                {preview.steps.map((s, i) => (
                  <div key={i} className="step">
                    <b>{i + 1}</b>
                    <span>{s.text}</span>
                    <small>{s.minutes || "—"} 分钟</small>
                  </div>
                ))}
                {preview.note && <div className="tip">{preview.note}</div>}
                <div className="sticky-actions">
                  <button className="soft" onClick={() => adjust(preview)}>
                    微调后再存
                  </button>
                  <button className="primary flex-1" onClick={accept}>
                    采纳并保存
                  </button>
                </div>
              </>
            )}
          </>
        )}
        {error && (
          <p className="accent" role="alert">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
