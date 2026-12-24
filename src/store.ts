import {
  zones,
  verdicts,
  nutritionTypes,
  type PantryItem,
  categories,
  sections,
  day,
  cuisines,
  themes,
  type Collection,
  type MealTemplate,
  tags,
  uid,
  type Data,
  type Dish,
  type Filter,
  type Ingredient,
  type Section,
  type ShoppingItem,
} from "./model";
import { seed, isRemix, inferNutrition } from "./seed";
// Calendar days, independent of DST and time of day.
const ordinal = (date: Date) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
export const remaining = (item: PantryItem) =>
  ordinal(new Date(item.expiresAt)) - ordinal(new Date());
export function expiry(days: number, now = Date.now()) {
  const date = new Date(now);
  date.setDate(date.getDate() + days);
  return date.getTime();
}
export function pantryDefaults(name: string): [PantryItem["zone"], number] {
  if (/冷冻|速冻/.test(name)) return ["冷冻", 30];
  if (/青菜|空心菜|西兰花|韭菜|菠菜|生菜|油菜/.test(name)) return ["冷藏", 3];
  if (/肉|排骨|虾|鱼|鸡胸|鸡腿|鸡中翅|牛腩|里脊/.test(name)) return ["冷藏", 2];
  if (/番茄|西红柿|黄瓜|茄子|香菇/.test(name)) return ["冷藏", 5];
  if (/土豆|胡萝卜|洋葱|葱姜蒜|马铃薯/.test(name)) return ["常温", 10];
  if (/鸡蛋/.test(name)) return ["冷藏", 14];
  if (/牛奶|豆腐/.test(name)) return ["冷藏", 7];
  if (/盐|糖|面粉|大米|醋|酱油/.test(name)) return ["常温", 30];
  return ["冷藏", 3];
}
export function newStock(name: string): PantryItem {
  const [zone, days] = pantryDefaults(name),
    addedAt = Date.now();
  return { id: uid(), name, zone, addedAt, expiresAt: expiry(days, addedAt) };
}
export function stockPatch(data: Data, items: PantryItem[]) {
  return {
    pantryItems: items,
    prefs: { ...data.prefs, pantry: [...new Set(items.map((i) => i.name))] },
  };
}
export function stockNames(data: Data, names: string[]) {
  const keep = data.pantryItems.filter((i) => names.includes(i.name));
  return stockPatch(data, [
    ...keep,
    ...[...new Set(names)]
      .filter((n) => !keep.some((i) => i.name === n))
      .map(newStock),
  ]);
}
export const key = "shiguang:1";
export const emptyAI = () => ({ apiBase: "", apiKey: "", model: "" });
function defaults(dishes: Dish[]) {
  const available = (id: string) => dishes.some((d) => d.id === id);
  const collections: Collection[] = [
    {
      id: "work",
      name: "上班族工作日外卖",
      emoji: "🏢",
      dishIds: [1, 2, 3, 4, 6, 7, 8, 9, 17, 23].map((i) => "out" + i),
    },
    {
      id: "fast",
      name: "15分钟快手救命",
      emoji: "⏱️",
      dishIds: dishes
        .filter(
          (d) => d.kind === "自己做菜" && d.minutes > 0 && d.minutes <= 15,
        )
        .map((d) => d.id),
    },
    {
      id: "party",
      name: "周末招待朋友",
      emoji: "🎉",
      dishIds: [0, 1, 4, 5, 8, 11, 14, 24, 25, 27, 39].map((i) => "in" + i),
    },
  ];
  const menu = (ids: number[], count: number) =>
    ids
      .map((i) => "in" + i)
      .filter(available)
      .map((id) => ({ id, count }));
  const templates: MealTemplate[] = [
    { id: "duo", name: "两人一荤一素一汤", items: menu([3, 8, 13], 2) },
    { id: "easy", name: "打工人极速省钱餐", items: menu([7, 15], 1) },
    {
      id: "weekend",
      name: "周末丰盛招待桌",
      items: menu([24, 5, 12, 30, 14, 39], 4),
    },
  ];
  return {
    collections: collections.map((c) => ({
      ...c,
      dishIds: c.dishIds.filter(available),
    })),
    templates: templates.filter((t) => t.items.length),
  };
}
export const fresh = (): Data => ({
  version: 2,
  ...defaults(seed),
  aiConfig: emptyAI(),
  dishes: seed,
  pantryItems: [],
  weekPlan: {},
  menu: [],
  chef: "",
  shopping: [],
  history: [],
  prefs: {
    kitchenName: "食光小馆",
    wheelSize: 10,
    weightedSlices: false,
    avoid: [],
    customTags: [],
    muted: false,
    pantry: [],
    theme: "warm",
  },
  paired: false,
  remixed: [],
});
const str = (s: unknown) => typeof s === "string";
const positive = (n: number) => Number.isFinite(n) && n > 0;
const idOK = (s: string) =>
  str(s) && /^[\w-]+$/.test(s) && !(s in Object.prototype);
const num = (n: number) => Number.isFinite(n) && n >= 0;
const kind = (k: string) => ["自己做菜", "外卖·外出"].includes(k);
const ids = (a: { id: string }[]) =>
  Array.isArray(a) &&
  a.every((x) => idOK(x.id)) &&
  new Set(a.map((x) => x.id)).size === a.length;
const strings = (s: string[]) => Array.isArray(s) && s.every(str);
const bool = (x: unknown) => typeof x === "boolean";
export function restore(raw: string): Data {
  const v: Data = JSON.parse(raw.replace(/^\uFEFF/, ""));
  const legacy = Number(v.version) === 1;
  if (!legacy && v.version !== 2) throw Error("不支持的备份版本");
  if (!ids(v.dishes)) throw Error("菜品数据有误");
  const existing = new Set(v.dishes.map((d) => d.id));
  if (legacy) {
    // In v1 a missing original ID means deletion, not an invitation to reseed.
    const additions = seed.filter((d) =>
      /^in/.test(d.id) ? +d.id.slice(2) >= 24 : +d.id.slice(3) >= 14,
    );
    v.dishes.push(
      ...structuredClone(additions.filter((d) => !existing.has(d.id))),
    );
    v.version = 2;
  }
  for (const d of v.dishes) {
    const base = seed.find((x) => x.id === d.id);
    d.blacklisted ??= false;
    d.nutrition ??= base?.nutrition ?? inferNutrition(d);
    d.logs ??= [];
    d.cuisine ??= base?.cuisine ?? cuisines[0];
    if (legacy && base) d.modified = isRemix(d, base);
  }
  const initial = defaults(v.dishes);
  v.collections ??= initial.collections;
  v.templates ??= initial.templates;
  v.weekPlan ??= {};
  v.prefs.kitchenName ??= "食光小馆";
  v.pantryItems ??= v.prefs.pantry.map(newStock);
  if (Array.isArray(v.prefs.pantry))
    for (const name of v.prefs.pantry) {
      if (!v.pantryItems.some((i) => i.name === name))
        v.pantryItems.push(newStock(name));
    }
  v.prefs.pantry = [...new Set(v.pantryItems.map((i) => i.name))];
  v.prefs.wheelSize ??= 10;
  v.prefs.weightedSlices ??= false;
  v.prefs.theme ??= "warm";
  v.prefs.avoid ??= [];
  v.prefs.customTags ??= [];
  // Never apply endpoint or credentials supplied by a shared recipe backup.
  v.aiConfig = emptyAI();
  const known = new Set(v.dishes.map((d) => d.id));
  const ok =
    str(v.prefs.kitchenName) &&
    ids(v.pantryItems) &&
    v.pantryItems.every(
      (i) =>
        str(i.name) &&
        zones.includes(i.zone) &&
        num(i.addedAt) &&
        Number.isFinite(i.expiresAt) &&
        Number.isFinite(new Date(i.expiresAt).getTime()),
    ) &&
    bool(v.prefs.weightedSlices) &&
    [6, 8, 10, 12].includes(v.prefs.wheelSize) &&
    typeof v.weekPlan === "object" &&
    !Array.isArray(v.weekPlan) &&
    Object.entries(v.weekPlan).every(
      ([k, orders]) =>
        /^[0-6]-(lunch|dinner)$/.test(k) &&
        ids(orders) &&
        orders.every((o) => known.has(o.id) && [1, 2, 3, 4].includes(o.count)),
    ) &&
    Object.hasOwn(themes, v.prefs.theme) &&
    ids(v.collections) &&
    v.collections.every(
      (c) =>
        str(c.name) &&
        str(c.emoji) &&
        strings(c.dishIds) &&
        c.dishIds.every((id) => known.has(id)),
    ) &&
    ids(v.templates) &&
    v.templates.every(
      (t) =>
        str(t.name) &&
        (t.note === undefined || str(t.note)) &&
        ids(t.items) &&
        t.items.every((m) => positive(m.count) && known.has(m.id)),
    ) &&
    ids(v.dishes) &&
    v.dishes.every(
      (d) =>
        str(d.name) &&
        d.name.trim() &&
        kind(d.kind) &&
        cuisines.includes(d.cuisine) &&
        (d.cover === undefined || str(d.cover)) &&
        categories.includes(d.category) &&
        strings(d.tags) &&
        [1, 2, 0.5].includes(d.weight) &&
        nutritionTypes.includes(d.nutrition!) &&
        ids(d.logs!) &&
        d.logs!.every(
          (l) =>
            num(l.time) &&
            Object.hasOwn(verdicts, l.verdict) &&
            str(l.note) &&
            (l.photo === undefined ||
              /^data:image\/(jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(l.photo)),
        ) &&
        bool(d.blacklisted) &&
        bool(d.favorite) &&
        bool(d.modified) &&
        str(d.emoji) &&
        /^#[\da-f]{6}$/i.test(d.color) &&
        str(d.image) &&
        (!d.image ||
          /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(
            d.image,
          )) &&
        num(d.price) &&
        num(d.minutes) &&
        positive(d.serves) &&
        num(d.rating) &&
        Number.isInteger(d.rating) &&
        d.rating <= 5 &&
        [d.note, d.shop, d.difficulty].every(str) &&
        Array.isArray(d.ingredients) &&
        d.ingredients.every(
          (i) =>
            str(i.name) && positive(i.amount) && str(i.unit) && bool(i.extra),
        ) &&
        Array.isArray(d.steps) &&
        d.steps.every((s) => str(s.text) && num(s.minutes)),
    ) &&
    ids(v.menu) &&
    v.menu.every(
      (m) => v.dishes.some((d) => d.id === m.id) && positive(m.count),
    ) &&
    str(v.chef) &&
    ids(v.shopping) &&
    v.shopping.every(
      (s) =>
        str(s.name) &&
        sections.includes(s.section) &&
        bool(s.done) &&
        Object.entries(s.sources).every(
          ([k, a]) => idOK(k) && str(a.name) && num(a.amount) && str(a.unit),
        ),
    ) &&
    ids(v.history) &&
    v.history.every(
      (l) =>
        positive(l.time) &&
        str(l.chef) &&
        Array.isArray(l.items) &&
        l.items.every(
          (i) =>
            idOK(i.id) &&
            positive(i.count) &&
            kind(i.kind) &&
            str(i.name) &&
            str(i.emoji) &&
            num(i.price),
        ),
    ) &&
    bool(v.prefs.muted) &&
    strings(v.prefs.pantry) &&
    strings(v.prefs.avoid) &&
    strings(v.prefs.customTags) &&
    bool(v.paired) &&
    strings(v.remixed);
  if (!ok) throw Error("无法识别此备份");

  return v;
}
export function load() {
  try {
    const s = localStorage.getItem(key);
    if (!s) return { data: fresh(), error: false };
    const data = restore(s),
      stored = JSON.parse(s);
    const cfg = stored.aiConfig;
    if (cfg && [cfg.apiBase, cfg.apiKey, cfg.model].every(str))
      data.aiConfig = {
        apiBase: cfg.apiBase,
        apiKey: cfg.apiKey,
        model: cfg.model,
      };
    if (
      stored.version === 1 ||
      !stored.prefs.avoid ||
      !stored.pantryItems ||
      stored.prefs.kitchenName == null ||
      stored.dishes.some((d: Dish) => !d.nutrition || !d.logs) ||
      !stored.weekPlan ||
      stored.prefs.wheelSize == null ||
      stored.prefs.weightedSlices == null ||
      stored.dishes.some((d: Dish) => d.blacklisted == null) ||
      !stored.prefs.customTags
    ) {
      try {
        localStorage.setItem(key, JSON.stringify(data));
      } catch {
        /* Storage full: still display the upgraded data and keep the old record. */
      }
    }
    return { data, error: false };
  } catch {
    return { data: fresh(), error: true };
  }
}
export function choose(pool: Dish[], size = 1) {
  return pool
    .map((d) => ({ d, k: Math.random() ** (1 / d.weight) }))
    .sort((a, b) => b.k - a.k)
    .slice(0, size)
    .map((x) => x.d);
}
const families = new Map<string, string[]>([
  ["香菜", ["芫荽", "cilantro", "coriander"]],
  ["花生", ["花生米", "落花生", "peanut"]],
  [
    "海鲜",
    [
      "虾",
      "鱼",
      "蟹",
      "贝",
      "生蚝",
      "蚝油",
      "牡蛎",
      "蛤",
      "海参",
      "鱿",
      "蛏",
      "海蜇",
      "海胆",
      "扇贝",
      "shrimp",
      "salmon",
      "seafood",
    ],
  ],
  [
    "牛肉",
    [
      "牛腩",
      "牛排",
      "牛扒",
      "牛柳",
      "肥牛",
      "牛腱",
      "牛肉丸",
      "牛里脊",
      "牛肋",
      "牛筋",
      "beef",
    ],
  ],
  [
    "猪肉",
    [
      "五花肉",
      "猪",
      "培根",
      "排骨",
      "里脊",
      "肉末",
      "肉丝",
      "瘦肉",
      "腊肉",
      "红烧肉",
      "肉馅",
      "肉片",
      "叉烧",
      "pork",
    ],
  ],
  [
    "重口麻辣",
    ["麻辣", "重辣", "特辣", "爆辣", "香辣", "水煮鱼", "水煮肉", "辣子鸡"],
  ],
  [
    "牛奶/乳制品",
    [
      "牛奶",
      "奶油",
      "奶酪",
      "乳酪",
      "酸奶",
      "芝士",
      "黄油",
      "炼乳",
      "淡奶",
      "奶粉",
      "乳清",
      "奶茶",
      "鲜奶",
      "纯奶",
      "乳制品",
      "milk",
      "cheese",
      "butter",
    ],
  ],
  ["糖", ["蜂蜜", "冰糖", "红糖", "糖浆", "sugar"]],
]);
export const avoidOptions = [...families.keys()];
export function matchAvoid(d: Dish, avoid: string[]) {
  if (!avoid.length) return false;
  const fields = [
    d.name,
    ...d.ingredients.map((i) => i.name),
    ...d.tags,
    d.note,
  ].map((x) => x.toLowerCase());
  return avoid.some((word) =>
    [word, ...(families.get(word) ?? [])].some(
      (term) =>
        term.trim() &&
        fields.some((x) => x.includes(term.trim().toLowerCase())),
    ),
  );
}
export function filter(data: Data, f: Filter) {
  const today = new Date();
  today.setDate(today.getDate() - 2);
  const seen = new Set(
    data.history
      .filter((l) => day(new Date(l.time)) >= day(today))
      .flatMap((l) => l.items.map((i) => i.id)),
  );
  const group = data.collections.find((c) => c.id === f.collection);
  return data.dishes.filter(
    (d) =>
      !d.blacklisted &&
      !matchAvoid(d, data.prefs.avoid) &&
      (!f.nutrition || d.nutrition === f.nutrition) &&
      (!f.collection || group?.dishIds.includes(d.id)) &&
      (!f.cuisine || d.cuisine === f.cuisine) &&
      (!f.favorite || d.favorite) &&
      (!f.max || d.price <= f.max) &&
      (!f.recent || !seen.has(d.id)) &&
      (f.kind === "全部" || d.kind === f.kind) &&
      [...tags, data.prefs.customTags].every(
        (group) =>
          !group.some((t) => f.tags.includes(t)) ||
          group.some((t) => f.tags.includes(t) && d.tags.includes(t)),
      ),
  );
}
export function section(i: Ingredient): Section {
  if (
    /鲈鱼|三文鱼|猪里脊|鸡蛋|鲜虾|牛腩|瘦肉|皮蛋|五花肉|鸡中翅|鸡胸|鸡腿|排骨|猪肉|牛肉|鱼|肉末|水产|羊肉|鸭肉/.test(
      i.name,
    )
  )
    return sections[1];
  if (
    /冬瓜|鲜香菇|萝卜|蓝莓|西柚|芒果|草莓|彩椒|菠萝|韭菜|番茄|土豆|葱|姜|蒜|青椒|黄瓜|茄子|菜|西兰花|玉米|萝卜|香蕉|柠檬|牛油果|鲜木耳|苹果|橙子|水果/.test(
      i.name,
    )
  )
    return sections[0];
  if (i.extra || /糖|盐|酱|油|醋|紫菜|粉丝|大米|红茶|木耳|花生米/.test(i.name))
    return sections[2];
  return sections[3];
}
export type Batch = { dish: Dish; parts: Ingredient[] };
export function merge(list: ShoppingItem[], batches: Batch[]) {
  const result = structuredClone(list);
  for (const { dish, parts } of batches) {
    const grouped = new Map<string, Ingredient>();
    for (const part of parts) {
      const k = JSON.stringify([part.name, part.unit]);
      grouped.set(k, {
        ...part,
        amount: (grouped.get(k)?.amount || 0) + part.amount,
      });
    }
    for (const i of grouped.values()) {
      let item = result.find(
        (r) =>
          r.name === i.name && Object.values(r.sources)[0]?.unit === i.unit,
      );
      if (!item) {
        item = {
          name: i.name,
          id: uid(),
          section: section(i),
          done: false,
          sources: {},
        };
        result.push(item);
      }
      item.sources[dish.id] = {
        name: dish.name,
        unit: i.unit,
        amount: i.amount,
      };
      item.done = false;
    }
  }
  return result;
}
export function removeDishes(data: Data, ids: string[]): Partial<Data> {
  const drop = new Set(ids);
  const keep = (o: { id: string }) => !drop.has(o.id);
  return {
    dishes: data.dishes.filter(keep),
    menu: data.menu.filter(keep),
    collections: data.collections.map((c) => ({
      ...c,
      dishIds: c.dishIds.filter((id) => !drop.has(id)),
    })),
    templates: data.templates
      .map((t) => ({ ...t, items: t.items.filter(keep) }))
      .filter((t) => t.items.length),
    weekPlan: Object.fromEntries(
      Object.entries(data.weekPlan ?? {}).map(([k, v]) => [k, v.filter(keep)]),
    ),
  };
}
