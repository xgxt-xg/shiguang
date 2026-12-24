import { useLayoutEffect, useEffect, useMemo, useRef, useState } from "react";
import {
  FerrisWheel,
  Dices,
  Layers,
  Swords,
  RefreshCw,
  SlidersHorizontal,
  RotateCcw,
  ShieldCheck,
  Star,
  Wallet,
  Plus,
  ChevronRight,
  Check,
  Sunrise,
  Sun,
  Sunset,
  Moon,
  Clock3,
} from "lucide-react";
import { Photo, useCover } from "./Photos";
import confetti from "canvas-confetti";
import {
  fortune,
  initial,
  duration,
  cuisines,
  nutritionTypes,
  type Filter,
  type Dish,
  home,
  toggle,
  tags,
} from "./model";
import { BoardPicker, WheelSettings } from "./Board";
import { Collections } from "./Collections";
import { foodNames } from "./Pantry";
import { choose, filter, matchAvoid, remaining } from "./store";
import { CopyOrder, useApp, Food, Kind, Modal, Picks, Empty } from "./ui";
import { SelectButton, SelectTray, useDismiss } from "./Select";
import { Poster } from "./Poster";
import { Avoid } from "./Preferences";
import { Slots, Cards, Battle } from "./Games";
function WheelPhoto({ d, i, r }: { d: Dish; i: number; r: number }) {
  const { src, onError } = useCover(d);
  const [loadedSrc, setLoadedSrc] = useState("");
  const ready = loadedSrc === src;
  return (
    <>
      <circle cy="-125" r={r + 2.5} fill="white" className="photo-rim" />
      <circle cy="-125" r={r} fill="var(--shade)" className="photo-bg" />
      {!ready && (
        <text
          className="photo-placeholder"
          y="-125"
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={Math.max(10, Math.round(r * 1.05))}
          aria-hidden="true"
        >
          {d.emoji || "🍽️"}
        </text>
      )}
      <clipPath id={"slicePhoto" + i}>
        <circle cy="-125" r={r} />
      </clipPath>
      <image
        key={src}
        href={src}
        xlinkHref={src}
        x={-r}
        y={-125 - r}
        width={r * 2}
        height={r * 2}
        clipPath={"url(#slicePhoto" + i + ")"}
        preserveAspectRatio="xMidYMid slice"
        opacity={ready ? 1 : 0}
        onLoad={() => setLoadedSrc(src)}
        onError={onError}
      />
    </>
  );
}
function Fortune({ stamp }: { stamp: string }) {
  const n = Math.floor(Date.parse(stamp) / 86400000);
  return (
    <div className="fortune">
      <svg
        className="fortune-icon"
        viewBox="0 0 48 50"
        fill="none"
        stroke="#a54720"
        strokeWidth="2.2"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <g transform="rotate(-14 24 25)">
          <path
            d="M22 29 17 5l-6 2 6 22M25 26l-1-23h6l-1 23m2 1 5-20 6 2-6 20"
            fill="#ffcd60"
          />
          <path fill="#ff7443" d="m9 18 31 0-4 27-23 0Z" />
          <path d="M9 21h31m-27 20h23" stroke="#ffcf67" />
          <path
            fill="#fff7ce"
            d="M25 37q-12-7-7-11 4-3 7 1 4-4 7 0 3 4-7 10Z"
            stroke="none"
          />
        </g>
      </svg>
      <b>今日美食签</b>
      <span>{fortune(stamp)}</span>
      <em>
        幸运风味 ·{" "}
        {["清爽鲜香", "酸甜开胃", "微辣过瘾", "浓郁咸香", "清淡鲜美"][n % 5]}
      </em>
      <svg
        className="doodle"
        viewBox="0 0 140 70"
        fill="none"
        stroke="#f7ad4d"
        strokeLinecap="round"
      >
        <path
          d="M1 52Q49 47 39 23C32 11 15 46 69 40"
          strokeDasharray="5 5"
          strokeWidth="2"
        />
        <g transform="translate(100 35) rotate(9)">
          {Array.from({ length: 10 }, (_, i) => (
            <path
              key={i}
              transform={"rotate(" + i * 36 + ")"}
              d="M0-23V-29"
              strokeWidth="3"
            />
          ))}
          <circle r="18" fill="#ffd367" strokeWidth="2" />
          <path
            d="M-6-4v3m12-3v3m-9 4q3 5 6 0"
            stroke="#64361c"
            strokeWidth="2.5"
          />
          <path d="M-12 3h3M9 3h3" stroke="#fa8864" strokeWidth="4" />
        </g>
      </svg>
    </div>
  );
}
const palette = Array.from(
  { length: 12 },
  (_, i) => "var(--slice" + (i % 6) + ")",
);
const coord = (angle: number, r: number) =>
  [
    Math.sin((angle * Math.PI) / 180) * r,
    -Math.cos((angle * Math.PI) / 180) * r,
  ].join(",");
function sectors(items: Dish[], weighted: boolean) {
  const weights = items.map((d) => (weighted ? d.weight : 1));
  const total = weights.reduce((n, w) => n + w, 0);
  // Centre the first slice on twelve o'clock in both modes.
  let edge = (-180 * weights[0]) / total;
  return weights.map((w) => {
    const start = edge,
      width = (w / total) * 360;
    edge += width;
    return { start, width, midAngle: start + width / 2 };
  });
}
function Wheel({
  manual,
  children,
  pool,
  onWin,
  again,
  busy,
  spin,
}: {
  manual: boolean;
  children: React.ReactNode;
  pool: Dish[];
  onWin: (d: Dish) => void;
  again: number;
  busy: boolean;
  spin: (v: boolean) => void;
}) {
  const { sound, data } = useApp(),
    limit = data.prefs.wheelSize ?? 10,
    weighted = !!data.prefs.weightedSlices,
    [batch, setBatch] = useState(0);
  const items = useMemo(
    () => (!manual && pool.length > limit ? choose(pool, limit) : pool),
    [pool, batch, manual, limit],
  );
  const group = useRef<SVGGElement>(null),
    ptr = useRef<SVGSVGElement>(null),
    raf = useRef(0),
    angle = useRef(0),
    last = useRef(again);
  const slices = useMemo(() => sectors(items, weighted), [items, weighted]);
  function orient(degrees: number) {
    group.current
      ?.querySelectorAll<SVGGElement>(":scope > g")
      .forEach((g, i) => {
        const theta = (degrees + slices[i].midAngle) % 360;
        g.querySelector("text")?.setAttribute(
          "transform",
          slices[i].width < 22
            ? theta <= 180
              ? "rotate(-90 0 -151)"
              : "rotate(90 0 -151)"
            : theta > 90 && theta < 270
              ? "rotate(180 0 -181)"
              : "rotate(0)",
        );
        g.querySelector("image")?.setAttribute(
          "transform",
          "rotate(" + -theta + " 0 -125)",
        );
      });
  }
  function start() {
    if (!items.length || raf.current) return;
    sound("start");
    spin(true);
    const result = choose(items)[0],
      target = items.indexOf(result);
    const begin = performance.now(),
      from = angle.current,
      dist =
        1800 + ((360 - slices[target].midAngle - (from % 360) + 360) % 360);
    // At a boundary, angle + start is an integer multiple of 360.
    const crossed = (rotation: number) =>
      slices.reduce(
        (sum, s) => sum + Math.floor((rotation + s.start) / 360),
        0,
      );
    let before = crossed(from);
    const frame = (t: number) => {
      const p = Math.max(
        0,
        Math.min(
          1,
          (t - begin) /
            (matchMedia("(prefers-reduced-motion: reduce)").matches
              ? 350
              : 2600),
        ),
      );
      const a = 0.17,
        progress =
          p < a
            ? (3 * p * p) / (2 * a * (1 + a / 2))
            : 1 - (1 - p) ** 3 / ((1 - a) ** 2 * (1 + a / 2));
      angle.current = from + dist * progress;
      group.current?.setAttribute("transform", "rotate(" + angle.current + ")");
      const pos = crossed(angle.current);
      if (pos > before && items.length > 1) {
        for (; before < pos; before++) sound("tick");
        ptr.current?.animate(
          [
            { transform: "rotate(-15deg)" },
            { transform: "rotate(5deg)" },
            { transform: "rotate(0)" },
          ],
          130,
        );
      }
      if (p < 1) raf.current = requestAnimationFrame(frame);
      else {
        raf.current = 0;
        orient(angle.current);
        spin(false);
        onWin(result);
      }
    };
    raf.current = requestAnimationFrame(frame);
  }
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  // Reset the new sectors before a retry reads the starting angle, all before paint.
  useLayoutEffect(() => {
    if (raf.current) {
      cancelAnimationFrame(raf.current);
      raf.current = 0;
      spin(false);
    }
    angle.current = 0;
    group.current?.removeAttribute("transform");
    orient(0);
  }, [slices]);
  useLayoutEffect(() => {
    if (last.current !== again) {
      last.current = again;
      start();
    }
  }, [again]);
  return (
    <div className="wheel-game">
      <div className="wheel-area">
        <div className="decorations" aria-hidden>
          <i>✦</i>
          <i>✧</i>
          <i>✦</i>
          <i>✦</i>
          <i>✧</i>
          <i>✦</i>
          <i>●</i>
          <i>●</i>
        </div>
        <div className="wheel">
          <svg
            viewBox="-260 -260 520 520"
            className="disc"
            aria-label="幸运大转盘"
          >
            <defs>
              <linearGradient id="rim" x1="0" x2="0" y2="1">
                <stop stopColor="#ffb152" />
                <stop offset="1" stopColor="#ff702f" />
              </linearGradient>
            </defs>
            <circle
              cy="5"
              r="250"
              fill="#e66b2b"
              stroke="#d6652e"
              strokeWidth="3"
            />
            <circle r="250" fill="url(#rim)" stroke="#f17c35" strokeWidth="3" />
            <circle r="246" fill="none" stroke="#ffd995" strokeWidth="2" />
            {Array.from({ length: 36 }, (_, i) => (
              <g key={i} transform={"rotate(" + i * 10 + ")"}>
                <circle cy="-236" r="5.4" fill="#d56d32" />
                <circle cy="-237" r="5.2" fill="#fff8d6" />
              </g>
            ))}
            <circle r="226" fill="#fffbef" stroke="#dc7137" strokeWidth="2" />
            <g ref={group}>
              {items.map((d, i) => {
                const { width, midAngle } = slices[i],
                  letters = Array.from(d.name);
                const radial = weighted && width < 22;
                const max = radial
                  ? 6
                  : Math.min(7, Math.max(1, Math.floor((width * 2.85) / 13)));
                const title =
                  letters.length > max
                    ? letters.slice(0, Math.max(1, max - 1)).join("") +
                      (max > 1 ? "…" : "")
                    : d.name;
                const sz = radial
                  ? Math.min(
                      width < 10 ? 14 : 18,
                      Math.floor(108 / Array.from(title).length),
                    )
                  : Math.min(
                      19,
                      Math.floor((width * 2.75) / Array.from(title).length),
                    );
                const r = Math.min(
                  28,
                  Math.max(
                    5,
                    125 * Math.sin((Math.min(width, 180) * Math.PI) / 360) - 4,
                  ),
                );
                return (
                  <g
                    key={d.id}
                    data-width={width}
                    data-name={d.name}
                    transform={"rotate(" + midAngle + ")"}
                  >
                    {items.length === 1 ? (
                      <circle r="220" fill={palette[0]} />
                    ) : (
                      <path
                        d={
                          "M0 0 L" +
                          coord(-width / 2, 220) +
                          " A220 220 0 " +
                          (width > 180 ? 1 : 0) +
                          " 1 " +
                          coord(width / 2, 220) +
                          " Z"
                        }
                        fill={palette[i]}
                        stroke="var(--seam)"
                        strokeWidth="3"
                      />
                    )}
                    <text
                      className={radial ? "radial" : undefined}
                      y={radial ? -145 : -174}
                      textAnchor="middle"
                      fontSize={sz}
                      fontWeight="bold"
                      fill="var(--ink)"
                    >
                      {title}
                    </text>
                    {!radial && <WheelPhoto d={d} i={i} r={r} />}
                  </g>
                );
              })}
            </g>
          </svg>
          <svg ref={ptr} className="pointer" viewBox="0 0 60 76">
            <path
              d="M28 70Q5 40 5 28a25 25 0 0 1 50 0Q54 40 32 70Q30 74 28 70Z"
              fill="#ff6036"
              stroke="#fff7df"
              strokeWidth="4"
            />
            <circle cx="30" cy="27" r="9" fill="#fff5ce" />
          </svg>
          <button
            className="spin"
            aria-label="开始转盘"
            disabled={busy}
            onClick={start}
          >
            {busy ? "转呀" : "开转"}
            <span>GO!</span>
          </button>
        </div>
      </div>
      <div className="wheel-info">
        <span>
          已上盘 <strong>{items.length}</strong> 道{" "}
          <span className="muted">
            <span className="wheel-slash"> / </span>共 {pool.length} 道
          </span>
        </span>
        <button
          className="soft"
          disabled={busy || manual || pool.length <= limit}
          onClick={() => {
            setBatch(batch + 1);
          }}
        >
          <RefreshCw />
          换一批上盘
        </button>
        {children}
        <WheelSettings disabled={busy} />
      </div>
    </div>
  );
}
function Filters({
  f,
  set,
  total,
}: {
  f: Filter;
  set: (f: Filter) => void;
  total: number;
}) {
  const { data } = useApp();
  const patch = (p: Partial<Filter>) => set({ ...f, ...p });
  const [openKey, setOpenKey] = useState<
    "" | "collection" | "cuisine" | "nutrition"
  >("");
  const pickBox = useRef<HTMLDivElement>(null);
  useDismiss(!!openKey, pickBox, () => setOpenKey(""));
  const collectionOpts = [
    { value: "", label: "从指定分组抽" },
    ...data.collections.map((c) => ({
      value: c.id,
      label: `${c.emoji} ${c.name}`,
    })),
  ];
  const cuisineOpts = [
    { value: "", label: "全部菜系" },
    ...cuisines.map((c) => ({ value: c, label: c })),
  ];
  const nutritionOpts = [
    { value: "", label: "全部营养倾向" },
    ...nutritionTypes.map((n) => ({ value: n, label: n })),
  ];
  const toggleKey = (k: "collection" | "cuisine" | "nutrition") =>
    setOpenKey((cur) => (cur === k ? "" : k));
  return (
    <div className="filters">
      <div className="between">
        <h2>
          <SlidersHorizontal />
          场景筛选
        </h2>
        <button className="link muted" onClick={() => set(initial)}>
          <RotateCcw />
          重置
        </button>
      </div>
      <Picks
        options={["全部", "自己做菜", "外卖·外出"] as const}
        value={f.kind}
        set={(kind) => patch({ kind })}
        labels={[
          "全部",
          <>
            <Food e="🍳" size={19} />
            自己做菜
          </>,
          <>
            <Food e="🛵" size={19} />
            外卖·外出
          </>,
        ]}
      />
      <div ref={pickBox} className="filter-selects">
        <div className="filter-pair">
          <SelectButton
            label="从指定分组抽"
            value={f.collection}
            options={collectionOpts}
            open={openKey === "collection"}
            active={!!f.collection}
            onToggle={() => toggleKey("collection")}
          />
          <SelectButton
            label="菜系"
            value={f.cuisine}
            options={cuisineOpts}
            open={openKey === "cuisine"}
            active={!!f.cuisine}
            onToggle={() => toggleKey("cuisine")}
          />
        </div>
        <SelectButton
          label="营养倾向"
          className="nutrition-select"
          value={f.nutrition}
          options={nutritionOpts}
          open={openKey === "nutrition"}
          active={!!f.nutrition}
          onToggle={() => toggleKey("nutrition")}
        />
        {openKey === "collection" && (
          <SelectTray
            label="从指定分组抽"
            value={f.collection}
            options={collectionOpts}
            onChange={(collection) => patch({ collection })}
            onClose={() => setOpenKey("")}
          />
        )}
        {openKey === "cuisine" && (
          <SelectTray
            label="菜系"
            value={f.cuisine}
            options={cuisineOpts}
            onChange={(cuisine) =>
              patch({ cuisine: cuisine as Filter["cuisine"] })
            }
            onClose={() => setOpenKey("")}
          />
        )}
        {openKey === "nutrition" && (
          <SelectTray
            label="营养倾向"
            value={f.nutrition}
            options={nutritionOpts}
            onChange={(nutrition) =>
              patch({ nutrition: nutrition as Filter["nutrition"] })
            }
            onClose={() => setOpenKey("")}
          />
        )}
      </div>
      {[...tags, data.prefs.customTags].map(
        (group, j) =>
          group.length > 0 && (
            <div className={"filter-set t" + j} key={j}>
              <h4>
                {["用餐时段", "用餐场景", "口味偏好", "我的标签"][j]}
                {j === 1 && <small>可多选</small>}
              </h4>
              <div className="chips">
                {group.map((t, k) => {
                  const Icon = [Sunrise, Sun, Sunset, Moon][k];
                  const on = f.tags.includes(t);
                  return (
                    <button
                      className={on ? "chip active" : "chip"}
                      key={t}
                      aria-pressed={on}
                      onClick={() => patch({ tags: toggle(f.tags, t) })}
                    >
                      {j === 0 ? <Icon /> : null}
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>
          ),
      )}
      <div className="smart">
        {(["recent", "favorite"] as const).map((k, i) => (
          <button
            key={k}
            className="between"
            aria-pressed={f[k]}
            onClick={() => patch({ [k]: !f[k] })}
          >
            <span>
              {i ? <Star /> : <ShieldCheck />}
              {i ? "只看收藏" : "排除近 3 天吃过的"}
            </span>
            <i className={f[k] ? "switch on" : "switch"} />
          </button>
        ))}
        <label>
          <div className="between">
            <span>
              <Wallet />
              人均预算上限
            </span>
            <strong>{f.max ? "¥" + f.max : "不限"}</strong>
          </div>
          <input
            type="range"
            min="5"
            max="105"
            step="5"
            value={f.max || 105}
            style={
              { "--fill": (f.max || 105) - 5 + "%" } as React.CSSProperties
            }
            onChange={(e) =>
              patch({ max: +e.target.value === 105 ? 0 : +e.target.value })
            }
          />
        </label>
      </div>
      <Avoid compact />
      <div className="only-mobile muted text-center">共 {total} 道符合条件</div>
    </div>
  );
}
const games = ["大转盘", "老虎机", "滑卡盲选", "美食 PK"];
export default function Decide({
  stamp,
  fridge,
  exitFridge,
  clearance,
}: {
  stamp: string;
  fridge?: { ids: string[]; missing: boolean; urgent?: boolean };
  clearance: (ids: string[]) => void;
  exitFridge: () => void;
}) {
  const { data, sound, add, view, eat, toast, edit } = useApp();
  const [f, setF] = useState(initial),
    [skip, exclude] = useState<string[]>([]),
    [game, mode] = useState(0),
    [hit, win] = useState<Dish>(),
    [open, show] = useState(false),
    [again, retry] = useState(0),
    [count, reroll] = useState(0),
    [busy, spin] = useState(false),
    [board, lock] = useState<(Dish | string)[]>();
  const urgent = useMemo(() => {
    const all = filter(data, initial);
    const ids = new Set<string>();
    const stock = data.pantryItems
      .filter((i) => remaining(i) <= 2)
      .sort((a, b) => a.expiresAt - b.expiresAt)
      .filter((item) => {
        const names = foodNames(item.name);
        const matching = all.filter((d) =>
          d.ingredients.some((i) => names.includes(i.name)),
        );
        matching.forEach((d) => ids.add(d.id));
        return matching.length > 0;
      });
    return {
      ids: [...ids],
      names: stock.map((x) => x.name),
      expired: stock.some((i) => remaining(i) < 0),
    };
  }, [data.pantryItems, data.prefs.avoid, data.dishes, stamp]);
  useEffect(() => {
    if (fridge?.urgent) retry((x) => x + 1);
  }, [fridge]);
  const filtered = useMemo(
    () =>
      filter(data, f).filter(
        (d) => !skip.includes(d.id) && (!fridge || fridge.ids.includes(d.id)),
      ),
    [
      f,
      skip,
      fridge,
      data.prefs.avoid,
      data.prefs.customTags,
      data.history,
      data.collections,
      data.dishes,
      stamp,
    ],
  );
  const selected = useMemo(
    () =>
      board?.flatMap((entry) => {
        const d =
          typeof entry === "string"
            ? data.dishes.find((x) => x.id === entry)
            : entry;
        return d &&
          !d.blacklisted &&
          !matchAvoid(d, data.prefs.avoid) &&
          !skip.includes(d.id)
          ? [d]
          : [];
      }),
    [board, data.dishes, data.prefs.avoid, skip],
  );
  const manual = game === 0 && !!selected;
  const pool = manual ? selected : filtered;
  const temporary = hit && !data.dishes.some((x) => x.id === hit.id);
  const change = (x: Filter) => {
    lock(undefined);
    if (x.collection !== f.collection) exitFridge();
    setF(x);
    exclude([]);
    reroll(0);
  };
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const row = scroller.current;
    const button = row?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (row && button) {
      const x =
        button.getBoundingClientRect().left - row.getBoundingClientRect().left;
      if (x < 0 || x + button.offsetWidth > row.clientWidth)
        row.scrollLeft += x - 10;
    }
  }, [f.collection, data.collections]);
  const switchGroup = (id: string) => {
    exitFridge();
    change({ ...f, collection: id === f.collection ? "" : id });
  };
  const selectGroup = (id: string) => {
    exitFridge();
    change({ ...initial, collection: id });
  };
  const picker = (
    <BoardPicker
      disabled={busy}
      current={selected}
      pool={filtered}
      select={selectGroup}
      apply={(ds) => {
        exitFridge();
        change(initial);
        lock(
          ds.map((d) => (data.dishes.some((x) => x.id === d.id) ? d.id : d)),
        );
      }}
    />
  );
  const result = (d: Dish) => {
    sound("win");
    win(d);
  };
  function playNext(omit: boolean) {
    if (omit && pool.length < 2) {
      toast("只剩这一道啦，试试重置筛选");
      return;
    }
    if (omit && hit) exclude([...skip, hit.id]);
    win(undefined);
    reroll(count + 1);
    retry(again + 1);
  }
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (hit && canvas.current) {
      const pop = confetti.create(canvas.current, { resize: true });
      pop({
        particleCount: 88,
        spread: 105,
        origin: { y: 0.42 },
        colors: ["#ff7435", "#ffce55", "#80c9a3", "#ff9877"],
        disableForReducedMotion: true,
      });
      return () => pop.reset();
    }
  }, [hit]);
  const filters = <Filters f={f} set={change} total={pool.length} />;
  return (
    <>
      <Fortune stamp={stamp} />
      <div className="dashboard">
        <section className="paper play">
          {!fridge?.urgent && urgent.ids.length > 0 && (
            <div className="expiry-banner between wrap">
              <span>
                🥬 冰箱里的 {urgent.names.slice(0, 3).join("、")}
                {urgent.names.length > 3 ? "等" : ""}
                {urgent.expired ? " 有已过期食材，请换新" : " 快到期啦"}
              </span>
              <button
                className="link"
                disabled={busy}
                onClick={() => {
                  mode(0);
                  change(initial);
                  clearance(urgent.ids);
                }}
              >
                一键清仓开转
              </button>
            </div>
          )}
          {fridge && (
            <div className="fridge-banner between wrap">
              <span>
                🧊 当前限定：冰箱
                {fridge.urgent
                  ? "清仓"
                  : fridge.missing
                    ? "差 1 样料"
                    : "可做菜"}
                （{pool.length} 道）
              </span>
              <button
                disabled={busy}
                className="link"
                onClick={() => {
                  exitFridge();
                  change(initial);
                }}
              >
                退出限定
              </button>
            </div>
          )}
          <div className="games">
            {games.map((g, i) => {
              const Icon = [FerrisWheel, Dices, Layers, Swords][i];
              return (
                <button
                  key={g}
                  disabled={busy}
                  className={game === i ? "on" : ""}
                  onClick={() => {
                    mode(i);
                    reroll(0);
                  }}
                >
                  <Icon />
                  {g}
                </button>
              );
            })}
          </div>
          <fieldset className="group-row" disabled={busy}>
            <div className="group-scroll" ref={scroller}>
              {[
                { id: "", name: "全部", emoji: "", dishIds: [] },
                ...data.collections,
              ].map((c) => (
                <button
                  key={c.id}
                  className={"chip " + (c.id === f.collection ? "active" : "")}
                  aria-pressed={c.id === f.collection}
                  onClick={() => switchGroup(c.id)}
                >
                  {c.emoji} {c.name}
                  {c.id && <small>{c.dishIds.length}</small>}
                </button>
              ))}
            </div>
            <Collections
              quick
              saved={selectGroup}
              clear={(id) => {
                if (f.collection === id) switchGroup("");
              }}
            />
          </fieldset>
          {manual && (
            <div className="fridge-banner between wrap">
              <span>✏️ 当前为自选盘面（{pool.length} 道）</span>
              <button
                className="link"
                disabled={busy}
                onClick={() => change(f)}
              >
                恢复自动抽盘
              </button>
            </div>
          )}
          <button
            className="only-mobile mobile-filter"
            disabled={busy}
            onClick={() => show(true)}
          >
            <SlidersHorizontal />
            <span>
              {data.collections.find((c) => c.id === f.collection)?.name ||
                f.cuisine ||
                f.kind}{" "}
              · {pool.length} 道
            </span>{" "}
            <b>场景筛选</b>
            <ChevronRight />
          </button>
          {skip.length > 0 && (
            <button
              className="link"
              disabled={busy}
              onClick={() => exclude([])}
            >
              本轮排除 {skip.length} 道 · 恢复
            </button>
          )}
          {!pool.length ? (
            <Empty>
              没有符合条件的美食 {game === 0 && picker}
              <button className="soft" onClick={() => change(initial)}>
                重置筛选
              </button>
            </Empty>
          ) : game === 0 ? (
            <Wheel
              pool={pool}
              again={again}
              busy={busy}
              spin={spin}
              onWin={result}
              manual={manual}
            >
              {picker}
            </Wheel>
          ) : game === 1 ? (
            <Slots pool={pool} />
          ) : game === 2 ? (
            <Cards pool={pool} onWin={result} />
          ) : (
            <Battle pool={pool} onWin={result} key={again} />
          )}
        </section>
        <fieldset className="paper desktop-filter" disabled={busy}>
          {filters}
        </fieldset>
      </div>
      {open && (
        <Modal title="挑挑今天的口味" close={() => show(false)}>
          {filters}
          <button className="primary w-full mt-3" onClick={() => show(false)}>
            查看 {pool.length} 道候选
          </button>
        </Modal>
      )}
      {hit && (
        <Modal
          cls="hit"
          title={game === 3 ? "今日冠军" : "今日命中"}
          close={() => {
            win(undefined);
            reroll(0);
          }}
        >
          <canvas ref={canvas} />
          <div className="result">
            <div className="scenic jackpot">
              <Photo d={hit} />
              <h1>{hit.name}</h1>
            </div>
            <div className="row">
              {temporary ? (
                <b>临时选项 · 未计价</b>
              ) : (
                <>
                  <Kind dish={hit} />
                  <span>约 ¥{hit.price} / 人</span>
                </>
              )}
              {home(hit) && (
                <span className="row">
                  <Clock3 size={15} />
                  {duration(hit)}
                </span>
              )}
            </div>
            {fridge?.urgent && urgent.expired && (
              <p>请核对日期，已过期食材请换新。</p>
            )}
            {count >= 3 && (
              <p>都转第 {count + 1} 次了，心里是不是已经有答案了？</p>
            )}
            {!home(hit) && !temporary && (
              <p>
                {hit.shop && hit.shop + " · "}
                {hit.note}
              </p>
            )}
            <button
              className="primary w-full"
              onClick={() => {
                eat([hit]);
                win(undefined);
                reroll(0);
              }}
            >
              <Check />
              就吃它了！
            </button>
            {temporary ? (
              <button
                className="soft w-full"
                onClick={() => {
                  win(undefined);
                  edit({ ...hit, id: "" });
                }}
              >
                存入美食库
              </button>
            ) : (
              <div className="row w-full">
                <button
                  className="soft flex-1"
                  onClick={() => {
                    add([hit]);
                    win(undefined);
                    reroll(0);
                  }}
                >
                  <Plus />
                  加入今日菜单
                </button>
                <button
                  className="soft flex-1"
                  onClick={() => {
                    win(undefined);
                    view(hit);
                  }}
                >
                  {home(hit) ? "查看做法" : "点单详情"}
                  <ChevronRight />
                </button>
              </div>
            )}
            {!temporary && (
              <div className="row wrap">
                {!home(hit) && <CopyOrder dish={hit} />}
                <Poster kind="hit" dishes={[hit]} />
              </div>
            )}
            {game === 0 && (
              <div className="between w-full">
                <button className="link muted" onClick={() => playNext(true)}>
                  今天不想吃，排除再转
                </button>
                <button className="link" onClick={() => playNext(false)}>
                  <RefreshCw />
                  再转一次
                </button>
              </div>
            )}
            {game === 3 && (
              <button className="link" onClick={() => playNext(false)}>
                再来一场
              </button>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
