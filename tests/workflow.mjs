import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
const run = async (width, height) => {
  const context = await browser.newContext({
    viewport: { width, height },
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const p = await context.newPage(),
    errors = [];
  p.setDefaultTimeout(8500);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 140));
  });
  await p.addInitScript(() => {
    let value = "";
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (s) => {
          value = s;
        },
        readText: async () => value,
      },
    });
  });
  const btn = (name, scope = p) =>
    scope.getByRole("button", { name, exact: typeof name === "string" });
  const click = async (name, scope) => btn(name, scope).first().click();
  const data = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("shiguang:1")));
  const dialog = p.locator("dialog").last(),
    nav = p.locator("nav");
  const see = async (text) =>
    p.getByText(text, { exact: true }).first().waitFor();
  async function snap(name) {
    await p.screenshot({
      path: "tests/" + name + width + ".png",
      animations: "disabled",
      style: ".toast {visibility:hidden!important}",
    });
    assert.ok(
      await p.evaluate(() => document.body.scrollWidth <= innerWidth),
      name + " overflow",
    );
  }
  const phone = width < 700;
  await p.addInitScript((supported) => {
    const calls = (window.calls = {
      locks: [],
      released: 0,
      spoken: [],
      canceled: 0,
    });
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: supported
        ? {
            request: async (type) => {
              calls.locks.push(type);
              const lock = new EventTarget();
              lock.released = false;
              lock.release = async () => {
                calls.released++;
                lock.released = true;
                lock.dispatchEvent(new Event("release"));
              };
              return lock;
            },
          }
        : undefined,
    });
    Object.defineProperty(window, "speechSynthesis", {
      value: supported
        ? {
            getVoices: () => [
              { lang: "en-US" },
              { lang: "zh-CN", localService: true },
            ],
            speak: (line) => calls.spoken.push([line.text, line.voice.lang]),
            cancel: () => calls.canceled++,
          }
        : undefined,
    });
    if (supported)
      Object.defineProperty(window, "SpeechSynthesisUtterance", {
        value: class {
          constructor(text) {
            this.text = text;
          }
        },
      });
  }, !phone);
  async function poster(button, kind) {
    await click(button);
    const art = p.locator(".poster-art");
    await art.waitFor();
    const [w, h] = await art.evaluate(async (img) => {
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    });
    assert.equal(w, 750);
    assert.ok(h >= 1080);
    const [file] = await Promise.all([
      p.waitForEvent("download"),
      p.getByRole("link", { name: "保存图片（PNG）" }).click(),
    ]);
    assert.match(file.suggestedFilename(), /\.png$/);
    const png = await readFile(await file.path());
    assert.equal(png.toString("ascii", 1, 4), "PNG");
    assert.equal(png.readUInt32BE(16), w);
    assert.equal(png.readUInt32BE(20), h);
    if (!phone) await file.saveAs("tests/poster-" + kind + ".png");
    if (phone && kind === "recipe") await snap("poster-mobile-");
    await click("关闭", dialog);
  }
  try {
    await p.goto(
      process.env.APP_URL ||
        new URL("../dist/index.html", import.meta.url).href,
    );
    await p.evaluate(() => document.fonts.ready);
    const layout = async () => {
      await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map((img) => img.decode()));
      });
      assert.ok(
        await p.evaluate(
          () =>
            document.body.scrollWidth <= innerWidth &&
            document.documentElement.scrollWidth <= innerWidth &&
            [...document.images].every((i) => i.naturalWidth > 0),
        ),
      );
    };
    const labels = {
      warm: "暖阳厨房",
      editorial: "极简杂志",
      matcha: "抹茶日和",
      night: "深夜食堂",
    };
    const colors = [];
    for (const [theme, name] of Object.entries(labels)) {
      await click("换风格", p.locator("header"));
      await click(name, dialog);
      await p.reload();
      await p.waitForSelector('html[data-theme="' + theme + '"]');
      assert.equal((await data()).prefs.theme, theme);
      await layout();
      assert.equal(await p.locator(".disc image[clip-path]").count(), 10);
      const result = await p.evaluate(async () => {
        await Promise.allSettled(
          document
            .getAnimations()
            .filter((a) => a instanceof CSSTransition)
            .map((a) => a.finished),
        );
        const rgb = (color) =>
          color
            .match(/[\d.]+/g)
            .slice(0, 3)
            .map(Number);
        const lum = (col) =>
          rgb(col)
            .map((v) => v / 255)
            .map((u) =>
              u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4,
            )
            .reduce((s, n, i) => s + n * [0.2126, 0.7152, 0.0722][i], 0);
        const compare = (a, b) =>
          (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
        const ratios = [
          ".games .on",
          ".games button:not(.on)",
          ".paper",
          "nav .current",
          ".menu-button",
          ".soft",
          ".filters .chip",
          ".filters .select-trigger",
        ].map((sel) => {
          const node = document.querySelector(sel);
          let bg = node;
          while (getComputedStyle(bg).backgroundColor === "rgba(0, 0, 0, 0)")
            bg = bg.parentElement;
          return [
            sel,
            compare(
              getComputedStyle(node).color,
              getComputedStyle(bg).backgroundColor,
            ),
          ];
        });
        for (const txt of document.querySelectorAll(".disc text"))
          ratios.push([
            "slice",
            compare(
              getComputedStyle(txt).fill,
              getComputedStyle(txt.parentElement.firstElementChild).fill,
            ),
          ]);
        return {
          ratios,
          bg: getComputedStyle(document.querySelector(".disc path")).fill,
        };
      });
      assert.ok(
        result.ratios.every(([k, r]) => r >= 4.5),
        JSON.stringify(result.ratios),
      );
      colors.push(result.bg);
      await snap(theme + "-home-");
      await click("美食库", nav);
      await layout();
      assert.equal(await p.locator(".tile").count(), 36);
      while (await p.locator(".library .more-dishes").count())
        await p.locator(".library .more-dishes").click();
      await p.evaluate(() => window.scrollTo(0, 0));
      const images = await p
        .locator(".tile img")
        .evaluateAll((imgs) => imgs.map((i) => i.src));
      assert.equal(new Set(images).size, 256);
      assert.ok(images.every((s) => s.startsWith("data:image/webp;base64,")));
      await snap(theme + "-library-");
      await click("可乐鸡翅");
      await layout();
      await snap(theme + "-details-");
      if (!phone && theme !== "night") await poster("生成美食卡片", theme);
      await click("关闭", dialog);
      await click("选吃啥", nav);
    }
    assert.equal(new Set(colors).size, 4);
    console.log(
      width,
      "all four themes, photo assets, contrast and persistence pass",
    );
    if (phone) await click(/场景筛选/);
    const filter = p.locator(".filters:visible");
    await click("自己做菜", filter);
    await click("晚餐", filter);
    if (phone) await click(/查看 .* 道候选/);
    await click("开始转盘");
    await see("今日命中");
    const winner = await dialog.locator("h1").innerText();
    const verify = async () => {
      const actual = await p.locator(".disc>g:last-child").evaluate((g) => {
        const list = Array.from(g.children);
        return list[
          Math.round(
            (-g.transform.baseVal.getItem(0).angle / 360) * list.length +
              list.length * 100,
          ) % list.length
        ].querySelector("text").textContent;
      });
      assert.equal(actual, await dialog.locator("h1").innerText());
    };
    await verify();
    await p.evaluate(() => {
      const group = document.querySelector(".disc>g:last-child");
      window.moves = [];
      new MutationObserver(() =>
        window.moves.push(
          group.transform.baseVal.getItem?.length &&
            group.transform.baseVal.numberOfItems
            ? group.transform.baseVal.getItem(0).angle
            : 0,
        ),
      ).observe(group, { attributes: true, attributeFilter: ["transform"] });
    });
    await click(/排除再转/);
    await see("今日命中");
    await verify();
    await snap("hit-");
    await poster("生成分享图", "hit");
    const moves = await p.evaluate(() => window.moves);
    assert.ok(
      moves.length > 3 &&
        moves[0] === 0 &&
        moves[1] < 180 &&
        moves.every((a, i) => !i || a >= moves[i - 1]),
      moves.slice(0, 5).join(","),
    );
    assert.notEqual(winner, await dialog.locator("h1").innerText());
    await click("加入今日菜单");
    assert.equal((await data()).menu.length, 1);
    console.log(width, "wheel + exclusion pass");
    await click("老虎机");
    await click("1荤1素");
    await click("锁定");
    const locked = await p.locator(".reel").first().innerText();
    await click("摇一摇");
    await btn("摇一摇").waitFor();
    assert.equal(locked, await p.locator(".reel").first().innerText());
    await click(/整套加入菜单/);
    assert.ok((await data()).shopping.length);
    await click("滑卡盲选");
    await click("双人默契");
    await click(/开始盲选/);
    await snap("swipe-");
    for (let i = 0; i < 10; i++) await click(i === 0 ? "喜欢" : "跳过");
    await see("请把手机交给「TA」");
    await click(/我是TA/);
    for (let i = 0; i < 10; i++) await click("喜欢");
    await see("双人默契交集");
    assert.equal(await p.locator(".game .chip").count(), 1);
    await poster("生成默契海报", "duo");
    await click("随机选一道");
    await click("查看做法");
    await click("关闭");
    await click("美食 PK");
    for (let i = 0; i < 7; i++)
      await p.locator(".battle button").first().click();
    await poster("生成分享图", "pk");
    await click("关闭", dialog);
    console.log(width, "slots, duo and tournament pass");
    await click("美食库", nav);
    await click("冰箱找菜");
    await click("番茄");
    await click(/用这 .* 道差 1 样料的菜开转/);
    await btn("退出限定").waitFor();
    await click("退出限定");
    await click("美食库", nav);
    await click("冰箱找菜");
    await click("鸡蛋");
    assert.match(
      await p.locator(".library article").first().innerText(),
      /100%/,
    );
    const ready = await p
      .locator(".library article")
      .filter({ hasText: "立刻能做" })
      .locator("h3")
      .allTextContents();
    await click("🎡 用这 " + ready.length + " 道能做的菜开转");
    assert.deepEqual(
      (await p.locator(".disc text").allTextContents()).sort(),
      ready.sort(),
    );
    await click("美食 PK");
    await p
      .locator(".battle h3")
      .nth(ready.length - 1)
      .waitFor();
    assert.deepEqual(
      (await p.locator(".battle h3").allTextContents()).sort(),
      ready,
    );
    await click("滑卡盲选");
    await btn("开始盲选 · " + ready.length + " 道").waitFor();
    await click("老虎机");
    await click("大转盘");
    await click("开始转盘");
    await see("今日命中");
    assert.ok(ready.includes(await dialog.locator("h1").innerText()));
    await click("关闭", dialog);
    await click("退出限定");
    assert.equal(await p.locator(".disc text").count(), 10);
    await click("美食库", nav);
    await p.getByPlaceholder("搜菜名、食材、菜系、店铺").fill("番茄炒蛋");
    await click("番茄炒蛋");
    await click("1人份");
    await see("1.5 个");
    await click("2人份");
    await see("3 个");
    await snap("recipe");
    await poster("生成美食卡片", "recipe");
    await click("改造成我的做法");
    await click("保存菜品");
    assert.equal(
      (await data()).dishes.find((d) => d.id === "in7").modified,
      false,
    );
    await click("改造成我的做法");
    await p.getByLabel("用量0", { exact: true }).fill("5");
    await p.locator(".step-text").first().fill("改造第一步");
    await p.getByLabel("步骤分钟0", { exact: true }).fill("0.05");
    await click("保存菜品");
    await see("我的私房版");
    await p.reload();
    await click("美食库", nav);
    await click("番茄炒蛋");
    await see("5 个");
    await see("改造第一步");
    await click("3人份");
    await click("开始做菜");
    if (phone) {
      assert.equal(await btn("朗读这一步").count(), 0);
      assert.equal(await p.getByText("屏幕常亮中").count(), 0);
    } else {
      await see("屏幕常亮中");
      await click("朗读这一步");
      assert.deepEqual(await p.evaluate(() => window.calls.spoken), [
        ["改造第一步", "zh-CN"],
      ]);
      await click("自动朗读");
      await click("下一步");
      await p.waitForFunction(
        () =>
          window.calls.spoken.at(-1)[0] ===
          document.querySelector(".cook-step h2").innerText,
      );
      await click("上一步");
      await p.waitForFunction(
        () => window.calls.spoken.at(-1)[0] === "改造第一步",
      );
      await p.evaluate(() => {
        for (const value of ["hidden", "visible"]) {
          Object.defineProperty(document, "visibilityState", {
            configurable: true,
            value,
          });
          document.dispatchEvent(new Event("visibilitychange"));
        }
      });
      await see("屏幕常亮中");
      await snap("cooking-");
    }
    await click(/开始计时/);
    await dialog.locator(".materials summary").click();
    await click(/番茄 7.5 个/, dialog);
    assert.equal(await dialog.locator(".materials .checked").count(), 1);
    assert.equal(await p.locator(".alarms button").count(), 1);
    if (!phone) {
      await see("屏幕常亮中");
      assert.equal(await p.evaluate(() => window.calls.released), 1);
    }
    const action = await btn(/开始计时/, dialog).boundingBox();
    const surface = await dialog.boundingBox();
    assert.ok(
      action.y >= surface.y &&
        action.y + action.height <=
          Math.min(height, surface.y + surface.height),
      JSON.stringify({ action, surface }),
    );
    if (phone) {
      const clock = await p.locator(".alarms").boundingBox(),
        x = await btn("关闭", dialog).boundingBox();
      assert.ok(
        clock.x + clock.width <= x.x ||
          clock.y + clock.height <= x.y ||
          x.y + x.height <= clock.y ||
          x.x + x.width <= clock.x,
      );
      assert.ok(
        await dialog
          .locator(".material-list")
          .evaluate(
            (el) =>
              el.clientHeight <= innerHeight * 0.28 &&
              el.scrollHeight > el.clientHeight,
          ),
      );
    }
    await snap("materials-");
    await dialog.locator(".materials summary").click();
    await click("下一步");
    await click(/开始计时/);
    assert.equal(await p.locator(".alarms button").count(), 2);
    await see("叮！时间到啦");
    await click("知道啦");
    await p.locator(".alarms button").click();
    const before = await p.evaluate(() => window.calls.canceled);
    await click("返回菜谱");
    if (!phone) {
      await p.waitForFunction(
        (n) => window.calls.released === 2 && window.calls.canceled > n,
        before,
      );
      assert.deepEqual(await p.evaluate(() => window.calls.locks), [
        "screen",
        "screen",
      ]);
      await p.evaluate(() =>
        Object.defineProperty(navigator, "wakeLock", {
          value: {
            request: async () => {
              throw Error("denied");
            },
          },
        }),
      );
      await click("开始做菜");
      await click("下一步");
      assert.equal(await p.getByText("屏幕常亮中").count(), 0);
      await click("返回菜谱");
    }
    await click("改造成我的做法");
    await click("恢复系统推荐做法");
    await click("恢复推荐");
    await see("2 个");
    console.log(width, "recipe, persistence, timers and reset pass");
    await click(/番茄 2 个/, dialog);
    await click(/加入买菜清单/);
    await click("加入今日菜单", dialog);
    await click("关闭");
    await click("番茄鸡蛋面");
    await click(/番茄 2 个/, dialog);
    await click(/加入买菜清单/);
    await click("关闭");
    await click(/^清单/, nav);
    const checkTomato = async () => {
      const tomato = (await data()).shopping.find((x) => x.name === "番茄");
      assert.equal(tomato.sources.in7.amount + tomato.sources.in17.amount, 4);
    };
    await checkTomato();
    await click("汇总本餐食材到买菜清单");
    await checkTomato();
    await click("复制微信清单");
    assert.match(
      await p.evaluate(() => navigator.clipboard.readText()),
      /番茄/,
    );
    await poster("生成菜单海报", "menu");
    await p.getByPlaceholder("今晚由谁掌勺？").fill("小厨");
    await click("存为常用套餐");
    await dialog.getByLabel("套餐名称").fill("今晚两人餐");
    await click("保存套餐");
    const saved = (await data()).menu;
    await click("全部确认开吃");
    await click("套用套餐模板");
    await click("同步汇总买菜清单");
    await click("载入菜单", dialog);
    assert.deepEqual((await data()).menu, saved);
    await checkTomato();
    await click("全部确认开吃");
    await click("足迹", nav);
    await see("初出茅庐");
    await see("预计餐饮花费");
    await see("常吃菜系 · 前五名");
    const spending = (await data()).history
      .flatMap((x) => x.items)
      .reduce((s, i) => s + i.price * i.count, 0);
    assert.equal(await p.locator(".ledger strong").innerText(), "¥" + spending);
    assert.ok((await p.locator(".flavor-line").count()) > 0);
    await click("本月");
    assert.equal(await p.locator(".ledger strong").innerText(), "¥" + spending);
    assert.ok((await data()).history.length === 2);
    await click("存为常用套餐");
    await dialog.getByLabel("套餐名称").fill("历史搭配");
    await click("保存套餐");
    assert.equal((await data()).templates[0].name, "历史搭配");
    await snap("calendar");
    const download = p.waitForEvent("download");
    await click("导出 JSON");
    const raw = await readFile(await (await download).path(), "utf8");
    const history = (await data()).history;
    await click("重置默认数据");
    await click("重置全部");
    assert.equal((await data()).history.length, 0);
    await click("足迹", nav);
    await p.locator("input[type=file]").setInputFiles({
      name: "backup.json",
      mimeType: "application/json",
      buffer: Buffer.from(raw),
    });
    await click("导入恢复");
    await click("足迹", nav);
    assert.deepEqual((await data()).history, history);
    await click("复刻这顿菜单");
    assert.ok((await data()).menu.length);
    assert.deepEqual(errors, []);
    console.log(
      width,
      "shopping, clipboard, calendar, import/export and replay pass",
    );
  } catch (e) {
    await p.screenshot({ path: "tests/fail" + width + ".png" });
    throw e;
  } finally {
    await context.close();
  }
};
try {
  const results = await Promise.allSettled([run(1366, 800), run(390, 844)]);
  for (const x of results)
    if (x.status === "rejected") {
      console.error(x.reason);
      process.exitCode = 1;
    }
} finally {
  await browser.close();
}
