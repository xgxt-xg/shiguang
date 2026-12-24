import { useState } from "react";
import { ImageDown, Download } from "lucide-react";
import { type Dish, home, duration, day, fortune, fmt } from "./model";
import { Modal, useApp } from "./ui";
import { Select } from "./Select";
import chef from "./chef.png";
import { photo, localPhoto } from "./Photos";

import { saveImage, android } from "./platform";
const formats = {
  hit: ["生成分享图", "今日命中"],
  recipe: ["生成美食卡片", "私房食谱"],
  menu: ["生成菜单海报", "今日菜单"],
  duo: ["生成默契海报", "双人默契"],
};
type Props = {
  kind: keyof typeof formats;
  dishes: Dish[];
  counts?: number[];
  caption?: string;
};
async function cover(d: Dish) {
  const img = new Image();
  for (const src of new Set([photo(d), localPhoto(d), chef])) {
    img.src = src;
    try {
      await img.decode();
      return img;
    } catch {
      /* Offline, try the next local asset. */
    }
  }
  throw Error("无法加载海报图片");
}

async function draw({ kind, dishes, counts, caption }: Props, offset: number) {
  const single = kind === "hit" || kind === "recipe";
  const rows = dishes.slice(offset, offset + 12);
  const dish = rows[0],
    cook = home(dish);
  const css = getComputedStyle(document.documentElement);
  const token = (key: string) => css.getPropertyValue("--" + key).trim();
  const paper = token("paper"),
    ink = token("ink"),
    link = token("link"),
    light = token("light"),
    edge = token("edge");
  const display = token("font"),
    sans = '"Microsoft YaHei","PingFang SC",sans-serif';
  const radius = parseFloat(token("radius")) * 1.55;
  const pictures = await Promise.all(rows.slice(0, 3).map(cover));
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  const H = single ? 1080 : Math.max(1080, 815 + rows.length * 73);
  canvas.width = 750;
  canvas.height = H;
  const c = canvas.getContext("2d")!;
  c.imageSmoothingQuality = "high";
  c.textBaseline = "middle";
  function rect(
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill: string | CanvasGradient,
  ) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
  }
  function label(
    s: string,
    x: number,
    y: number,
    size: number,
    color: string,
    width: number,
    bold = false,
    font = sans,
    align: CanvasTextAlign = "left",
  ) {
    c.font = (bold ? "700 " : "400 ") + size + "px " + font;
    c.fillStyle = color;
    c.textAlign = align;
    let str = s.replace(/\s+/g, " ").trim();
    while (size > 21 && c.measureText(str).width > width) {
      size--;
      c.font = (bold ? "700 " : "400 ") + size + "px " + font;
    }
    if (c.measureText(str).width > width) {
      let short = "";
      for (const ch of str) {
        if (c.measureText(short + ch + "…").width > width) break;
        short += ch;
      }
      str = short + "…";
    }
    c.fillText(str, x, y);
  }
  function image(i: number, x: number, y: number, w: number, h: number) {
    const img = pictures[i];
    c.save();
    c.beginPath();
    c.roundRect(x, y, w, h, radius * 0.68);
    c.clip();
    const scale = Math.max(w / img.width, h / img.height);
    const dw = img.width * scale,
      dh = img.height * scale;
    c.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    if (pictures.length === 1) {
      const shade = c.createLinearGradient(0, y, 0, y + h);
      shade.addColorStop(0, "#14090200");
      shade.addColorStop(0.45, "#1409020c");
      shade.addColorStop(1, "#140902ef");
      rect(x, y, w, h, 0, shade);
    }
    c.restore();
  }
  function rule(y: number) {
    rect(72, y, 606, 2, 0, edge);
  }
  const heading = kind === "recipe" && !cook ? "点单推荐" : formats[kind][1];
  rect(0, 0, 750, H, 0, token("shade"));
  rect(30, 30, 690, H - 60, radius + 4, edge);
  rect(32, 32, 686, H - 64, radius + 2, paper);
  rect(69, 68, 52, 52, 14, token("action"));
  label("食", 95, 95, 34, token("on"), 48, true, display, "center");
  label(heading, 140, 96, 34, ink, 300, true, display);
  label(
    day().replaceAll("-", "  /  "),
    680,
    96,
    24,
    light,
    240,
    false,
    sans,
    "right",
  );
  // A short menu can devote the unused list space to the cover.
  const extraHeight = Math.max(0, 3 - rows.length) * 88;
  const h = single ? 476 : 370 + extraHeight;
  if (pictures.length === 1) {
    image(0, 62, 152, 626, h);
    label(dish.name, 94, 152 + h - 95, 56, "white", 558, true, display);
    label(
      dish.cuisine +
        "   /   " +
        dish.category +
        "   /   " +
        (cook ? dish.difficulty : dish.kind),
      96,
      152 + h - 40,
      24,
      "#fff5e9",
      555,
    );
  } else if (pictures.length === 2) {
    image(0, 62, 152, 307, h);
    image(1, 381, 152, 307, h);
  } else {
    image(0, 62, 152, 400, h);
    image(1, 474, 152, 214, 179);
    image(2, 474, 343, 214, 179);
  }
  if (single) {
    const meta = [
      "¥" + fmt(dish.price) + " / 人",
      cook
        ? dish.minutes
          ? duration(dish)
          : "耗时待补"
        : dish.rating
          ? dish.rating + " 星"
          : "未评分",
      cook ? (counts?.[0] ?? dish.serves) + " 人份" : "外卖外出",
    ];
    for (let i = 0; i < meta.length; i++) {
      const x = 71 + 207 * i;
      rect(x, 656, 193, 55, 14, token("cut"));
      label(meta[i], x + 96, 685, 25, link, 170, true, sans, "center");
    }
    const tags = dish.tags
      .slice(0, 3)
      .map((x) => "#" + x)
      .join("   ");
    if (kind === "hit") {
      label("今日美食签", 74, 780, 25, link, 580, true);
      label(fortune(), 74, 846, 36, ink, 605, true, display);
      label(tags || dish.cuisine, 74, 915, 25, light, 602);
    } else {
      const core = dish.ingredients
        .filter((i) => !i.extra)
        .map((i) => i.name)
        .join("、");
      label(cook ? "核心食材" : "推荐店铺", 74, 758, 23, link, 152, true);
      label(
        cook ? core || "食材待补充" : dish.shop || dish.cuisine,
        218,
        758,
        25,
        ink,
        455,
      );
      label(cook ? "做法一览" : "点单笔记", 74, 813, 23, link, 152, true);
      const steps = dish.steps
        .map((x) => x.text.split(/[，。；]/)[0])
        .join(" → ");
      const copy = (
        (cook ? steps : "") ||
        dish.note ||
        "下次再补充细节"
      ).replace(/\s+/g, " ");
      const chars = Array.from(copy.slice(0, 256));
      c.font = "400 25px " + sans;
      let end = 0;
      while (
        end < chars.length &&
        c.measureText(chars.slice(0, end + 1).join("")).width <= 450
      )
        end++;
      label(chars.slice(0, end).join(""), 218, 813, 25, ink, 455);
      label(chars.slice(end).join(""), 218, 851, 25, ink, 455);
      label(tags || dish.kind, 74, 921, 24, light, 600);
    }
  } else {
    c.save();
    c.translate(0, extraHeight);
    const total = dishes.reduce(
      (sum, d, i) => sum + d.price * (counts?.[i] ?? 1),
      0,
    );
    label(
      caption || "共 " + dishes.length + " 道   ·   预计 ¥" + fmt(total),
      73,
      584,
      33,
      ink,
      600,
      true,
      display,
    );
    if (dishes.length > 12)
      label(
        "第 " +
          (1 + offset / 12) +
          " / " +
          Math.ceil(dishes.length / 12) +
          " 页",
        73,
        632,
        22,
        light,
        200,
      );
    else label(fortune(), 73, 632, 24, link, 600);
    rows.forEach((d, i) => {
      const y = 679 + 73 * i;
      rule(y);
      label(
        String(offset + i + 1).padStart(2, "0"),
        73,
        y + 37,
        24,
        link,
        68,
        true,
      );
      label(d.name, 142, y + 37, 29, ink, 375, true);
      label(
        counts ? counts[offset + i] + " 人份" : d.cuisine,
        677,
        y + 37,
        23,
        light,
        145,
        false,
        sans,
        "right",
      );
    });
    c.restore();
  }
  rule(H - 112);
  label(
    "食光签 · 今天吃什么",
    375,
    H - 70,
    25,
    link,
    590,
    true,
    display,
    "center",
  );
  const png = canvas.toDataURL("image/png");
  if (!png.startsWith("data:image/png;")) throw Error("图片生成失败");
  return png;
}

export function Poster(props: Props) {
  const { toast } = useApp();
  const [open, set] = useState(false),
    [png, show] = useState(""),
    [error, warn] = useState(false),
    [offset, page] = useState(0);
  const pages = Math.ceil(props.dishes.length / 12);
  async function generate(start: number) {
    page(start);
    show("");
    warn(false);
    set(true);
    try {
      show(await draw(props, start));
    } catch {
      warn(true);
    }
  }
  return (
    <>
      <button className="link" onClick={() => generate(0)}>
        <ImageDown />
        {formats[props.kind][0]}
      </button>
      {open && (
        <Modal title="海报预览" cls="poster" close={() => set(false)}>
          <div className="stack">
            {error ? (
              <p role="alert">生成失败，请关闭后重试或更换封面。</p>
            ) : png ? (
              <>
                <img className="poster-art" alt="美食分享海报" src={png} />
                <p>
                  {android
                    ? "在系统分享面板中选择接收应用"
                    : "手机端可长按图片保存"}
                </p>
                {pages > 1 && (
                  <div className="between">
                    <button
                      className="link"
                      disabled={!offset}
                      onClick={() => generate(offset - 12)}
                    >
                      上一张
                    </button>
                    {offset / 12 + 1} / {pages}
                    <button
                      className="link"
                      disabled={offset + 12 >= props.dishes.length}
                      onClick={() => generate(offset + 12)}
                    >
                      下一张
                    </button>
                  </div>
                )}
                <a
                  className="primary"
                  href={png}
                  onClick={(event) => saveImage(event, toast)}
                  download={
                    "食光签-" +
                    formats[props.kind][1] +
                    "-" +
                    day() +
                    "-" +
                    (offset / 12 + 1) +
                    ".png"
                  }
                >
                  <Download />
                  保存图片（PNG）
                </a>
              </>
            ) : (
              <p>正在绘制海报…</p>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
type OrderRow = { d: Dish; count: number };
const payments = [
  "人民币总计",
  "亲亲 ×1",
  "抱抱 ×2",
  "肩颈按摩 10 分钟",
  "今晚免洗碗券",
  "自定义文字",
];
type Ticket = {
  shop: string;
  guest: string;
  chef: string;
  payment: string;
  note: string;
  today: Date;
  code: string;
};
function drawReceipt(rows: OrderRow[], t: Ticket, page: number) {
  const canvas = document.createElement("canvas");
  const slice = rows.slice(page * 32, page * 32 + 32);
  const pages = Math.ceil(rows.length / 32);
  canvas.width = 780;
  canvas.height = 982 + slice.length * 66;
  const c = canvas.getContext("2d")!,
    H = canvas.height;
  const ink = "#352e25",
    muted = "#716450",
    red = "#ad3924";
  const font = '"Microsoft YaHei","PingFang SC",sans-serif',
    mono = 'Consolas,"Courier New",monospace';
  function label(
    value: string,
    x: number,
    y: number,
    size: number,
    w: number,
    align: CanvasTextAlign = "left",
    color = ink,
    bold = false,
    face = font,
  ) {
    c.fillStyle = color;
    c.textAlign = align;
    c.textBaseline = "middle";
    c.font = (bold ? "bold " : "") + size + "px " + face;
    c.fillText(value, x, y, w);
  }
  function line(y: number, solid = false) {
    c.strokeStyle = ink;
    c.lineWidth = solid ? 4 : 2;
    c.setLineDash(solid ? [] : [10, 8]);
    c.beginPath();
    c.moveTo(65, y);
    c.lineTo(715, y);
    c.stroke();
    c.setLineDash([]);
  }
  c.beginPath();
  for (let i = 0; i <= 78; i++) c.lineTo(i * 10, i % 2 ? 16 : 4);
  for (let i = 78; i >= 0; i--) c.lineTo(i * 10, H - (i % 2 ? 16 : 4));
  c.closePath();
  c.clip();
  const paper = c.createLinearGradient(0, 0, 780, 0);
  paper.addColorStop(0, "#f3e9d3");
  paper.addColorStop(0.24, "#fff9eb");
  paper.addColorStop(0.8, "#fff8e7");
  paper.addColorStop(1, "#f5ead5");
  c.fillStyle = paper;
  c.fillRect(0, 0, 780, H);
  c.fillStyle = "#8454260c";
  for (let i = 0; i < H * 12; i++)
    c.fillRect(Math.random() * 780, Math.random() * H, 1.5, 1.5);
  label(
    "S H I G U A N G   /   私 厨 出 品",
    390,
    72,
    21,
    640,
    "center",
    muted,
    true,
    mono,
  );
  label(
    t.shop,
    390,
    152,
    61,
    640,
    "center",
    ink,
    true,
    '"Songti SC",SimSun,serif',
  );
  label("·   堂 食 点 餐 单   ·", 390, 218, 24, 640, "center");
  line(258, true);
  label(t.code, 66, 301, 28, 330, "left", ink, true, mono);
  label(
    day(t.today) + "  " + t.today.toTimeString().slice(0, 5),
    714,
    301,
    25,
    315,
    "right",
    ink,
    false,
    mono,
  );
  label("食客  " + (t.guest || "今日贵客"), 66, 354, 25, 302);
  label("掌勺  " + (t.chef || "当班大厨"), 714, 354, 25, 320, "right");
  line(397);
  label("品 名", 66, 437, 23, 390, "left", muted);
  label("份 数", 507, 437, 23, 125, "center", muted);
  label("小 计", 714, 437, 23, 150, "right", muted);
  line(475);
  slice.forEach(({ d, count }, i) => {
    const y = 517 + i * 66;
    label(d.name, 66, y, 31, 375, "left", ink, true);
    label("×" + count, 507, y, 29, 110, "center", ink, false, mono);
    label(
      (count * d.price).toFixed(2),
      714,
      y,
      29,
      145,
      "right",
      ink,
      false,
      mono,
    );
  });
  const y = 490 + slice.length * 66;
  line(y, true);
  const sum = rows.reduce((n, { d, count }) => n + d.price * count, 0);
  label("合计  " + rows.length + " 道", 66, y + 48, 26, 270);
  label("¥ " + sum.toFixed(2), 714, y + 48, 39, 350, "right", ink, true, mono);
  line(y + 93);
  label("本单结算", 66, y + 137, 22, 260, "left", muted);
  label(
    t.payment === payments[0] ? "人民币 ¥" + sum.toFixed(2) : t.payment,
    66,
    y + 196,
    40,
    416,
    "left",
    red,
    true,
  );
  const chars = Array.from(t.note || "好好吃饭，好好生活");
  for (let i = 0; i < 3; i++)
    label(
      (i ? "" : "许愿  ") + chars.slice(i * 16, (i + 1) * 16).join(""),
      66,
      y + 253 + i * 33,
      23,
      448,
    );
  c.save();
  c.translate(614, y + 214);
  c.rotate(-0.24);
  c.strokeStyle = red;
  c.globalAlpha = 0.9;
  for (const r of [98, 87]) {
    c.lineWidth = r === 98 ? 7 : 2;
    c.beginPath();
    c.arc(0, 0, r, 0, 2 * Math.PI);
    c.stroke();
  }
  label("★", 0, -48, 32, 120, "center", red);
  label("大厨已接单", 0, 0, 30, 168, "center", red, true);
  label("ACCEPTED", 0, 45, 18, 130, "center", red, true, mono);
  c.restore();
  line(y + 346);
  c.fillStyle = ink;
  for (let x = 155, j = 0; x < 623; j++) {
    const w = 2 + ((t.code.charCodeAt(j % t.code.length) + j * 7) % 5) * 1.4;
    c.fillRect(x, y + 371, w, 52);
    x += w + 3 + (j % 4);
  }
  label(
    "食光签 · 今天吃什么" +
      (pages > 1 ? "   " + (page + 1) + " / " + pages : ""),
    390,
    y + 454,
    20,
    645,
    "center",
    muted,
  );
  return canvas.toDataURL("image/png");
}
export function Receipt({ rows }: { rows: OrderRow[] }) {
  const { data, update, toast } = useApp();
  const [open, set] = useState(false),
    [shop, name] = useState(data.prefs.kitchenName || "食光小馆"),
    [guest, customer] = useState(""),
    [chef, cook] = useState(data.chef),
    [method, pay] = useState(payments[0]),
    [custom, type] = useState(""),
    [note, write] = useState(""),
    [ticket, show] = useState<Ticket>(),
    [png, image] = useState(""),
    [index, page] = useState(0);
  function draw(t: Ticket, n: number) {
    try {
      const url = drawReceipt(rows, t, n);
      if (!url.startsWith("data:image/png")) throw Error();
      show(t);
      image(url);
      page(n);
    } catch {
      toast("绘制失败，请重试");
    }
  }
  function generate() {
    const today = new Date(),
      code =
        "#SG-" +
        day(today).slice(5).replace("-", "") +
        "-" +
        (10 + Math.floor(Math.random() * 90));
    if (
      !update({
        prefs: { ...data.prefs, kitchenName: shop.trim() || "食光小馆" },
      })
    )
      return;
    draw(
      {
        shop: shop.trim() || "食光小馆",
        guest: guest.trim(),
        chef: chef.trim(),
        payment: method === payments[5] ? custom.trim() : method,
        note: note.trim(),
        today,
        code,
      },
      0,
    );
  }
  return (
    <>
      <button
        className="soft"
        onClick={() => {
          name(data.prefs.kitchenName || "食光小馆");
          cook(data.chef);
          show(undefined);
          set(true);
        }}
      >
        🧾 生成点餐小票
      </button>
      {open && (
        <Modal
          title={ticket ? "点餐小票" : "私厨小馆"}
          cls="receipt"
          close={() => set(false)}
        >
          {ticket ? (
            <div className="stack">
              <div className="ticket-paper">
                <img src={png} alt="私厨点餐小票" />
              </div>
              {rows.length > 32 && (
                <div className="between">
                  <button
                    className="link"
                    disabled={!index}
                    onClick={() => draw(ticket, index - 1)}
                  >
                    上一张
                  </button>
                  {index + 1} / {Math.ceil(rows.length / 32)}
                  <button
                    className="link"
                    disabled={(index + 1) * 32 >= rows.length}
                    onClick={() => draw(ticket, index + 1)}
                  >
                    下一张
                  </button>
                </div>
              )}
              <small>
                {android
                  ? "在系统分享面板中选择接收应用"
                  : "手机端可长按图片保存"}
              </small>
              <div className="between">
                <button className="link" onClick={() => show(undefined)}>
                  修改小票
                </button>
                <a
                  className="primary"
                  download={
                    "食光签小票-" +
                    ticket.code.slice(1) +
                    "-" +
                    (index + 1) +
                    ".png"
                  }
                  href={png}
                  onClick={(event) => saveImage(event, toast)}
                >
                  <Download />
                  保存小票（PNG）
                </a>
              </div>
            </div>
          ) : (
            <div className="stack">
              <label>
                小馆名
                <input
                  value={shop}
                  maxLength={18}
                  onChange={(e) => name(e.target.value)}
                />
              </label>
              <div className="row">
                <label>
                  食客称呼
                  <input
                    value={guest}
                    maxLength={12}
                    onChange={(e) => customer(e.target.value)}
                  />
                </label>
                <label>
                  掌勺称呼
                  <input
                    value={chef}
                    maxLength={12}
                    onChange={(e) => cook(e.target.value)}
                  />
                </label>
              </div>
              <div className="field">
                <span className="field-label">结算方式</span>
                <Select
                  label="结算方式"
                  value={method}
                  options={payments.map((s) => ({ value: s, label: s }))}
                  onChange={pay}
                />
              </div>
              {method === payments[5] && (
                <input
                  placeholder="自定义结算方式"
                  maxLength={22}
                  value={custom}
                  onChange={(e) => type(e.target.value)}
                />
              )}
              <label>
                食客许愿
                <input
                  value={note}
                  maxLength={48}
                  placeholder="微辣多蒜，不许糊弄"
                  onChange={(e) => write(e.target.value)}
                />
              </label>
              <button
                className="primary"
                disabled={method === payments[5] && !custom.trim()}
                onClick={generate}
              >
                生成小票
              </button>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
