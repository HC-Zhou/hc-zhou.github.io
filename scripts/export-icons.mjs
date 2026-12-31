import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const source = sharp(fileURLToPath(new URL("../src/assets/project-icon.png", import.meta.url)));
const output = new URL("../public/", import.meta.url);
const { width, height, hasAlpha } = await source.metadata();
if (width !== height || width < 512 || !hasAlpha) {
  throw new Error("Expected a square project icon with transparency, at least 512 px wide.");
}

// ICO stores a directory of 16-byte entries followed by the original PNG payloads.
function packIco(frames) {
  const directory = Buffer.alloc(6 + frames.length * 16);
  directory.writeUInt16LE(1, 2);
  directory.writeUInt16LE(frames.length, 4);
  let offset = directory.length;
  frames.forEach(({ size, png }, i) => {
    const entry = 6 + i * 16;
    directory[entry] = directory[entry + 1] = size;
    directory.writeUInt16LE(1, entry + 4);
    directory.writeUInt16LE(32, entry + 6);
    directory.writeUInt32LE(png.length, entry + 8);
    directory.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([directory, ...frames.map(({ png }) => png)]);
}

await mkdir(new URL("icons/", output), { recursive: true });
const frames = [];
for (const size of [16, 32, 48, 96, 180, 192, 512]) {
  const png = await source.clone().resize(size, size).png({ compressionLevel: 9 }).toBuffer();
  if (size <= 48) frames.push({ size, png });
  const name = size === 180 ? "apple-touch-icon.png" : `icons/icon-${size}.png`;
  await writeFile(new URL(name, output), png);
}
await writeFile(new URL("favicon.ico", output), packIco(frames));
