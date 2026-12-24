// Pack four 4x4 original food photo sheets into the 64 ordered recipe assets.
const sharp = require("sharp"),
  fs = require("node:fs");
async function pack() {
  fs.mkdirSync("src/covers", { recursive: true });
  for (const [page, file] of process.argv.slice(2).entries()) {
    const { width, height } = await sharp(file).metadata();
    const sizes = [];
    for (let i = 0; i < 16; i++) {
      const index = page * 16 + i,
        id = index < 40 ? "in" + index : "out" + (index - 40);
      const side = Math.floor(Math.min(width, height) / 4) - 10;
      const crop = {
        left: Math.round((((i % 4) + 0.5) * width) / 4 - side / 2),
        top: Math.round(((Math.floor(i / 4) + 0.5) * height) / 4 - side / 2),
        width: side,
        height: side,
      };
      let data;
      for (let quality = 87; quality >= 48; quality -= 4) {
        data = await sharp(file)
          .extract(crop)
          .resize(300, 300)
          .webp({ quality, effort: 5 })
          .toBuffer();
        if (data.length < 35000) break;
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
