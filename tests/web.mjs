import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { createServer } from "node:http";
import { extname } from "node:path";
import { chromium } from "playwright";

import { distribution } from "./distribution.mjs";
const base = "dist-web/";
const assets = await readdir(base + "assets");
assert.equal(assets.filter((f) => /^(in|out)\d+-.+\.webp$/.test(f)).length, 64);
const manifest = JSON.parse(
  await readFile(base + "manifest.webmanifest", "utf8"),
);
assert.equal(manifest.display, "standalone");
assert.equal(manifest.name, "食光签");
const types = {
  ".js": "text/javascript",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".css": "text/css",
  ".html": "text/html",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};
const paths = new Set([
  "sw.js",
  "manifest.webmanifest",
  "index.html",
  ...manifest.icons.map((x) => x.src),
  ...assets.map((f) => "assets/" + f),
]);
const server = createServer(async (req, res) => {
  const file = req.url.slice("/app/".length) || "index.html";
  if (!req.url.startsWith("/app/") || !paths.has(file)) {
    res.writeHead(404).end();
    return;
  }
  res.setHeader("Content-Type", types[extname(file)]);
  res.end(await readFile(base + file));
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const url = "http://127.0.0.1:" + server.address().port + "/app/";
  await distribution(browser, url);
  await p.goto(url);
  await p.locator(".disc").waitFor();
  const size = await p.evaluate(() =>
    [
      performance.getEntriesByType("navigation")[0],
      ...performance.getEntriesByType("resource"),
    ].reduce((n, r) => n + r.encodedBodySize, 0),
  );
  console.log("initial web resources (uncompressed local HTTP)", size);
  assert.ok(size > 0 && size < 1100000);
  await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, {
    timeout: 15000,
  });
  assert.ok(
    await p.evaluate(
      async () => !!(await caches.match(new URL("index.html", location.href))),
    ),
  );
  await p.context().setOffline(true);
  await p.reload();
  await p.getByRole("navigation").getByText("美食库").click();
  assert.equal(await p.locator('.tile img[loading="lazy"]').count(), 64);
  await p.locator(".tile img").evaluateAll(async (imgs) =>
    Promise.all(
      imgs.map((i) => {
        i.loading = "eager";
        return i.decode();
      }),
    ),
  );
  await p.locator(".tile").first().click();
  await p.getByText("生成美食卡片").click();
  await p.locator(".poster-art").evaluate((i) => i.decode());
  await p.locator(".poster .modal-top button").click();
  await p.getByRole("button", { name: "加入今日菜单" }).click();
  await p.locator("dialog .modal-top button").click();
  await p.locator(".menu-button").click();
  await p.getByText("生成点餐小票", { exact: false }).click();
  await p.getByText("生成小票", { exact: true }).click();
  await p.locator(".ticket-paper img").evaluate((i) => i.decode());
  assert.deepEqual(errors, []);
  console.log("offline PWA subpath reload, 64 lazy photos, poster passed");
} finally {
  await browser.close();
  server.close();
}
