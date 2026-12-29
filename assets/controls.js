import defs from './icons/actions.js';
import { animateDuotone, duoMarkup, DUO_VIEWBOX } from './icons/duotone.js';

let sequence = 0;
const mouse = matchMedia('(hover: hover)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

// Reuse the original layer animation and unique mask IDs for each instance.
export function mountIcons(root) {
  const clean = [];
  for (const slot of root.querySelectorAll('i[data-icon]')) {
    const def = defs.get(slot.dataset.icon);
    const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    node.setAttribute('viewBox', DUO_VIEWBOX);
    node.setAttribute('aria-hidden', 'true');
    node.innerHTML = duoMarkup(def).replaceAll('__K__', 'ki'+(++sequence));
    slot.replaceChildren(node);
    const parent = slot.closest('button, a') || slot.closest('label')?.control;
    if (!parent) continue;
    const icon = animateDuotone(node,def);
    const events = new AbortController();
    const listen = (type, fn) => parent.addEventListener(type,fn,{signal:events.signal});
    let down = false, over = false, focus = false;
    const refresh = () => icon.hover(!reduced.matches && (down || over || focus));
    listen('pointerenter', e => { over = mouse.matches && e.pointerType !== 'touch'; refresh(); });
    listen('pointerleave', () => { over = down = false; refresh(); });
    listen('pointerdown', () => { down = true; refresh(); });
    for (const type of ['pointerup','pointercancel']) listen(type, () => { down = false; refresh(); });
    listen('focus', () => { focus = parent.matches(':focus-visible'); refresh(); });
    listen('blur', () => { down = focus = false; refresh(); });
    reduced.addEventListener('change', refresh, { signal: events.signal });
    clean.push(() => { events.abort(); icon.destroy(); });
  }
  return () => clean.forEach(fn => fn());
}
