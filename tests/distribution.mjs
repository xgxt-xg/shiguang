import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

export async function distribution(browser, url) {
  const headers = await readFile("dist-web/_headers", "utf8");
  for (const route of ["/", "/index.html", "/sw.js", "/manifest.webmanifest"])
    assert.ok(headers.includes(route + "\n  Cache-Control: no-cache\n"));
  assert.ok(
    headers.includes(
      "/assets/*\n  Cache-Control: public, max-age=31536000, immutable",
    ),
  );
  assert.ok(!(await readFile("dist-web/sw.js", "utf8")).includes("_headers"));
  const errors = [];
  async function setup(userAgent, init) {
    const p = await browser.newPage({
      viewport: { width: 360, height: 780 },
      userAgent,
    });
    p.setDefaultTimeout(6500);
    p.on("pageerror", (e) => errors.push(e.message));
    if (init) await p.addInitScript(init);
    await p.goto(url);
    await p.locator(".disc").waitFor();
    assert.equal(
      await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
      false,
    );
    return p;
  }
  const journal = (p) => p.locator("nav").getByText("足迹").click();
  const install = (p) => p.getByText("安装到手机桌面");
  const apk = (p) => p.getByText("下载安卓安装包");
  const page = await setup("Android");
  await page.evaluate(() => {
    window.dispatchEvent(
      Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
        prompt: async () => {
          window.prompted = true;
        },
        userChoice: Promise.resolve({ outcome: "accepted" }),
      }),
    );
  });
  await page.getByLabel("关闭安装提示").click();
  await install(page).waitFor({ state: "hidden" });
  await journal(page);
  if (await apk(page).count())
    assert.match(await apk(page).getAttribute("href"), /^https:\/\//);
  await install(page).click();
  assert.ok(await page.evaluate(() => window.prompted));
  await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
  await page.reload();
  await journal(page);
  assert.equal(await install(page).count(), 0);
  await page.close();
  const standalone = await setup("Android", () => {
    const match = window.matchMedia.bind(window);
    window.matchMedia = (q) =>
      q.includes("display-mode") ? { matches: true } : match(q);
  });
  await journal(standalone);
  assert.equal(await install(standalone).count(), 0);
  await standalone.close();
  for (const ua of ["Android MicroMessenger/8.0", "Android QQ/9.0"]) {
    const p = await setup(ua);
    await install(p).click();
    await p
      .locator("dialog")
      .getByText(/默认浏览器打开/)
      .waitFor();
    await p.getByText("知道了").click();
    await journal(p);
    if (await apk(p).count()) {
      await apk(p).click();
      await p
        .locator("dialog")
        .getByText(/默认浏览器打开/)
        .waitFor();
      await p.getByText("知道了").click();
    }
    await p.getByRole("button", { name: "导出 JSON", exact: true }).click();
    await p.getByRole("status").filter({ hasText: "默认浏览器打开" }).waitFor();
    await p.close();
  }
  const native = await setup("Android", () => {
    window.androidBridge = {};
    window.exports = [];
    window.shares = [];
    window.Capacitor = {
      PluginHeaders: [
        {
          name: "App",
          methods: [
            { name: "addListener", rtype: "callback" },
            { name: "exitApp", rtype: "promise" },
          ],
        },
        {
          name: "Filesystem",
          methods: [{ name: "writeFile", rtype: "promise" }],
        },
        { name: "Share", methods: [{ name: "share", rtype: "promise" }] },
      ],
      nativeCallback: (plugin, method, options, callback) => {
        if (options.eventName === "backButton") window.back = callback;
        return "1";
      },
      nativePromise: async (plugin, method, options) => {
        if (method === "exitApp") window.exited = true;
        if (method === "writeFile") {
          window.exports.push(options);
          return { uri: "file:///cache/" + options.path };
        }
        if (method === "share") window.shares.push(options.files[0]);
      },
    };
  });
  await native.waitForFunction(() => !!window.back);
  assert.equal(
    await native.evaluate(
      async () => (await navigator.serviceWorker.getRegistrations()).length,
    ),
    0,
  );
  await journal(native);
  assert.equal(
    (await install(native).count()) + (await apk(native).count()),
    0,
  );
  await native.getByRole("button", { name: "导出 JSON", exact: true }).click();
  await native.waitForFunction(() => window.shares.length === 1);
  await native.getByText("导出 Markdown 菜谱书").click();
  await native.waitForFunction(() => window.shares.length === 2);
  await native.locator("nav").getByText("美食库").click();
  await native.locator(".tile").first().click();
  await native.getByText("生成美食卡片").click();
  await native.getByText("保存图片（PNG）").click();
  await native.waitForFunction(() => window.shares.length === 3);
  async function back(count) {
    await native.evaluate(() => window.back());
    await native.waitForFunction(
      (n) => document.querySelectorAll("dialog[open]").length === n,
      count,
    );
  }
  await back(1);
  await native.getByRole("button", { name: "加入今日菜单" }).click();
  await back(0);
  await native.locator(".menu-button").click();
  await native.getByText("生成点餐小票").click();
  await native.getByText("生成小票", { exact: true }).click();
  await native.getByText("保存小票（PNG）").click();
  await native.waitForFunction(() => window.shares.length === 4);
  const [files, shares] = await native.evaluate(() => [
    window.exports,
    window.shares,
  ]);
  assert.deepEqual(
    shares,
    files.map((x) => "file:///cache/" + x.path),
  );
  assert.ok(
    files.every(
      (x) => x.directory === "CACHE" && x.path.startsWith("exports/"),
    ),
  );
  assert.equal(files[0].encoding, "utf8");
  assert.ok(!("aiConfig" in JSON.parse(files[0].data)));
  assert.ok(files[1].path.endsWith(".md") && files[1].data.includes("食光签"));
  assert.ok(
    files.slice(2).every((x) => x.data.startsWith("iVBOR") && !x.encoding),
  );
  await back(0);
  await back(0);
  await native.locator(".disc").waitFor();
  await back(0);
  await native.getByText(/再按一次返回键/).waitFor();
  assert.equal(await native.evaluate(() => !!window.exited), false);
  await back(0);
  await native.waitForFunction(() => window.exited);
  await native.close();
  assert.deepEqual(errors, []);
  console.log(
    "Pages headers, install UI, WeChat/QQ, simulated Android back, shares and SW exclusion passed",
  );
}
