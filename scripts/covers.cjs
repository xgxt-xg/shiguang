// Original four 4x4 sheets, or --v24 followed by twelve sheets in cover-prompts.json order.
const sharp = require("sharp"),
  fs = require("node:fs");
async function pack() {
  fs.mkdirSync("src/covers", { recursive: true });
  const extended = process.argv[2] === "--v24";
  const files = process.argv.slice(extended ? 3 : 2);
  if (files.length !== (extended ? 12 : 4))
    throw Error("请按编号传入完整的 4×4 原图组");
  for (const [page, file] of files.entries()) {
    const { width, height } = await sharp(file).metadata();
    const sizes = [];
    for (let i = 0; i < 16; i++) {
      const index = page * 16 + i,
        id = extended
          ? index < 120
            ? "in" + (40 + index)
            : "out" + (index - 96)
          : index < 40
            ? "in" + index
            : "out" + (index - 40);
      const side = Math.floor(Math.min(width, height) / 4) - 10;
      const crop = {
        left: Math.round((((i % 4) + 0.5) * width) / 4 - side / 2),
        top: Math.round(((Math.floor(i / 4) + 0.5) * height) / 4 - side / 2),
        width: side,
        height: side,
      };
      const sideOut = extended ? 280 : 300;
      const buffer = await sharp(file)
        .extract(crop)
        .resize(sideOut, sideOut)
        .png()
        .toBuffer();
      let data;
      let lo = 20,
        hi = 97;
      while (lo <= hi) {
        const quality = extended ? Math.floor((lo + hi) / 2) : 87;
        data = await sharp(buffer).webp({ quality, effort: 5 }).toBuffer();
        if (!extended || (data.length >= 12000 && data.length <= 13600)) break;
        if (data.length < 12000) lo = quality + 1;
        else hi = quality - 1;
      }
      fs.writeFileSync("src/covers/" + id + ".webp", data);
      sizes.push(data.length);
    }
    console.log({
      page,
      width,
      height,
      min: Math.min(...sizes),
      max: Math.max(...sizes),
    });
  }
}
pack().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
