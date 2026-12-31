import { initBackground } from "./background";
import { initHeader } from "./header";

export function initHome() {
  const hero = document.querySelector<HTMLElement>(".hero")!;
  initHeader(initBackground(hero));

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
