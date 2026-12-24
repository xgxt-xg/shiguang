import { useState } from "react";
import { Ban, Plus, X } from "lucide-react";
import { avoidOptions } from "./store";
import { toggle, tags } from "./model";
import { useApp, Modal } from "./ui";

export function Avoid({ compact = false }: { compact?: boolean }) {
  const { data, update } = useApp(),
    { avoid } = data.prefs;
  const [draft, set] = useState<string[]>(),
    [word, write] = useState("");
  function add(list: string[]) {
    const w = word.trim();
    return w && !list.some((x) => x.toLowerCase() === w.toLowerCase())
      ? [...list, w]
      : list;
  }
  return (
    <>
      <button
        className={compact && avoid.length ? "soft avoid-active" : "link"}
        onClick={() => {
          set(avoid);
          write("");
        }}
      >
        <Ban />
        {compact && avoid.length
          ? "已自动避开 " + avoid.length + " 项忌口 · 管理"
          : "全局忌口管理"}
      </button>
      {draft && (
        <Modal title="全局忌口管理" close={() => set(undefined)}>
          <div className="stack">
            <p>四种玩法会跳过命中的菜。美食库保留原菜谱，方便核对和修改。</p>
            <div className="chips">
              {[...new Set([...avoidOptions, ...draft])].map((x) => (
                <button
                  key={x}
                  aria-pressed={draft.includes(x)}
                  className={"chip " + (draft.includes(x) ? "active" : "")}
                  onClick={() => set(toggle(draft, x))}
                >
                  {x}
                </button>
              ))}
            </div>
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                set(add(draft));
                write("");
              }}
            >
              <input
                value={word}
                maxLength={36}
                aria-label="自定义忌口"
                placeholder="例如葱、蒜，每次填一项"
                onChange={(e) => write(e.target.value)}
              />
              <button className="soft" disabled={!word.trim()}>
                <Plus />
                添加
              </button>
            </form>
            <div className="tip">
              按菜名、食材、标签和备注匹配，海鲜等常用词会扩展匹配。可能漏掉未注明的配料，也可能命中“不加花生”等备注。过敏时请另行核实配料。
            </div>
            <div className="between">
              <button
                className="link muted"
                onClick={() => {
                  set([]);
                  write("");
                }}
              >
                清空忌口
              </button>
              <button
                className="primary"
                onClick={() => {
                  if (
                    update(
                      { prefs: { ...data.prefs, avoid: add(draft) } },
                      "已更新全局忌口",
                    )
                  )
                    set(undefined);
                }}
              >
                保存忌口
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
export function ManageTags() {
  const { data, update, ask } = useApp(),
    { customTags } = data.prefs;
  return (
    <div className="stack">
      <h3>我的标签</h3>
      {customTags.length ? (
        <div className="chips">
          {customTags.map((t) => (
            <button
              className="chip"
              key={t}
              aria-label={"删除标签 " + t}
              onClick={() =>
                ask(
                  "删除「" + t + "」并从所有菜品中移除此标签？",
                  () =>
                    update(
                      {
                        prefs: {
                          ...data.prefs,
                          customTags: customTags.filter((x) => x !== t),
                        },
                        dishes: data.dishes.map((d) =>
                          d.tags.includes(t)
                            ? { ...d, tags: d.tags.filter((x) => x !== t) }
                            : d,
                        ),
                      },
                      "标签已删除",
                    ),
                  "删除标签",
                )
              }
            >
              {t}
              <X size={15} />
            </button>
          ))}
        </div>
      ) : (
        <p>编辑菜品时可添加标签，试试「空气炸锅」「带饭友好」。</p>
      )}
    </div>
  );
}
export function NewTag({ select }: { select: (tag: string) => void }) {
  const { data, update, toast } = useApp(),
    [word, write] = useState("");
  function create() {
    const t = word.trim();
    if (!t || Array.from(t).length > 12) return toast("标签请填 1–12 个字");
    const { customTags } = data.prefs;
    const known = [...tags.flat(), ...customTags].find(
      (x) => x.toLowerCase() === t.toLowerCase(),
    );
    if (
      !known &&
      !update({ prefs: { ...data.prefs, customTags: [...customTags, t] } })
    )
      return;
    select(known ?? t);
    write("");
  }
  return (
    <div>
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          create();
        }}
      >
        <input
          aria-label="新建标签"
          placeholder="输入标签，回车添加"
          value={word}
          onChange={(e) => write(e.target.value)}
        />
        <button className="soft">
          <Plus />
          新建标签
        </button>
      </form>
      <small>1–12 字 · 空气炸锅、电饭煲、宝宝辅食、宿舍小锅、带饭友好</small>
    </div>
  );
}
export function Kitchen() {
  const { data, update } = useApp();
  const [value, set] = useState(data.prefs.kitchenName ?? "食光小馆");
  return (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault();
        const kitchenName = value.trim() || "食光小馆";
        if (update({ prefs: { ...data.prefs, kitchenName } }, "小馆名已保存"))
          set(kitchenName);
      }}
    >
      <label className="flex-1">
        私厨小馆名
        <input
          maxLength={18}
          value={value}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      <button className="soft self-end">保存馆名</button>
    </form>
  );
}
