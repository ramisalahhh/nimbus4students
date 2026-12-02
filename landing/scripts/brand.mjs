// Regenerates the PNG and ICO files in branding/ from logo.svg and icon.svg.
// Run "npm run brand" after editing either SVG. The site itself uses logo.svg;
// the PNGs are for places that need a bitmap, such as the Nextcloud theme.
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const branding = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "branding");
const render = (svg, width) => sharp(path.join(branding, svg), { density: 1200 }).resize(width).png().toBuffer();
const save = (name, data) => writeFile(path.join(branding, name), data);

// An .ico is a small directory of images; browsers accept PNG data inside it.
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + 16 * i;
    header.writeUInt8(size, at);
    header.writeUInt8(size, at + 1);
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((i) => i.data)]);
}

await save("logo.png", await render("logo.svg", 1280));
await save("favicon-32.png", await render("icon.svg", 32));
await save("favicon-512.png", await render("icon.svg", 512));
// iOS rounds the corners itself and turns transparent ones black, so fill them.
await save(
  "apple-touch-icon.png",
  await sharp(await render("icon.svg", 180)).flatten({ background: "#071A1C" }).png().toBuffer(),
);
await save(
  "favicon.ico",
  ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await render("icon.svg", size) })))),
);
console.log("Updated logo.png, favicons and apple-touch-icon.png in branding/");
