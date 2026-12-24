const { icons, chars } = require("@iconify-json/noto");
const fs = require("fs");
const set = new Set([
  ...fs.readFileSync("src/seed.ts", "utf8"),
  "🥕",
  "🛵",
  "🍳",
  "🥘",
  "🍽",
  "🧑",
  "🍊",
  "🍀",
  "🥢",
  "🎉",
  "🧊",
  "🛒",
  "🏆",
  "🎰",
  "🎡",
  "📅",
  "🥬",
  "🥩",
  "🧂",
  "📦",
  "🍙",
  "💌",
  "☀",
  "🌟",
  "💪",
  "💰",
  "🌱",
  "👑",
  "❤️",
  "🔥",
  "🍴",
  "🥪",
  "🍕",
  "🍣",
  "🎂",
  "🎁",
  "🫕",
  "🍳",
  "🍰",
  "🧋",
  "🫶",
]);
const out = {};
for (const e of set) {
  const k = e.codePointAt(0).toString(16);
  if (e.codePointAt(0) < 9000) continue;
  const ico = icons.icons[chars[k] || chars[k + "-fe0f"]];
  if (ico)
    out[e] =
      "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">' +
          ico.body +
          "</svg>",
      );
}
fs.writeFileSync("src/emoji.json", JSON.stringify(out));
