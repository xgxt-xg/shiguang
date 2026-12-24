import sharp from "sharp";
import { readFile, writeFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
if (process.argv[2] === "prepare") {
  await sharp("src/chef.png")
    .resize({ width: 360, withoutEnlargement: true })
    .webp({ quality: 86 })
    .toFile("src/web/chef.webp");
  const faces = JSON.parse(
    (await readFile("src/emoji.json", "utf8")).replace(/^\uFEFF/, ""),
  );
  const keep = [..."🍳🛵💌🍙🥬🥩🧂📦🌟👑💰"];
  await writeFile(
    "src/web/faces.json",
    JSON.stringify(Object.fromEntries(keep.map((k) => [k, faces[k]]))),
  );
} else {
  const dir = "dist-web/";
  const icon =
    '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#d94a18"/><g stroke="#fff7de" stroke-linecap="round" stroke-width="22" fill="none"><path d="M187 196c28-32-31-44 0-79M256 196c28-32-31-44 0-79M325 196c28-32-31-44 0-79M98 249h316M196 401h120"/></g><path d="M105 248a152 128 0 0 0 302 0Z" fill="#fff7de"/><g stroke="#87341b" stroke-linecap="round" stroke-width="15" fill="none"><path d="M196 285v10M316 285v10M228 313q28 29 56 0"/></g></svg>';
  const icons = [];
  for (const n of [192, 512]) {
    const src = "icon-" + n + ".png";
    await sharp(Buffer.from(icon))
      .resize(n)
      .png()
      .toFile(dir + src);
    icons.push({
      src,
      type: "image/png",
      sizes: n + "x" + n,
      purpose: "any maskable",
    });
  }
  await writeFile(
    dir + "manifest.webmanifest",
    JSON.stringify(
      {
        name: "食光签",
        short_name: "食光签",
        lang: "zh-CN",
        start_url: "./",
        scope: "./",
        display: "standalone",
        theme_color: "#fffbf5",
        background_color: "#fffbf5",
        icons,
      },
      null,
      2,
    ),
  );
  const files = (await readdir(dir, { recursive: true, withFileTypes: true }))
    .filter((f) => f.isFile() && f.name !== "sw.js" && f.name !== "_headers")
    .map((f) =>
      f.parentPath.replaceAll("\\", "/").endsWith("/assets")
        ? "assets/" + f.name
        : f.name,
    )
    .sort();
  const covers = files.filter((f) =>
    /^assets\/(?:in|out)\d+-.+\.webp$/.test(f),
  );
  const core = files.filter((f) => !covers.includes(f));
  const hash = createHash("sha256");
  const worker = await readFile("scripts/sw.js", "utf8");
  hash.update(worker);
  for (const f of files) hash.update(f).update(await readFile(dir + f));
  const version = hash.digest("hex").slice(0, 16);
  await writeFile(
    dir + "sw.js",
    "const VERSION=" +
      JSON.stringify(version) +
      ", FILES=" +
      JSON.stringify(core) +
      ", COVERS=" +
      JSON.stringify(covers) +
      ";\n" +
      worker,
  );
  // Pages consumes this file at deploy time. It is never a runtime asset.
  await writeFile(
    dir + "_headers",
    `/
  Cache-Control: no-cache
/index.html
  Cache-Control: no-cache
/sw.js
  Cache-Control: no-cache
/manifest.webmanifest
  Cache-Control: no-cache
/assets/*
  Cache-Control: public, max-age=31536000, immutable
`,
  );
  console.log(
    "PWA cache",
    version,
    core.length,
    "core",
    covers.length,
    "covers",
  );
}
