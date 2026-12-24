export type Kind = "自己做菜" | "外卖·外出";
export const categories = ["荤菜", "素菜", "汤羹", "主食", "饮品"] as const;
export type Category = (typeof categories)[number];
export const times = ["早餐", "午餐", "晚餐", "夜宵"];
export const scenes = [
  "15分钟救命菜",
  "打工人回血",
  "减脂低卡",
  "省钱套餐",
  "暖胃治愈",
  "下饭神器",
  "解馋放纵",
];
export const tastes = ["清淡", "微辣", "重口麻辣", "酸甜", "咸香"];
export const tags = [times, scenes, tastes];
export const sections = ["蔬菜水果", "肉蛋水产", "调料干货", "其他"] as const;
export type Section = (typeof sections)[number];
export interface Ingredient {
  name: string;
  amount: number;
  unit: string;
  extra: boolean;
}
export interface CookingStep {
  text: string;
  minutes: number;
}
export const cuisines = [
  "家常小炒",
  "川湘辣味",
  "粤式清鲜",
  "江浙本帮",
  "北方硬菜",
  "面食粉粥",
  "减脂轻食",
  "日韩西餐",
  "宵夜解馋",
  "饮品甜点",
] as const;
export type Cuisine = (typeof cuisines)[number];
export const duration = (d: Dish) =>
  d.minutes ? d.minutes + " 分钟" : "待补充";
export const nutritionTypes = [
  "轻卡低脂",
  "高蛋白",
  "均衡适中",
  "满足放纵",
] as const;
export type Nutrition = (typeof nutritionTypes)[number];
export const zones = ["冷藏", "冷冻", "常温"] as const;
export interface PantryItem {
  id: string;
  name: string;
  zone: (typeof zones)[number];
  addedAt: number;
  expiresAt: number;
}
export const verdicts = {
  great: "封神了",
  ok: "正常发挥",
  fail: "翻车避坑",
} as const;
export interface CookingLog {
  id: string;
  time: number;
  verdict: keyof typeof verdicts;
  note: string;
  photo?: string;
}
export interface Dish {
  nutrition?: Nutrition;
  logs?: CookingLog[];
  blacklisted?: boolean;
  cuisine: Cuisine;
  id: string;
  name: string;
  kind: Kind;
  category: Category;
  tags: string[];
  weight: 0.5 | 1 | 2;
  favorite: boolean;
  emoji: string;
  color: string;
  image: string;
  cover?: string;
  price: number;
  note: string;
  modified: boolean;
  serves: number;
  minutes: number;
  difficulty: "简单" | "进阶" | "挑战";
  ingredients: Ingredient[];
  steps: CookingStep[];
  shop: string;
  rating: number;
}
export interface Order {
  id: string;
  count: number;
}
export interface MealLog {
  id: string;
  time: number;
  chef: string;
  items: (Order &
    Pick<Dish, "name" | "emoji" | "kind" | "price"> & { cuisine?: Cuisine })[];
}
export interface ShoppingItem {
  id: string;
  name: string;
  section: Section;
  done: boolean;
  sources: { [id: string]: { name: string; amount: number; unit: string } };
}
export const themes = {
  warm: "暖阳厨房",
  editorial: "极简杂志",
  matcha: "抹茶日和",
  night: "深夜食堂",
} as const;
export type Theme = keyof typeof themes;
export interface Collection {
  id: string;
  name: string;
  emoji: string;
  dishIds: string[];
}
export interface MealTemplate {
  id: string;
  name: string;
  items: Order[];
  note?: string;
}
export interface AIConfig {
  apiBase: string;
  apiKey: string;
  model: string;
}
export interface UserPreferences {
  kitchenName?: string;
  weightedSlices?: boolean;
  wheelSize?: 6 | 8 | 10 | 12;
  avoid: string[];
  customTags: string[];
  theme: Theme;
  muted: boolean;
  pantry: string[];
}
export interface Data {
  catalog?: number;
  pantryItems: PantryItem[];
  version: 2;
  collections: Collection[];
  templates: MealTemplate[];
  aiConfig: AIConfig;
  dishes: Dish[];
  weekPlan?: Record<string, Order[]>;
  menu: Order[];
  chef: string;
  shopping: ShoppingItem[];
  history: MealLog[];
  prefs: UserPreferences;
  paired: boolean;
  remixed: string[];
}
export interface Filter {
  nutrition: Nutrition | "";
  cuisine: Cuisine | "";
  collection: string;
  kind: Kind | "全部";
  tags: string[];
  recent: boolean;
  favorite: boolean;
  max: number;
}
export const initial: Filter = {
  nutrition: "",
  kind: "全部",
  cuisine: "",
  collection: "",
  tags: [],
  recent: false,
  favorite: false,
  max: 0,
};
export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2);
export const toggle = <T>(arr: T[], value: T) =>
  arr.includes(value) ? arr.filter((x) => x !== value) : [...arr, value];
export const home = (d: Dish) => d.kind === "自己做菜";
export const portions = (d: Dish, count: number) =>
  d.ingredients.map((i) => ({ ...i, amount: (i.amount * count) / d.serves }));
export const fmt = (n: number) => Number(n.toFixed(2)).toString();
export const day = (d = new Date()) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
export function fortune(stamp = day()) {
  const lines = [
    "今日宜吃热汤面，忌委屈自己的胃",
    "胃口好一点，烦恼少一点",
    "生活有点忙，记得给自己加个菜",
    "好好吃饭的人，运气不会太差",
    "今天不数卡路里，只数小确幸",
    "烟火气里，藏着今天的小欢喜",
    "今日宜大口吃饭，小口叹气",
    "给平凡的一天，加一点好滋味",
  ];
  return lines[Math.floor(Date.parse(stamp) / 86400000) % lines.length];
}
