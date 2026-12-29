// Sample our still once. Each particle keeps its place in the letter, its own
// brightness and a short arc to follow back into the corresponding filament.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const theme = () => document.documentElement.dataset.theme;
const clamp = x => Math.max(0, Math.min(1,x));

function weave(img) {
  const sample = document.createElement('canvas');
  const w = sample.width = 136, h = sample.height = 96;
  const brush = sample.getContext('2d');
  brush.drawImage(img,0,0,w,h);
  const mask = brush.getImageData(0,0,w,h).data;
  const points = [];
  let seed = 111;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const n = 4 * (j*w+i);
    if (mask[n+3] < 145 || random() < .46) continue;
    const x = (i + random()) / w, y = (j + random()) / h;
    const rad = random() * Math.PI * 2;
    const speed = random() ** 2;
    const brightness = mask[n+1]/255;
    points.push({
      x, y, rad, speed, light: brightness,
      tone: random() < .047 ? 3 : brightness < .28 ? 0 : brightness < .6 ? 1 : 2,
      size: .7 + random() * 1.22,
      halo: random() < .14,
      dx: (.65 * Math.cos(rad) + .66 * (x - .5)) * (.12 + speed * .31),
      dy: (.65 * Math.sin(rad) + .66 * (y - .5)) * (.15 + speed * .36)
    });
  }
  return points;
}

export async function activateMark() {
  const stage = document.querySelector('.mark');
  const target = stage.querySelector('#release');
  const pause = stage.querySelector('#pause');
  const hint = stage.querySelector('.gesture');
  const image = stage.querySelector('.still');
  const canvas = stage.querySelector('.silk');
  const dust = stage.querySelector('.dust');
  const pen = dust.getContext('2d');
  const light = ['#284c9a','#446ecd','#3167ed','#d15225'];
  const dark = ['#3763b4','#659bff','#cae6ff','#ffab6b'];
  let mark, points, paused = false, visible = false, open = false, scattered = false;
  let width, height, margin, frame, last = 0, time = 4.6, active = false, burst = 0;
  let px = .5, py = .5, x = px, y = py, strength = 0;

  const live = () => mark && !reduced.matches && !paused;
  const awake = () => live() && visible && !document.hidden && !open;
  function particles(phase = 0, spread = 0) {
    const color = theme() === 'dark' ? dark : light;
    pen.clearRect(-margin-1, -height*.33-1, dust.width+2, dust.height+2);
    for (const p of points) {
      const d = (p.x-x)**2 + ((p.y-y)*.72)**2;
      const intensity = strength * Math.max(0,1-d*22);
      if (!p.halo && phase === 0 && !intensity) continue;
      const arc = Math.sin(time * .63+p.rad);
      const dilation = spread + intensity*.73 + (p.halo ? .52 + arc*.23 : 0);
      const u = p.x + p.dx*dilation + arc*phase*.012;
      const v = p.y + p.dy*dilation - arc*phase*.04;
      const fade = clamp((.77-Math.abs(u-.5))*8) * clamp((.67-Math.abs(v-.44))*8);
      const shade = Math.max(phase, intensity*.98, p.halo ? .32 + p.speed*.32 : 0);
      pen.globalAlpha = shade*fade*(.5+p.light*.5);
      pen.fillStyle = color[p.tone];
      const size = p.size * (1 + phase*.22);
      pen.fillRect(u*width,v*height,size,size);
    }
  }
  function tick(now) {
    frame = 0;
    if (!awake()) return;
    const dt = Math.min(64,now-last);
    // 30 fps while idle, native frames while the user is playing with the mark.
    if (dt >= 31 || burst || active || strength > .02) {
      last = now;
      time += dt * .001;
      const follow = 1 - Math.exp(-dt / 65);
      x += (px-x)*follow;
      y += (py-y)*follow;
      strength += ((active ? 1 : 0)-strength) * (active ? follow : 1-Math.exp(-dt/190));
      if (strength < .002) strength = 0;
      const t = burst ? clamp((now-burst)/1920) : 1;
      const phase = Math.min(1,Math.sin(Math.PI*t)*1.67);
      const spread = Math.sin(Math.PI*t)**2;
      if (t === 1) burst = 0;
      mark.paint(time,x,y,strength,burst ? phase : 0);
      particles(burst ? phase : 0,spread);
    }
    frame = requestAnimationFrame(tick);
  }

  function sync() {
    cancelAnimationFrame(frame);
    pause.hidden = !mark || reduced.matches;
    pause.setAttribute('aria-pressed', String(paused));
    pause.setAttribute('aria-label', paused ? '播放光丝动画' : '暂停光丝动画');
    stage.dataset.engine = live() ? 'webgl' : 'still';
    stage.dataset.scattered = String(scattered);
    hint.lastChild.textContent = live() ? '点击拨动光丝' : scattered ? '切换为光丝' : '切换为粒子';
    target.setAttribute('aria-label',live() ? '让 HC 光丝散成粒子，再重新聚合' : hint.lastChild.textContent);
    if (live()) {
      mark.palette(theme());
      mark.paint(time,x,y,strength);
    }
    particles(scattered ? 1 : 0);
    if (awake()) frame = requestAnimationFrame(tick);
  }

  function size() {
    const b = target.getBoundingClientRect();
    width = b.width;
    height = b.height;
    const ratio = Math.min(2,devicePixelRatio || 1);
    margin = Math.max(0, Math.min(width*.3, b.left, document.documentElement.clientWidth-b.right-1));
    const wide = width + margin * 2;
    dust.style.width = wide+'px';
    dust.style.transform = 'translateX(' + -margin + 'px)';
    dust.width = Math.ceil(wide*ratio);
    dust.height = Math.ceil(height*1.66*ratio);
    pen.setTransform(ratio,0,0,ratio,margin*ratio,height*.33*ratio);
    mark?.resize(Math.round(width*ratio), Math.round(height*ratio));
    sync();
  }

  async function resume() {
    scattered = false;
    if (!reduced.matches && !mark) {
      try {
        const {createMark} = await import('./mark.js');
        mark = createMark(canvas);
      } catch { mark = null; }
    }
    size();
  }

  function setImage() { image.src = './assets/art/hc-'+theme()+'.webp'; }
  setImage();
  try { await image.decode(); } catch { return; }
  points = weave(image);
  target.disabled = false;
  target.addEventListener('pointermove', event => {
    if (!live() || event.pointerType === 'touch') return;
    const b = target.getBoundingClientRect();
    active = true; px = (event.clientX - b.left)/b.width; py = (event.clientY - b.top)/b.height;
  });
  target.addEventListener('pointerleave', () => { active = false; });
  target.addEventListener('click', () => {
    if (live()) burst = performance.now();
    else { scattered = !scattered; sync(); }
  });
  pause.addEventListener('click', () => {
    paused = !paused; scattered = false; burst = 0; sync();
  });
  new ResizeObserver(size).observe(document.body);
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; sync(); }).observe(stage);
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault(); mark = null; burst = 0; sync();
  });
  canvas.addEventListener('webglcontextrestored', resume);
  reduced.addEventListener('change',resume);
  document.addEventListener('visibilitychange',sync);
  document.addEventListener('hc-theme', () => { setImage(); sync(); });
  document.addEventListener('hc-preview', e => { open = e.detail; sync(); });
  await resume();
}
