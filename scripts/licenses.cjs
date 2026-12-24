const fs = require("fs");
const list = [
  "@capacitor/core",
  "@capacitor/android",
  "@capacitor/app",
  "@capacitor/share",
  "@capacitor/filesystem",
  "react",
  "react-dom",
  "scheduler",
  "lucide-react",
  "canvas-confetti",
  "tailwindcss",
  "@fontsource/zcool-kuaile",
];
const info = list.map(
  (name) =>
    name + "\n" + fs.readFileSync("node_modules/" + name + "/LICENSE", "utf8"),
);
info.push(
  "@capacitor/synapse\n" +
    fs.readFileSync("node_modules/@capacitor/synapse/LICENSE.md", "utf8"),
);
info.push(
  "Noto Emoji SVG · Google Inc. · https://github.com/googlefonts/noto-emoji\n" +
    fs.readFileSync("scripts/Apache-2.0.txt", "utf8"),
);
fs.writeFileSync("src/notices.txt", info.join("\n\n---------------------\n\n"));
