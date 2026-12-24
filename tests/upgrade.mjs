import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
async function roundTrip() {
  const { createServer } = await import("vite");
  const vite = await createServer({
    configFile: false,
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const { seed, blank } = await vite.ssrLoadModule("/src/seed.ts");
    const { shareText, parseRecipe } =
      await vite.ssrLoadModule("/src/parser.ts");
    const { matchAvoid } = await vite.ssrLoadModule("/src/store.ts");
    const recipes = seed.filter((d) => d.kind === "自己做菜");
    assert.equal(recipes.length, 160);
    for (const d of [
      ...recipes,
      { ...blank(), name: "只记名字" },
      {
        ...blank(),
        name: "煎蛋 {测试}",
        serves: 3,
        ingredients: [
          { name: "土鸡蛋　A", amount: 0.25, unit: "大勺", extra: true },
          { name: "清水", amount: 1, unit: "小汤碗", extra: false },
        ],
        steps: [{ text: "焖3分钟。\n步骤：关火。", minutes: 0 }],
        note: "换行\n\n保留。",
      },
    ]) {
      for (const n of [1, 2, 3, 4]) {
        const recipe = parseRecipe(shareText(d, n).replaceAll("\n", "\r\n"));
        assert.equal(recipe.serves, n);
        for (const k of [
          "name",
          "cuisine",
          "steps",
          "note",
          "minutes",
          "price",
          "category",
          "difficulty",
        ])
          assert.deepEqual(recipe[k], d[k], d.name + " " + k);
        assert.deepEqual(
          recipe.ingredients,
          d.ingredients.map((i) => ({
            ...i,
            amount: (i.amount * n) / d.serves,
          })),
        );
      }
    }
    for (const [word, sample] of [
      ["香菜", "芫荽"],
      ["花生", "花生米"],
      ["海鲜", "鲈鱼"],
      ["海鲜", "鲜虾"],
      ["牛肉", "牛腩"],
      ["猪肉", "五花肉"],
      ["重口麻辣", "麻辣"],
      ["牛奶/乳制品", "芝士"],
      ["糖", "冰糖"],
      ["abc", "AbC"],
    ]) {
      for (const target of [
        { name: sample },
        { note: sample },
        { tags: [sample] },
        { ingredients: [{ name: sample }] },
      ]) {
        assert.ok(matchAvoid({ ...blank(), ...target }, [word]));
      }
    }
    console.log(
      "640 built-in servings, draft, multiline custom recipe and avoid families pass",
    );
  } finally {
    await vite.close();
  }
}
export async function upgrade(p) {
  await roundTrip();
  const src =
    process.env.APP_URL || new URL("../dist/index.html", import.meta.url).href;
  const raw = await readFile("tests/v1.json", "utf8");
  const data = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("shiguang:1")));
  const nav = p.locator("nav"),
    modal = p.locator("dialog").last();
  const btn = (name, scope = p) =>
    scope
      .getByRole("button", { name, exact: typeof name === "string" })
      .first();
  const click = (name, scope) => btn(name, scope).click();
  const see = (text) =>
    modal.getByText(text, { exact: true }).first().waitFor();
  const close = () => click("关闭", modal);
  const library = () => click("美食库", nav);
  const v1 = JSON.parse(raw);
  function verify(d) {
    assert.equal(d.version, 2);
    assert.equal(d.prefs.wheelSize, 10);
    assert.equal(d.prefs.weightedSlices, false);
    assert.deepEqual(d.weekPlan, {});
    assert.ok(d.dishes.every((x) => x.blacklisted === false));
    assert.deepEqual(d.prefs.avoid, []);
    assert.deepEqual(d.prefs.customTags, []);
    assert.equal(d.prefs.theme, "warm");
    assert.equal(d.dishes.length, 256);
    assert.ok(d.dishes.every((x) => x.cuisine));
    assert.ok(!d.dishes.some((x) => x.id === "out13"));
    assert.ok(d.dishes.find((x) => x.id === "in0").favorite);
    assert.equal(d.dishes.find((x) => x.id === "in0").note, "从家里带来的配方");
    assert.deepEqual(d.history, v1.history);
    assert.deepEqual(d.menu, v1.menu);
    assert.deepEqual(d.shopping, v1.shopping);
    assert.equal(d.dishes[0].name, "旧版自创菜");
    assert.ok(d.paired);
    assert.deepEqual(d.remixed, v1.remixed);
    assert.deepEqual(d.prefs.pantry, v1.prefs.pantry);
    assert.deepEqual(
      d.pantryItems.map((i) => i.name),
      v1.prefs.pantry,
    );
    assert.equal(d.prefs.kitchenName, "食光小馆");
    assert.ok(d.dishes.every((x) => x.nutrition && x.logs.length === 0));
    assert.equal(d.collections.length, 5);
    assert.equal(d.templates.length, 3);
    assert.equal(d.aiConfig.apiKey, "");
  }
  await p.goto(src);
  const raw22 = await readFile("tests/v22.json", "utf8"),
    old22 = JSON.parse(raw22);
  const check22 = async () => {
    const d = await data();
    assert.deepEqual(
      d.pantryItems.map((i) => i.name),
      old22.prefs.pantry,
    );
    assert.ok(
      d.pantryItems.every((i) => i.id && i.addedAt && i.expiresAt && i.zone),
    );
    assert.deepEqual(d.weekPlan, old22.weekPlan);
    assert.deepEqual(d.prefs, { ...old22.prefs, kitchenName: "食光小馆" });
    assert.deepEqual(
      d.dishes
        .slice(0, old22.dishes.length)
        .map(({ nutrition, logs, ...old }) => {
          assert.ok(nutrition);
          assert.deepEqual(logs, []);
          return old;
        }),
      old22.dishes,
    );
  };
  await p.evaluate((v) => localStorage.setItem("shiguang:1", v), raw22);
  await p.reload();
  await btn("开始转盘").waitFor();
  await check22();
  await click("足迹", nav);
  await click("重置默认数据");
  await click("重置全部");
  await click("足迹", nav);
  await p.locator("input[type=file]").setInputFiles("tests/v22.json");
  await click("导入恢复");
  await check22();
  console.log(
    "v2.2 localStorage + JSON, pantry, weekly plan and settings pass",
  );
  const raw21 = await readFile("tests/v21.json", "utf8");
  const prior = JSON.parse(raw21);
  const verify21 = async () => {
    const next = await data();
    assert.deepEqual(next.prefs, {
      ...prior.prefs,
      kitchenName: "食光小馆",
      wheelSize: 10,
      weightedSlices: false,
    });
    assert.deepEqual(next.weekPlan, {});
    assert.deepEqual(
      next.dishes
        .slice(0, prior.dishes.length)
        .map(({ nutrition, logs, ...old }) => {
          assert.ok(nutrition);
          assert.deepEqual(logs, []);
          return old;
        }),
      prior.dishes.map((x) => ({ ...x, blacklisted: false })),
    );
    for (const k of ["menu", "collections", "templates", "history", "shopping"])
      assert.deepEqual(next[k], prior[k]);
  };
  await p.evaluate((x) => localStorage.setItem("shiguang:1", x), raw21);
  await p.reload();
  await btn("开始转盘").waitFor();
  await verify21();
  await click("足迹", nav);
  await click("重置默认数据");
  await click("重置全部");
  await click("足迹", nav);
  await p.locator("input[type=file]").setInputFiles("tests/v21.json");
  await click("导入恢复");
  await verify21();
  console.log("v2.1 localStorage and JSON upgrade pass");
  await p.evaluate((raw) => localStorage.setItem("shiguang:1", raw), raw);
  await p.reload();
  await btn("开始转盘").waitFor();
  verify(await data());
  await click("足迹", nav);
  await click("重置默认数据");
  await click("重置全部");
  await click("足迹", nav);
  await p.locator("input[type=file]").setInputFiles("tests/v1.json");
  await click("导入恢复");
  verify(await data());
  console.log(
    "legacy localStorage + v1 JSON, private recipe, deleted dish, shopping and history pass",
  );
  const legacy = await data();
  delete legacy.catalog;
  delete legacy.weekPlan;
  delete legacy.prefs.weightedSlices;
  delete legacy.prefs.wheelSize;
  legacy.dishes.forEach((d) => delete d.blacklisted);
  delete legacy.prefs.avoid;
  delete legacy.prefs.customTags;
  legacy.prefs.theme = "matcha";
  legacy.collections[0].name = "旧版的分组";
  legacy.templates[0].name = "旧版的套餐";
  legacy.aiConfig = {
    apiBase: "https://example.invalid",
    model: "existing",
    apiKey: "keep-user-key",
  };
  const upgraded = {
    ...legacy,
    catalog: 256,
    weekPlan: {},
    dishes: legacy.dishes.map((d) => ({ ...d, blacklisted: false })),
    prefs: {
      ...legacy.prefs,
      avoid: [],
      customTags: [],
      weightedSlices: false,
      wheelSize: 10,
    },
  };
  await p.evaluate(
    (v) => localStorage.setItem("shiguang:1", JSON.stringify(v)),
    legacy,
  );
  await p.reload();
  await btn("开始转盘").waitFor();
  assert.deepEqual(await data(), upgraded);
  await click("足迹", nav);
  await p.locator("input[type=file]").setInputFiles({
    name: "v2.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ ...legacy, aiConfig: undefined })),
  });
  await click("导入恢复");
  assert.deepEqual(await data(), upgraded);
  console.log("v2.0 localStorage and JSON migration pass");
  await click("新增菜品");
  await modal.getByLabel("菜品名称").fill("ABC私厨");
  await modal.getByLabel("私房小贴士").fill("lowSUGAR");
  await modal.getByRole("button", { name: "菜系" }).click();
  await modal
    .locator('.select-tray [role="option"][data-value="江浙本帮"]')
    .click();
  await modal.locator(".gallery summary").click();
  await click("选择封面 红烧肉", modal);
  const tag = modal.getByLabel("新建标签");
  for (const t of ["超过十二个字的标签是不能加入的", "带饭BOX", "带饭box"]) {
    await tag.fill(t);
    await tag.press("Enter");
  }
  assert.deepEqual((await data()).prefs.customTags, ["带饭BOX"]);
  await click("保存菜品");
  assert.ok(await btn("开始做菜", modal).isDisabled());
  await see("还没记下做法，点击补充");
  await click("还没记下材料，点击补充");
  await click("保存菜品");
  await p.reload();
  await library();
  const custom = (await data()).dishes[0];
  assert.equal(custom.cover, "in24");
  assert.ok(custom.tags.includes("带饭BOX"));
  await p.getByRole("button", { name: "场景" }).click();
  await p.locator('.select-tray [role="option"][data-value="带饭BOX"]').click();
  assert.equal(await p.locator(".tile").count(), 1);
  await p.getByRole("button", { name: "场景" }).click();
  await p.locator('.select-tray [role="option"][data-value=""]').click();
  await click("选吃啥", nav);
  await click(/场景筛选/);
  await click("带饭BOX", modal);
  await click(/查看 1 道候选/);
  assert.deepEqual(await p.locator(".disc text").allTextContents(), [
    "ABC私厨",
  ]);
  await click(/场景筛选/);
  await click("全局忌口管理", modal);
  await click("花生", modal);
  await click("海鲜", modal);
  await modal.getByLabel("自定义忌口").fill("LoWsugar");
  await click("添加", modal);
  await click("保存忌口", modal);
  await click(/查看 0 道候选/);
  assert.equal(await p.locator(".disc").count(), 0);
  await p.reload();
  assert.deepEqual((await data()).prefs.avoid, ["花生", "海鲜", "LoWsugar"]);
  await click(/场景筛选/);
  await btn(/已自动避开 3 项忌口/, modal).waitFor();
  const count = Number(
    (await btn(/查看 .* 道候选/, modal).innerText()).match(/\d+/)[0],
  );
  await close();
  await library();
  await loadAll();
  for (const name of ["ABC私厨", "宫保鸡丁", "蒜蓉粉丝虾", "清蒸鲈鱼"]) {
    await p
      .locator("article")
      .filter({ hasText: name })
      .getByText("含忌口")
      .first()
      .waitFor();
  }
  async function loadAll() {
    while (await p.locator(".library .more-dishes").count())
      await p.locator(".library .more-dishes").click();
  }
  assert.equal(
    await p.locator(".avoid-badge").count(),
    (await data()).dishes.length - count,
  );
  await click("隐藏含忌口菜品");
  await loadAll();
  assert.equal(await p.locator(".tile").count(), count);
  await click("隐藏含忌口菜品");
  await p.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (s) => (window.copied = s) },
    });
  });
  await click("AI 造菜 / 识谱");
  await click("复制发给外部 AI 的提示词");
  const prompt = await p.evaluate(() => window.copied);
  assert.match(prompt, /绝对不要包含以下忌口或过敏原：花生、海鲜、LoWsugar/);
  assert.match(prompt, /带饭BOX/);
  await close();
  await click("足迹", nav);
  await click("全局忌口管理");
  await click("LoWsugar", modal);
  await click("保存忌口");
  await library();
  assert.equal(custom.minutes, 0);
  assert.deepEqual(custom.steps, []);
  assert.deepEqual(custom.ingredients, []);
  const search = p.locator(".search input");
  for (const q of ["abc", "LoWsUgAr", "江浙本帮"]) {
    await search.fill(q);
    await btn("ABC私厨").waitFor();
  }
  await search.fill("abc");
  await p.getByRole("button", { name: "菜系" }).click();
  await p
    .locator('.select-tray [role="option"][data-value="川湘辣味"]')
    .click();
  assert.equal(await p.locator(".tile").count(), 0);
  await p.getByRole("button", { name: "菜系" }).click();
  await p
    .locator('.select-tray [role="option"][data-value="江浙本帮"]')
    .click();
  await btn("ABC私厨").waitFor();
  await search.fill("");
  await p.getByRole("button", { name: "菜系" }).click();
  await p.locator('.select-tray [role="option"][data-value=""]').click();
  await click("管理分组");
  await click("新建分组");
  await modal.getByLabel("分组名称").fill("周五限定");
  await click("ABC私厨", modal);
  await click("番茄炒蛋", modal);
  await click("保存分组");
  const id = (await data()).collections[0].id;
  await click("选吃啥", nav);
  await click(/场景筛选/);
  await modal.getByRole("button", { name: "从指定分组抽" }).click();
  await modal
    .locator(`.select-tray [role="option"][data-value="${id}"]`)
    .click();
  await modal.getByRole("button", { name: "菜系" }).click();
  await modal
    .locator('.select-tray [role="option"][data-value="江浙本帮"]')
    .click();
  await click(/查看 1 道候选/);
  await click("开始转盘");
  await see("今日命中");
  await see("ABC私厨");
  await close();
  await library();
  await click("管理分组");
  await click(/周五限定/, modal);
  await click("番茄炒蛋", modal);
  await modal.getByLabel("分组名称").fill("周六限定");
  await click("保存分组");
  assert.equal((await data()).collections[0].dishIds.length, 1);
  await click("管理分组");
  await click("删除分组 周六限定");
  await click("删除分组");
  await close();
  console.log(
    "empty dish, case-insensitive search, cover gallery, cuisine and collection pass",
  );
  await click("AI 造菜 / 识谱");
  const closeIcon = btn("关闭", modal);
  assert.ok(await closeIcon.locator("svg").isVisible());
  assert.ok((await closeIcon.boundingBox()).width <= 44);
  await p.screenshot({
    path: "tests/assistant-mobile.png",
    animations: "disabled",
    style: ".toast {visibility:hidden!important}",
  });
  await modal
    .getByPlaceholder(/番茄炒蛋/)
    .fill(
      "菜名：青椒土豆片\n食材：土豆2个，青椒1个，盐2克\n辅料：食用油10毫升\n步骤：1. 切薄片，泡水3分钟。2. 热锅炒5分钟。\n备注：早点控水",
    );
  await click("识别并编辑");
  await click("保存菜品");
  const parsed = (await data()).dishes[0];
  assert.equal(parsed.name, "青椒土豆片");
  assert.deepEqual(
    parsed.steps.map((s) => s.minutes),
    [3, 5],
  );
  assert.deepEqual(
    parsed.ingredients.map((x) => [x.name, x.amount, x.extra]),
    [
      ["土豆", 2, false],
      ["青椒", 1, false],
      ["盐", 2, true],
      ["食用油", 10, true],
    ],
  );
  assert.equal(parsed.minutes, 8);
  assert.equal(parsed.note, "早点控水");
  await close();
  const recipe = {
    tags: ["带饭BOX"],
    name: "鸡肉时蔬",
    ingredients: [{ name: "鸡肉", amount: 120, unit: "克", extra: false }],
    steps: [{ text: "将食材炒熟", minutes: 8 }],
    serves: 1,
  };
  await click("AI 造菜 / 识谱");
  await modal
    .getByPlaceholder(/番茄炒蛋/)
    .fill("返回结果\n" + JSON.stringify(recipe));
  await click("识别并编辑");
  assert.equal(await modal.getByLabel("菜品名称").inputValue(), recipe.name);
  await close();
  console.log("local text + JSON recipe parsing pass");
  await click("AI 造菜 / 识谱");
  await click("在线生成");
  await click("AI 接口设置");
  await click("DeepSeek");
  assert.equal(
    await modal.getByLabel("模型 Model").inputValue(),
    "deepseek-chat",
  );
  await click("通义千问");
  await modal.getByLabel("API Base").fill("https://recipe.example.invalid/v1");
  await modal.getByLabel("API Key").fill("test-token-for-intercept-only");
  await click("保存设置");
  let status = 401;
  // Shorten only the app's request deadline during the stalled-response case.
  await p.evaluate(() => {
    const original = window.setTimeout;
    window.setTimeout = (fn, ms, ...args) =>
      original(fn, ms === 45000 ? 220 : ms, ...args);
  });
  await p.route("https://recipe.example.invalid/**", async (r) => {
    const req = r.request();
    assert.equal(
      req.headers().authorization,
      "Bearer test-token-for-intercept-only",
    );
    assert.equal(req.postDataJSON().model, "qwen-plus");
    assert.match(req.postDataJSON().messages[0].content, /过敏原：花生、海鲜/);
    assert.match(req.postDataJSON().messages[0].content, /带饭BOX/);
    assert.ok(req.postDataJSON().messages[0].content.includes("鸡肉"));
    if (status === 408) {
      await new Promise((done) => setTimeout(done, 400));
      return r.abort().catch(() => {});
    }
    await r.fulfill({
      status: status === 401 ? 401 : 200,
      json: {
        choices: [
          {
            message: {
              content: status === 400 ? "garbage" : JSON.stringify(recipe),
            },
          },
        ],
      },
    });
  });
  await modal.getByPlaceholder(/鸡腿和土豆/).fill("鸡肉");
  await click("一键生成");
  await see("鉴权失败，请检查 API Key 和模型权限");
  status = 400;
  await click("一键生成");
  await modal.getByRole("alert").waitFor();
  assert.match(await modal.getByRole("alert").innerText(), /未识别/);
  status = 408;
  await click("一键生成");
  await see("等待超过 45 秒，请重试");
  status = 200;
  await click("一键生成");
  await click("微调后再存");
  await see("新增菜品");
  await close();
  await click("AI 造菜 / 识谱");
  await click("在线生成");
  await modal.getByPlaceholder(/鸡腿和土豆/).fill("鸡肉");
  await click("一键生成");
  await btn("采纳并保存").waitFor();
  await p.screenshot({
    path: "tests/preview-mobile.png",
    animations: "disabled",
    style: ".toast {visibility:hidden!important}",
  });
  await click("采纳并保存");
  await see("鸡肉时蔬");
  await close();
  assert.equal((await data()).dishes[0].name, "鸡肉时蔬");
  await click("足迹", nav);
  const [download] = await Promise.all([
    p.waitForEvent("download"),
    click("导出 JSON"),
  ]);
  const exported = await readFile(await download.path(), "utf8");
  assert.ok(!exported.includes("test-token-for-intercept-only"));
  assert.ok(!exported.includes("recipe.example.invalid"));
  const saved = JSON.parse(exported);
  assert.deepEqual(saved.dishes[0].tags, ["带饭BOX"]);
  assert.deepEqual(saved.prefs.avoid, ["花生", "海鲜"]);
  await click("删除标签 带饭BOX");
  await click("删除标签", modal);
  assert.deepEqual((await data()).prefs.customTags, []);
  assert.ok((await data()).dishes.every((d) => !d.tags.includes("带饭BOX")));
  await library();
  await click("青椒土豆片");
  await click("改造成我的做法");
  await modal
    .locator(".step-text")
    .first()
    .fill("泡水3分钟。\n再洗净；步骤：切片。");
  await modal.getByLabel("步骤分钟0").fill("0.25");
  await modal.getByLabel("步骤分钟1").fill("0");
  await modal
    .getByLabel("私房小贴士")
    .fill("备注：配菜 {可选}\n步骤：别忘了控水。");
  await click("保存菜品");
  const original = (await data()).dishes.find((d) => d.name === "青椒土豆片");
  await click("3人份");
  await click("分享这道菜");
  const shared = await p.evaluate(() => window.copied);
  assert.match(shared, /3 人份/);
  assert.match(shared, /来自「食光签」/);
  await close();
  await click("AI 造菜 / 识谱");
  await modal.getByPlaceholder(/番茄炒蛋/).fill(shared);
  await click("识别并编辑");
  await click("保存菜品");
  const cloned = (await data()).dishes[0];
  assert.notEqual(original.id, cloned.id);
  for (const key of [
    "name",
    "cuisine",
    "steps",
    "note",
    "minutes",
    "price",
    "category",
  ])
    assert.deepEqual(cloned[key], original[key]);
  assert.equal(cloned.serves, 3);
  assert.deepEqual(
    cloned.ingredients,
    original.ingredients.map((i) => ({
      ...i,
      amount: (i.amount * 3) / original.serves,
    })),
  );
  await close();
  await p.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  const out = (await data()).dishes.find((d) => d.kind === "外卖·外出");
  await p.locator(".search input").fill(out.name);
  await click(out.name);
  await click("分享这道菜");
  await click("全选文本");
  const note = await modal.locator("textarea").inputValue();
  assert.ok(
    note.includes(out.name) &&
      note.includes(out.note) &&
      note.includes("星") &&
      note.includes("人均"),
  );
  await close();
  await close();
  console.log(
    "avoid, tag CRUD, fridge-safe filters, sharing and clipboard fallback pass",
  );
  console.log(
    "mocked chat completions, authentication, format errors, adopt and export secret exclusion pass",
  );
}
