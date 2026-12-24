import sharp from "sharp";
import { readFile, writeFile } from "node:fs/promises";

if (process.env.CAPACITOR_PLATFORM_NAME === "android") {
  const main = "android/app/src/main/";
  // Native insets keep system bars outside the WebView, even on edge-to-edge Android.
  const entry = main + "assets/public/index.html";
  const html = await readFile(entry, "utf8");
  await writeFile(entry, html.replace(",viewport-fit=cover", ""));
  const icon = await readFile("dist-web/icon-512.png");
  for (const [density, size] of Object.entries({
    mdpi: 48,
    hdpi: 72,
    xhdpi: 96,
    xxhdpi: 144,
    xxxhdpi: 192,
  })) {
    const dest = main + "res/mipmap-" + density + "/ic_launcher";
    const square = await sharp(icon).resize(size).png().toBuffer();
    await writeFile(dest + ".png", square);
    const mask = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="50%" cy="50%" r="50%"/></svg>`,
    );
    await sharp(square)
      .composite([{ input: mask, blend: "dest-in" }])
      .png()
      .toFile(dest + "_round.png");
    // Keep the bowl inside the adaptive icon's safe zone.
    const full = (size * 108) / 48,
      inner = Math.round(size * 1.75);
    await sharp({
      create: { width: full, height: full, channels: 4, background: "#d94a18" },
    })
      .composite([{ input: await sharp(icon).resize(inner).png().toBuffer() }])
      .png()
      .toFile(dest + "_foreground.png");
  }
}
