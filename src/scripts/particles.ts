import {
  BufferAttribute, BufferGeometry, DynamicDrawUsage, OrthographicCamera,
  Points, Scene, ShaderMaterial, WebGLRenderer,
} from "three";
import { addWordmark } from "./threads/wordmark";

// The fallback image also supplies the silhouette and colours of the point cloud.
function sample(image: HTMLImageElement, width: number) {
  const source = document.createElement("canvas");
  const w = source.width = image.naturalWidth;
  const h = source.height = image.naturalHeight;
  const ctx = source.getContext("2d")!;
  ctx.drawImage(image, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  const points = [];
  let seed = 73;
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const columns = Math.max(94, Math.min(139, Math.round(width / 2.16)));
  const pitch = 1 / columns;
  // Angle the grid so rows of dots don't line up with the screen's pixel rows.
  const rotation = Math.PI / 11;
  const cos = Math.cos(rotation), sin = Math.sin(rotation);
  const aspect = h / w;
  const cols = Math.ceil((cos + aspect * sin) * columns);
  const rows = Math.ceil((sin + aspect * cos) * columns);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const u = (col - cols / 2 + .25 + (row % 2) * .5 + (random() - .5) * .28) * pitch;
      const v = (row - rows / 2 + .5 + (random() - .5) * .28) * pitch;
      const x = u * cos - v * sin + .5;
      const y = u * sin + v * cos + aspect / 2;
      if (x < 0 || x >= 1 || y < 0 || y >= aspect) continue;
      const i = (Math.floor(y * w) * w + Math.floor(x * w)) * 4;
      if (pixels[i + 3] <= 145) continue;
      // Dissolve the two cropped edges of the illustration into loose points.
      const edge = Math.max(0, 1 - Math.min((1 - x) / .14, (aspect - y) / .24));
      if (edge && random() < edge * edge) continue;
      const drift = edge * edge * .17;
      const angle = random() * Math.PI * 2;
      const spread = .1 + random() ** 2 * .76;
      const dx = Math.cos(angle) * spread;
      const dy = Math.sin(angle) * spread;
      points.push({
        x: x - .5 + (random() - .5) * drift,
        y: y - aspect / 2 + (random() - .5) * drift,
        r: pixels[i], g: pixels[i + 1], b: pixels[i + 2],
        size: pitch * (.96 + random() * .10) * (1 - edge * .45),
        dx, dy, vx: 0, vy: 0, offsetX: dx, offsetY: dy,
        phase: random() * Math.PI * 2,
      });
    }
  }
  return points;
}

const vertexShader = `
  attribute vec3 tint;
  attribute float diameter;
  uniform float scale;
  uniform float pixelRatio;
  uniform float time;
  uniform bool light;
  varying vec4 color;
  void main() {
    bool dust = diameter < 0.;
    float opacity = dust ? .22 + .1 * sin(time + position.z * 6.28) : 1.;
    float tone = dot(tint, vec3(.299, .587, .114));
    float weight = light ? 1.22 - tone * .28 : .42 + tone * .72;
    vec3 ink = light ? tint * tint * .88 : tint;
    color = vec4(ink, opacity);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position.xy, 0., 1.);
    gl_PointSize = max(1., (dust ? -diameter : diameter * scale * weight) * pixelRatio);
  }
`;
const fragmentShader = `
  varying vec4 color;
  uniform float opacity;
  void main() {
    float radius = length(gl_PointCoord - vec2(.5));
    float edge = max(.04, fwidth(radius) * .46);
    float coverage = 1. - smoothstep(.46 - edge, .46 + edge, radius);
    gl_FragColor = vec4(color.rgb, color.a * coverage * opacity);
  }
`;

export function animatePortrait(
  hero: HTMLElement,
  portrait: HTMLButtonElement,
  image: HTMLImageElement,
  canvas: HTMLCanvasElement,
  fallback: () => void,
) {
  const points = sample(image, portrait.clientWidth);
  if (!points.length) throw new Error("Empty portrait");
  const dust = Array.from({ length: 170 }, () => ({
    u: Math.random(), v: Math.random(), phase: Math.random(),
  }));
  const count = points.length + dust.length;
  const xyz = new Float32Array(count * 3);
  const tint = new Uint8Array(count * 3);
  const sizes = new Float32Array(count);
  points.forEach(({ r, g, b, size }, i) => {
    tint.set([r, g, b], i * 3);
    sizes[i] = size;
  });
  dust.forEach(({ phase }, i) => {
    const index = points.length + i;
    tint.set([148, 173, 232], index * 3);
    sizes[index] = -(.8 + phase * 1.3);
    xyz[index * 3 + 2] = phase;
  });

  const renderer = new WebGLRenderer({ canvas, alpha: true });
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    console.warn("Using the static artwork.", gl.getProgramInfoLog(program),
      gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment));
    queueMicrotask(fallback);
  };
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 0, 1, -1, 1);
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(xyz, 3).setUsage(DynamicDrawUsage);
  geometry.setAttribute("position", position);
  geometry.setAttribute("tint", new BufferAttribute(tint, 3, true));
  geometry.setAttribute("diameter", new BufferAttribute(sizes, 1));
  const uniforms = {
    scale: { value: 1 }, pixelRatio: { value: 1 }, time: { value: 0 }, opacity: { value: 0 },
    light: { value: false },
  };
  const material = new ShaderMaterial({
    uniforms, vertexShader, fragmentShader,
    depthTest: false, depthWrite: false, transparent: true,
  });
  const cloud = new Points(geometry, material);
  cloud.frustumCulled = false;
  scene.add(cloud);
  const controller = new AbortController();
  const title = hero.querySelector<HTMLElement>("#name")!;
  const mark = addWordmark(scene, title, uniforms, controller.signal);

  // Align the orthographic camera with CSS pixels, including fractional pixel ratios.
  let width = 0, height = 0, cx = 0, cy = 0, scale = 1;
  const resize = () => {
    const rect = hero.getBoundingClientRect();
    const face = portrait.getBoundingClientRect();
    mark?.resize(rect);
    width = rect.width;
    height = rect.height;
    scale = face.width;
    cx = face.left - rect.left + face.width / 2;
    cy = face.top - rect.top + face.height / 2;
    const ratio = Math.min(devicePixelRatio, 2);
    renderer.setDrawingBufferSize(width, height, ratio);
    uniforms.pixelRatio.value = ratio;
    uniforms.scale.value = scale;
    camera.right = width;
    camera.bottom = height;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(hero);
  observer.observe(portrait);
  observer.observe(title);
  resize();

  const options = { passive: true, signal: controller.signal };
  const pointer = { x: 0, y: 0, strength: 0 };
  let time = 0, last = 0, frame = 0, visible = true;
  const move = (event: PointerEvent) => {
    const rect = hero.getBoundingClientRect();
    pointer.x = (event.clientX - rect.left - cx) / scale;
    pointer.y = (event.clientY - rect.top - cy) / scale;
    pointer.strength = 1;
  };
  hero.addEventListener("pointermove", move, options);
  hero.addEventListener("pointerdown", move, options);
  hero.addEventListener("pointerleave", () => { pointer.strength = 0; }, options);
  portrait.addEventListener("click", () => {
    for (const p of points) {
      p.vx += (p.dx + p.x * .65) * 9;
      p.vy += (p.dy + p.y * .65) * 9;
    }
  }, options);
  window.addEventListener("resize", resize, options);

  const render = (now: number) => {
    const dt = last ? Math.min(.033, (now - last) / 1000) : 1 / 60;
    last = now;
    time += dt;
    const scroll = Math.min(1, Math.max(0, window.scrollY / height));
    const scatter = scroll ** 2 * 2.6;
    const friction = Math.exp(-10 * dt);
    const bob = Math.sin(time * 1.38) * 2.4;
    pointer.strength *= Math.exp(-3.5 * dt);
    uniforms.time.value = time;
    mark?.update(time);
    uniforms.light.value = document.documentElement.dataset.theme === "light";
    uniforms.opacity.value = Math.min(1, time * 3) * (1 - scroll);

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      // Simulate offsets in units of portrait width, so springs survive resizing.
      const spring = 85 * Math.min(1, Math.max(0, (time - p.phase * .073) * 4));
      const restX = p.dx * scatter + .00065 * Math.sin(p.phase + time);
      const restY = p.dy * scatter + .00065 * Math.cos(p.phase + time * .7);
      p.vx += (restX - p.offsetX) * spring * dt;
      p.vy += (restY - p.offsetY) * spring * dt;
      if (pointer.strength > .01) {
        const dx = p.x + p.offsetX - pointer.x;
        const dy = p.y + p.offsetY - pointer.y;
        const d = Math.hypot(dx, dy);
        if (d > .001 && d < .28) {
          const force = 58 * pointer.strength * (1 - d / .28) ** 2 * dt / d;
          p.vx += dx * force;
          p.vy += dy * force;
        }
      }
      p.vx *= friction;
      p.vy *= friction;
      p.offsetX += p.vx * dt;
      p.offsetY += p.vy * dt;
      xyz[i * 3] = cx + (p.x + p.offsetX) * scale;
      xyz[i * 3 + 1] = cy + (p.y + p.offsetY) * scale + bob;
    }
    dust.forEach(({ u, v, phase }, i) => {
      const j = (i + points.length) * 3;
      xyz[j] = width * u + Math.cos(phase * 20 + time * .3) * 12;
      xyz[j + 1] = height * v + Math.sin(phase * 20 + time * .2) * 18;
    });
    position.needsUpdate = true;
    renderer.render(scene, camera);
    frame = requestAnimationFrame(render);
  };

  const sync = () => {
    cancelAnimationFrame(frame);
    last = 0;
    if (visible && !document.hidden) frame = requestAnimationFrame(render);
  };
  const view = new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .01;
    sync();
  }, { threshold: .01 });
  view.observe(hero);
  document.addEventListener("visibilitychange", sync, options);
  sync();
  return () => {
    cancelAnimationFrame(frame);
    controller.abort();
    observer.disconnect();
    view.disconnect();
    mark?.dispose();
    geometry.dispose();
    material.dispose();
    renderer.dispose();
    canvas.width = 0;
  };
}
