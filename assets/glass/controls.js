// The whole image is a button. The lens is its visual affordance, so moving
// it never changes the hit area. Touch and keyboard users get a fixed key.
import { adapt, pickInk, sampler, tintFloor } from './adapt.js';
import { liquidGlass, isLensSupported } from './lens.js';

const opaque = matchMedia('(prefers-reduced-transparency: reduce), (forced-colors: active)');
const hover = matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)');
const optics = { edge: 1.25, power: 2.6, dispersion: .15 };
const limit = (v, min, max) => Math.max(min, Math.min(max, v));

function attach(stage, image) {
  const control = stage.querySelector('.glass');
  const sample = sampler();
  const native = isLensSupported();
  const lens = native ? liquidGlass(control, { ...optics, enabled: !opaque.matches }) : null;
  let ink, rect, renderer, pending = false, frame = 0;
  let home, goal, point;
  stage.classList.add('stage');

  async function useWebGL() {
    if (native || pending || opaque.matches) return;
    pending = true;
    const { createRefraction } = await import('./refract.js');
    const canvas = document.createElement('canvas');
    canvas.className = 'refraction';
    canvas.setAttribute('aria-hidden', 'true');
    stage.insertBefore(canvas, control);
    const fallback = () => {
      stage.dataset.refract = 'css';
      renderer?.setEnabled(false);
      renderer = null;
      canvas.remove();
    };
    canvas.addEventListener('refractionfailed', fallback);
    canvas.addEventListener('webglcontextlost', fallback);
    try {
      renderer = createRefraction(canvas, {
        source: () => ({ el: image, moving: false }),
        surfaces: () => [rect]
      });
    } catch { fallback(); }
    if (renderer) measure();
    else fallback();
  }

  function tone() {
    rect.x = point.x; rect.y = point.y;
    const patch = sample.sample(rect);
    ink = pickInk(patch.luminance, ink);
    const dark = ink === 'light';
    const { density, saturate } = adapt(patch, ink);
    const floor = tintFloor(patch.luminance, patch.texture, ink, dark ? .095 : 1);
    control.dataset.kind = dark ? 'dark' : 'light';
    control.style.setProperty('--density', density.toFixed(3));
    control.style.setProperty('--keep', saturate.toFixed(3));
    control.style.setProperty('--floor', floor.toFixed(3));
    Object.assign(rect, {saturate: dark ? 1.6 : 1.8, brightness: dark ? .8 : 1.06, keep: saturate});
  }
  function measure() {
    cancelAnimationFrame(frame); frame = 0;
    stage.removeAttribute('data-tuning');
    control.style.removeProperty('left');
    control.style.removeProperty('top');
    const a = stage.getBoundingClientRect(), b = control.getBoundingClientRect();
    if (!a.width || !b.width || !sample.capture(image, a.width, a.height)) return;
    home = { x: b.x-a.x, y:b.y-a.y };
    point = {...home}; goal = home;
    rect = {w:b.width, h:b.height, ...optics, radius:b.height/2, rim:b.height/3.5, blur:2, contrast:1};
    tone();
    stage.dataset.refract = opaque.matches ? 'solid' : native ? 'svg' : renderer ? 'webgl' : 'css';
    lens?.update({ enabled: !opaque.matches });
    if (renderer) renderer.setEnabled(!opaque.matches);
    else if (!native) useWebGL();
  }
  function follow() {
    frame = 0;
    const dx = goal.x-point.x, dy = goal.y-point.y;
    const reached = Math.abs(dx)+Math.abs(dy)<.6;
    point.x += dx*(reached ? 1 : .22);
    point.y += dy*(reached ? 1 : .22);
    // Chromium samples the wrong layer when a displacement filter itself
    // is translated. Offset only this absolutely positioned lens.
    control.style.left = Math.round(point.x)+'px';
    control.style.top = Math.round(point.y)+'px';
    tone();
    renderer?.wake();
    if (reached) stage.removeAttribute('data-tuning');
    else frame = requestAnimationFrame(follow);
  }
  function moveTo(destination) {
    goal = destination;
    stage.setAttribute('data-tuning','');
    if (!frame) frame = requestAnimationFrame(follow);
  }
  if (!stage.querySelector('.mask')) {
    stage.addEventListener('pointermove', event => {
      if (!hover.matches || opaque.matches || event.pointerType !== 'mouse' || !rect) return;
      const a = stage.getBoundingClientRect();
      moveTo({
        x: limit(event.clientX-a.x-rect.w/2,12,a.width-rect.w-12),
        y: limit(event.clientY-a.y-rect.h/2,12,a.height-rect.h-12)
      });
    });
    stage.addEventListener('pointerleave', () => { if (goal && goal!==home) moveTo(home); });
  }
  const resize = new ResizeObserver(measure);
  resize.observe(stage);
  resize.observe(control);
  opaque.addEventListener('change',measure);
  hover.addEventListener('change',measure);
  measure();
}

export function applyGlass() {
  for (const stage of document.querySelectorAll('.poster')) {
    const img = stage.querySelector('.mask') || stage.querySelector('img');
    if (img.complete && img.naturalWidth) attach(stage,img);
    else img.addEventListener('load', () => attach(stage,img), { once: true });
  }
}
