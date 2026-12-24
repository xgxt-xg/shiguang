import { blank } from "./seed";
import {
  categories,
  cuisines,
  tags,
  home,
  portions,
  type UserPreferences,
  type Dish,
  type Ingredient,
  type CookingStep,
} from "./model";

export const presets = [
  {
    name: "DeepSeek",
    apiBase: "https://api.deepseek.com",
    model: "deepseek-chat",
  },
  {
    name: "通义千问",
    apiBase: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model: "qwen-plus",
  },
  {
    name: "OpenAI",
    apiBase: "https://api.openai.com/v1",
    model: "gpt-4.1-mini",
  },
];
export function promptFor(
  input: string,
  prefs?: Pick<UserPreferences, "customTags" | "avoid">,
) {
  return (
    "为食光签生成一道能在家做的菜，满足以下需求：" +
    (input.trim() || "根据常见食材推荐一道快手家常菜") +
    "\n只返回一个合法 JSON 对象，无 Markdown。字段结构示例：" +
    JSON.stringify({
      name: "菜名",
      cuisine: "家常小炒",
      category: "荤菜",
      tags: ["午餐", "咸香"],
      price: 12,
      serves: 2,
      minutes: 20,
      difficulty: "简单",
      ingredients: [
        { name: "鸡胸肉", amount: 250, unit: "克", extra: false },
        { name: "盐", amount: 2, unit: "克", extra: true },
      ],
      steps: [{ text: "写清该步骤火候、动作和完成标准", minutes: 5 }],
      note: "烹饪小贴士",
    }) +
    "\n以人民币估算人均价格。份量 1–4 人，食材逐项写正数用量和单位，主料 extra=false、调料 extra=true。写完整步骤，每步用时为分钟数。菜系限定 " +
    cuisines.join("/") +
    "，分类限定 " +
    categories.join("/") +
    "，难度为简单、进阶或挑战。标签从 " +
    [...tags.flat(), ...(prefs?.customTags ?? [])].join("/") +
    " 中选择。" +
    (prefs?.avoid.length
      ? "\n绝对不要包含以下忌口或过敏原：" +
        prefs.avoid.join("、") +
        "。请同时避开相关原料和调味料。"
      : "")
  );
}
const str = (x: unknown) =>
  typeof x === "string" || typeof x === "number" ? String(x).trim() : "";
const clean = (s: string) => s.normalize("NFKC").replace(/[*#_]/g, "").trim();
const numeral = "零一二三四五六七八九";
function quantity(s: string): number {
  if (s === "半") return 0.5;
  if (s.includes("/")) {
    const [a, b] = s.split("/").map(Number);
    return a / b;
  }
  if (s.includes("十")) {
    const [a, b] = s.split("十");
    return (a ? numeral.indexOf(a) : 1) * 10 + (b ? numeral.indexOf(b) : 0);
  }
  if (s === "两") return 2;
  return s && numeral.includes(s) ? numeral.indexOf(s) : Number(s);
}
const number = String.raw`(?:\d+\/\d+|\d+(?:\.\d+)?|[一二三四五六七八九两十半]{1,3})`;
const measure = new RegExp(
  "(" +
    number +
    ")\\s*(公斤|千克|毫升|大勺|小勺|汤匙|茶匙|小匙|大匙|小把|小碗|kg|ml|g|l|克|斤|两|个|块|颗|粒|根|勺|瓣|片|棵|杯|只|份|碗|条|升|滴|段|朵|张|撮|袋|盒|把|罐|枚|支|瓶|匙)?$",
  "i",
);
const timeUnit = new RegExp(
  "(" + number + ")\\s*(个?小时|分钟|分(?!钟)|秒钟?|小时)",
  "g",
);
function minutes(text: string) {
  let sum = 0;
  for (const [, n, u] of text.matchAll(timeUnit)) {
    const q = quantity(n);
    sum += q * (u.includes("小时") ? 60 : u.includes("秒") ? 1 / 60 : 1);
  }
  return Number.isFinite(sum) ? Number(sum.toFixed(3)) : 0;
}
const optional = /少许|适量|若干|酌量|一点点?/;
const seasoning =
  /^(?:食用油|香油|菜籽油|橄榄油|食用盐|食盐|盐|油|葱花?|小葱|葱段|姜片?|姜末|大蒜|蒜末?|蒜蓉|鸡精|味精|蚝油|.*酱油|.*糖|.*醋|生抽|老抽|.*酱|料酒|.*椒粉|.*胡椒|淀粉|水淀粉|.*辣椒油|花椒|八角|清水|水)$/;
function ingredient(input: string, extra?: boolean): Ingredient | undefined {
  let source = clean(input)
    .replace(/^[-•·]\s*/, "")
    .replace(/\s*[:=]\s*/g, "")
    .replace(/[()]/g, "")
    .replace(/。$/, "")
    .trim();
  if (!source) return;
  const approx = source.match(optional)?.[0];
  if (approx) source = source.replace(approx, "").trim();
  source = source.replace(/^(?:[-•·]|\d+[.、)](?!\d))\s*/, "").trim();
  if (source.length > 300) return;
  const match = source.match(measure);
  let name = source.slice(0, match?.index ?? source.length).trim(),
    amount = match ? quantity(match[1]) : 1,
    unit = match?.[2] || approx || "份";
  if (!match) {
    const prefix = source.match(
      new RegExp(
        "^(" +
          number +
          ")(公斤|千克|毫升|大勺|小勺|kg|ml|g|克|个|颗|根|瓣|勺|片|斤|只|把|块)(.+)$",
        "i",
      ),
    );
    if (prefix) {
      name = prefix[3].trim();
      amount = quantity(prefix[1]);
      unit = prefix[2];
    }
  }
  if (!name || !Number.isFinite(amount) || amount <= 0) return;
  return { name, amount, unit, extra: extra ?? seasoning.test(name) };
}
function parseParts(text: string, extra?: boolean) {
  return text
    .replace(
      /(\d|[半一二三四五六七八九])(克|个|根|勺|片|毫升|g|ml|斤|瓣|块|只|把)\s+(?=[\u4e00-\u9fa5])/gi,
      "$1$2，",
    )
    .split(/[，,、;；\n]+/)
    .map((v) => ingredient(v, extra))
    .filter((i): i is Ingredient => !!i);
}
function parseSteps(s: string): CookingStep[] {
  const lines = clean(s.replace(/[①②③④⑤⑥⑦⑧⑨⑩]/g, "\n")).replace(
    /(?:步骤|第)?[ \t]{0,8}(?:\d{1,2}[.、)．:](?!\d)|[一二三四五六七八九十]{1,3}[、.]|\d{1,2}步[:：]?|[一二三四五六七八九十]{1,3}步[:：]?)/g,
    "\n",
  );
  const rows = lines
    .split(/[\n;；]+/)
    .map((s) => s.replace(/^[-•·]\s*/, "").trim())
    .filter(Boolean);
  const steps = rows.length === 1 ? rows[0].split(/(?<=。)\s*/) : rows;
  return steps
    .filter(Boolean)
    .map((text) => ({ text, minutes: minutes(text) }));
}
function cleanCaption(raw: string) {
  return raw
    .replace(/([0-9])\ufe0f?\u20e3/gu, "\n$1. ")
    .replace(/#[^\s#，。！？,!:：；;]+(?:#(?=\s|$))?/gu, " ")
    .replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f]/gu, " ")
    .replace(
      /(?:家人们[，, ]*)?谁懂啊|家人们(?:们)?|姐妹们|赶紧收藏(?:起来)?|点赞收藏不迷路|太香了|记得点赞收藏|快收藏起来|关注我不迷路/g,
      "",
    )
    .replace(
      /(?:准备食材|需要材料|食材准备|准备材料|所需食材)\s*[:：]?/g,
      "\n食材：",
    )
    .replace(
      /(?:做法如下|详细教程|具体做法|制作教程|详细步骤)\s*[:：]?/g,
      "\n步骤：",
    )
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        .replace(/^[!！~～，,。?？、 ]+/, "")
        .replace(/[!！~～ ]+$/, "")
        .replace(
          /^(?:今天(?:来)?(?:分享|教大家做)(?:一[道份个])?|菜谱推荐[：:])\s*/,
          "",
        ),
    )
    .filter(Boolean)
    .join("\n");
}
function fromText(raw: string, fallback: string) {
  raw = cleanCaption(raw);
  const text = clean(
    raw.replace(/[①②③④⑤⑥⑦⑧⑨⑩]/g, (c) => "\n" + c.normalize("NFKC") + ". "),
  )
    .replace(/【([^】]+)】/g, "$1:")
    .replace(/(?:\r?\n)+/g, "\n");
  const header =
    /(菜名|名称|主料|食材清单|食材|配料|用料|材料|调味料|调料|辅料|调味|制作步骤|烹饪步骤|做法步骤|步骤|做法|制作方法|小贴士|贴士|备注|注意事项)(?:\s*[:：]+|(?=\s*\n)|(?=\s*1[.、]))/g;
  const list = [...text.matchAll(header)];
  const prefix = text.slice(0, list[0]?.index ?? text.length).trim();
  const d = blank();
  const serving = text.match(/([1-4])\s*人份/);
  if (serving) d.serves = +serving[1];
  d.name =
    prefix
      .split("\n")[0]
      .replace(/\(?[1-4]\s*人份\)?/g, "")
      .replace(/^[《「]|[：「」》:]$/g, "")
      .trim() || fallback;
  function consume(key: string, value: string) {
    if (key === "菜名" || key === "名称")
      d.name = value
        .split("\n")[0]
        .replace(/\(?[1-4]\s*人份\)?/g, "")
        .trim();
    else if (/步骤|做法|方法/.test(key)) d.steps.push(...parseSteps(value));
    else if (/贴士|备注|注意/.test(key)) d.note = value;
    else
      d.ingredients.push(
        ...parseParts(
          value,
          key === "主料" ? false : /调|辅/.test(key) ? true : undefined,
        ),
      );
  }
  list.forEach((m, i) => {
    const v = text
      .slice(m.index! + m[0].length, list[i + 1]?.index ?? text.length)
      .trim();
    const split = v.search(/(?:^|\s)1[.、)](?!\d)/);
    if (
      split > 0 &&
      !/步骤|做法|方法|贴士|备注/.test(m[1]) &&
      !/^1[.、)]/.test(v)
    ) {
      consume(m[1], v.slice(0, split));
      consume("步骤", v.slice(split));
    } else consume(m[1], v);
  });
  if (!list.length) {
    const rows = text.split("\n");
    const start = rows.findIndex((x) => /^\s*(?:1[.、)]|第一步)/.test(x));
    if (start >= 0) {
      consume("食材", rows.slice(1, start).join("\n"));
      consume("步骤", rows.slice(start).join("\n"));
    }
  }
  return d;
}
type Row = Record<string, unknown>;
const object = (x: unknown): Row =>
  x && typeof x === "object" && !Array.isArray(x) ? (x as Row) : {};
function fromJSON(value: unknown, fallback: string, customTags: string[]) {
  const root = object(Array.isArray(value) ? value[0] : value),
    r = object(root.recipe ?? root.菜谱 ?? root.data ?? root);
  const d = blank();
  d.name = str(r.name ?? r.菜名 ?? r.title ?? r.dishName ?? r.名称) || fallback;
  d.note = str(r.note ?? r.notes ?? r.tips ?? r.备注 ?? r.小贴士);
  const flavor = cuisines.find((c) => c === (r.cuisine ?? r.菜系)),
    category = categories.find((c) => c === (r.category ?? r.分类));
  if (flavor) d.cuisine = flavor;
  if (category) d.category = category;
  if (r.difficulty === "进阶" || r.difficulty === "挑战")
    d.difficulty = r.difficulty;
  if (Array.isArray(r.tags))
    d.tags = [
      ...new Set(
        r.tags.filter((x) => tags.flat().includes(x) || customTags.includes(x)),
      ),
    ];
  const serves = parseInt(str(r.serves ?? r.servings ?? r.份量)),
    price = parseFloat(str(r.price ?? r.人均价));
  if (serves >= 1 && serves <= 4) d.serves = serves;
  if (Number.isFinite(price) && price >= 0) d.price = price;
  function readParts(v: unknown, extra?: boolean) {
    if (typeof v === "string") {
      d.ingredients.push(...parseParts(v, extra));
      return;
    }
    if (Array.isArray(v)) {
      v.forEach((i) => readParts(i, extra));
      return;
    }
    const obj = object(v),
      name = str(obj.name ?? obj.名称 ?? obj.食材 ?? obj.材料 ?? obj.食材名);
    if (name) {
      const a = str(
          obj.amount ?? obj.用量 ?? obj.qty ?? obj.quantity ?? obj.数量,
        ),
        unit = str(obj.unit ?? obj.单位);
      const isExtra = typeof obj.extra === "boolean" ? obj.extra : extra;
      const part =
        Number.isFinite(+a) && +a > 0 && unit
          ? { name, amount: +a, unit, extra: isExtra ?? seasoning.test(name) }
          : ingredient(
              name + " " + a + (unit && !a.endsWith(unit) ? unit : ""),
              isExtra,
            );
      if (part) d.ingredients.push(part);
    } else
      for (const [key, item] of Object.entries(obj)) {
        if (/^(主料|辅料|调料|main|extras?|seasonings?)$/i.test(key))
          readParts(item, !/主料|main/i.test(key));
        else readParts(key + str(item), extra);
      }
  }
  readParts(r.ingredients ?? r.食材 ?? r.材料 ?? r.用料);
  readParts(r.mainIngredients ?? r.main_ingredients ?? r.主料, false);
  readParts(
    r.seasonings ?? r.辅料 ?? r.extras ?? r.调味料 ?? r.seasoning,
    true,
  );
  readParts(r.调料, true);
  const steps = r.steps ?? r.instructions ?? r.步骤 ?? r.做法 ?? r.烹饪步骤;
  if (Array.isArray(steps))
    for (const item of steps) {
      const s = object(item),
        text = str(
          s.text ??
            s.content ??
            s.描述 ??
            s.description ??
            s.内容 ??
            s.步骤 ??
            s.instruction ??
            item,
        );
      const time = str(s.minutes ?? s.duration ?? s.time ?? s.分钟 ?? s.时长);
      if (text)
        d.steps.push({
          text,
          minutes:
            time && Number.isFinite(+time) && +time >= 0
              ? +time
              : minutes(time) || minutes(text),
        });
    }
  else if (str(steps)) d.steps = parseSteps(str(steps));
  const total = str(r.minutes ?? r.totalMinutes ?? r.耗时);
  d.minutes = minutes(total) || parseFloat(total) || 0;
  return d;
}
const footer = "—— 来自「食光签」，复制到「AI造菜/识谱 → 本地识谱」可直接导入";
// Indent continuation lines so even a literal “步骤：” inside a note stays text.
const indent = (s: string) => s.replaceAll("\n", "\n　");
export function shareText(d: Dish, count = d.serves) {
  if (!home(d))
    return [
      "「" + d.name + "」 · " + d.cuisine,
      "店铺：" + (d.shop || "待补充"),
      "人均：" +
        d.price +
        " 元 · " +
        (d.rating ? "★".repeat(d.rating) + " " + d.rating + " 星" : "未评分"),
      "点单备注：" + (d.note || "暂无"),
      "—— 来自「食光签」",
    ].join("\n");
  return [
    "【食光签菜谱】" + indent(d.name),
    d.cuisine +
      " · " +
      count +
      " 人份 · " +
      d.minutes +
      " 分钟 · 人均 " +
      d.price +
      " 元 · " +
      d.category +
      " · " +
      d.difficulty,
    "",
    "食材清单",
    ...portions(d, count).map(
      (i) =>
        (i.extra ? "辅料" : "主料") +
        "：" +
        indent(i.name.replaceAll("　", "　　")) +
        "　" +
        i.amount +
        " " +
        indent(i.unit),
    ),
    "",
    "分步做法",
    ...d.steps.map(
      (s, i) => i + 1 + ". 【" + s.minutes + " 分钟】" + indent(s.text),
    ),
    "",
    "私房小贴士：" + indent(d.note),
    "",
    footer,
  ].join("\n");
}
function fromShare(text: string) {
  const lines = text
    .replace(/\r\n?/g, "\n")
    .split(/\n(?!　)/)
    .map((s) => s.replaceAll("\n　", "\n"));
  const d = blank();
  d.name = lines[0].slice("【食光签菜谱】".length);
  const info = lines[1]?.match(
    /^(.+) · ([\d.e+-]+) 人份 · ([\d.e+-]+) 分钟 · 人均 ([\d.e+-]+) 元 · (.+) · (简单|进阶|挑战)$/,
  );
  const error = () => Error("分享文本不完整，请重新复制整道菜谱");
  if (!info || !d.name.trim() || lines.at(-1) !== footer) throw error();
  d.cuisine = cuisines.find((c) => c === info[1]) ?? d.cuisine;
  d.category = categories.find((c) => c === info[5]) ?? d.category;
  d.difficulty = info[6] as Dish["difficulty"];
  d.serves = +info[2];
  d.minutes = +info[3];
  d.price = +info[4];
  const valid = (n: number) => Number.isFinite(n) && n >= 0;
  if (![d.serves, d.minutes, d.price].every(valid) || !d.serves) throw error();
  let section = 0;
  for (const line of lines.slice(2, -1)) {
    if (!line) continue;
    if (!section && line === "食材清单") {
      section = 1;
      continue;
    }
    if (section === 1 && line === "分步做法") {
      section = 2;
      continue;
    }
    if (section === 2 && line.startsWith("私房小贴士：")) {
      d.note = line.slice("私房小贴士：".length);
      section = 3;
      continue;
    }
    if (section === 1) {
      const part = line.match(
        /^(主料|辅料)：((?:[^　]|　　)*)　([\d.e+-]+) ([\s\S]+)$/,
      );
      if (!part || !valid(+part[3]) || !+part[3]) throw error();
      d.ingredients.push({
        name: part[2].replaceAll("　　", "　"),
        amount: +part[3],
        unit: part[4],
        extra: part[1] === "辅料",
      });
    } else if (section === 2) {
      const step = line.match(/^(\d+)\. 【([\d.e+-]+) 分钟】([\s\S]+)$/);
      if (!step || +step[1] !== d.steps.length + 1 || !valid(+step[2]))
        throw error();
      d.steps.push({ minutes: +step[2], text: step[3] });
    } else throw error();
  }
  if (section !== 3) throw error();
  return d;
}
export function parseRecipe(
  source: string,
  fallback = "",
  strict = false,
  customTags: string[] = [],
) {
  const text = source
    .trim()
    .replace(/^\x60{3}(json)?|\x60{3}$/gi, "")
    .trim();
  if (!strict && text.startsWith("【食光签菜谱】")) return fromShare(text);
  if (!text || text.length > 80000) throw Error("请粘贴 8 万字以内的菜谱");
  let d: Dish;
  if (/\d{200}|\s{5000}/.test(text))
    throw Error("文本中有过长的数字或空白，请检查格式");
  const json = text.match(/\{[\s\S]*\}/);
  if (json || text.startsWith("{") || /^\[\s*\{/.test(text)) {
    try {
      const body = /^\[\s*\{/.test(text) ? text : json?.[0] || text;
      d = fromJSON(JSON.parse(body), fallback, customTags);
    } catch {
      throw Error("JSON 格式有误，请检查括号、引号和逗号");
    }
  } else d = fromText(text, fallback);
  if (
    (!d.ingredients.length && !d.steps.length) ||
    (strict && (!d.name.trim() || !d.ingredients.length || !d.steps.length))
  )
    throw Error("未识别出完整菜谱，请补充菜名、食材和步骤");
  if (!Number.isFinite(d.minutes) || d.minutes < 0)
    throw Error("请检查菜谱耗时");
  d.minutes ||= d.steps.reduce((n, s) => n + s.minutes, 0);
  if (!Number.isFinite(d.minutes)) throw Error("步骤用时超出范围");
  return d;
}
