// Original HC-ZHOU lettering. Each point is [x, y, depth toward the viewer].
// Bake the tube lighting once so the name works before JS and without WebGL.
import { fileURLToPath } from "node:url";
import { CatmullRomCurve3, Vector3 } from "three";
import sharp from "sharp";

const H = [
  [[11,24,-5],[27,14,0],[39,14,4],[40,25,7],[31,58,8],[21,94,10]],
  [[12,60,27],[34,55,28],[61,53,27],[81,49,26]],
  [[92,14,7],[82,39,7],[73,72,7],[76,88,6],[88,93,0],[107,80,-12]],
];
const strokes = [
  ...H,
  // C and the hyphen
  [[169,33,1],[169,21,2],[155,14,4],[136,20,6],[117,40,9],[110,67,9],[118,87,9],[136,94,10],[154,88,10],[168,75,10]],
  [[192,57,4],[204,54,5],[217,54,6]],
  // Z with a rising exit that continues into the second H
  [[239,26,3],[256,16,4],[277,15,5],[297,15,6],[294,28,7],[266,53,8],[239,86,7],[250,90,5],[291,93,1],[316,82,-7],[331,66,-12]],
  ...H.map(line => line.map(([x,y,z]) => [x+314,y,z])),
  // O, U
  [[470,14,-12],[447,18,-5],[427,40,4],[419,70,9],[426,88,10],[443,94,11],[465,81,10],[480,55,7],[482,29,7],[471,14,7],[458,15,9],[458,23,12],[476,32,15],[497,27,14],[515,14,4]],
  [[519,15,2],[507,44,1],[501,73,1],[506,89,4],[522,94,5],[541,79,5],[557,50,0],[568,14,-5]],
  [[568,14,-5],[558,48,4],[552,77,12],[558,92,9],[575,91,5],[596,73,2]],
];
const palette = [
  [0, 147,191,226], [.12, 111,152,200], [.21, 100,164,208],
  [.295, 30,202,171], [.345, 23,210,111], [.407, 191,212,57],
  [.468, 244,183,45], [.553, 235,109,65], [.636, 229,69,135],
  [.715, 201,77,216], [.79, 127,74,244], [.865, 141,127,235],
  [.95, 128,166,218], [1, 148,190,228],
];

const scale = 6, radius = 9.4 * scale;
const width = 607 * scale, height = 106 * scale;
const depth = new Float32Array(width * height).fill(-Infinity);
const normals = new Float32Array(width * height * 3);
const output = Buffer.alloc(width * height * 4);
const clamp = x => Math.min(1, Math.max(0, x));

// Orthographic projection of a ball swept down each spline. The frontmost
// surface supplies the depth and normal even where one stroke crosses another.
for (const line of strokes) {
  const curve = new CatmullRomCurve3(line.map(([x,y,z]) => new Vector3(x,y,z).multiplyScalar(scale)));
  for (const c of curve.getSpacedPoints(Math.ceil(curve.getLength() * 1.35))) {
    for (let y = Math.ceil(c.y-radius); y <= c.y+radius; ++y) {
      const ny = (y-c.y)/radius;
      for (let x = Math.ceil(c.x-radius); x <= c.x+radius; ++x) {
        const nx = (x-c.x)/radius;
        const nz2 = 1 - nx*nx - ny*ny;
        if (nz2 < 0) continue;
        const i = y * width + x, nz = Math.sqrt(nz2);
        const z = c.z + nz*radius;
        if (z <= depth[i]) continue;
        depth[i] = z;
        normals[i*3] = nx;
        normals[i*3+1] = ny;
        normals[i*3+2] = nz;
      }
    }
  }
}

// Gather soft contact shadows in tangent space around each surface point.
const samples = [];
for (let j = 0; j < 26; ++j) {
  const theta = Math.PI * j / 13;
  const ray = [];
  for (const distance of [.15, .42, .82, 1.4, 2.1, 3.2]) {
    const dx = Math.round(Math.cos(theta)*radius*distance);
    const dy = Math.round(Math.sin(theta)*radius*distance);
    ray.push({dx, dy, offset: dy*width+dx, weight: 1/(1+distance*.43)});
  }
  samples.push(ray);
}
function occlusion(x, i, nx, ny, nz) {
  let total = 0;
  for (const ray of samples) {
    let peak = 0;
    for (const { dx, dy, offset, weight } of ray) {
      if (x+dx < 0 || x+dx >= width) continue;
      const dz = depth[i+offset] - depth[i];
      const dot = nx*dx + ny*dy + nz*dz;
      if (dot > 0) peak = Math.max(peak, dot*weight/Math.sqrt(dx*dx + dy*dy + dz*dz));
    }
    total += peak;
  }
  return clamp(total * 1.05 / samples.length);
}

for (let x = 0; x < width; ++x) {
  const u = x/width;
  const stop = palette.findIndex(s => s[0] > u);
  const from = palette[stop-1], to = palette[stop];
  const t = (u-from[0])/(to[0]-from[0]);
  const rgb = from.slice(1).map((v,k) => (v + (to[k+1]-v)*t)/255);
  for (let y = 0; y < height; ++y) {
    const i = y*width+x;
    if (depth[i] === -Infinity) continue;
    const nx = normals[i*3], ny = normals[i*3+1], nz = normals[i*3+2];
    const ao = occlusion(x, i, nx, ny, nz);
    const key = -.52*nx - .59*ny + .613*nz;
    const rim = (1 - nz)**2;
    const shine = .32*clamp(key)**5 + .36*clamp(key)**32 + .37*clamp(-.75*nx - .14*ny + .646*nz)**22
      + .37*clamp(.62*nx - .48*ny + .62*nz)**20 + .95*rim;
    const diffuse = .75 + .2*nz - .18*nx - .15*ny;
    for (let k = 0; k < 3; ++k) {
      const color = rgb[k]*diffuse + (.075 + k*.023)*(1 - nz*.62);
      const lit = color + (1-color)*shine;
      output[i*4+k] = Math.round(255*clamp(lit * (1-ao*.95)));
    }
    output[i*4+3] = 255;
  }
}

await sharp(output, { raw: { width, height, channels: 4 } })
  .resize(width / 2)
  .webp({ quality: 97, smartSubsample: true, effort: 6 })
  .toFile(fileURLToPath(new URL("../src/assets/hc-zhou.webp", import.meta.url)));
