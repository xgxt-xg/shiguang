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
const seafood = /虾|鱼|蟹|鱿|蛤蜊|蛏子|贝柱|海参|扇贝|生蚝/;
const meat =
  /肉|排骨|鸡胸|鸡腿|鸡翅|鸡中翅|三黄鸡|乌鸡|鸡块|鸭|肥牛|牛腩|牛柳|里脊|羊腩|猪肚|火腿|腊肠|培根/;
const greens = /菜|西兰花|韭黄|香椿|蒜薹|蒜苗|豆芽|芦笋|秋葵|九层塔|西芹/;
const produce =
  /瓜|茄|番茄|西红柿|萝卜|辣椒|青椒|小米椒|彩椒|姜|葱|蒜|木耳|菇|口蘑|笋|四季豆|荷兰豆|豌豆|藕|山药|荸荠|百合|芋头|土豆|红薯|马铃薯|玉米|香蕉|柠檬|青柠|牛油果|菠萝|莓|梨|芒果|柚|苹果|橙|水果|西葫芦|板栗/;
const dry =
  /罐头|干茶树菇|干银耳|干裙带菜|海带|紫菜|梅干菜|芽菜|酸菜|酸萝卜|腐竹|干辣椒|红枣|莲子|桂圆干|松仁|花生|绿豆$|盐|糖|酱|醋|面粉|大米|小米$|西米|燕麦|红茶|粉丝|意面|海苔|虾皮|蒸鱼豉油|蚝油|^(?:食用|花生|橄榄|香|红|辣椒|麻|黄)?油$|淀粉/;
const chilled =
  /豆腐|香干|牛奶|酸奶|椰奶|奶油|芝士|奶酪|年糕|河粉|乌冬|馄饨皮|面条|碱水面|宽面|米饭|吐司|全麦饼/;
// Planning reminders for new stock only. Packaging and actual storage take precedence.
export function pantryDefaults(name: string): [PantryItem["zone"], number] {
  if (/冷冻|速冻/.test(name)) return ["冷冻", 30];
  if (/牛奶|酸奶|芝士|奶酪|奶油|黄油|腊肠|火腿|培根/.test(name))
    return ["冷藏", 5];
  if (/虾皮|酸菜|酸萝卜|海带|熟猪肚/.test(name)) return ["冷藏", 3];
  if (dry.test(name)) return ["常温", 30];
  if (/鸡蛋|皮蛋/.test(name)) return ["冷藏", 14];
  if (seafood.test(name) || /豆芽|米饭|鲜河粉/.test(name)) return ["冷藏", 1];
  if (meat.test(name) || chilled.test(name)) return ["冷藏", 2];
  if (/土豆|洋葱|马铃薯|红薯|芋头/.test(name)) return ["常温", 10];
  if (/莲藕|山药|四季豆|西葫芦|丝瓜|包菜|胡萝卜/.test(name)) return ["冷藏", 5];
  if (greens.test(name) || /菇|蘑|木耳|菌/.test(name)) return ["冷藏", 3];
  if (produce.test(name)) return ["冷藏", 5];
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
    ...[
      ["breakfast", "早餐不纠结", "🌅", "早餐"],
      ["late", "深夜解馋", "🌙", "夜宵"],
    ].map(([id, name, emoji, meal]) => ({
      id,
      name,
      emoji,
      dishIds: dishes
        .filter((d) => d.tags.includes(meal) && d.category !== "饮品")
        .map((d) => d.id),
    })),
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
  catalog: seed.length,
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
  // The catalog watermark records which IDs have already been offered, even if deleted.
  const catalog = legacy ? 38 : (v.catalog ?? 64);
  if (![38, 64, seed.length].includes(catalog))
    throw Error("不支持的菜库版本，请使用新版食光签");
  if (catalog < seed.length) {
    const additions = seed.filter(
      (d, position) =>
        !existing.has(d.id) &&
        (position >= 64 ||
          (catalog === 38 &&
            (/^in/.test(d.id) ? +d.id.slice(2) >= 24 : +d.id.slice(3) >= 14))),
    );
    v.dishes.push(...structuredClone(additions));
  }
  v.catalog = seed.length;
  v.version = 2;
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
    if (s === null) return { data: fresh(), error: false };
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
      stored.catalog !== data.catalog ||
      stored.version !== 2 ||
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
      "猪肚",
      "腊肠",
      "火腿",
      "梅花肉",
      "叉烧酱",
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
  const n = i.name;
  if (dry.test(n) || chilled.test(n) || /调料|香料|花椒|胡椒/.test(n))
    return sections[2];
  if (meat.test(n) || seafood.test(n) || /鸡蛋|皮蛋|水产|鹌鹑蛋/.test(n))
    return sections[1];
  if (produce.test(n) || greens.test(n) || /菌菇/.test(n)) return sections[0];
  return i.extra ? sections[2] : sections[3];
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
