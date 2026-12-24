import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
export async function experience(p) {
  const nav = p.locator("nav"),
    modal = p.locator("dialog").last();
  const btn = (name, root = p) =>
    root.getByRole("button", { name, exact: typeof name === "string" }).first();
  const click = (name, root) => btn(name, root).click(),
    close = () => click("关闭", modal);
  const ds = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("shiguang:1")));
  const library = () => click("美食库", nav),
    lists = () => click(/^清单/, nav);
  const snap = async (name) => {
    await p.screenshot({
      path: "tests/v23-" + name + ".png",
      animations: "disabled",
      style: ".toast{visibility:hidden!important}",
    });
    assert.ok(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll("dialog")].every(
            (d) => d.scrollWidth <= d.clientWidth + 1,
          ),
      ),
      name,
    );
  };
  await p.setViewportSize({ width: 390, height: 844 });
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await click("静音");
  const state = await ds();
  assert.equal(new Set(state.dishes.map((d) => d.nutrition)).size, 4);
  state.aiConfig = {
    apiKey: "private-key-only-in-browser",
    apiBase: "https://private.invalid",
    model: "private-model",
  };
  await p.evaluate(
    (d) => localStorage.setItem("shiguang:1", JSON.stringify(d)),
    state,
  );
  await p.reload();
  await library();
  await click("冰箱找菜");
  await click("番茄");
  await click("鸡蛋");
  await click("鸡胸肉");
  await click("调整库存 鸡蛋");
  await click("冷冻", modal);
  assert.equal(await modal.getByLabel("剩余天数").inputValue(), "30");
  await click("保存库存");
  await click("冷冻", p.locator(".stock"));
  assert.equal(await p.locator(".stock-item").count(), 1);
  await click("全部", p.locator(".stock"));
  await click("调整库存 番茄");
  await modal.getByLabel("剩余天数").fill("0");
  await click("保存库存");
  for (const tone of ["red", "yellow", "green-light"])
    assert.equal(await p.locator(".stock-item." + tone).count(), 1);
  await p.locator(".stock").scrollIntoViewIfNeeded();
  await snap("fridge");
  await click("调整库存 鸡胸肉");
  await modal.getByLabel("剩余天数").fill("-1");
  await click("保存库存");
  assert.match(await p.locator(".stock-item").first().innerText(), /已过期/);
  await click("AI 造菜 / 识谱");
  await click("使用冰箱食材");
  assert.equal(
    await modal.getByPlaceholder(/鸡腿和土豆/).inputValue(),
    "番茄、鸡蛋",
  );
  await close();
  await click("调整库存 鸡胸肉");
  await modal.getByLabel("剩余天数").fill("2");
  await click("保存库存");
  await p.reload();
  assert.deepEqual((await ds()).prefs.pantry, ["番茄", "鸡蛋", "鸡胸肉"]);
  await btn("一键清仓开转").waitFor();
  await snap("clearance");
  await click("一键清仓开转");
  await modal.locator("h1").waitFor();
  const winner = await modal.locator("h1").innerText();
  assert.ok(
    state.dishes
      .find((d) => d.name === winner)
      .ingredients.some((i) => ["番茄", "鸡胸肉"].includes(i.name)),
  );
  await close();
  await click("退出限定");
  await lists();
  await p.getByPlaceholder("顺便买盒牛奶…").fill("香菇");
  await click("添加");
  await click("香菇");
  await click("放入冰箱");
  assert.ok((await ds()).prefs.pantry.includes("香菇"));
  await library();
  for (const name of ["番茄炒蛋", "番茄牛腩"]) {
    await click(name);
    await click("加入今日菜单", modal);
    await close();
  }
  await lists();
  await click(/生成点餐小票/);
  await modal.getByLabel("小馆名").fill("橘子巷小馆");
  await modal.getByLabel("食客称呼").fill("阿桔");
  await modal.getByLabel("掌勺称呼").fill("小满");
  await modal.getByRole("button", { name: "结算方式" }).click();
  await modal
    .locator('.select-tray [role="option"][data-value="今晚免洗碗券"]')
    .click();
  await modal.getByLabel("食客许愿").fill("多一点番茄汁，留着拌饭。");
  await click("生成小票");
  assert.equal(
    await modal.locator(".ticket-paper img").evaluate(async (i) => {
      await i.decode();
      return i.naturalWidth;
    }),
    780,
  );
  await snap("receipt-preview");
  const [png] = await Promise.all([
    p.waitForEvent("download"),
    modal.getByRole("link", { name: /保存小票/ }).click(),
  ]);
  assert.equal(
    (await readFile(await png.path())).toString("ascii", 1, 4),
    "PNG",
  );
  await png.saveAs("tests/v23-ticket.png");
  await close();
  assert.equal((await ds()).prefs.kitchenName, "橘子巷小馆");
  await click("一桌菜统筹开做");
  const times = await modal
    .locator(".time-row")
    .evaluateAll((rows) => rows.map((r) => Number(r.dataset.at)));
  assert.deepEqual(
    times,
    [...times].sort((a, b) => a - b),
  );
  assert.equal(times[0], 0);
  const t = state.dishes.find((d) => d.name === "番茄牛腩").minutes - 10;
  assert.equal(
    await modal
      .locator(".time-row")
      .filter({ hasText: "番茄炒蛋" })
      .first()
      .getAttribute("data-at"),
    String(t),
  );
  await modal.locator("summary").click();
  assert.match(
    await modal.locator(".material-list").innerText(),
    /番茄\s*5 个/,
  );
  await click(/开始计时/, modal);
  assert.equal(await p.locator(".alarms button").count(), 1);
  await p.locator(".alarms button").click();
  await snap("timeline");
  await close();
  await click("全部确认开吃");
  await click("一键消耗");
  assert.deepEqual((await ds()).prefs.pantry, ["鸡胸肉", "香菇"]);
  console.log(
    "fridge, expiring pool, checkout, ticket and multi-dish timeline pass",
  );
  await p.evaluate(() => {
    window.speechTest = { starts: 0, stops: 0, read: [] };
    window.SpeechRecognition = class {
      start() {
        window.rec = this;
        window.speechTest.starts++;
      }
      stop() {
        window.speechTest.stops++;
      }
    };
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        speak: (s) => window.speechTest.read.push(s.text),
        cancel: () => {},
        getVoices: () => [],
      },
    });
  });
  await library();
  await click("番茄炒蛋");
  await click("开始做菜");
  await click("语音口令");
  const say = (phrase) =>
    p.evaluate(
      (s) =>
        window.rec.onresult({
          resultIndex: 0,
          results: [{ 0: { transcript: s }, isFinal: true }],
        }),
      phrase,
    );
  await p.waitForFunction(() => !!window.rec);
  await say("下一步。");
  await modal.getByText("第 2 / 4 步").waitFor();
  await say("上一步");
  await modal.getByText("第 1 / 4 步").waitFor();
  await say("再念一遍");
  assert.equal(
    await p.evaluate(() => window.speechTest.read[0]),
    await modal.locator(".cook-step h2").innerText(),
  );
  await say("看材料");
  await modal.locator(".materials[open]").waitFor();
  await say("开始计时");
  await p.locator(".alarms button").waitFor();
  const x = await btn("关闭", modal).boundingBox(),
    clock = await p.locator(".alarms").boundingBox(),
    action = await btn(/开始计时/, modal).boundingBox(),
    box = await modal.boundingBox();
  assert.ok(
    clock.x + clock.width <= x.x &&
      action.y + action.height <= box.y + box.height,
  );
  await snap("voice");
  await p.locator(".alarms button").click();
  await p.evaluate(() => window.rec.onend());
  await p.waitForFunction(() => window.speechTest.starts === 2);
  for (let i = 2; i <= 4; i++) {
    await say("下一条");
    await modal.getByText("第 " + i + " / 4 步").waitFor();
  }
  await click("完成做菜");
  await click(/封神了/);
  assert.equal(await p.evaluate(() => window.speechTest.stops), 1);
  await modal.getByPlaceholder(/记一句心得/).fill("下次留两勺番茄汁");
  const { default: sharp } = await import("sharp");
  const photo = await sharp("src/covers/in7.webp")
    .resize(840, 840)
    .png()
    .toBuffer();
  await modal
    .locator("input[type=file]")
    .setInputFiles({ name: "test.png", mimeType: "image/png", buffer: photo });
  await modal.locator(".log-photo").waitFor();
  assert.equal(
    await modal.locator(".log-photo").evaluate(async (i) => {
      await i.decode();
      return Math.max(i.naturalWidth, i.naturalHeight);
    }),
    600,
  );
  await snap("check-in");
  await click("保存打卡");
  await modal.getByText("下次留两勺番茄汁").waitFor();
  await snap("log");
  const logged = (await ds()).dishes.find((d) => d.id === "in7").logs[0];
  assert.equal(logged.verdict, "great");
  assert.match(logged.photo, /^data:image\/(webp|jpeg)/);
  await close();
  await click("AI 造菜 / 识谱");
  await modal
    .getByPlaceholder(/番茄炒蛋/)
    .fill(
      "🔥家人们谁懂啊！！✨\n🍳香菇滑鸡🔥\n准备食材：鸡胸肉200克、香菇4朵、盐2克\n详细教程👇\n1️⃣ 鸡胸肉切片，腌制5分钟。\n2️⃣ 加入香菇炒8分钟至熟。\n太香了！赶紧收藏！\n#减脂餐 #家常菜 #一人食",
    );
  await click("识别并编辑");
  assert.equal(await modal.getByLabel("菜品名称").inputValue(), "香菇滑鸡");
  await modal.getByRole("button", { name: "营养倾向" }).click();
  await modal
    .locator('.select-tray [role="option"][data-value="高蛋白"]')
    .click();
  await click("保存菜品");
  await close();
  const parsed = (await ds()).dishes[0];
  assert.deepEqual(
    parsed.steps.map((x) => x.minutes),
    [5, 8],
  );
  assert.deepEqual(
    parsed.ingredients.map((i) => i.name),
    ["鸡胸肉", "香菇", "盐"],
  );
  await p.getByRole("button", { name: "营养倾向" }).click();
  await p.locator('.select-tray [role="option"][data-value="高蛋白"]').click();
  await btn("香菇滑鸡").waitFor();
  await click("选吃啥", nav);
  await click(/场景筛选/);
  await modal.getByRole("button", { name: "营养倾向" }).click();
  await modal
    .locator('.select-tray [role="option"][data-value="轻卡低脂"]')
    .click();
  await click(/查看 .* 道候选/);
  const pool = await p
    .locator(".disc [data-name]")
    .evaluateAll((ns) => ns.map((n) => n.dataset.name));
  assert.ok(
    pool.length > 0 &&
      pool.every((n) =>
        state.dishes.some((d) => d.name === n && d.nutrition === "轻卡低脂"),
      ),
  );
  await lists();
  await click("本周计划");
  await click("一键智能排一周");
  await click("轻卡低脂优先", modal);
  await click("生成本周计划");
  const plan = (await ds()).weekPlan;
  assert.equal(
    state.dishes.find((d) => d.id === plan["0-dinner"][1].id).nutrition,
    "轻卡低脂",
  );
  await click("足迹", nav);
  const [book] = await Promise.all([
    p.waitForEvent("download"),
    click("导出 Markdown 菜谱书"),
  ]);
  assert.match(book.suggestedFilename(), /^食光签菜谱书-.*\.md$/);
  const md = await readFile(await book.path(), "utf8");
  for (const t of [
    "## 自己做菜",
    "### 家常小炒",
    "香菇滑鸡",
    "我的实战日记",
    "下次留两勺番茄汁",
    "## 外卖·外出",
  ])
    assert.ok(md.includes(t));
  assert.doesNotMatch(
    md,
    /private-key|private\.invalid|private-model|aiConfig/,
  );
  const [backup] = await Promise.all([
    p.waitForEvent("download"),
    click("导出 JSON"),
  ]);
  const raw = await readFile(await backup.path(), "utf8");
  assert.ok(!raw.includes("private-key"));
  const before = await ds();
  await p.locator("input[type=file]").setInputFiles({
    name: "latest.json",
    mimeType: "application/json",
    buffer: Buffer.from(raw),
  });
  await click("导入恢复");
  assert.deepEqual(await ds(), before);
  await click("番茄炒蛋");
  await click("删除日记", modal);
  await click("删除记录", modal);
  await close();
  assert.deepEqual((await ds()).dishes.find((d) => d.id === "in7").logs, []);
  console.log(
    "voice commands, diary, social caption parser, nutrition and Markdown/JSON privacy pass",
  );
}
