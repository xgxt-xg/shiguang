import { Paged } from "./Paged";
import { useState } from "react";
import {
  Dices,
  ShoppingBasket,
  CalendarDays,
  Plus,
  X,
  Utensils,
} from "lucide-react";
import {
  type Dish,
  type Order,
  type Data,
  home,
  initial,
  portions,
} from "./model";
import { useApp, Food, Picks, Modal } from "./ui";
import { choose, filter, merge } from "./store";

const days = [..."一二三四五六日"].map((x) => "周" + x);
const meals = ["lunch", "dinner"];
const lunchModes = ["外卖优先", "自己做菜", "混合"];
const structures = ["1荤1素", "单道主菜"];
type Plan = NonNullable<Data["weekPlan"]>;
export function sumOrders(orders: Order[]) {
  const totals = new Map<string, number>();
  orders.forEach(({ id, count }) =>
    totals.set(id, (totals.get(id) ?? 0) + count),
  );
  return Array.from(totals, ([id, count]) => ({ id, count }));
}
export function planWeek(
  pool: Dish[],
  mode: string,
  structure: string,
  count: number,
  health = "不限",
): Plan {
  const mealsOnly = pool.filter((d) => d.category !== "饮品");
  if (!mealsOnly.length) throw Error("没有可用的正餐，请先添加菜品或检查忌口");
  const used = new Map<string, number>();
  const pick = (options: Dish[]) => {
    if (!options.length)
      throw Error("没有符合要求的菜品，请调整午餐或晚餐配置");
    const min = Math.min(...options.map((d) => used.get(d.id) ?? 0));
    const fresh = options.filter((d) => (used.get(d.id) ?? 0) === min);
    const d = choose(
      preferred(fresh, (d) => d.nutrition === health.replace("优先", "")),
    )[0];
    used.set(d.id, min + 1);
    return { id: d.id, count };
  };
  const plan: Plan = {};
  const preferred = (ds: Dish[], cond: (d: Dish) => boolean) =>
    ds.some(cond) ? ds.filter(cond) : ds;
  // Fill the more constrained slots first to leave flexible lunches a choice.
  for (let i = 0; i < 7; i++) {
    const dinner =
      structure === structures[0]
        ? ["荤菜", "素菜"].map((c) =>
            pick(
              preferred(
                mealsOnly.filter((d) => d.category === c),
                home,
              ),
            ),
          )
        : [
            pick(
              preferred(
                preferred(mealsOnly, (d) =>
                  ["主食", "荤菜"].includes(d.category),
                ),
                home,
              ),
            ),
          ];
    plan[i + "-dinner"] = dinner;
  }
  for (let i = 0; i < 7; i++) {
    const lunch =
      i < 5 && mode === lunchModes[1]
        ? mealsOnly.filter(home)
        : i < 5 && mode === lunchModes[0]
          ? preferred(mealsOnly, (d) => !home(d))
          : mealsOnly;
    const mains = preferred(lunch, (d) =>
      ["主食", "荤菜", "素菜"].includes(d.category),
    );
    const meal = preferred(
      mains,
      (d) => !plan[i + "-dinner"].some((x) => x.id === d.id),
    );
    plan[i + "-lunch"] = [pick(meal)];
  }
  return plan;
}
export function Planner({ back }: { back: () => void }) {
  const { data, update, ask, toast, view } = useApp();
  const plan = data.weekPlan ?? {},
    today = (new Date().getDay() + 6) % 7;
  const [day, setDay] = useState(today),
    [slot, edit] = useState(""),
    [query, search] = useState(""),
    [open, show] = useState(false);
  const [mode, setMode] = useState(lunchModes[0]),
    [health, setHealth] = useState("不限"),
    [structure, setStructure] = useState(structures[0]),
    [people, count] = useState(2);
  const all = Object.values(plan).flat();
  const pool = filter(data, initial);
  const byId = new Map(data.dishes.map((d) => [d.id, d]));
  function patch(key: string, items: Order[]) {
    return update({ weekPlan: { ...plan, [key]: items } });
  }
  function generate() {
    try {
      const weekPlan = planWeek(pool, mode, structure, people, health);
      if (update({ weekPlan }, "已排好 14 餐")) show(false);
    } catch (e) {
      toast((e as Error).message);
    }
  }
  function loadDay() {
    const menu = sumOrders(meals.flatMap((m) => plan[day + "-" + m] ?? []));
    if (!menu.length) return toast(days[day] + "还没安排菜品");
    const apply = () => {
      if (update({ menu, chef: "" }, "已载入" + days[day] + "的午餐和晚餐"))
        back();
    };
    if (data.menu.length)
      ask("用" + days[day] + "的两餐替换今日菜单？", apply, "替换菜单");
    else apply();
  }
  function buy() {
    const batches = sumOrders(all).flatMap((o) => {
      const dish = byId.get(o.id);
      return dish && home(dish) && dish.ingredients.length
        ? [{ dish, parts: portions(dish, o.count) }]
        : [];
    });
    if (!batches.length) return toast("本周还没有可汇总的食材");
    if (update({ shopping: merge(data.shopping, batches) }, "已汇总整周食材"))
      back();
  }
  const choices = pool.filter(
    (d) =>
      !(plan[slot] ?? []).some((o) => o.id === d.id) &&
      [d.name, d.shop, d.cuisine, ...d.tags].some((x) =>
        x.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  return (
    <section className="paper pad stack planner">
      <div className="between wrap">
        <h2>
          <CalendarDays />
          一周备餐计划
        </h2>
        <div className="row">
          <button
            className="link muted"
            disabled={!all.length}
            onClick={() =>
              ask(
                "清空这一周的午餐和晚餐？已汇总的采购清单会保留。",
                () => update({ weekPlan: {} }),
                "确认清空",
              )
            }
          >
            清空本周
          </button>
          <button className="primary" onClick={() => show(true)}>
            <Dices />
            一键智能排一周
          </button>
        </div>
      </div>
      <div className="between wrap plan-tools">
        <div className="row">
          <select
            aria-label="载入哪一天"
            value={day}
            onChange={(e) => setDay(+e.target.value)}
          >
            {days.map((s, i) => (
              <option key={s} value={i}>
                {s}
                {i === today ? " · 今天" : ""}
              </option>
            ))}
          </select>
          <button className="soft" onClick={loadDay}>
            <Utensils />
            载入今日菜单
          </button>
        </div>
        <button className="soft" onClick={buy} disabled={!all.length}>
          <ShoppingBasket />
          汇总整周食材到买菜清单
        </button>
      </div>
      <div className="plan-grid">
        <div className="week-row week-head">
          <span>星期</span>
          <span>午餐</span>
          <span>晚餐</span>
        </div>
        {days.map((name, i) => (
          <div
            key={name}
            className={"week-row " + (i === today ? "today-row" : "")}
          >
            <b>
              {name}
              {i === today && <small>今天</small>}
            </b>
            {meals.map((meal, j) => {
              const key = i + "-" + meal,
                orders = plan[key] ?? [],
                label = name + ["午餐", "晚餐"][j];
              return (
                <div className="meal" key={key} data-slot={key}>
                  {orders.map((o) => {
                    const dish = byId.get(o.id)!;
                    return (
                      <div key={o.id} className="meal-item">
                        <button className="row" onClick={() => view(dish)}>
                          <Food d={dish} size={36} />
                          <span>
                            {dish.name}
                            {!pool.includes(dish) && (
                              <small> · 请核对忌口或避雷</small>
                            )}
                          </span>
                        </button>
                        <div className="row">
                          <select
                            aria-label={label + dish.name + "份量"}
                            value={o.count}
                            onChange={(e) =>
                              patch(
                                key,
                                orders.map((x) =>
                                  x === o
                                    ? { ...x, count: +e.target.value }
                                    : x,
                                ),
                              )
                            }
                          >
                            {[1, 2, 3, 4].map((n) => (
                              <option value={n} key={n}>
                                {n}人份
                              </option>
                            ))}
                          </select>
                          <button
                            aria-label={"移除" + label + dish.name}
                            onClick={() =>
                              patch(
                                key,
                                orders.filter((x) => x !== o),
                              )
                            }
                          >
                            <X size={16} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  <button
                    className="link"
                    aria-label={"添加" + label}
                    onClick={() => {
                      edit(key);
                      search("");
                    }}
                  >
                    <Plus />
                    {!orders.length && "加菜"}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
      {slot && (
        <Modal
          title={
            days[+slot[0]] +
            (slot.endsWith("lunch") ? "午餐" : "晚餐") +
            " · 加菜"
          }
          close={() => edit("")}
          wide
        >
          <div className="stack">
            <input
              autoFocus
              value={query}
              onChange={(e) => search(e.target.value)}
              placeholder="搜索菜名、店铺或标签"
            />
            <div className="group-grid" key={query}>
              <Paged items={choices} key={query}>
                {(d) => (
                  <button
                    key={d.id}
                    onClick={() => {
                      if (
                        patch(slot, [
                          ...(plan[slot] ?? []),
                          { id: d.id, count: people },
                        ])
                      )
                        edit("");
                    }}
                  >
                    <Food d={d} />
                    {d.name}
                  </button>
                )}
              </Paged>
            </div>
            <small>
              {choices.length
                ? "已排除忌口、踩雷和本餐已有菜品。"
                : "暂无可添加的菜品。"}
            </small>
          </div>
        </Modal>
      )}
      {open && (
        <Modal title="一键智能排一周" close={() => show(false)}>
          <div className="stack">
            <h3>工作日午餐</h3>
            <Picks options={lunchModes} value={mode} set={setMode} />
            <h3>晚餐结构</h3>
            <Picks options={structures} value={structure} set={setStructure} />
            <label>
              健康倾向
              <select
                aria-label="健康倾向"
                value={health}
                onChange={(e) => setHealth(e.target.value)}
              >
                {["不限", "轻卡低脂优先", "高蛋白优先"].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <h3>每道菜的份量</h3>
            <Picks
              options={["1人", "2人", "3人", "4人"]}
              value={people + "人"}
              set={(x) => count(parseInt(x))}
            />
            <p>
              自动避开忌口和踩雷菜品，晚餐优先自己做。周末午餐混合选择，尽量不重样。
            </p>
            {!!all.length && (
              <p className="tip">重新安排将替换现有 7 天计划。</p>
            )}
            <button className="primary" onClick={generate}>
              {all.length ? "替换并生成计划" : "生成本周计划"}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
