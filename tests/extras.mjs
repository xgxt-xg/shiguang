import { experience } from "./experience.mjs";
import { complete } from "./complete.mjs";
import { upgrade } from "./upgrade.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: process.env.CHANNEL || "chrome",
});
const p = await browser.newPage({ viewport: { width: 375, height: 812 } });
p.setDefaultTimeout(8000);
const error = [];
p.on("pageerror", (e) => error.push(e.message));
const data = () =>
  p.evaluate(() => JSON.parse(localStorage.getItem("shiguang:1")));
const click = async (name, scope = p) =>
  scope
    .getByRole("button", { name, exact: typeof name === "string" })
    .first()
    .click();
const dialog = p.locator("dialog").last(),
  nav = p.locator("nav");
const see = async (text) =>
  p.getByText(text, { exact: true }).first().waitFor();
try {
  await p.goto(
    process.env.APP_URL || new URL("../dist/index.html", import.meta.url).href,
  );
  await click("静音");
  assert.ok((await data()).prefs.muted);
  await click("滑卡盲选");
  await click(/开始盲选/);
  const frame = p.locator(".swipe");
  const swipe = async (direction) => {
    const b = await frame.boundingBox(),
      x = b.x + b.width / 2,
      y = b.y + b.height / 2;
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x + direction * 96, y, { steps: 6 });
    await p.mouse.up();
  };
  await swipe(1);
  await swipe(-1);
  await see("左滑跳过，右滑喜欢 · 3 / 256");
  await click("退出本局");
  await click("双人默契");
  await click(/开始盲选/);
  for (let i = 0; i < 10; i++) await click(i === 1 ? "喜欢" : "跳过");
  await click(/我是TA/);
  for (let i = 0; i < 10; i++) await click(i === 3 ? "喜欢" : "跳过");
  await see("口味各有千秋，试试折中方案");
  assert.equal(await p.locator(".game .chip").count(), 1);
  console.log("single swipe, dual fallback and mute pass");
  await click("美食库", nav);
  await click("新增菜品");
  await click("外卖·外出", dialog);
  await dialog.getByLabel("菜品名称").fill("榴莲披萨");
  await dialog.getByLabel("常点店铺").fill("小熊餐厅");
  await dialog.getByLabel("推荐搭配").fill("双倍芝士");
  await click("5星", dialog);
  await dialog.getByRole("button", { name: "心动权重" }).click();
  await dialog.locator('.select-tray [role="option"][data-value="2"]').click();
  await dialog.locator("input[type=file]").setInputFiles("src/chef.png");
  await see("移除");
  await click("保存菜品");
  await see("小熊餐厅");
  const item = (await data()).dishes[0];
  assert.equal(item.rating, 5);
  assert.equal(
    await p.evaluate(async () => {
      const i = new Image();
      i.src = JSON.parse(localStorage.getItem("shiguang:1")).dishes[0].image;
      await i.decode();
      return Math.max(i.width, i.height);
    }),
    800,
  );
  assert.equal(item.weight, 2);
  assert.ok(/^data:image\/(webp|jpeg)/.test(item.image));
  await click("复制为新菜");
  await click("保存菜品");
  await see("榴莲披萨（副本）");
  await click("删除菜品");
  await click("删除", dialog);
  assert.equal((await data()).dishes.length, 257);
  await click("新增菜品");
  await dialog.getByLabel("菜品名称").fill("嫩蒸蛋");
  await click("添加主料");
  await dialog.locator(".part-0").first().fill("鸡蛋");
  await dialog.locator(".part-0").first().press("Enter");
  await dialog.locator(".part-0").last().fill("清水");
  await click("添加步骤");
  await dialog.locator(".step-text").first().fill("打散");
  await dialog.locator(".step-text").first().press("Enter");
  await dialog.locator(".step-text").last().fill("蒸熟");
  await click("下移", dialog);
  await click("保存菜品");
  assert.equal((await data()).dishes[0].steps[0].text, "蒸熟");
  await click("收藏", dialog);
  await click("关闭", dialog);
  await p.reload();
  assert.equal((await data()).dishes.length, 258);
  await click(/场景筛选/);
  await click("只看收藏");
  await click(/查看 1 道候选/);
  await click("开始转盘");
  await see("今日命中");
  await click("就吃它了！");
  assert.equal((await data()).history[0].items[0].name, "嫩蒸蛋");
  console.log(
    "upload, edit, favourite, create, duplicate, delete and single wheel pass",
  );
  await click("足迹", nav);
  const raw = await data();
  await p.locator("input[type=file]").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":1,"dishes":[null]}'),
  });
  await see("备份文件无效，原数据没有变化");
  assert.deepEqual(await data(), raw);
  await click(/^清单/, nav);
  await p.getByPlaceholder("顺便买盒牛奶…").fill("香梨");
  await click("添加");
  await click("香梨");
  await click("清除已买项");
  await click("确定");
  assert.equal((await data()).shopping.length, 0);
  await upgrade(p);
  await complete(p);
  await experience(p);
  assert.deepEqual(error, []);
  console.log("bad import, manual shopping and cleanup pass");
} catch (err) {
  await p.screenshot({ path: "tests/extra-error.png" });
  throw err;
} finally {
  await browser.close();
}
