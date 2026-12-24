import assert from "node:assert/strict";
export async function complete(p) {
  const nav = p.locator("nav"),
    modal = p.locator("dialog").last(),
    bar = p.locator(".group-row");
  const btn = (name, root = p) =>
    root.getByRole("button", { name, exact: typeof name === "string" }).first();
  const click = (name, root) => btn(name, root).click(),
    close = () => click("关闭", modal);
  const ds = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("shiguang:1")));
  async function save(state) {
    await p.evaluate(
      (d) => localStorage.setItem("shiguang:1", JSON.stringify(d)),
      state,
    );
    await p.reload();
    await btn("开始转盘").waitFor();
  }
  async function snap(name) {
    await p.screenshot({
      path: "tests/v22-" + name + ".png",
      animations: "disabled",
      style: ".toast{visibility:hidden!important}",
    });
    assert.ok(
      await p.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll("dialog")].every(
            (x) => x.scrollWidth <= x.clientWidth + 1,
          ),
      ),
      name,
    );
  }
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.setViewportSize({ width: 1366, height: 840 });
  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await click("静音");
  const first = await ds();
  first.dishes[0].weight = 2;
  first.dishes[1].weight = 0.5;
  const out = first.dishes.find((x) => x.id === "out1");
  out.shop = "阿明餐厅";
  out.note = "酱汁另放";
  const slim = structuredClone(first);
  slim.dishes.forEach((d, i) => (d.weight = i % 4 === 0 ? 0.5 : 2));
  slim.prefs.weightedSlices = true;
  slim.prefs.wheelSize = 12;
  await p.setViewportSize({ width: 390, height: 844 });
  await save(slim);
  await click("自选盘面");
  for (const d of slim.dishes.slice(0, 12)) await click(d.name, modal);
  await click(/确认上盘/);
  const narrow = await p.locator(".disc [data-width]").evaluateAll((gs) =>
    gs
      .filter((g) => +g.dataset.width < 22)
      .map((g) => ({
        text: g.querySelector("text").textContent,
        transform: g.querySelector("text").getAttribute("transform"),
        photo: !!g.querySelector("image,.photo-rim"),
      })),
  );
  assert.equal(narrow.length, 3);
  assert.ok(
    narrow.every(
      (x) => x.text.length >= 4 && /rotate\(-?90/.test(x.transform) && !x.photo,
    ),
  );
  await snap("radial-390");
  await p.setViewportSize({ width: 1366, height: 840 });
  await save(first);
  await p.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (value) => (window.order = value) },
    }),
  );
  await click(/上班族/, bar);
  const select = p
    .locator(".desktop-filter")
    .getByRole("button", { name: "从指定分组抽" });
  assert.equal(await select.getAttribute("data-value"), "work");
  await select.click();
  await p
    .locator('.desktop-filter .select-tray [role="option"][data-value="fast"]')
    .click();
  assert.equal(await btn(/15分钟/, bar).getAttribute("aria-pressed"), "true");
  await click(/15分钟/, bar);
  assert.equal(await select.getAttribute("data-value"), "");
  await click("新建/管理", bar);
  await click("新建分组");
  await modal.getByLabel("分组名称").fill("今天两道菜");
  await click("可乐鸡翅", modal);
  await click("番茄牛腩", modal);
  await click("保存分组");
  assert.equal(await p.locator(".disc text").count(), 2);
  await click("转盘设置");
  await click("按权重变宽");
  await click("6 道");
  await click("完成");
  assert.equal((await ds()).prefs.wheelSize, 6);
  const sectors = p.locator(".disc [data-width]");
  assert.deepEqual(
    await sectors.evaluateAll((gs) => gs.map((g) => Number(g.dataset.width))),
    [288, 72],
  );
  assert.match(
    await sectors.first().locator("path").getAttribute("d"),
    /A220 220 0 1 1/,
  );
  await snap("weighted");
  async function verify() {
    await modal.locator("h1").waitFor();
    const landed = await p.locator(".disc>g:last-child").evaluate((g) => {
      const angle = g.transform.baseVal.getItem(0).angle;
      const top = [...g.children].filter((x) => {
        const m = x.transform.baseVal.getItem(0).angle;
        const delta = ((((angle + m) % 360) + 540) % 360) - 180;
        return (
          Math.abs(delta) < Number(x.dataset.width) / 2 &&
          Math.abs(delta) < 0.001
        );
      });
      return top.map((x) => x.dataset.name);
    });
    assert.deepEqual(landed, [await modal.locator("h1").innerText()]);
  }
  await click("开始转盘");
  await verify();
  await click("再转一次");
  await verify();
  await click(/排除再转/);
  await verify();
  await close();
  assert.equal(await sectors.count(), 1);
  await click("全部", bar);
  assert.equal(await sectors.count(), 6);
  await click("自选盘面");
  for (const d of first.dishes.slice(0, 6)) await click(d.name, modal);
  await click(/确认上盘/);
  const geometry = await sectors.evaluateAll((nodes) =>
    nodes.map((g) => [
      Number(g.dataset.width),
      g.transform.baseVal.getItem(0).angle,
    ]),
  );
  let edge = -360 / 6.5;
  for (const [i, [width, mid]] of geometry.entries()) {
    assert.ok(Math.abs(width - (first.dishes[i].weight * 360) / 6.5) < 0.001);
    assert.ok(Math.abs(mid - edge - width / 2) < 0.001);
    edge += width;
  }
  await snap("variable");
  await click("开始转盘");
  await verify();
  await click(/排除再转/);
  await verify();
  await close();
  await click("恢复自动抽盘");
  await click("自选盘面");
  await click("从当前筛选快速导入");
  assert.equal(await p.locator(".selected-dishes button").count(), 12);
  await click("清空", modal);
  await click(/可乐鸡翅/, modal);
  await click(/番茄牛腩/, modal);
  async function temp() {
    await modal.getByLabel("临时选项").fill("公司食堂二楼");
    await click("添加临时项", modal);
  }
  await temp();
  await snap("board");
  await click("将已选菜品存为新分组");
  await modal.getByLabel("新分组名称").fill("周三");
  await click("保存并选中");
  const group = (await ds()).collections[0];
  assert.deepEqual(group.dishIds, ["in0", "in1"]);
  assert.equal(await select.getAttribute("data-value"), group.id);
  await click("自选盘面");
  await temp();
  await click(/确认上盘/);
  await click("开始转盘");
  await verify();
  await click("就吃它了！");
  const recorded = await ds();
  assert.equal(recorded.history[0].items[0].name, "公司食堂二楼");
  assert.equal(recorded.dishes.length, 256);
  await click("开始转盘");
  await click("存入美食库");
  assert.equal(await modal.getByLabel("菜品名称").inputValue(), "公司食堂二楼");
  await close();
  await click("恢复自动抽盘");
  await click("自选盘面");
  await modal.getByPlaceholder("搜索库内菜品、食材或标签").fill(out.name);
  await click(new RegExp(out.name), modal);
  await click(/确认上盘/);
  await click("开始转盘");
  await click("复制店名与备注");
  assert.equal(
    await p.evaluate(() => window.order),
    "阿明餐厅 · " + out.name + "（备注：酱汁另放）",
  );
  await click("点单详情");
  await click("标记踩雷");
  await close();
  assert.equal(await sectors.count(), 0);
  await click("恢复自动抽盘");
  await click("美食库", nav);
  await p.locator(".library .more-dishes").click();
  await p.locator(".blacklisted").waitFor();
  await click("隐藏已避雷");
  while (await p.locator(".library .more-dishes").count())
    await p.locator(".library .more-dishes").click();
  assert.equal(await p.locator(".tile").count(), 255);
  await click("隐藏已避雷");
  await click("冰箱找菜");
  await click("鸡蛋");
  await click(/道能做的菜开转/);
  await click(/上班族/, bar);
  assert.equal(await btn("退出限定").count(), 0);
  assert.ok(
    !(
      await sectors.evaluateAll((gs) => gs.map((g) => g.dataset.name))
    ).includes(out.name),
  );
  await p.reload();
  assert.equal((await ds()).history[0].items[0].name, "公司食堂二楼");
  assert.ok((await ds()).prefs.weightedSlices);
  console.log(
    "quick groups, custom board, 288° arc, pointer, temporary history, order copy and blacklist pass",
  );
  const start = await ds();
  start.prefs.avoid = ["鸡翅", "花生"];
  await save(start);
  await click(/^清单/, nav);
  await click("本周计划");
  await click("一键智能排一周");
  await click("生成本周计划");
  const plan = (await ds()).weekPlan;
  assert.equal(Object.keys(plan).length, 14);
  const ids = Object.values(plan)
    .flat()
    .map((o) => o.id);
  assert.equal(ids.length, 21);
  assert.equal(new Set(ids).size, 21);
  for (const id of ids) {
    const d = start.dishes.find((x) => x.id === id);
    assert.ok(
      !d.blacklisted &&
        !/鸡翅|花生/.test(
          [d.name, d.note, ...d.tags, ...d.ingredients.map((x) => x.name)].join(
            " ",
          ),
        ),
    );
  }
  for (let i = 0; i < 7; i++) {
    const get = (o) => start.dishes.find((x) => x.id === o.id);
    assert.deepEqual(
      plan[i + "-dinner"].map((o) => get(o).category),
      ["荤菜", "素菜"],
    );
    if (i < 5) assert.equal(get(plan[i + "-lunch"][0]).kind, "外卖·外出");
  }
  await snap("planner");
  await p.setViewportSize({ width: 375, height: 812 });
  await snap("planner-mobile");
  await click("清空本周");
  await click("确认清空");
  for (const day of ["周一", "周四"]) {
    await click("添加" + day + "午餐");
    await click("番茄炒蛋", modal);
  }
  await p.getByRole("button", { name: "增加周四午餐番茄炒蛋份量" }).click();
  await click("汇总整周食材到买菜清单");
  assert.equal(
    (await ds()).shopping.find((i) => i.name === "番茄").sources.in7.amount,
    5,
  );
  await click("本周计划");
  await p.getByRole("button", { name: "载入哪一天" }).click();
  await p.locator('.select-tray [role="option"][data-value="3"]').click();
  await click("载入今日菜单");
  assert.deepEqual((await ds()).menu, [{ id: "in7", count: 3 }]);
  await click("全部确认开吃");
  await click("足迹", nav);
  await p.locator(".ledger").scrollIntoViewIfNeeded();
  assert.match(await p.locator(".ledger").innerText(), /按外卖参考均价/);
  assert.match(await p.locator(".ledger").innerText(), /自己做菜大约省了/);
  await snap("ledger");
  await click("复刻这顿菜单");
  await click("存为常用套餐");
  await modal.getByLabel("套餐名称").fill("清理测试");
  await click("保存套餐");
  await click("美食库", nav);
  const targets = ["番茄炒蛋", "番茄牛腩"];
  async function batch() {
    await click("批量管理");
    for (const t of targets) await click("选择 " + t);
  }
  await batch();
  await snap("batch");
  await click("批量打标签");
  await click("解馋放纵", modal);
  await click("添加标签");
  assert.ok(
    (await ds()).dishes
      .filter((d) => targets.includes(d.name))
      .every((d) => d.tags.includes("解馋放纵")),
  );
  await batch();
  await click("加入分组");
  await click(/上班族/, modal);
  assert.ok(
    (await ds()).collections
      .find((c) => c.id === "work")
      .dishIds.includes("in7"),
  );
  await batch();
  await click("收藏", p.locator(".batch"));
  await batch();
  await click("批量删除");
  await click("确认删除");
  await p.reload();
  const final = await ds();
  assert.ok(!final.dishes.some((d) => targets.includes(d.name)));
  assert.equal(final.menu.length, 0);
  assert.ok(!Object.values(final.weekPlan).flat().length);
  assert.ok(!final.templates.some((t) => t.items.some((x) => x.id === "in7")));
  assert.ok(!final.collections.some((c) => c.dishIds.includes("in7")));
  assert.equal(final.history.length, 2);
  console.log(
    "weekly scheduling, procurement totals, ledger, batch operations and cascading deletion pass",
  );
}
