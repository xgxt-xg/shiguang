import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
page.on("pageerror", console.error);
for (const [width, height] of [
  [1440, 900],
  [390, 844],
  [1280, 720],
  [1024, 768],
  [360, 780],
]) {
  await page.setViewportSize({ width, height });
  await page.goto(new URL("../dist/index.html", import.meta.url).href);
  await page.waitForTimeout(400);
  await page.evaluate(() => document.fonts.ready);
  console.log(
    width,
    await page.evaluate(() => [
      document.body.scrollWidth,
      document.body.scrollHeight,
    ]),
  );
  await page.screenshot({ path: "tests/" + width + ".png", fullPage: true });
}
await browser.close();
