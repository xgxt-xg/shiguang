import { Poster } from "./Poster";
import { shareText } from "./parser";
import { matchAvoid, removeDishes } from "./store";
import { NewTag } from "./Preferences";
import { Gallery, Photo } from "./Photos";
import { useState, useRef, useEffect } from "react";
import {
  Share2,
  Sun,
  Volume2,
  Copy,
  Trash2,
  Pencil,
  ChevronUp,
  ChevronDown,
  Plus,
  RotateCcw,
  Timer,
  Flame,
  ShoppingBasket,
  Star,
} from "lucide-react";
import {
  type Dish,
  type Ingredient,
  type CookingStep,
  categories,
  nutritionTypes,
  duration,
  cuisines,
  tags,
  toggle,
  home,
  fmt,
  portions,
  uid,
} from "./model";
import { inferNutrition, seed, colors, isRemix } from "./seed";
import { CopyOrder, Modal, Food, Kind, Fav, Tick, Picks, useApp } from "./ui";
import { Select, SelectButton, SelectTray, useDismiss } from "./Select";
import { useScreenLock } from "./useScreenLock";
import { Commands, Practice, CheckIn, compress } from "./Practice";
function ReadStep({
  index,
  text,
  command,
}: {
  index: number;
  text: string;
  command: (phrase: string, read: () => void) => void;
}) {
  const [auto, set] = useState(false);
  const speech = window.speechSynthesis;
  const supported =
    !!speech?.speak && typeof window.SpeechSynthesisUtterance === "function";
  function cancel() {
    try {
      speech?.cancel();
    } catch {
      /* Voice service unavailable. */
    }
  }
  function read() {
    cancel();
    try {
      const line = new SpeechSynthesisUtterance(text);
      const voices = (speech.getVoices?.() ?? []).filter((v) =>
        v.lang.toLowerCase().startsWith("zh"),
      );
      const voice = voices.find((v) => v.localService) ?? voices[0];
      line.lang = voice?.lang || "zh-CN";
      if (voice) line.voice = voice;
      speech.speak(line);
    } catch {
      set(false);
    }
  }
  useEffect(() => {
    if (!supported) return;
    if (auto) read();
    return cancel;
  }, [index, text, auto, supported]);
  return (
    <div className="between wrap speech-row">
      {supported && (
        <>
          <button className="soft" onClick={read}>
            <Volume2 />
            朗读这一步
          </button>
          <button aria-pressed={auto} onClick={() => set(!auto)}>
            自动朗读
            <i className={auto ? "switch on" : "switch"} />
          </button>
        </>
      )}
      <Commands act={(phrase) => command(phrase, read)} />
    </div>
  );
}
function Share({ d, count }: { d: Dish; count: number }) {
  const { toast } = useApp(),
    [manual, show] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  async function copy() {
    const text = shareText(d, count);
    try {
      await navigator.clipboard.writeText(text);
      toast("已复制，可直接粘贴分享");
    } catch {
      show(text);
    }
  }
  return (
    <>
      <button className="link" onClick={copy}>
        <Share2 />
        分享这道菜
      </button>
      {manual && (
        <Modal title="请手动复制分享文本" close={() => show("")}>
          <div className="stack">
            <textarea
              ref={box}
              readOnly
              rows={12}
              value={manual}
              onFocus={(e) => e.target.select()}
            />
            <button
              className="soft"
              onClick={() => {
                box.current?.focus();
                box.current?.select();
              }}
            >
              全选文本
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
function Materials({
  parts,
  n,
  drawer,
}: {
  parts: Ingredient[];
  n: number;
  drawer: React.RefObject<HTMLDetailsElement | null>;
}) {
  const [ready, set] = useState<number[]>([]);
  return (
    <details ref={drawer} className="materials">
      <summary>
        🧂 材料用量（{n}人份）
        <small>
          已备齐 {ready.length}/{parts.length}
        </small>
      </summary>
      <div className="material-list">
        {!parts.length && <p>这道菜还没有填写材料。</p>}
        {[false, true].map(
          (extra) =>
            parts.some((i) => i.extra === extra) && (
              <div key={+extra}>
                <h4>{extra ? "辅料与调味" : "主料"}</h4>
                <div className="ingredients">
                  {parts.map(
                    (i, j) =>
                      i.extra === extra && (
                        <button
                          key={j}
                          className="between"
                          aria-pressed={ready.includes(j)}
                          onClick={() => set(toggle(ready, j))}
                        >
                          <span className="row">
                            <Tick done={ready.includes(j)} />
                            {i.name}
                          </span>
                          <b>
                            {fmt(i.amount)} {i.unit}
                          </b>
                        </button>
                      ),
                  )}
                </div>
              </div>
            ),
        )}
      </div>
    </details>
  );
}
function Block({ dish, change }: { dish: Dish; change: () => void }) {
  return (
    <button className="soft" aria-pressed={!!dish.blacklisted} onClick={change}>
      {dish.blacklisted ? "移出黑名单" : "标记踩雷"}
    </button>
  );
}
export function Recipe({ dish: d }: { dish: Dish }) {
  const drawer = useRef<HTMLDetailsElement>(null),
    [review, showReview] = useState(false);
  const { close, edit, ask, update, add, buy, timer, data, toast } = useApp();
  const [n, count] = useState(d.serves),
    [chosen, check] = useState<number[]>([]),
    [idx, step] = useState(-1);
  const parts = portions(d, n),
    s = d.steps[idx];
  const lit = useScreenLock(!!s);
  const del = () =>
    ask(
      "从美食库删除「" + d.name + "」？过去的饮食记录会保留。",
      () => {
        if (update(removeDishes(data, [d.id]), "已删除")) close();
      },
      "删除",
    );
  function command(phrase: string, read: () => void) {
    if (!s) return;
    if (/^(下一步|下一条)$/.test(phrase)) {
      if (idx === d.steps.length - 1) return toast("已经是最后一步");
      step(idx + 1);
      toast("第 " + (idx + 2) + " 步");
    } else if (phrase === "上一步") {
      if (!idx) return toast("已经是第一步");
      step(idx - 1);
      toast("第 " + idx + " 步");
    } else if (/^(重读|再念一遍|朗读)$/.test(phrase)) {
      read();
      toast("重读当前步骤");
    } else if (/^(开始)?计时$/.test(phrase)) {
      if (s.minutes > 0) timer(d.name + " 第" + (idx + 1) + "步", s.minutes);
      else toast("这一步未设置时长");
    } else if (/^(看)?材料$/.test(phrase) && drawer.current) {
      drawer.current.open = !drawer.current.open;
      toast(drawer.current.open ? "已展开材料" : "已收起材料");
    }
  }
  if (review) return <CheckIn dish={d} close={() => showReview(false)} />;
  if (s)
    return (
      <Modal
        title={d.name + " · 烹饪中"}
        close={() => step(-1)}
        wide
        key="cooking"
        cls="cooking"
      >
        <div className="between">
          <button className="link" onClick={() => step(-1)}>
            返回菜谱
          </button>
          {lit && (
            <small className="row">
              <Sun size={15} />
              屏幕常亮中
            </small>
          )}
          <b>
            第 {idx + 1} / {d.steps.length} 步
          </b>
        </div>
        <progress value={idx + 1} max={d.steps.length} />
        <ReadStep index={idx} text={s.text} command={command} />
        <Materials parts={parts} n={n} drawer={drawer} />
        <div className="cook-step">
          <Food d={d} size={82} />
          <h2>{s.text}</h2>
          {s.minutes > 0 && (
            <button
              className="primary"
              onClick={() =>
                timer(d.name + " 第" + (idx + 1) + "步", s.minutes)
              }
            >
              <Timer />
              开始计时 · {s.minutes} 分钟
            </button>
          )}
        </div>
        <div className="between">
          <button
            className="soft"
            disabled={!idx}
            onClick={() => step(idx - 1)}
          >
            上一步
          </button>
          <button
            className="primary"
            onClick={() => {
              if (idx === d.steps.length - 1) {
                step(-1);
                showReview(true);
              } else step(idx + 1);
            }}
          >
            {idx === d.steps.length - 1 ? "完成做菜" : "下一步"}
          </button>
        </div>
      </Modal>
    );
  return (
    <Modal title={home(d) ? "菜谱详情" : "点单详情"} wide close={close}>
      <div className="stack">
        <div className="dish-hero scenic">
          <Photo d={d} />
          <div>
            <h2>{d.name}</h2>
            <Kind dish={d} /> {d.cuisine} · {d.nutrition}{" "}
            {d.modified && <b>我的私房版</b>}
            <h3 className="my-2">
              ¥{d.price} / 人 ·{" "}
              {home(d)
                ? duration(d) + " · " + d.difficulty
                : "★".repeat(Math.min(5, d.rating))}
            </h3>
            {d.tags.join(" · ")}
          </div>
          <Fav dish={d} />
        </div>
        {matchAvoid(d, data.prefs.avoid) && (
          <p className="tip">含忌口 · 请核实食材和配料</p>
        )}
        <Practice dish={d} />
        <div className="between wrap share-actions">
          <Share d={d} count={n} />
          <Poster kind="recipe" dishes={[d]} counts={[n]} />
        </div>
        {home(d) ? (
          <>
            <div className="between wrap">
              <h3>食材用量</h3>
              <Picks
                options={["1人份", "2人份", "3人份", "4人份"]}
                value={n + "人份"}
                set={(x) => count(parseInt(x))}
              />
            </div>
            {!parts.length ? (
              <button className="tip" onClick={() => edit(d)}>
                还没记下材料，点击补充
              </button>
            ) : (
              <>
                <p>勾选家里缺的食材，按当前份量加入清单。</p>
                {[false, true].map((extra) => (
                  <div key={+extra}>
                    <h4>{extra ? "辅料与调味" : "主料"}</h4>
                    <div className="ingredients">
                      {parts.map(
                        (i, j) =>
                          i.extra === extra && (
                            <button
                              className="between"
                              key={j}
                              aria-pressed={chosen.includes(j)}
                              onClick={() => check(toggle(chosen, j))}
                            >
                              <span className="row">
                                <Tick done={chosen.includes(j)} />
                                {i.name}
                              </span>
                              <b>
                                {fmt(i.amount)} {i.unit}
                              </b>
                            </button>
                          ),
                      )}
                    </div>
                  </div>
                ))}
                <button
                  className="soft"
                  disabled={!chosen.length}
                  onClick={() => {
                    buy([{ dish: d, parts: chosen.map((i) => parts[i]) }]);
                    check([]);
                  }}
                >
                  <ShoppingBasket />
                  加入买菜清单（{chosen.length}）
                </button>
              </>
            )}
            <div className="between wrap">
              <h3>{d.modified ? "私房" : "推荐"}做法</h3>
              <button className="link" onClick={() => edit(d)}>
                <Pencil />
                改造成我的做法
              </button>
            </div>
            {!d.steps.length && (
              <button className="tip" onClick={() => edit(d)}>
                还没记下做法，点击补充
              </button>
            )}
            {d.steps.map((s, i) => (
              <div key={i} className="step">
                <b>{i + 1}</b>
                <span>{s.text}</span>
                <small>{s.minutes ? s.minutes + " 分钟" : "待补充"}</small>
              </div>
            ))}
          </>
        ) : (
          <>
            <div className="between wrap">
              <h3>常点店铺</h3>
              <CopyOrder dish={d} />
            </div>
            <Block
              dish={d}
              change={() =>
                update(
                  {
                    dishes: data.dishes.map((x) =>
                      x.id === d.id ? { ...x, blacklisted: !x.blacklisted } : x,
                    ),
                  },
                  d.blacklisted
                    ? "已移出黑名单"
                    : "已避雷，随机推荐将跳过这道菜",
                )
              }
            />
            <p>{d.shop || "还没记下常去的店铺"}</p>
            <button className="soft" onClick={() => edit(d)}>
              <Pencil />
              编辑点单信息
            </button>
          </>
        )}
        <div className="tip">
          <b>{home(d) ? "私房小贴士" : "点单备注"}</b>
          <div>{d.note || "暂时没有笔记"}</div>
        </div>
        <div className="between">
          <button
            className="link"
            onClick={() =>
              edit({
                ...d,
                id: "",
                name: d.name + "（副本）",
                modified: false,
                favorite: false,
                logs: [],
                blacklisted: false,
              })
            }
          >
            <Copy />
            复制为新菜
          </button>
          <button className="link muted" onClick={del}>
            <Trash2 />
            删除菜品
          </button>
        </div>
        <div className="sticky-actions">
          <button
            className="soft flex-1"
            onClick={() => add([d], home(d) ? n : 1)}
          >
            加入今日菜单
          </button>
          {home(d) && (
            <button
              className="primary flex-1"
              disabled={!d.steps.length}
              onClick={() => step(0)}
            >
              <Flame />
              开始做菜
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
const move = <T,>(items: T[], idx: number, offset: number) => {
  const arr = items.slice();
  arr.splice(idx + offset, 0, ...arr.splice(idx, 1));
  return arr;
};
export function Editor({ dish, exit }: { dish: Dish; exit: () => void }) {
  const { data, ask, update, toast, close, view } = useApp();
  const original = seed.find((x) => x.id === dish.id);
  const [d, set] = useState(dish),
    [loading, busy] = useState(false),
    [openField, setOpenField] = useState<
      "" | "category" | "weight" | "serves" | "difficulty"
    >("");
  const form = useRef<HTMLDivElement>(null);
  const metaRow = useRef<HTMLDivElement>(null);
  const cookRow = useRef<HTMLDivElement>(null);
  useDismiss(openField === "category" || openField === "weight", metaRow, () =>
    setOpenField(""),
  );
  useDismiss(
    openField === "serves" || openField === "difficulty",
    cookRow,
    () => setOpenField(""),
  );
  const catOpts = categories.map((x) => ({ value: x, label: x }));
  const weightOpts = [
    { value: 0.5 as Dish["weight"], label: "偶尔 0.5×" },
    { value: 1 as Dish["weight"], label: "普通" },
    { value: 2 as Dish["weight"], label: "超想吃 2×" },
  ];
  const nutritionOpts = nutritionTypes.map((n) => ({ value: n, label: n }));
  const cuisineOpts = cuisines.map((c) => ({ value: c, label: c }));
  const servesOpts = [1, 2, 3, 4].map((x) => ({ value: x, label: x + " 人" }));
  const diffOpts: { value: Dish["difficulty"]; label: string }[] = [
    { value: "简单", label: "简单" },
    { value: "进阶", label: "进阶" },
    { value: "挑战", label: "挑战" },
  ];
  const change = (v: Partial<Dish>) => set((prev) => ({ ...prev, ...v }));
  const changePart = (i: number, p: Partial<Ingredient>) =>
    change({
      ingredients: d.ingredients.map((v, j) => (i === j ? { ...v, ...p } : v)),
    });
  const changeStep = (i: number, p: Partial<CookingStep>) =>
    change({ steps: d.steps.map((v, j) => (i === j ? { ...v, ...p } : v)) });
  const focus = (s: string) =>
    requestAnimationFrame(() =>
      Array.from(form.current?.querySelectorAll<HTMLInputElement>(s) || [])
        .at(-1)
        ?.focus(),
    );
  const newPart = (extra: boolean) => {
    change({
      ingredients: [
        ...d.ingredients,
        { name: "", amount: 1, unit: "克", extra },
      ],
    });
    focus(".part-" + Number(extra));
  };
  const newStep = () => {
    change({ steps: [...d.steps, { text: "", minutes: 1 }] });
    focus(".step-text");
  };
  async function upload(file?: File) {
    if (!file) return;
    busy(true);
    try {
      change({ image: await compress(file, 800) });
    } catch {
      toast("图片读取失败，请换一张照片");
    } finally {
      busy(false);
    }
  }
  const save = (reset = false) => {
    const final: Dish =
      reset && original
        ? {
            ...original,
            logs: d.logs,
            favorite: d.favorite,
            blacklisted: !home(original) && !!d.blacklisted,
          }
        : {
            ...d,
            id: d.id || uid(),
            name: d.name.trim(),
            emoji: d.emoji.trim() || "🍲",
            modified: false,
            blacklisted: !home(d) && !!d.blacklisted,
            ingredients: home(d)
              ? d.ingredients
                  .filter((i) => i.name.trim())
                  .map((i) => ({
                    ...i,
                    name: i.name.trim(),
                    unit: i.unit.trim(),
                  }))
              : [],
            steps: home(d) ? d.steps.filter((s) => s.text.trim()) : [],
          };
    final.nutrition ??= inferNutrition(final);
    final.modified = isRemix(final, original);
    if (!final.name || !Number.isFinite(final.price) || final.price < 0)
      return toast("请填写菜名和有效的人均价格");
    if (
      home(final) &&
      (!Number.isFinite(final.minutes) ||
        final.minutes < 0 ||
        final.ingredients.some((i) => !(i.amount > 0) || !i.unit) ||
        final.steps.some((s) => !s.text.trim() || !(s.minutes >= 0)))
    )
      return toast("请检查食材用量、单位和时长。时长可填 0");
    const dishes = d.id
      ? data.dishes.map((x) => (x.id === d.id ? final : x))
      : [final, ...data.dishes];
    if (
      update(
        {
          dishes,
          remixed: final.modified
            ? [...new Set([...data.remixed, d.id])]
            : data.remixed,
        },
        reset ? "已恢复系统推荐做法" : "菜品已保存",
      )
    ) {
      close();
      view(final);
    }
  };
  return (
    <Modal title={d.id ? "编辑菜品" : "新增菜品"} wide close={exit}>
      <div ref={form} className="stack editor">
        {original && (
          <button
            className="link"
            onClick={() =>
              ask(
                "用原版替换这道菜的自定义内容？收藏状态会保留。",
                () => save(true),
                "恢复推荐",
              )
            }
          >
            <RotateCcw />
            恢复系统推荐做法
          </button>
        )}
        <Picks
          options={["自己做菜", "外卖·外出"] as const}
          value={d.kind}
          set={(kind) => change({ kind })}
        />
        <div className="row">
          <label className="flex-1">
            菜品名称
            <input
              value={d.name}
              placeholder="给好吃的起个名"
              maxLength={32}
              onChange={(e) => change({ name: e.target.value })}
            />
          </label>
          <label className="w-20">
            图标
            <input
              value={d.emoji}
              onChange={(e) => change({ emoji: e.target.value })}
              maxLength={10}
            />
          </label>
        </div>
        <div className="row wrap">
          <div className="icon" style={{ background: d.color }}>
            <Food d={d} />
          </div>
          {colors.map((color) => (
            <button
              key={color}
              aria-label={"主题色 " + color}
              className={"swatch " + (d.color === color ? "selected" : "")}
              style={{ background: color }}
              onClick={() => change({ color })}
            />
          ))}
          <label
            className={
              "swatch swatch-custom" +
              (!colors.includes(d.color) ? " selected" : "")
            }
            style={{ background: d.color }}
            title="自定义颜色"
          >
            <input
              type="color"
              aria-label="自定义颜色"
              value={d.color}
              onChange={(e) => change({ color: e.target.value })}
            />
          </label>
          <label className="link">
            上传本地照片
            <input
              hidden
              type="file"
              accept="image/*"
              onChange={(e) => upload(e.target.files?.[0])}
            />
          </label>
          {d.image && (
            <button className="link" onClick={() => change({ image: "" })}>
              移除
            </button>
          )}
        </div>
        <Gallery d={d} pick={(cover) => change({ image: "", cover })} />
        <div ref={metaRow} className="stack">
          <div className="fields">
            <div className="field">
              <span className="field-label">菜品分类</span>
              <SelectButton
                label="菜品分类"
                value={d.category}
                options={catOpts}
                open={openField === "category"}
                onToggle={() =>
                  setOpenField((cur) => (cur === "category" ? "" : "category"))
                }
              />
            </div>
            <label>
              人均价（元）
              <input
                type="number"
                min="0"
                value={d.price || ""}
                placeholder="0"
                onChange={(e) => change({ price: +e.target.value })}
              />
            </label>
            <div className="field">
              <span className="field-label">心动权重</span>
              <SelectButton
                label="心动权重"
                value={d.weight}
                options={weightOpts}
                open={openField === "weight"}
                onToggle={() =>
                  setOpenField((cur) => (cur === "weight" ? "" : "weight"))
                }
              />
            </div>
          </div>
          {openField === "category" && (
            <SelectTray
              label="菜品分类"
              value={d.category}
              options={catOpts}
              onChange={(category) => change({ category })}
              onClose={() => setOpenField("")}
            />
          )}
          {openField === "weight" && (
            <SelectTray
              label="心动权重"
              value={d.weight}
              options={weightOpts}
              onChange={(weight) => change({ weight })}
              onClose={() => setOpenField("")}
            />
          )}
        </div>
        <div className="field">
          <span className="field-label">营养倾向</span>
          <Select
            label="营养倾向"
            value={d.nutrition ?? inferNutrition(d)}
            options={nutritionOpts}
            onChange={(nutrition) => change({ nutrition })}
          />
        </div>
        <div className="field">
          <span className="field-label">菜系</span>
          <Select
            label="菜系"
            value={d.cuisine}
            options={cuisineOpts}
            onChange={(cuisine) => change({ cuisine })}
          />
        </div>
        <div className="chips">
          {[...tags.flat(), ...data.prefs.customTags].map((x) => (
            <button
              key={x}
              className={"chip " + (d.tags.includes(x) ? "active" : "")}
              onClick={() => change({ tags: toggle(d.tags, x) })}
            >
              {x}
            </button>
          ))}
        </div>
        <NewTag
          select={(t) => change({ tags: [...new Set([...d.tags, t])] })}
        />
        {home(d) ? (
          <>
            <div ref={cookRow} className="stack">
              <div className="fields">
                <div className="field">
                  <span className="field-label">默认人数</span>
                  <SelectButton
                    label="默认人数"
                    value={d.serves}
                    options={servesOpts}
                    open={openField === "serves"}
                    onToggle={() =>
                      setOpenField((cur) => (cur === "serves" ? "" : "serves"))
                    }
                  />
                </div>
                <label>
                  耗时（分）
                  <input
                    type="number"
                    min="0"
                    placeholder="待补充"
                    value={d.minutes || ""}
                    onChange={(e) => change({ minutes: +e.target.value })}
                  />
                </label>
                <div className="field">
                  <span className="field-label">难度</span>
                  <SelectButton
                    label="难度"
                    value={d.difficulty}
                    options={diffOpts}
                    open={openField === "difficulty"}
                    onToggle={() =>
                      setOpenField((cur) =>
                        cur === "difficulty" ? "" : "difficulty",
                      )
                    }
                  />
                </div>
              </div>
              {openField === "serves" && (
                <SelectTray
                  label="默认人数"
                  value={d.serves}
                  options={servesOpts}
                  onChange={(serves) => change({ serves })}
                  onClose={() => setOpenField("")}
                />
              )}
              {openField === "difficulty" && (
                <SelectTray
                  label="难度"
                  value={d.difficulty}
                  options={diffOpts}
                  onChange={(difficulty) => change({ difficulty })}
                  onClose={() => setOpenField("")}
                />
              )}
            </div>
            {[false, true].map((extra) => (
              <div key={+extra}>
                <div className="between">
                  <h3>{extra ? "辅料与调味" : "主料"}</h3>
                  <button className="link" onClick={() => newPart(extra)}>
                    <Plus />
                    添加{extra ? "辅料" : "主料"}
                  </button>
                </div>
                {d.ingredients.map(
                  (v, i) =>
                    v.extra === extra && (
                      <div
                        className="part-row"
                        key={i}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                            e.preventDefault();
                            newPart(extra);
                          }
                        }}
                      >
                        <input
                          className={"part-" + Number(extra)}
                          aria-label={"食材" + i}
                          value={v.name}
                          placeholder="食材"
                          onChange={(e) =>
                            changePart(i, { name: e.target.value })
                          }
                        />
                        <input
                          type="number"
                          step="any"
                          min=".01"
                          aria-label={"用量" + i}
                          value={v.amount || ""}
                          onChange={(e) =>
                            changePart(i, { amount: +e.target.value })
                          }
                        />
                        <input
                          aria-label={"单位" + i}
                          placeholder="单位"
                          value={v.unit}
                          onChange={(e) =>
                            changePart(i, { unit: e.target.value })
                          }
                        />
                        <button
                          className="icon"
                          aria-label="删除材料"
                          onClick={() =>
                            change({
                              ingredients: d.ingredients.filter(
                                (_, j) => j !== i,
                              ),
                            })
                          }
                        >
                          <Trash2 />
                        </button>
                      </div>
                    ),
                )}
              </div>
            ))}
            <div className="between">
              <h3>烹饪步骤</h3>
              <button className="link" onClick={newStep}>
                <Plus />
                添加步骤
              </button>
            </div>
            {d.steps.map((s, i) => (
              <div key={i}>
                <div className="between">
                  <b>第 {i + 1} 步</b>
                  <div className="row">
                    <input
                      type="number"
                      aria-label={"步骤分钟" + i}
                      className="short"
                      value={s.minutes || ""}
                      min="0"
                      placeholder="0"
                      step="any"
                      onChange={(e) =>
                        changeStep(i, { minutes: +e.target.value })
                      }
                    />
                    分钟
                    {[-1, 1].map((n) => (
                      <button
                        key={n}
                        aria-label={n === 1 ? "下移" : "上移"}
                        disabled={!d.steps[i + n]}
                        onClick={() => change({ steps: move(d.steps, i, n) })}
                      >
                        {n === 1 ? <ChevronDown /> : <ChevronUp />}
                      </button>
                    ))}
                    <button
                      aria-label="删除步骤"
                      onClick={() =>
                        change({ steps: d.steps.filter((_, j) => j !== i) })
                      }
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
                <textarea
                  className="step-text"
                  value={s.text}
                  onKeyDown={(e) => {
                    if (
                      e.key === "Enter" &&
                      !e.nativeEvent.isComposing &&
                      !e.shiftKey
                    ) {
                      e.preventDefault();
                      newStep();
                    }
                  }}
                  onChange={(e) => changeStep(i, { text: e.target.value })}
                />
              </div>
            ))}
          </>
        ) : (
          <>
            <Block
              dish={d}
              change={() => change({ blacklisted: !d.blacklisted })}
            />
            <label>
              常点店铺 / 品牌
              <input
                value={d.shop}
                onChange={(e) => change({ shop: e.target.value })}
              />
            </label>
            <div className="row">
              个人评分
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  aria-label={n + "星"}
                  onClick={() => change({ rating: n })}
                >
                  <Star
                    color="#f59731"
                    fill={n <= d.rating ? "#ffbf4b" : "none"}
                  />
                </button>
              ))}
            </div>
          </>
        )}
        <label>
          {home(d) ? "私房小贴士 / 避坑笔记" : "推荐搭配 / 忌口备注"}
          <textarea
            value={d.note}
            onChange={(e) => change({ note: e.target.value })}
          />
        </label>
        <div className="sticky-actions">
          <button className="soft" onClick={exit}>
            取消
          </button>
          <button
            className="primary flex-1"
            disabled={loading}
            onClick={() => save()}
          >
            保存菜品
          </button>
        </div>
      </div>
    </Modal>
  );
}
