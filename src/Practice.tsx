import { useRef, useState, useEffect } from "react";
import { Mic, Trash2, Camera } from "lucide-react";
import { type Dish, type CookingLog, verdicts, uid, day } from "./model";
import { Modal, Picks, useApp } from "./ui";

type SpeechEngine = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult:
    | ((e: {
        resultIndex: number;
        results: ArrayLike<{ 0: { transcript: string }; isFinal?: boolean }>;
      }) => void)
    | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type SpeechAPI = new () => SpeechEngine;
export function Commands({ act }: { act: (phrase: string) => void }) {
  const { toast } = useApp();
  const [on, set] = useState(false);
  const api = window as Window & {
    SpeechRecognition?: SpeechAPI;
    webkitSpeechRecognition?: SpeechAPI;
  };
  const Engine = api.SpeechRecognition ?? api.webkitSpeechRecognition;
  const handler = useRef(act);
  handler.current = act;
  useEffect(() => {
    if (!on || !Engine) return;
    let disposed = false,
      job = 0,
      engine: SpeechEngine;
    function fail() {
      if (disposed) return;
      disposed = true;
      set(false);
      toast("语音口令已关闭，请检查麦克风权限和语音服务");
    }
    function listen() {
      if (disposed) return;
      try {
        engine.start();
      } catch {
        fail();
      }
    }
    try {
      engine = new Engine();
      engine.lang = "zh-CN";
      engine.continuous = true;
      engine.interimResults = false;
      engine.onresult = (e) => {
        if (disposed) return;
        for (let i = e.resultIndex ?? 0; i < e.results.length; i++) {
          const result = e.results[i];
          if (result.isFinal !== false)
            handler.current(
              result[0].transcript.replace(/[\s，。！,!.？?]/g, ""),
            );
        }
      };
      engine.onerror = (e) => {
        if (e.error !== "no-speech") fail();
      };
      engine.onend = () => {
        if (!disposed) {
          clearTimeout(job);
          job = window.setTimeout(listen, 500);
        }
      };
      listen();
    } catch {
      fail();
    }
    return () => {
      disposed = true;
      clearTimeout(job);
      if (engine) {
        engine.onresult = null;
        engine.onerror = null;
        engine.onend = null;
        try {
          engine.stop();
        } catch {
          /* already stopped */
        }
      }
    };
  }, [on, Engine]);
  if (!Engine) return null;
  return (
    <button
      className={"chip " + (on ? "active" : "")}
      aria-pressed={on}
      title="启用麦克风，浏览器可能使用在线语音服务"
      onClick={() => {
        if (!on) toast("语音口令已开启，可说下一步、上一步、重读、计时或材料");
        set(!on);
      }}
    >
      <Mic />
      语音口令
    </button>
  );
}
export async function compress(file: File, max: number) {
  const img = await createImageBitmap(file);
  try {
    const scale = Math.min(1, max / Math.max(img.width, img.height)),
      c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.width * scale));
    c.height = Math.max(1, Math.round(img.height * scale));
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const webp = c.toDataURL("image/webp", 0.83);
    return webp.startsWith("data:image/webp;")
      ? webp
      : c.toDataURL("image/jpeg", 0.84);
  } finally {
    img.close();
  }
}
export function CheckIn({ dish, close }: { dish: Dish; close: () => void }) {
  const { data, update, toast } = useApp();
  const [verdict, set] = useState<CookingLog["verdict"]>("ok"),
    [note, write] = useState(""),
    [photo, show] = useState<string>(),
    [loading, busy] = useState(false);
  async function upload(file?: File) {
    if (!file) return;
    busy(true);
    try {
      show(await compress(file, 600));
    } catch {
      toast("照片读取失败，请换一张");
    } finally {
      busy(false);
    }
  }
  function save() {
    const log = {
      id: uid(),
      time: Date.now(),
      verdict,
      note: note.trim(),
      photo,
    };
    if (
      update(
        {
          dishes: data.dishes.map((d) =>
            d.id === dish.id ? { ...d, logs: [log, ...(d.logs ?? [])] } : d,
          ),
        },
        "已写入实战日记",
      )
    )
      close();
  }
  return (
    <Modal title="开饭啦 · 3 秒打卡" close={close} cls="check-in">
      <div className="stack">
        <h3>今天的{dish.name}怎么样？</h3>
        <Picks
          options={["great", "ok", "fail"] as const}
          value={verdict}
          set={set}
          labels={["😋 封神了", "👌 正常发挥", "💀 翻车避坑"]}
        />
        <textarea
          rows={3}
          maxLength={300}
          value={note}
          onChange={(e) => write(e.target.value)}
          placeholder="记一句心得，比如下次少放半勺盐"
        />
        {photo && (
          <div className="row">
            <img className="log-photo" src={photo} alt="成品照" />
            <button className="link" onClick={() => show(undefined)}>
              移除照片
            </button>
          </div>
        )}
        <label className="soft">
          <Camera />
          {loading ? "正在压缩…" : "上传成品照（选填）"}
          <input
            type="file"
            hidden
            disabled={loading}
            accept="image/*"
            onChange={(e) => upload(e.target.files?.[0])}
          />
        </label>
        <div className="between">
          <button className="link muted" onClick={close}>
            跳过
          </button>
          <button className="primary" disabled={loading} onClick={save}>
            保存打卡
          </button>
        </div>
      </div>
    </Modal>
  );
}
export function Practice({ dish }: { dish: Dish }) {
  const { data, update, ask } = useApp();
  if (!dish.logs?.length) return null;
  return (
    <div className="stack practice">
      <h3>📝 我的实战日记</h3>
      {dish.logs.map((l) => (
        <div key={l.id} className="tip">
          <div className="between">
            <b>{verdicts[l.verdict]}</b>
            <small>{day(new Date(l.time))}</small>
            <button
              className="link"
              aria-label="删除日记"
              onClick={() =>
                ask(
                  "删除这条日记和成品照？",
                  () =>
                    update(
                      {
                        dishes: data.dishes.map((d) =>
                          d.id === dish.id
                            ? {
                                ...d,
                                logs: d.logs?.filter((x) => x.id !== l.id),
                              }
                            : d,
                        ),
                      },
                      "已删除日记",
                    ),
                  "删除记录",
                )
              }
            >
              <Trash2 />
            </button>
          </div>
          {l.note && <p>{l.note}</p>}
          {l.photo && (
            <img className="log-photo" src={l.photo} alt="实战成品" />
          )}
        </div>
      ))}
    </div>
  );
}
