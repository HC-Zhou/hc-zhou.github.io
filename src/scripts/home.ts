import { initBackground } from "./background";

export function initHome() {
  const root = document.documentElement;
  const header = document.querySelector<HTMLElement>(".topbar")!;
  const toggle = document.querySelector<HTMLButtonElement>(".theme")!;
  const hero = document.querySelector<HTMLElement>(".hero")!;
  const updateBackground = initBackground(hero);
  const updateBar = () => header.classList.toggle("scrolled", window.scrollY > 8);
  updateBar();
  window.addEventListener("scroll", updateBar, { passive: true });

  toggle.hidden = false;
  toggle.setAttribute("aria-pressed", String(root.dataset.theme === "light"));
  toggle.addEventListener("click", () => {
    const light = root.dataset.theme !== "light";
    root.dataset.theme = light ? "light" : "dark";
    updateBackground();
    toggle.setAttribute("aria-pressed", String(light));
    try { localStorage.setItem("hc-theme", root.dataset.theme); } catch {}
  });

  const portrait = hero.querySelector<HTMLButtonElement>(".portrait")!;
  const image = portrait.querySelector("img")!;
  const canvas = hero.querySelector<HTMLCanvasElement>(".particles")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce), (forced-colors: active)");
  let stop: (() => void) | undefined;
  let generation = 0;

  function showStill() {
    ++generation;
    canvas.hidden = true;
    stop?.();
    stop = undefined;
    portrait.disabled = true;
    portrait.setAttribute("aria-label", image.alt);
  }

  async function updateMotion() {
    showStill();
    if (reduced.matches) return;
    const current = generation;
    try {
      const [module] = await Promise.all([import("./particles"), image.decode()]);
      if (current !== generation || !canvas.getContext("webgl2", { alpha: true })) return;
      stop = module.animatePortrait(hero, portrait, image, canvas, showStill);
      canvas.hidden = false;
      portrait.setAttribute("aria-label", portrait.dataset.actionLabel!);
      portrait.disabled = false;
    } catch (error) {
      console.warn("Using the static portrait.", error);
    }
  }

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    showStill();
  });
  canvas.addEventListener("webglcontextrestored", updateMotion);
  reduced.addEventListener("change", updateMotion);
  void updateMotion();
}
