import { saveText, android } from "./platform";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clipboard,
  Download,
  Upload,
  Trash2,
  ShoppingBasket,
  Utensils,
  Plus,
  X,
  ChefHat,
  Check,
  ChartNoAxesColumn,
  Trophy,
  Archive,
} from "lucide-react";
import {
  uid,
  day,
  sections,
  fmt,
  home,
  portions,
  type ShoppingItem,
  cuisines,
  type MealLog,
} from "./model";
import { useApp, Food, Picks, Empty, Tick, Modal } from "./ui";
import { Planner } from "./Planner";
import { Templates } from "./Collections";
import { ThemePicker } from "./Theme";
import { Timeline } from "./Timeline";
import { Poster, Receipt } from "./Poster";
import { cookbook } from "./cookbook";
import { Kitchen, Avoid, ManageTags } from "./Preferences";
import { Config } from "./Assistant";
import {
  webCacheable,
  coverTotal,
  coverCacheStats,
  warmAllCovers,
} from "./Photos";
import notices from "./notices.txt?raw";
import { stockNames, restore, fresh, section } from "./store";
function amount(x: ShoppingItem) {
  const list = Object.values(x.sources);
  return list.length
    ? fmt(list.reduce((n, i) => n + i.amount, 0)) + " " + list[0].unit
    : "";
}
export function Lists() {
  const [tab, set] = useState("今日菜单与清单");
  return (
    <div className="stack">
      <div className="list-tabs">
        <Picks
          options={["今日菜单与清单", "本周计划"]}
          labels={[
            <>今日菜单与清单</>,
            <>
              <CalendarDays />
              本周计划
            </>,
          ]}
          value={tab}
          set={set}
        />
      </div>
      {tab === "本周计划" ? (
        <Planner
          back={() => {
            set("今日菜单与清单");
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <Today />
      )}
    </div>
  );
}
function Today() {
  const { data, update, view, go, buy, eat, toast, ask } = useApp();
  const { menu, shopping } = data;
  const [input, set] = useState(""),
    [copyText, manual] = useState("");
  const dishes = menu.map((o) => ({
    ...o,
    d: data.dishes.find((d) => d.id === o.id)!,
  }));
  const groups = sections.map((s) => shopping.filter((x) => x.section === s));
  function putAway(rows: ShoppingItem[]) {
    update(
      {
        ...stockNames(data, [...data.prefs.pantry, ...rows.map((x) => x.name)]),
        shopping: shopping.filter((x) => !rows.includes(x)),
      },
      "已放入冰箱，同名库存沿用原日期",
    );
  }
  const left = shopping.filter((x) => !x.done);
  function mutate(id: string, count: number) {
    update(
      {
        menu: menu.flatMap((x) =>
          x.id !== id ? [x] : count ? [{ id, count }] : [],
        ),
      },
      !count ? "已移出菜单" : undefined,
    );
  }
  async function copy() {
    const text =
      "今天要买这些 🛒\n" +
      groups
        .map((list, i) => {
          const wanted = list.filter((x) => !x.done);
          return wanted.length
            ? "【" +
                sections[i] +
                "】\n" +
                wanted.map((x) => "□ " + x.name + " " + amount(x)).join("\n")
            : "";
        })
        .filter(Boolean)
        .join("\n");
    try {
      await navigator.clipboard.writeText(text);
      toast("已复制，去微信粘贴吧");
    } catch {
      manual(text);
    }
  }
  return (
    <div className="two">
      <section className="paper pad stack" id="menu">
        <h2>
          <Utensils />
          今日菜单 · {menu.length}
        </h2>
        <div className="between wrap">
          <Templates />
          {menu.length > 0 && <Templates orders={menu} chef={data.chef} />}
        </div>
        {dishes.length ? (
          <>
            {dishes.map(({ id, d, count }) => (
              <div className="line between" key={id}>
                <button className="row text-left" onClick={() => view(d)}>
                  <Food d={d} size={42} />
                  <b>{d.name}</b>
                </button>
                <div className="row">
                  <select
                    aria-label={d.name + "份量"}
                    value={count}
                    onChange={(e) => mutate(id, +e.target.value)}
                  >
                    {Array.from(
                      { length: Math.max(4, Math.min(count, 8)) },
                      (_, i) => i + 1,
                    ).map((n) => (
                      <option key={n} value={n}>
                        {n}人份
                      </option>
                    ))}
                  </select>
                  <button aria-label="移出菜单" onClick={() => mutate(id, 0)}>
                    <X size={17} />
                  </button>
                </div>
              </div>
            ))}
            <label className="search">
              <ChefHat />
              <input
                placeholder="今晚由谁掌勺？"
                value={data.chef}
                onChange={(e) => update({ chef: e.target.value })}
              />
            </label>
            <button
              className="soft"
              onClick={() =>
                buy(
                  dishes
                    .filter(({ d }) => home(d) && d.ingredients.length)
                    .map(({ d, count }) => ({
                      dish: d,
                      parts: portions(d, count),
                    })),
                )
              }
            >
              <ShoppingBasket />
              汇总本餐食材到买菜清单
            </button>
            <Timeline rows={dishes} />
            <Receipt rows={dishes} />
            <Poster
              kind="menu"
              dishes={dishes.map((x) => x.d)}
              counts={dishes.map((x) => x.count)}
            />
            <button className="primary" onClick={() => eat()}>
              <Check />
              全部确认开吃
            </button>
          </>
        ) : (
          <Empty>
            菜单还是空的，先选点喜欢的吧
            <button className="soft" onClick={() => go(0)}>
              去选吃啥
            </button>
          </Empty>
        )}
      </section>
      <section className="paper pad stack">
        <div className="between">
          <h2>
            <ShoppingBasket />
            买菜清单 · {left.length}
          </h2>
          <button className="link" disabled={!left.length} onClick={copy}>
            <Clipboard />
            复制微信清单
          </button>
        </div>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            const name = input.trim();
            if (
              name &&
              update(
                {
                  shopping: [
                    ...shopping,
                    {
                      id: uid(),
                      name,
                      section: section({
                        name,
                        amount: 1,
                        unit: "",
                        extra: false,
                      }),
                      done: false,
                      sources: {},
                    },
                  ],
                },
                "已加入清单",
              )
            )
              set("");
          }}
        >
          <input
            placeholder="顺便买盒牛奶…"
            value={input}
            onChange={(e) => set(e.target.value)}
          />
          <button className="soft">
            <Plus />
            添加
          </button>
        </form>
        {!shopping.length && <Empty>一身轻松，暂时没什么要买的</Empty>}
        {groups.map(
          (items, i) =>
            items.length > 0 && (
              <div key={i}>
                <h3 className="row">
                  <Food e={["🥬", "🥩", "🧂", "📦"][i]} size={24} />
                  {sections[i]}
                </h3>
                {items.map((x) => (
                  <div key={x.id} className="line row">
                    <button
                      aria-pressed={x.done}
                      className={
                        "row flex-1 text-left " +
                        (x.done ? "line-through opacity-50" : "")
                      }
                      onClick={() =>
                        update({
                          shopping: shopping.map((a) =>
                            a === x ? { ...x, done: !x.done } : a,
                          ),
                        })
                      }
                    >
                      <Tick done={x.done} />
                      <div className="flex-1">
                        <b>{x.name}</b>
                        <small className="block">
                          {Object.values(x.sources)
                            .map((y) => y.name)
                            .join("、")}
                        </small>
                      </div>
                      {amount(x)}
                    </button>
                    {x.done && (
                      <button className="link" onClick={() => putAway([x])}>
                        放入冰箱
                      </button>
                    )}
                    <button
                      aria-label="删除清单项"
                      onClick={() =>
                        update(
                          { shopping: shopping.filter((a) => a !== x) },
                          "已移除",
                        )
                      }
                    >
                      <X size={16} />
                    </button>
                  </div>
                ))}
              </div>
            ),
        )}
        {left.length !== shopping.length && (
          <button
            className="soft"
            onClick={() => putAway(shopping.filter((s) => s.done))}
          >
            已买项全部放入冰箱
          </button>
        )}
        {left.length !== shopping.length && (
          <button
            className="link muted"
            onClick={() =>
              ask("清除已打钩的食材？", () =>
                update({ shopping: left }, "已清理"),
              )
            }
          >
            <Trash2 />
            清除已买项
          </button>
        )}
      </section>
      {copyText && (
        <Modal title="浏览器未开放剪贴板，请长按复制" close={() => manual("")}>
          <textarea
            autoFocus
            onFocus={(e) => e.target.select()}
            rows={10}
            value={copyText}
            readOnly
          />
        </Modal>
      )}
    </div>
  );
}
function Calendar() {
  const { data, update, ask, toast, go } = useApp();
  const [selected, set] = useState(new Date());
  const y = selected.getFullYear(),
    m = selected.getMonth(),
    n = new Date(y, m + 1, 0).getDate();
  const entries = (dt: Date) =>
    data.history.filter((l) => day(new Date(l.time)) === day(dt));
  function replay(log: MealLog) {
    const menu = log.items
      .filter((i) => data.dishes.some((d) => d.id === i.id))
      .map((i) => ({ id: i.id, count: i.count }));
    if (!menu.length) return toast("这些菜已从美食库删除，无法复刻");
    const action = () => {
      if (update({ menu, chef: log.chef }, "已复刻到今日菜单")) go(2);
    };
    if (data.menu.length || menu.length < log.items.length)
      ask("用这顿饭替换今日菜单？已删除的菜品会跳过。", action, "复刻");
    else action();
  }
  return (
    <section className="paper pad stack">
      <div className="between">
        <h2>
          <CalendarDays />
          饮食日历
        </h2>
        <button className="link" onClick={() => set(new Date())}>
          回到今天
        </button>
      </div>
      <div className="between">
        <button
          aria-label="上月"
          className="icon"
          onClick={() => set(new Date(y, m - 1, 1))}
        >
          <ChevronLeft />
        </button>
        <h3>
          {y} 年 {m + 1} 月
        </h3>
        <button
          aria-label="下月"
          className="icon"
          onClick={() => set(new Date(y, m + 1, 1))}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="calendar">
        {[..."一二三四五六日"].map((x) => (
          <small key={x}>{x}</small>
        ))}
        {Array.from(
          { length: (new Date(y, m, 1).getDay() + 6) % 7 },
          (_, i) => (
            <i key={i} />
          ),
        )}
        {Array.from({ length: n }, (_, i) => {
          const dt = new Date(y, m, i + 1),
            items = entries(dt).flatMap((l) => l.items);
          return (
            <button
              key={day(dt)}
              className={
                day(dt) === day(selected)
                  ? "selected"
                  : day(dt) === day()
                    ? "today"
                    : ""
              }
              onClick={() => set(dt)}
            >
              {i + 1}
              <span>
                {items.some((x) => x.kind === "自己做菜") && (
                  <i style={{ background: "#2d6a4f" }} />
                )}
                {items.some((x) => x.kind === "外卖·外出") && (
                  <i style={{ background: "#e76f51" }} />
                )}
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-center">
        <span className="text-green-700">● 自己做菜</span>　
        <span className="accent">● 外卖·外出</span>
      </p>
      <h3>
        {m + 1} 月 {selected.getDate()} 日的餐桌
      </h3>
      {!entries(selected).length && (
        <p>这天还没有记录，确认开吃就能留下足迹。</p>
      )}
      {entries(selected).map((l) => (
        <div className="tip" key={l.id}>
          <div className="between">
            <b>
              {new Date(l.time).toTimeString().slice(0, 5)}{" "}
              {l.chef && "· " + l.chef + " 掌勺"}
            </b>
            <button className="link" onClick={() => replay(l)}>
              复刻这顿菜单
            </button>
          </div>
          <Templates orders={l.items} chef={l.chef} />
          {l.items.map((i) => (
            <div className="row my-2" key={i.id}>
              <Food e={i.emoji} size={28} />
              {i.name}
              <small>
                {i.kind} · {i.count}人份
              </small>
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}
function Backup() {
  const { data, update, ask, toast, go, blocked } = useApp();
  const [cacheStat, setCacheStat] = useState({ cached: 0, total: coverTotal });
  const [warming, setWarming] = useState(false);
  const warmAbort = useRef<AbortController | null>(null);
  const bytes = useMemo(
    () => (blocked ? 0 : new Blob([JSON.stringify(data)]).size),
    [data, blocked],
  );
  useEffect(() => {
    if (!webCacheable) return;
    let alive = true;
    coverCacheStats()
      .then((s) => {
        if (alive) setCacheStat(s);
      })
      .catch(() => {});
    return () => {
      alive = false;
      warmAbort.current?.abort();
    };
  }, []);
  async function cacheAllCovers() {
    if (warming || !webCacheable) return;
    if (navigator.onLine === false) {
      toast("当前处于离线状态，请连接 Wi-Fi 后重试");
      return;
    }
    const ctrl = new AbortController();
    warmAbort.current = ctrl;
    setWarming(true);
    try {
      const res = await warmAllCovers(
        (done, total) => setCacheStat({ cached: done, total }),
        ctrl.signal,
      );
      if (ctrl.signal.aborted) return;
      setCacheStat({ cached: res.cached, total: res.total });
      if (res.quota) {
        toast("设备缓存空间不足，已保留当前已缓存封面");
      } else if (res.cached >= res.total) {
        toast(`已缓存全部 ${res.total} 张封面，切流量或断网也能秒出图`);
      } else {
        toast(
          `已缓存 ${res.cached} / ${res.total} 张，弱网下可连 Wi-Fi 后重试`,
        );
      }
    } finally {
      if (warmAbort.current === ctrl) warmAbort.current = null;
      setWarming(false);
    }
  }
  function downloadBook() {
    saveText(
      "食光签菜谱书-" + day() + ".md",
      cookbook(data.dishes),
      "text/markdown;charset=utf-8",
      "已生成 Markdown 菜谱书",
      toast,
    );
  }
  function download() {
    saveText(
      "食光签-" + day() + ".json",
      JSON.stringify({ ...data, aiConfig: undefined }),
      "application/json",
      "已生成 JSON 备份",
      toast,
    );
  }
  async function upload(file?: File) {
    if (!file) return;
    try {
      const v = restore(await file.text());
      ask(
        "将用备份中的 " +
          v.dishes.length +
          " 道美食和 " +
          v.history.length +
          " 条记录替换当前全部数据，建议先导出当前数据。",
        () => {
          if (update({ ...v, aiConfig: data.aiConfig }, "备份导入成功")) go(1);
        },
        "导入恢复",
      );
    } catch {
      toast("备份文件无效，原数据没有变化");
    }
  }
  return (
    <section className="paper pad stack">
      <h2>
        <Archive />
        数据管理
      </h2>
      <p>
        {android
          ? "数据只存于本机应用。卸载或更换设备前，请导出备份并在系统分享面板中选择接收应用。"
          : "数据只存于当前浏览器。清理缓存、换网址或换设备前，请先导出备份。"}
      </p>
      {blocked ? (
        <p className="tip" role="alert">
          原存档未能读取，已停用示例数据导出和重置。请保留当前应用及浏览器数据，检查存储权限和可用空间后重新打开。仅在确认已有可用备份时导入，导入将覆盖原记录。
        </p>
      ) : (
        <small className={bytes > 3 * 1024 * 1024 ? "tip" : "muted"}>
          存档大小约 {(bytes / 1024 / 1024).toFixed(2)} MB（含上传的照片）。
          {bytes > 3 * 1024 * 1024
            ? "存档较大，建议立即导出 JSON，再整理不需要的照片。"
            : "可用空间因设备而异，建议定期备份。"}
        </small>
      )}
      {webCacheable && (
        <div className="stack">
          <small className="muted">
            美食封面离线缓存：已缓存 {cacheStat.cached} / {cacheStat.total}{" "}
            张（连 Wi-Fi 缓存一次，切流量或断网也能秒出图）。
          </small>
          <div className="chips">
            <button
              className="soft"
              disabled={warming || cacheStat.cached >= cacheStat.total}
              onClick={cacheAllCovers}
            >
              {cacheStat.cached >= cacheStat.total ? <Check /> : <Download />}
              {warming
                ? `正在缓存 ${cacheStat.cached} / ${cacheStat.total}…`
                : cacheStat.cached >= cacheStat.total
                  ? `已缓存全部 ${cacheStat.total} 张封面`
                  : `缓存全部 ${cacheStat.total} 张封面（约 4.1 MB）`}
            </button>
          </div>
        </div>
      )}
      <div className="chips">
        <button disabled={blocked} className="soft" onClick={downloadBook}>
          <Download />
          导出 Markdown 菜谱书
        </button>
        <button disabled={blocked} className="soft" onClick={download}>
          <Download />
          导出 JSON
        </button>
        <label className="soft">
          <Upload />
          导入备份
          <input
            hidden
            type="file"
            accept=".json"
            onChange={(e) => {
              upload(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
        <button
          disabled={blocked}
          className="link muted"
          onClick={() =>
            ask(
              "重置后，私房菜、清单、足迹和成就都会被清除。建议先导出备份。",
              () => {
                if (update(fresh(), "已重置")) go(0);
              },
              "重置全部",
            )
          }
        >
          重置默认数据
        </button>
      </div>
      <details>
        <summary className="muted cursor-pointer text-sm">
          食光签 2.4 · 开源组件与字体许可
        </summary>
        <pre className="text-xs mt-3 max-h-64 overflow-auto whitespace-pre-wrap break-words">
          {notices}
        </pre>
      </details>
    </section>
  );
}
function Ledger({ items }: { items: MealLog["items"] }) {
  const { data } = useApp();
  const make = items.filter((i) => i.kind === "自己做菜"),
    out = items.filter((i) => i.kind === "外卖·外出");
  const amount = (xs: typeof items) =>
    xs.reduce((n, i) => n + i.price * i.count, 0);
  const units = (xs: typeof items) => xs.reduce((n, i) => n + i.count, 0);
  const cost = amount(make),
    take = amount(out);
  const priced = out.filter((i) => !i.id.startsWith("tmp-"));
  const reference = data.dishes.filter((d) => !home(d) && !d.blacklisted);
  const base = priced.length
    ? amount(priced) / units(priced)
    : reference.reduce((n, d) => n + d.price, 0) / (reference.length || 1);
  const saved = base * units(make) - cost;
  const flavors = new Map<string, number>();
  for (const i of items) {
    const c =
      i.cuisine && cuisines.includes(i.cuisine)
        ? i.cuisine
        : data.dishes.find((d) => d.id === i.id)?.cuisine;
    if (c) flavors.set(c, (flavors.get(c) ?? 0) + 1);
  }
  const top = [...flavors].sort((a, b) => b[1] - a[1]).slice(0, 5);
  return (
    <div className="stack ledger">
      <div className="tip stack">
        <div className="between">
          <b>预计餐饮花费</b>
          <strong>¥{fmt(cost + take)}</strong>
        </div>
        <div className="between">
          <span>自己做菜花费</span>
          <b>¥{fmt(cost)}</b>
        </div>
        <div className="between">
          <span>外卖·外出花费</span>
          <b>¥{fmt(take)}</b>
        </div>
        {saved >= 0.005 && (
          <b className="accent">自己做菜大约省了 ¥{fmt(saved)}</b>
        )}
        {!!make.length && (
          <small>
            自制均价 ¥{fmt(cost / units(make))}/份
            {base > 0 &&
              " · 按" +
                (priced.length ? "当期外卖均价" : "外卖参考均价") +
                " ¥" +
                fmt(base) +
                "/份 估算"}
          </small>
        )}
        {out.length > priced.length && (
          <small>临时选项未计价，不计入外卖均价。</small>
        )}
      </div>
      <h3>常吃菜系 · 前五名</h3>
      {!!top.length && (
        <small>
          按本期 {items.length} 道菜计算，未记录菜系的条目不参与排名。
        </small>
      )}
      {top.length ? (
        top.map(([name, n]) => (
          <div className="flavor-line" key={name}>
            <span>{name}</span>
            <div>
              <i style={{ width: (n / items.length) * 100 + "%" }} />
            </div>
            <b>{fmt((n / items.length) * 100)}%</b>
          </div>
        ))
      ) : (
        <p>确认开吃后，这里会显示菜系分布。</p>
      )}
    </div>
  );
}
export function Journal({ install }: { install: ReactNode }) {
  const { data } = useApp(),
    [period, set] = useState("本周");
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(
    period === "本月" ? 1 : start.getDate() - ((start.getDay() + 6) % 7),
  );
  const all = data.history.flatMap((l) => l.items),
    now = data.history
      .filter((l) => l.time >= +start && l.time <= Date.now())
      .flatMap((l) => l.items),
    count = now.filter((i) => i.kind === "自己做菜").length;
  const top = useMemo(() => {
    const counts = new Map<string, number>();
    for (const i of all) counts.set(i.name, (counts.get(i.name) || 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [data.history]);
  const cooked = data.history.filter((l) =>
    l.items.some((i) => i.kind === "自己做菜"),
  ).length;
  const varied = useMemo(() => {
    const unique = new Map<number, Set<string>>();
    for (const l of data.history) {
      const date = Date.parse(day(new Date(l.time))) / 86400000;
      if (!unique.has(date)) unique.set(date, new Set());
      for (const item of l.items) unique.get(date)!.add(item.id);
    }
    return [...unique.keys()].some((end) => {
      const seen = new Set<string>();
      for (let i = 0; i < 7; i++) {
        const ids = unique.get(end - i);
        if (!ids || [...ids].some((x) => seen.has(x))) return false;
        ids.forEach((x) => seen.add(x));
      }
      return true;
    });
  }, [data.history]);
  const badges: [string, string, string, boolean][] = [
    ["🍳", "初出茅庐", "记录首次做饭", cooked > 0],
    ["🌟", "不重样达人", "连续 7 天菜品不重样", varied],
    ["👑", "私房大厨", "改造 3 道推荐菜", data.remixed.length >= 3],
    ["💌", "默契满格", "完成一次双人盲选", data.paired],
    [
      "💰",
      "省钱小能手",
      "吃过 5 道人均不超 10 元的菜",
      all.filter((i) => i.price <= 10).length >= 5,
    ],
  ];
  return (
    <div className="two">
      <div className="stack">
        <Calendar />
        <section className="paper pad stack">
          <h2>偏好设置</h2>
          {install}
          <div className="between wrap">
            <ThemePicker />
            <Config />
            <Avoid />
          </div>
          <Kitchen />
          <ManageTags />
        </section>
        <Backup />
      </div>
      <div className="stack">
        <section className="paper pad stack">
          <div className="between">
            <h2>
              <ChartNoAxesColumn />
              吃饭统计
            </h2>
            <Picks options={["本周", "本月"]} value={period} set={set} />
          </div>
          <div className="between">
            <b className="text-green-700">自己做菜 {count} 道</b>
            <b className="accent">外卖 {now.length - count} 道</b>
          </div>
          <div
            className="ratio"
            style={{ background: now.length ? "#ff966f" : "#f5ebdf" }}
          >
            <div
              style={{
                width: (now.length ? (count / now.length) * 100 : 0) + "%",
              }}
            />
          </div>
          <p>
            {period}自制占比{" "}
            {now.length ? Math.round((count / now.length) * 100) + "%" : "暂无"}{" "}
            · 累计做饭 {cooked} 次
          </p>
          <Ledger items={now} />
          <h3>最爱吃榜单 · TOP 5</h3>
          {top.length ? (
            top.map(([name, n], i) => (
              <div className="between" key={name}>
                <b>
                  {i + 1}　{name}
                </b>
                {n} 次
              </div>
            ))
          ) : (
            <p>等你记下第一顿饭</p>
          )}
        </section>
        <section className="paper pad stack">
          <h2>
            <Trophy />
            吃货图鉴 · {badges.filter((x) => x[3]).length}/5
          </h2>
          {badges.map(([e, title, rule, done]) => (
            <div className="row" key={title}>
              <span className={done ? "" : "grayscale opacity-50"}>
                <Food e={e} size={38} />
              </span>
              <div className="flex-1">
                <b>{title}</b>
                <small className="block">{rule}</small>
              </div>
              {done ? (
                <span className="kind green">已解锁</span>
              ) : (
                <small>未解锁</small>
              )}
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
