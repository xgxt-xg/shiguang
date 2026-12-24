import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "vite";
import { chromium } from "playwright";

const vite = await createServer({
  configFile: false,
  server: { middlewareMode: true, watch: null, hmr: false },
  optimizeDeps: { noDiscovery: true },
});
const sample = async (version) =>
  JSON.parse(await readFile("tests/v" + version + ".json", "utf8"));
const old = await sample(23);
try {
  const { seed } = await vite.ssrLoadModule("/src/seed.ts");
  const { restore, fresh, removeDishes, section, pantryDefaults } =
    await vite.ssrLoadModule("/src/store.ts");
  const { categories, cuisines, nutritionTypes, times, scenes, tastes } =
    await vite.ssrLoadModule("/src/model.ts");
  const home = seed.filter((d) => d.kind === "自己做菜");
  assert.equal(home.length, 160);
  assert.equal(seed.filter((d) => d.kind === "外卖·外出").length, 96);
  assert.deepEqual(
    categories.map((c) => home.filter((d) => d.category === c).length),
    [60, 45, 20, 25, 10],
  );
  assert.equal(seed.length, 256);
  assert.equal(new Set(seed.map((d) => d.name.trim())).size, 256);
  const additions = [
    ...Array.from({ length: 120 }, (_, i) => "in" + (i + 40)),
    ...Array.from({ length: 72 }, (_, i) => "out" + (i + 24)),
  ];
  assert.deepEqual(
    seed.map((d) => d.id),
    [...old.dishes.map((d) => d.id), ...additions],
  );
  assert.deepEqual(
    seed.slice(0, 64).map((d) => d.name),
    old.dishes.map((d) => d.name),
  );
  for (const d of seed) {
    assert.ok(
      d.price > 0 &&
        d.note.trim() &&
        cuisines.includes(d.cuisine) &&
        nutritionTypes.includes(d.nutrition) &&
        categories.includes(d.category),
      d.name,
    );
    for (const group of [times, scenes, tastes])
      assert.ok(
        group.some((t) => d.tags.includes(t)),
        d.name,
      );
    if (d.kind === "自己做菜") {
      assert.ok(
        d.ingredients.some((x) => !x.extra) &&
          d.ingredients.some((x) => x.extra),
        d.name,
      );
      assert.ok(
        d.steps.length >= 3 &&
          d.steps.every((x) => x.minutes > 0 && x.text.trim()),
        d.name,
      );
      for (const i of d.ingredients)
        assert.ok(
          i.name &&
            i.unit &&
            Number.isFinite(i.amount) &&
            i.amount > 0 &&
            section(i) !== "其他",
          i.name,
        );
    }
  }
  for (const [group, names] of [
    ["肉蛋水产", "鸭肉 羊肉 肥牛 蟹 鱿鱼 蛤蜊 腊肠"],
    [
      "蔬菜水果",
      "菌菇 杏鲍菇 金针菇 莲藕 山药 西葫芦 豆芽 四季豆 包菜 生菜 娃娃菜 丝瓜",
    ],
    ["调料干货", "年糕 河粉 乌冬 芝士"],
  ]) {
    for (const name of names.split(" ")) {
      assert.equal(section({ name, extra: false }), group, name);
      assert.equal(pantryDefaults(name)[0], "冷藏", name);
    }
  }
  assert.deepEqual(restore(JSON.stringify(fresh())), fresh());
  for (const version of [1, 21, 22, 23]) {
    const src = await sample(version);
    const d = restore(JSON.stringify(src));
    assert.equal(d.catalog, 256);
    assert.deepEqual(
      d.dishes.slice(-192).map((d) => d.id),
      additions,
    );
    assert.equal(
      d.dishes.length,
      src.dishes.length + (version === 1 ? 218 : 192),
    );
    assert.deepEqual(
      d.dishes.slice(0, src.dishes.length).map((d) => d.id),
      src.dishes.map((d) => d.id),
    );
    for (const key of [
      "shopping",
      "menu",
      "collections",
      "templates",
      "weekPlan",
      "pantryItems",
      "history",
      "remixed",
    ])
      if (src[key]) assert.deepEqual(d[key], src[key]);
    for (const key of Object.keys(src.prefs))
      assert.deepEqual(d.prefs[key], src.prefs[key]);
    if (version === 23) assert.deepEqual(d.dishes.slice(0, 64), src.dishes);
    const reduced = {
      ...src,
      ...removeDishes({ ...d, dishes: src.dishes }, ["in7", "out2"]),
    };
    const next = restore(JSON.stringify(reduced));
    assert.ok(!next.dishes.some((d) => ["in7", "out2"].includes(d.id)));
    Object.assign(next, removeDishes(next, ["in100", "out95"]));
    assert.deepEqual(restore(JSON.stringify(next)), next);
  }
  console.log(
    "256 recipes, stable IDs, shopping sections, v1/v21/v22/v23 append-only and reimport passed",
  );
} finally {
  await vite.close();
}
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
try {
  const p = await browser.newPage({ viewport: { width: 360, height: 780 } });
  p.setDefaultTimeout(7000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const source = new URL("../dist/index.html", import.meta.url).href;
  await p.goto(source);
  const store = async (raw) => {
    await p.evaluate((s) => localStorage.setItem("shiguang:1", s), raw);
    await p.reload();
    await p.locator(".disc").waitFor();
  };
  const raw = () => p.evaluate(() => localStorage.getItem("shiguang:1"));
  await store(JSON.stringify(old));
  const upgraded = JSON.parse(await raw());
  assert.equal(upgraded.catalog, 256);
  assert.deepEqual(upgraded.dishes.slice(0, 64), old.dishes);
  await p.reload();
  assert.deepEqual(JSON.parse(await raw()), upgraded);
  const nav = p.locator("nav button");
  await nav.nth(3).click();
  await p.locator("input[type=file]").setInputFiles("tests/v23.json");
  await p.getByText("导入恢复", { exact: true }).click();
  await p.locator(".library").waitFor();
  assert.deepEqual(JSON.parse(await raw()), upgraded);
  const tiles = p.locator(".tile");
  assert.equal(await tiles.count(), 36);
  await p.locator(".library .more-dishes").click();
  assert.equal(await tiles.count(), 72);
  const search = p.locator(".search input");
  await search.fill("红糖花生冰粉");
  assert.equal(await tiles.count(), 1);
  await search.fill("");
  assert.equal(await tiles.count(), 36);
  await p.getByText("批量管理", { exact: true }).click();
  await p.getByText("全选当前").click();
  await p.getByText("已选 256 道").waitFor();
  await p.getByText("取消", { exact: true }).click();
  await p.getByText("新增菜品", { exact: true }).click();
  const imgs = p.locator(".gallery img");
  assert.equal(await imgs.count(), 0);
  await p.locator(".gallery summary").click();
  await imgs.first().waitFor();
  assert.equal(await imgs.count(), 36);
  await p.locator(".gallery input").fill("红糖花生冰粉");
  assert.equal(await imgs.count(), 1);
  await p.getByLabel("选择封面 红糖花生冰粉").click();
  await imgs.first().waitFor({ state: "detached" });
  const damaged = '{"version":2,"dishes":[';
  await store(damaged);
  await p.locator(".sound").click();
  await nav.nth(3).click();
  for (const name of ["导出 JSON", "导出 Markdown 菜谱书", "重置默认数据"])
    assert.ok(await p.getByRole("button", { name }).isDisabled());
  assert.equal(await raw(), damaged);
  await p.addInitScript((v) => {
    localStorage.setItem("shiguang:1", v);
    Storage.prototype.setItem = () => {
      throw new DOMException("quota", "QuotaExceededError");
    };
  }, JSON.stringify(old));
  await p.reload();
  await p.locator(".sound").click();
  await p.getByText(/本地存储不足/).waitFor();
  assert.equal(await raw(), JSON.stringify(old));
  assert.deepEqual(errors, []);
  console.log(
    "Pagination, search, select-all, lazy gallery, v23 import, corrupt and quota-limited storage passed",
  );
} finally {
  await browser.close();
}
