import { Paged } from "./Paged";
import { useState } from "react";
import { Pencil, Settings2, Plus, X } from "lucide-react";
import { type Dish, initial, uid, toggle } from "./model";
import { filter, matchAvoid, choose } from "./store";
import { blank } from "./seed";
import { Modal, useApp, Picks, Tick, Food } from "./ui";

export function WheelSettings({ disabled }: { disabled: boolean }) {
  const { data, update } = useApp(),
    prefs = data.prefs;
  const [open, show] = useState(false);
  return (
    <>
      <button
        className="icon"
        title="转盘设置"
        aria-label="转盘设置"
        disabled={disabled}
        onClick={() => show(true)}
      >
        <Settings2 />
      </button>
      {open && (
        <Modal title="转盘设置" close={() => show(false)}>
          <div className="stack">
            <h3>扇区模式</h3>
            <Picks
              options={["等宽模式", "按权重变宽"]}
              value={prefs.weightedSlices ? "按权重变宽" : "等宽模式"}
              set={(x) =>
                update({
                  prefs: { ...prefs, weightedSlices: x === "按权重变宽" },
                })
              }
            />
            <p>
              两种模式都按心动权重抽取。变宽后，扇区大小表示这道菜在当前盘面上的命中概率。
            </p>
            <h3>单盘上限</h3>
            <Picks
              options={["6 道", "8 道", "10 道", "12 道"]}
              value={(prefs.wheelSize ?? 10) + " 道"}
              set={(x) =>
                update({
                  prefs: {
                    ...prefs,
                    wheelSize: parseInt(x) as typeof prefs.wheelSize,
                  },
                })
              }
            />
            <p>上限用于自动抽盘。自选盘面会保留全部选择，最多 12 道。</p>
            <button className="primary" onClick={() => show(false)}>
              完成
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
export function BoardPicker({
  disabled,
  current,
  pool,
  apply,
  select,
}: {
  disabled: boolean;
  current?: Dish[];
  pool: Dish[];
  apply: (ds: Dish[]) => void;
  select: (id: string) => void;
}) {
  const { data, update, toast } = useApp();
  const [list, set] = useState<Dish[]>(),
    [q, search] = useState(""),
    [word, write] = useState(""),
    [name, title] = useState<string>();
  const open = () => {
    set(current ?? []);
    search("");
    write("");
    title(undefined);
  };
  const close = () => set(undefined);
  if (!list)
    return (
      <button className="soft" onClick={open} disabled={disabled}>
        <Pencil />
        自选盘面
      </button>
    );
  const eligible = filter(data, initial);
  const shown = eligible.filter((d) =>
    [
      d.name,
      d.shop,
      ...d.tags,
      d.cuisine,
      ...d.ingredients.map((i) => i.name),
    ].some((x) => x.toLowerCase().includes(q.trim().toLowerCase())),
  );
  const saved = list.filter((d) => data.dishes.some((x) => x.id === d.id));
  function add(d: Dish) {
    if (list!.length >= 12) return toast("最多选择 12 道，请先移除一项");
    if (matchAvoid(d, data.prefs.avoid)) return toast("这项命中了全局忌口");
    if (list!.some((x) => x.name === d.name)) return toast("这项已在盘面上");
    set([...list!, d]);
    write("");
  }
  function save() {
    if (!name?.trim() || !saved.length) return;
    const group = {
      id: uid(),
      name: name.trim(),
      emoji: "🍴",
      dishIds: saved.map((d) => d.id),
    };
    if (
      update({ collections: [group, ...data.collections] }, "已保存并切换分组")
    ) {
      select(group.id);
      close();
    }
  }
  return (
    <Modal title="自选盘面" close={close} wide cls="board">
      <div className="stack">
        <div className="between wrap">
          <b>已选 {list.length} / 12</b>
          <div className="row">
            <button
              className="link"
              disabled={!pool.length}
              onClick={() => {
                set(pool.length > 12 ? choose(pool, 12) : pool);
                if (pool.length > 12) toast("已从当前筛选抽取 12 道");
              }}
            >
              从当前筛选快速导入
            </button>
            <button className="link muted" onClick={() => set([])}>
              清空
            </button>
          </div>
        </div>
        {!!list.length && (
          <div className="chips selected-dishes">
            {list.map((d) => (
              <button
                className="chip active"
                key={d.id}
                onClick={() => set(toggle(list, d))}
              >
                {!saved.includes(d) && "临时 · "}
                {d.name}
                <X size={14} />
              </button>
            ))}
          </div>
        )}
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            if (word.trim())
              add({
                ...blank(),
                id: "tmp-" + uid(),
                name: word.trim(),
                kind: "外卖·外出",
                category: "主食",
                rating: 0,
                price: 0,
                serves: 1,
              });
          }}
        >
          <input
            maxLength={32}
            aria-label="临时选项"
            placeholder="临时选项，如楼下新开的拌面"
            value={word}
            onChange={(e) => write(e.target.value)}
          />
          <button className="soft" disabled={!word.trim()}>
            <Plus />
            添加临时项
          </button>
        </form>
        <input
          placeholder="搜索库内菜品、食材或标签"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <div className="group-grid" key={q}>
          <Paged items={shown} key={q}>
            {(d) => (
              <button
                key={d.id}
                aria-label={d.name}
                aria-pressed={list.includes(d)}
                onClick={() => {
                  if (!list.includes(d) && list.length === 12)
                    return toast("最多选择 12 道");
                  set(toggle(list, d));
                }}
              >
                <Tick done={list.includes(d)} />
                <Food d={d} size={32} />
                {d.name}
                <small>{d.weight}×</small>
              </button>
            )}
          </Paged>
          {!shown.length && <p>没有可选菜品</p>}
        </div>
        <small>
          已排除忌口和踩雷菜品。临时项仅本轮有效，
          {list.length > saved.length
            ? "不会保存到分组或美食库。"
            : "用完即可移除。"}
        </small>
        {name === undefined ? (
          <button
            className="link"
            disabled={!saved.length}
            onClick={() => title("")}
          >
            将已选菜品存为新分组
          </button>
        ) : (
          <div className="row">
            <input
              aria-label="新分组名称"
              value={name}
              onChange={(e) => title(e.target.value)}
              maxLength={24}
              placeholder="输入新分组名称"
            />
            <button
              className="soft"
              disabled={!name.trim() || !saved.length}
              onClick={save}
            >
              保存并选中
            </button>
          </div>
        )}
        <div className="sticky-actions">
          <button
            className="primary flex-1"
            disabled={!list.length}
            onClick={() => {
              apply(list);
              close();
            }}
          >
            确认上盘（{list.length}）
          </button>
        </div>
      </div>
    </Modal>
  );
}
