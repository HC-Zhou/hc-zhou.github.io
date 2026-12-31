// Glasswork's layered dunes (Kubai087, MIT), redrawn with Canvas 2D.
// The backdrop can keep working when WebGL is reserved for the portrait,
// loses its context, or is not available at all.
type Canvas = CanvasRenderingContext2D;
const { sin, cos, PI } = Math;

function gradient(c: Canvas, top: number, bottom: number, colors: string[]) {
  const fill = c.createLinearGradient(0, top, 0, bottom);
  colors.forEach((color, i) => fill.addColorStop(i / (colors.length - 1), color));
  return fill;
}

function glow(c: Canvas, x: number, y: number, rx: number, ry: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(rx, ry);
  const fill = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  fill.addColorStop(0, color);
  fill.addColorStop(1, color.slice(0, 7) + "00");
  c.fillStyle = fill;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
}

// Close the path outside the visible area.
function ridge(c: Canvas, height: (u: number) => number) {
  const { width: w, height: h } = c.canvas;
  const path = new Path2D();
  path.moveTo(-w, 2 * h);
  for (let i = -8; i <= 208; i++) {
    path.lineTo(i * w / 200, height(i / 200) * h);
  }
  path.lineTo(2 * w, 2 * h);
  path.closePath();
  return path;
}

// Shear consecutive vertical strips of one gradient along a continuous
// curve. Both ends of adjacent strips meet at the exact same height.
function ribbon(c: Canvas, step: number, y: (u: number) => number) {
  const { width, height } = c.canvas;
  let left = y(0) * height;
  for (let x = 0; x < width; x += step) {
    const right = y((x + step) / width) * height;
    c.setTransform(1, (right - left) / step, 0, 1, x, left);
    c.fillRect(0, -.16 * height, step, 1.16 * height);
    left = right;
  }
  c.resetTransform();
}

const waveColors = {
  day: [
    ["#e8f5ff", "#91abda"], ["#c1d9fc", "#7696ce"], ["#96baff", "#4363ae"],
    ["#6b9ef9", "#244292"], ["#457ef2", "#102e88"], ["#1d62f5", "#062798"],
  ],
  night: [
    ["#203e69", "#0c1635"], ["#284f90", "#0a1841"], ["#2f62b4", "#0e1b50"],
    ["#2354b0", "#0a1241"], ["#244dc1", "#080f3a"], ["#153ba0", "#050c2c"],
  ],
};

function waves(c: Canvas, t: number, day: boolean) {
  const { width: w, height: h } = c.canvas;
  c.fillStyle = gradient(c, 0, h * .42, day ? ["#99c5f8", "#dce9fd"] : ["#07142e", "#1d3b6a"]);
  c.fillRect(0, 0, w, h);
  const colors = day ? waveColors.day : waveColors.night;
  const aspect = Math.max(1.2, Math.min(2.5, w / h));
  colors.forEach(([top, bottom], i) => {
    const base = .195 + i * .139;
    // A profile through the fold, from its shadow above to deep blue below.
    const profile = c.createLinearGradient(0, -.16 * h, 0, .28 * h);
    const stop = (y: number, color: string) => profile.addColorStop((.16 + y) / .44, color);
    const shade = day ? "#102441" : "#010524";
    stop(-.16, shade + "00");
    stop(-.075, shade + "08");
    stop(-.03, shade + "1e");
    stop(-.008, shade + "37");
    stop(-.0015, shade + "43");
    stop(.0004, day ? "#ffffff" : "#bceaff");
    stop(.003, day ? "#ffffff" : "#79c8ff");
    stop(.008, day ? "#eafaff" : "#4886da");
    stop(.017, top);
    profile.addColorStop(1, bottom);
    c.fillStyle = profile;
    ribbon(c, 8, u => {
      const x = (u - .5) * aspect;
      return base + (.044 + i * .007) * sin(x * (2.2 + .39 * i) + t * (.13 + i * .035) + i * 1.9)
        + .028 * sin(x * (3.2 + .62 * i) - t * .26 - i * 1.2)
        + .008 * cos(x * 9.1 + t * .18 + i);
    });
  });
}

function aurora(c: Canvas, t: number, day: boolean) {
  const { width: w, height: h } = c.canvas;
  c.fillStyle = gradient(c, 0, h, day ? ["#8cb2e2", "#b4f2df", "#e8e4fb"] : ["#050a24", "#103357", "#0b1c42"]);
  c.fillRect(0, 0, w, h);
  c.save();
  c.globalCompositeOperation = day ? "source-over" : "screen";
  const colors = day ? ["#5f77e4", "#16cdb7", "#d69bfc"] : ["#4370fc", "#1bf3be", "#9b66fc"];
  colors.forEach((color, i) => {
    const light = gradient(c, -h * .45, h * .09,
      [color + "00", color + "13", color + "33", color + "66", color + "da", color + "00"]);
    const step = 3;
    c.fillStyle = light;
    for (let x = 0; x < w; x += step) {
      const u = x / w;
      const f = u * (4.5 + i * 1.4) + t * .21 + i * 2.3;
      const y = .42 + i * .098 + .115 * sin(f) + .032 * sin(f * 2.6 - t * .39);
      const ray = u * 96 + f * 2 + t * .7;
      c.globalAlpha = .68 + .15 * sin(f * 3) + .10 * sin(ray + 2 * sin(f * 4)) + .06 * cos(ray * 2.71);
      c.setTransform(1, 0, 0, 1, x, y * h);
      c.fillRect(0, -.46 * h, step, .56 * h);
    }
  });
  c.restore();
  const range = day ? ["#83bbd5", "#5291b2", "#266095"] : ["#132547", "#0b1933", "#050d21"];
  hills(c, t, range);
}

function hills(c: Canvas, t: number, colors: string[]) {
  const h = c.canvas.height;
  const rise = Math.min(1, c.canvas.width / h);
  colors.forEach((color, i) => {
    const y = .7 + i * .085;
    c.fillStyle = gradient(c, (y - .12) * h, (y + .2) * h, [color, colors[i + 1] ?? color]);
    c.fill(ridge(c, u => y + rise * (.084 * sin(6.5 * u - t * .045 + i * 2)
      + .045 * sin(13 * u + t * .056 + i) + .012 * sin(32 * u - t * .09))));
  });
}

function sunset(c: Canvas, t: number, day: boolean) {
  const { width: w, height: h } = c.canvas;
  c.fillStyle = gradient(c, 0, .8 * h, day ?
    ["#b0bdf8", "#f4becc", "#ffe8b8"] : ["#160e38", "#653367", "#fc9267"]);
  c.fillRect(0, 0, w, h);
  const x = w * (.136 + .019 * sin(.14 * t));
  const y = h * ((w < h ? .219 : .51) + .034 * cos(.19 * t));
  const r = Math.min(w * .066, h * .072);
  glow(c, x, y, r * 6, r * 6, day ? "#fffad9" : "#ff8742");
  glow(c, x, y, r * 1.75, r * 1.75, "#ffdb96");
  c.fillStyle = gradient(c, y - r, y + r, ["#fffddb", "#ffd496"]);
  c.beginPath();
  c.arc(x, y, r, 0, 2 * PI);
  c.fill();
  hills(c, t, day ? ["#e19093", "#bc7397", "#856ab2", "#4a5284"]
                   : ["#a24a64", "#632d58", "#381e46", "#201632"]);
}

const landscapes = { waves, aurora, sunset };
export type Scene = keyof typeof landscapes | "plain";

export function paint(c: Canvas, scene: Scene, t: number, day: boolean) {
  const { width, height } = c.canvas;
  if (scene === "plain") {
    c.fillStyle = day ? "#fafafc" : "#0a0b0e";
    c.fillRect(0, 0, width, height);
    return;
  }
  landscapes[scene](c, t, day);
  // A soft, elliptical clearing keeps the moving crests off the small type.
  c.save();
  c.translate(width / 2, height * (scene === "sunset" ? .58 : .51));
  const spread = scene === "sunset" ? .34 : .40;
  c.scale(Math.min(height * .81, width * (width < height ? spread + .12 : spread)), height * .60);
  const fill = c.createRadialGradient(0, 0, .10, 0, 0, 1);
  const ink = day ? "#f7faff" : scene === "sunset" ? "#1e102c" : "#060e21";
  fill.addColorStop(0, ink + "ea");
  fill.addColorStop(.48, ink + "d9");
  fill.addColorStop(.75, ink + "57");
  fill.addColorStop(1, ink + "00");
  c.fillStyle = fill;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
  if (width < height * 1.1) {
    c.fillStyle = gradient(c, height * .52, height * .92,
      [ink + "00", ink + "70", ink + "bc", ink + "ba", ink + "00"]);
    c.fillRect(0, 0, width, height);
  }
}
