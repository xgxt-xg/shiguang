import { Paged } from "./Paged";
import { Batch } from "./Batch";
import { ListChecks } from "lucide-react";
import { useRef, useState } from "react";
import {
  Plus,
  Search,
  Refrigerator,
  BookHeart,
  ShoppingBasket,
} from "lucide-react";
import {
  type Dish,
  home,
  toggle,
  duration,
  cuisines,
  nutritionTypes,
  categories,
  tags,
} from "./model";
import { useApp, Fav, Tick, Kind, Picks, Empty } from "./ui";
import { SelectButton, SelectTray, useDismiss } from "./Select";
import { Photo } from "./Photos";
import { Collections } from "./Collections";
import { Assistant } from "./Assistant";
import { Inventory, foodNames } from "./Pantry";
import { stockNames, remaining, matchAvoid } from "./store";
import { blank } from "./seed";
const common = [
  "鸡蛋",
  "番茄",
  "土豆",
  "鸡胸肉",
  "五花肉",
  "牛肉",
  "豆腐",
  "青菜",
  "葱姜蒜",
  "面条",
  "米饭",
  "西兰花",
  "黄瓜",
  "排骨",
  "胡萝卜",
  "鸡中翅",
  "金针菇",
  "包菜",
  "肥牛",
  "山药",
  "虾仁",
  "莲藕",
];

export default function Library({
  spin,
}: {
  spin: (ids: string[], missing: boolean) => void;
}) {
  const { data, update, view, edit, add } = useApp();
  const [page, set] = useState("全部美食"),
    [batch, select] = useState<string[]>(),
    [hideBlack, black] = useState(false),
    [hide, hideAvoid] = useState(false),
    [q, search] = useState(""),
    [kind, type] = useState("全部"),
    [cat, category] = useState(""),
    [nutrition, nourish] = useState(""),
    [cuisine, flavor] = useState(""),
    [group, groupBy] = useState(""),
    [sel, tag] = useState(""),
    [sort, order] = useState("常吃次数"),
    [input, write] = useState(""),
    [openKey, setOpenKey] = useState("");
  const barBox = useRef<HTMLDivElement>(null);
  useDismiss(!!openKey, barBox, () => setOpenKey(""));
  const toggleFilter = (k: string) => setOpenKey((cur) => (cur === k ? "" : k));
  const kindOpts = ["全部", "自己做菜", "外卖·外出"].map((x) => ({
    value: x,
    label: x,
  }));
  const cuisineOpts = [
    { value: "", label: "全部菜系" },
    ...cuisines.map((x) => ({ value: x, label: x })),
  ];
  const nutritionOpts = [
    { value: "", label: "全部营养倾向" },
    ...nutritionTypes.map((x) => ({ value: x, label: x })),
  ];
  const groupOpts = [
    { value: "", label: "全部分组" },
    ...data.collections.map((c) => ({ value: c.id, label: c.name })),
  ];
  const catOpts = [
    { value: "", label: "全部分类" },
    ...categories.map((x) => ({ value: x, label: x })),
  ];
  const tagOpts = [
    { value: "", label: "全部标签" },
    ...[...tags.flat(), ...data.prefs.customTags].map((x) => ({
      value: x,
      label: x,
    })),
  ];
  const sortOpts = ["常吃次数", "耗时最短", "收藏优先"].map((x) => ({
    value: x,
    label: x,
  }));
  const fridge = page === "冰箱找菜",
    pantry = data.prefs.pantry;
  const counts = new Map<string, number>();
  data.history.forEach((h) =>
    h.items.forEach((i) => counts.set(i.id, (counts.get(i.id) || 0) + 1)),
  );
  const available = new Set(
    data.pantryItems
      .filter((i) => remaining(i) >= 0)
      .flatMap((i) => foodNames(i.name)),
  );
  const setPantry = (xs: string[]) => update(stockNames(data, xs));
  const blocked = new Set(
    data.dishes.filter((d) => matchAvoid(d, data.prefs.avoid)).map((d) => d.id),
  );
  const list = data.dishes
    .filter(
      (d) =>
        (!hideBlack || !d.blacklisted) &&
        (!hide || !blocked.has(d.id)) &&
        (fridge
          ? home(d) && d.ingredients.some((i) => !i.extra)
          : kind === "全部" || d.kind === kind) &&
        (!group ||
          data.collections.some(
            (c) => c.id === group && c.dishIds.includes(d.id),
          )) &&
        (!nutrition || d.nutrition === nutrition) &&
        (!cuisine || cuisine === d.cuisine) &&
        (!cat || cat === d.category) &&
        (!sel || d.tags.includes(sel)) &&
        [
          d.name,
          d.cuisine,
          d.note,
          ...d.tags,
          d.shop,
          ...d.ingredients.map((x) => x.name),
        ].some((x) => x.toLowerCase().includes(q.trim().toLowerCase())),
    )
    .map((d) => {
      const core = d.ingredients.filter((i) => !i.extra),
        miss = core.filter((i) => !available.has(i.name)).map((i) => i.name),
        score = core.length ? 1 - miss.length / core.length : 0;
      return { d, miss, score };
    });
  const eligible =
    fridge && available.size
      ? list.filter((x) => !blocked.has(x.d.id) && !x.d.blacklisted)
      : [];
  const missing = !eligible.some((x) => !x.miss.length);
  const pool = eligible
    .filter((x) => x.miss.length === Number(missing))
    .map((x) => x.d.id);
  const metric = (d: Dish) =>
    sort === "收藏优先"
      ? +d.favorite
      : sort === "耗时最短"
        ? home(d)
          ? -(d.minutes || Infinity)
          : -Infinity
        : counts.get(d.id) || 0;
  list.sort(
    (a, b) =>
      (fridge
        ? +(b.miss.length === 0) - +(a.miss.length === 0) ||
          +(b.miss.length <= 2) - +(a.miss.length <= 2) ||
          b.score - a.score
        : 0) || metric(b.d) - metric(a.d),
  );
  return (
    <>
      <div className="paper pad stack">
        <div className="between library-head">
          <Picks
            options={["全部美食", "冰箱找菜"]}
            labels={[
              <>
                <BookHeart />
                美食库
              </>,
              <>
                <Refrigerator />
                冰箱找菜
              </>,
            ]}
            value={page}
            set={(x) => {
              set(x);
              type("全部");
              category("");
              flavor("");
              nourish("");
              groupBy("");
              tag("");
              search("");
            }}
          />
          <div className="row tools">
            <button
              className="soft"
              aria-pressed={!!batch}
              onClick={() => select(batch ? undefined : [])}
            >
              <ListChecks />
              批量管理
            </button>
            <Collections clear={() => groupBy("")} />
            <Assistant />
            <button className="primary" onClick={() => edit(blank())}>
              <Plus />
              新增菜品
            </button>
          </div>
        </div>
        {fridge && (
          <>
            <div className="between">
              <h3>冰箱里有什么？</h3>
              <button className="link" onClick={() => setPantry([])}>
                清空食材
              </button>
            </div>
            <div className="chips">
              {[...new Set([...common, ...pantry])].map((x) => (
                <button
                  key={x}
                  className={"chip " + (pantry.includes(x) ? "active" : "")}
                  onClick={() => setPantry(toggle(pantry, x))}
                >
                  {x}
                </button>
              ))}
            </div>
            <form
              className="row"
              onSubmit={(e) => {
                e.preventDefault();
                if (input.trim())
                  setPantry([...new Set([...pantry, input.trim()])]);
                write("");
              }}
            >
              <input
                placeholder="输入其他食材"
                value={input}
                onChange={(e) => write(e.target.value)}
              />
              <button className="soft">放入冰箱</button>
            </form>
            <Inventory />
            <p>
              按主料匹配，调料另看菜谱。牛肉等大类包含相近食材，请核对具体部位。
            </p>
          </>
        )}
        <div ref={barBox} className="search-bar">
          <label className="search">
            <Search />
            <input
              placeholder="搜菜名、食材、菜系、店铺"
              title="搜索菜名、食材、店铺、菜系、标签或备注"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          {!fridge && (
            <SelectButton
              label="类型"
              value={kind}
              options={kindOpts}
              open={openKey === "kind"}
              active={kind !== "全部"}
              onToggle={() => toggleFilter("kind")}
            />
          )}
          <SelectButton
            label="菜系"
            value={cuisine}
            options={cuisineOpts}
            open={openKey === "cuisine"}
            active={!!cuisine}
            onToggle={() => toggleFilter("cuisine")}
          />
          <SelectButton
            label="营养倾向"
            value={nutrition}
            options={nutritionOpts}
            open={openKey === "nutrition"}
            active={!!nutrition}
            onToggle={() => toggleFilter("nutrition")}
          />
          <SelectButton
            label="分组"
            value={group}
            options={groupOpts}
            open={openKey === "group"}
            active={!!group}
            onToggle={() => toggleFilter("group")}
          />
          <SelectButton
            label="分类"
            value={cat}
            options={catOpts}
            open={openKey === "cat"}
            active={!!cat}
            onToggle={() => toggleFilter("cat")}
          />
          <SelectButton
            label="场景"
            value={sel}
            options={tagOpts}
            open={openKey === "sel"}
            active={!!sel}
            onToggle={() => toggleFilter("sel")}
          />
          <SelectButton
            label="排序"
            value={sort}
            options={sortOpts}
            open={openKey === "sort"}
            active={sort !== "常吃次数"}
            onToggle={() => toggleFilter("sort")}
          />
          {openKey === "kind" && !fridge && (
            <SelectTray
              label="类型"
              value={kind}
              options={kindOpts}
              onChange={type}
              onClose={() => setOpenKey("")}
            />
          )}
          {openKey === "cuisine" && (
            <SelectTray
              label="菜系"
              value={cuisine}
              options={cuisineOpts}
              onChange={flavor}
              onClose={() => setOpenKey("")}
            />
          )}
          {openKey === "nutrition" && (
            <SelectTray
              label="营养倾向"
              value={nutrition}
              options={nutritionOpts}
              onChange={nourish}
              onClose={() => setOpenKey("")}
            />
          )}
          {openKey === "group" && (
            <SelectTray
              label="分组"
              value={group}
              options={groupOpts}
              onChange={groupBy}
              onClose={() => setOpenKey("")}
            />
          )}
          {openKey === "cat" && (
            <SelectTray
              label="分类"
              value={cat}
              options={catOpts}
              onChange={category}
              onClose={() => setOpenKey("")}
            />
          )}
          {openKey === "sel" && (
            <SelectTray
              label="场景"
              value={sel}
              options={tagOpts}
              onChange={tag}
              onClose={() => setOpenKey("")}
            />
          )}
          {openKey === "sort" && (
            <SelectTray
              label="排序"
              value={sort}
              options={sortOpts}
              onChange={order}
              onClose={() => setOpenKey("")}
            />
          )}
        </div>
        {(!!data.prefs.avoid.length ||
          data.dishes.some((d) => d.blacklisted)) && (
          <div className="row wrap">
            {data.dishes.some((d) => d.blacklisted) && (
              <button
                className="between avoid-toggle"
                aria-pressed={hideBlack}
                onClick={() => black(!hideBlack)}
              >
                隐藏已避雷
                <i className={hideBlack ? "switch on" : "switch"} />
              </button>
            )}
            {!!data.prefs.avoid.length && (
              <button
                className="between avoid-toggle"
                aria-pressed={hide}
                onClick={() => hideAvoid(!hide)}
              >
                隐藏含忌口菜品
                <i className={hide ? "switch on" : "switch"} />
              </button>
            )}
          </div>
        )}
        {!!pool.length && !batch && (
          <button className="primary" onClick={() => spin(pool, missing)}>
            🎡 用这 {pool.length} 道{missing ? "差 1 样料" : "能做"}的菜开转
          </button>
        )}
      </div>
      {batch && (
        <Batch ids={batch} select={select} shown={list.map((x) => x.d.id)} />
      )}
      <small className="muted library-count">
        共 {list.length} 道美食{batch && " · 全选包含尚未加载的结果"}
      </small>
      <div className="library">
        <Paged
          items={list}
          key={JSON.stringify([
            page,
            q,
            kind,
            cat,
            nutrition,
            cuisine,
            group,
            sel,
            sort,
            hideBlack,
            hide,
            fridge && pantry,
          ])}
        >
          {({ d, score, miss }) => (
            <article
              className={
                "paper " +
                (d.blacklisted ? "blacklisted " : "") +
                (batch?.includes(d.id) ? "picked" : "")
              }
              key={d.id}
            >
              <button
                className="tile scenic"
                aria-label={batch ? "选择 " + d.name : undefined}
                aria-pressed={batch?.includes(d.id)}
                onClick={() => (batch ? select(toggle(batch, d.id)) : view(d))}
                style={{ background: d.color }}
              >
                <Photo d={d} />
                <h3>{d.name}</h3>
              </button>
              {blocked.has(d.id) && <span className="avoid-badge">含忌口</span>}
              {d.blacklisted && (
                <span className="avoid-badge blocked">💣 已避雷</span>
              )}
              {batch ? (
                <span className="batch-cover">
                  <Tick done={batch.includes(d.id)} />
                </span>
              ) : (
                <Fav dish={d} />
              )}
              <div
                className="pad"
                onClick={batch ? () => select(toggle(batch, d.id)) : undefined}
              >
                <b className="tile-cuisine">{d.cuisine}</b>{" "}
                <small>{d.nutrition}</small>
                {d.modified && <small className="accent"> 我的私房版</small>}
                <p>
                  {d.category} · ¥{d.price}/人 ·{" "}
                  {home(d) ? duration(d) : d.shop || d.rating + " 星"}
                  {counts.has(d.id) && " · 吃过 " + counts.get(d.id) + " 次"}
                </p>
                {fridge && (
                  <div className={miss.length ? "accent" : "text-green-700"}>
                    {Math.floor(score * 100)}% ·{" "}
                    {miss.length ? "还差 " + miss.join("、") : "立刻能做"}
                  </div>
                )}
                <div className="between mt-3">
                  <Kind dish={d} />
                  {!batch && (
                    <button className="link" onClick={() => add([d])}>
                      <ShoppingBasket />
                      加菜单
                    </button>
                  )}
                </div>
              </div>
            </article>
          )}
        </Paged>
      </div>
      {!list.length && (
        <Empty>
          还没有这道菜，要不要自己写一道？
          <button
            className="soft"
            onClick={() => edit({ ...blank(), name: q })}
          >
            添加到美食库
          </button>
        </Empty>
      )}
    </>
  );
}
