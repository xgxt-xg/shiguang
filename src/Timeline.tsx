import { useState } from "react";
import { ChefHat, Sun, Timer } from "lucide-react";
import { type Dish, home, portions, toggle, fmt } from "./model";
import { useScreenLock } from "./useScreenLock";
import { useApp, Modal, Tick } from "./ui";
type Row = { d: Dish; count: number };
const clock = (minutes: number) => {
  const secs = Math.round(minutes * 60);
  return (
    "+" +
    String(Math.floor(secs / 60)).padStart(2, "0") +
    ":" +
    String(secs % 60).padStart(2, "0")
  );
};
export function schedule(rows: Row[]) {
  const lengths = rows.map(
    ({ d }) => d.steps.reduce((n, s) => n + s.minutes, 0) || d.minutes,
  );
  const total = Math.max(...lengths);
  const steps = rows
    .flatMap(({ d }, dish) => {
      let at = total - lengths[dish];
      return d.steps.map((s, i) => {
        const item = { ...s, at, name: d.name, dish, i, key: d.id + "-" + i };
        at += s.minutes;
        return item;
      });
    })
    .sort((a, b) => a.at - b.at || a.dish - b.dish || a.i - b.i);
  const ingredients = new Map<
    string,
    { name: string; unit: string; amount: number }
  >();
  rows.forEach(({ d, count }) =>
    portions(d, count).forEach((i) => {
      const key = JSON.stringify([i.name, i.unit]);
      ingredients.set(key, {
        ...i,
        amount: (ingredients.get(key)?.amount ?? 0) + i.amount,
      });
    }),
  );
  return { steps, total, ingredients: [...ingredients.values()] };
}
export function Timeline({ rows }: { rows: Row[] }) {
  const [open, set] = useState(false);
  const cooks = rows.filter(({ d }) => home(d) && d.steps.length);
  if (cooks.length < 2) return null;
  return (
    <>
      <button className="primary" onClick={() => set(true)}>
        <ChefHat />
        一桌菜统筹开做
      </button>
      {open && <Run rows={cooks} close={() => set(false)} />}
    </>
  );
}
function Run({ rows, close }: { rows: Row[]; close: () => void }) {
  const { timer } = useApp(),
    lit = useScreenLock(true);
  const [done, check] = useState<string[]>([]);
  const { steps, total, ingredients } = schedule(rows);
  return (
    <Modal wide title="一桌菜统筹开做" close={close} cls="timeline">
      <div className="stack">
        <div className="between wrap">
          <b>
            {rows.length} 道菜 · 预计 {fmt(total)} 分钟
          </b>
          {lit && (
            <small className="row">
              <Sun size={14} />
              屏幕常亮中
            </small>
          )}
          <small>
            已完成 {done.length}/{steps.length}
          </small>
        </div>
        <progress max={steps.length} value={done.length} />
        <details className="materials">
          <summary>🧂 本桌全部合并食材用量</summary>
          <div className="material-list ingredients">
            {ingredients.length ? (
              ingredients.map((i, j) => (
                <div className="between line" key={j}>
                  {i.name}
                  <b>
                    {fmt(i.amount)} {i.unit}
                  </b>
                </div>
              ))
            ) : (
              <p>暂无已记录食材。</p>
            )}
          </div>
        </details>
        <small>
          从第一道菜开工起算。相同时间的步骤可以并行，按实际火候调整。
        </small>
        <div className="timeline-list">
          {steps.map((s) => (
            <div
              key={s.key}
              className={"time-row " + (done.includes(s.key) ? "done" : "")}
              data-at={s.at}
            >
              <time>{clock(s.at)}</time>
              <div>
                <div className="between wrap">
                  <b style={{ background: "var(--slice" + (s.dish % 6) + ")" }}>
                    {s.name} · {s.i + 1}
                  </b>
                  {s.minutes > 0 ? (
                    <button
                      className="link"
                      onClick={() =>
                        timer(s.name + " 第" + (s.i + 1) + "步", s.minutes)
                      }
                    >
                      <Timer />
                      开始计时 · {s.minutes} 分钟
                    </button>
                  ) : (
                    <small>无需计时</small>
                  )}
                </div>
                <button
                  className="row"
                  aria-pressed={done.includes(s.key)}
                  onClick={() => check(toggle(done, s.key))}
                >
                  <Tick done={done.includes(s.key)} />
                  {s.text}
                </button>
              </div>
            </div>
          ))}
        </div>
        <button className="soft" onClick={close}>
          返回今日菜单
        </button>
      </div>
    </Modal>
  );
}
