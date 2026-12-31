import { adapt, pickInk, sampler, tintFloor } from "./glasswork/adapt.js";
import { liquidGlass } from "./glasswork/lens.js";
import { paint, type Scene } from "./landscapes";

const fadeDuration = 520;

function read(key: string) {
  try { return localStorage.getItem("hc-" + key); } catch { return null; }
}

function save(key: string, value: string) {
  try { localStorage.setItem("hc-" + key, value); } catch {}
}

export function initBackground(hero: HTMLElement) {
  const root = document.documentElement;
  const canvas = hero.querySelector<HTMLCanvasElement>(".wallpaper")!;
  const dock = hero.querySelector<HTMLElement>(".glass-dock")!;
  const choices = dock.querySelector<HTMLElement>(".scenes")!;
  const radios = [...choices.querySelectorAll("input")];
  const motion = dock.querySelector<HTMLButtonElement>(".motion")!;
  const tune = dock.querySelector<HTMLButtonElement>(".tune")!;
  const slider = dock.querySelector<HTMLElement>("#tint-control")!;
  const range = slider.querySelector("input")!;
  const amount = slider.querySelector("output")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const touch = matchMedia("(pointer: coarse)");
  const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!;
  const opaque = matchMedia("(prefers-reduced-transparency: reduce), (forced-colors: active)");
  const forced = matchMedia("(forced-colors: active)");
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return () => {};
  const surface = context;
  const sample = sampler();
  const saved = read("scene");
  const initial = radios.find(r => r.value === saved) ?? radios.find(r => r.defaultChecked)!;
  let scene = initial.value as Scene;
  let paused = read("paused") === "true";
  let day = root.dataset.theme === "light";
  let visible = true;
  let frame = 0, last = 0, time = 0, sampled = -Infinity;
  let previous: HTMLCanvasElement | undefined;
  let fadeStart = 0;
  let lens: ReturnType<typeof liquidGlass> | undefined;
  const playing = () => scene !== "plain" && !paused && !reduced.matches;

  function optics() {
    tune.disabled = opaque.matches;
    if (opaque.matches) {
      if (!slider.hidden) editing(false);
      lens?.destroy();
      lens = undefined;
    } else {
      lens ??= liquidGlass(dock, { edge: 1.1, power: 2.6, dispersion: .15 });
    }
  }

  function tone() {
    // Keep Safari's bars steady while the waves move.
    const edges = touch.matches && sampled === -Infinity;
    if (opaque.matches && !edges) return;
    const stage = canvas.getBoundingClientRect();
    if (!sample.capture(canvas, stage.width, stage.height)) return;
    if (edges) {
      const colorAt = (y: number) => {
        const edge = sample.sample({ x: 0, y, w: stage.width, h: 1 })!;
        return `rgb(${edge.color.map(Math.round).join(",")})`;
      };
      const top = colorAt(0);
      root.style.setProperty("--scene-fade", previous ? `${fadeDuration}ms` : "0ms");
      root.style.setProperty("--scene-top", top);
      root.style.setProperty("--scene-bottom", colorAt(stage.height - 1));
      themeColor.content = top;
    }
    if (opaque.matches) return;
    const box = dock.getBoundingClientRect();
    const patch = sample.sample({
      x: box.left - stage.left, y: box.top - stage.top, w: box.width, h: box.height,
    });
    if (!patch) return;
    const ink = day ? pickInk(patch.luminance, dock.dataset.kind === "dark" ? "light" : "dark") : "light";
    const { density, saturate } = adapt(patch, ink);
    const floor = tintFloor(patch.luminance, patch.texture, ink, ink === "light" ? .09 : 1);
    dock.dataset.kind = ink === "light" ? "dark" : "light";
    dock.style.setProperty("--density", density.toFixed(2));
    dock.style.setProperty("--keep", saturate.toFixed(2));
    dock.style.setProperty("--floor", String(Math.ceil(floor * 100) / 100));
  }

  // The backdrop needs far fewer pixels and frames than the fine portrait.
  // One final frame also handles resize and theme changes while paused.
  function draw(now: number) {
    frame = 0;
    if (!visible || document.hidden || forced.matches) return;
    if (last && now - last < 1000 / 30 - 2) {
      frame = requestAnimationFrame(draw);
      return;
    }
    if (playing() && last) time += Math.min((now - last) / 1000, .1);
    last = now;
    paint(surface, scene, time, day);
    if (previous) {
      // Read the destination colors before compositing the outgoing frame.
      if (touch.matches && sampled === -Infinity) {
        tone();
        sampled = now;
      }
      const u = Math.min(1, Math.max(0, (now - fadeStart) / fadeDuration));
      surface.globalAlpha = 1 - u * u * (3 - 2 * u);
      surface.drawImage(previous, 0, 0, canvas.width, canvas.height);
      surface.globalAlpha = 1;
      if (u === 1) previous = undefined;
    }
    if (now - sampled > 400 || (!previous && !playing())) {
      tone();
      sampled = now;
    }
    if (playing() || previous) frame = requestAnimationFrame(draw);
  }

  function refresh() {
    cancelAnimationFrame(frame);
    last = 0;
    sampled = -Infinity;
    if (reduced.matches || document.hidden) previous = undefined;
    frame = requestAnimationFrame(draw);
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(devicePixelRatio, 1.5, Math.sqrt(1_300_000 / (w * h)));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    refresh();
  }

  function updateMotion() {
    motion.disabled = scene === "plain" || reduced.matches;
    motion.toggleAttribute("data-paused", !playing());
    motion.dataset.tip = (playing() ? motion.dataset.pause : motion.dataset.play)!;
    motion.setAttribute("aria-label", motion.dataset.tip);
    refresh();
  }

  function tint() {
    amount.value = range.value + "%";
    range.setAttribute("aria-valuetext", amount.value);
    dock.style.setProperty("--tint", String(range.valueAsNumber / 100));
    range.style.setProperty("--level", range.valueAsNumber / Number(range.max) * 100 + "%");
  }

  function change(next: Scene) {
    // A theme change also flips the portrait, text and icons. Repaint that
    // frame together. Only crossfade between scenes of the same theme.
    previous = undefined;
    if (scene !== next && !reduced.matches && !canvas.hidden) {
      previous = document.createElement("canvas");
      previous.width = canvas.width;
      previous.height = canvas.height;
      previous.getContext("2d")!.drawImage(canvas, 0, 0);
      fadeStart = performance.now();
    }
    scene = next;
    day = root.dataset.theme === "light";
    root.dataset.scene = scene;
    dock.dataset.kind = day ? "light" : "dark";
    const index = radios.findIndex(r => r.value === scene);
    radios[index].checked = true;
    dock.style.setProperty("--index", String(index));
    range.value = read(day ? "tint-light" : "tint-dark") ?? "100";
    tint();
    updateMotion();
  }

  function editing(open: boolean) {
    choices.hidden = motion.hidden = open;
    slider.hidden = !open;
    tune.dataset.tip = (open ? tune.dataset.done : tune.dataset.adjust)!;
    tune.setAttribute("aria-label", tune.dataset.tip);
    tune.setAttribute("aria-expanded", String(open));
    if (open) range.focus({ preventScroll: true });
  }

  choices.addEventListener("change", () => {
    change(radios.find(r => r.checked)!.value as Scene);
    save("scene", scene);
  });
  // Native radios handle taps and arrow keys. On horizontal drags, move
  // only the highlight until release so we change the landscape just once.
  choices.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    const { left, width } = choices.getBoundingClientRect();
    const { pointerId, clientX } = event;
    const drag = new AbortController();
    const indexAt = (x: number) => Math.max(0, Math.min(radios.length - 1,
      (x - left) / width * radios.length - .5));
    const finish = (e: PointerEvent) => {
      if (pointerId !== e.pointerId) return;
      drag.abort();
      if (!choices.hasAttribute("data-drag")) return;
      choices.removeAttribute("data-drag");
      choices.style.removeProperty("--index");
      if (e.type === "pointerup") radios[Math.round(indexAt(e.clientX))].click();
    };
    const options = { signal: drag.signal };
    window.addEventListener("pointermove", e => {
      if (pointerId !== e.pointerId) return;
      if (!choices.hasAttribute("data-drag")) {
        if (Math.abs(e.clientX - clientX) < 5) return;
        choices.setPointerCapture(pointerId);
        choices.setAttribute("data-drag", "");
      }
      choices.style.setProperty("--index", String(indexAt(e.clientX)));
    }, options);
    window.addEventListener("pointerup", finish, options);
    window.addEventListener("pointercancel", finish, options);
  });
  motion.addEventListener("click", () => {
    paused = !paused;
    save("paused", String(paused));
    updateMotion();
  });
  tune.addEventListener("click", () => editing(slider.hidden === true));
  range.addEventListener("input", () => {
    tint();
    save(day ? "tint-light" : "tint-dark", range.value);
  });
  dock.addEventListener("keydown", event => {
    if (!slider.hidden && event.key === "Escape") {
      editing(false);
      tune.focus({ preventScroll: true });
    }
  });
  document.addEventListener("pointerdown", event => {
    if (!slider.hidden && !dock.contains(event.target as Node)) editing(false);
  });

  change(scene);
  canvas.hidden = dock.hidden = false;
  optics();
  resize();
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(hero);
  document.addEventListener("visibilitychange", refresh);
  reduced.addEventListener("change", updateMotion);
  opaque.addEventListener("change", () => { optics(); refresh(); });
  forced.addEventListener("change", () => { dock.hidden = forced.matches; refresh(); });
  dock.hidden = forced.matches;
  return () => change(scene);
}
