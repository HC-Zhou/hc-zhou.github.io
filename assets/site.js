import { mountIcons } from './controls.js';
import { applyGlass } from './glass/controls.js';
import { activateMark } from './threads/interaction.js';

const root = document.documentElement;
const themeKey = document.querySelector('#theme');
const preview = document.querySelector('#preview');
const media = preview.querySelector('.detail-media');
const close = preview.querySelector('button');
const story = preview.querySelector('.story');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');

function updateTheme() {
  const dark = root.dataset.theme === 'dark';
  themeKey.setAttribute('aria-label',dark ? '切换到浅色主题' : '切换到深色主题');
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue('--paper').trim();
}
themeKey.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('hc-theme',root.dataset.theme); } catch {}
  updateTheme();
  document.dispatchEvent(new Event('hc-theme'));
});

// A short decorative waveform, never audio, never microphone input.
const wave = document.querySelector('.voice');
for (let i=0; i<73; i++) {
  const x = (i-36)/36;
  const bar = document.createElement('b');
  const h = (1-Math.abs(x)**1.3) * (.5 + .5 * Math.cos(x*13+1)) * (.6+.4*Math.cos(i*2.94));
  bar.style.setProperty('--height', (6+h*94)+'%');
  bar.style.setProperty('--delay', -(i*.17 % .68)+'s');
  wave.append(bar);
}

function mountComparison(visual) {
  const range = document.createElement('input');
  range.type = 'range';
  range.id = 'split';
  range.min = 0;
  range.max = 100;
  range.value = 55;
  range.setAttribute('aria-label','街区示意图占比，使用左右方向键调整');
  media.append(range);
  const apply = () => {
    const value = range.value + '%';
    visual.style.setProperty('--split', value);
    range.setAttribute('aria-valuetext','街区示意图 '+value);
    story.querySelector('output').value = value;
  };
  range.addEventListener('input',apply);
  apply();
  return () => { visual.style.removeProperty('--split'); range.remove(); };
}

function mountStoryVisual(id, visual) {
  if (id === 'hst') return mountComparison(visual);
  const run = story.querySelector('.run');
  const label = run.querySelector('span');
  const status = story.querySelector('[role=status]');
  const icon = run.querySelector('i');
  let tick, cursor = 0, clear;
  const action = (text, name) => {
    label.textContent = text;
    icon.dataset.icon = name;
    clear?.();
    clear = mountIcons(run);
  };
  if (id === 'sight') {
    const lines = ['我问　哪边的山峰最亮？','助手　左边，阳光照在雪峰上。','助手　右边的山脊还在阴影里。'];
    function end(note) {
      clearTimeout(tick);
      tick = null;
      visual.classList.remove('speaking');
      status.textContent = note;
      action('重新播放','repeat');
    }
    function speak() {
      if (cursor === lines.length) return end('对话结束');
      status.textContent = lines[cursor++];
      tick = setTimeout(speak,2400);
    }
    run.onclick = () => {
      if (tick) return end('已打断，助手停止回答。');
      cursor = 0;
      action('打断','pause');
      visual.classList.add('speaking');
      speak();
    };
    return () => { clear?.(); clearTimeout(tick); visual.classList.remove('speaking'); };
  }
  const steps = ['整理依赖列表','分析组件投毒风险','检测组件漏洞','汇总报告并模拟发送'];
  const signal = document.createElement('span');
  signal.className = 'signal';
  visual.append(signal);
  const place = () => {
    const dx = [.12,.36,.62,.91][cursor],dy = [.57,.64,.42,.41][cursor];
    signal.style.transform = 'translate('+ (dx*media.clientWidth)+'px,'+ ((dy-.56)*media.clientHeight)+'px)';
  };
  const fit = new ResizeObserver(place);
  fit.observe(media);
  run.onclick = () => {
    cursor = (cursor+1)%steps.length;
    action(cursor===3 ? '重置' : '下一步',cursor===3 ? 'repeat' : 'circle-arrow-right');
    status.textContent = '0'+(cursor+1)+' / 04　'+steps[cursor];
    place();
  };
  return () => { clear?.(); fit.disconnect(); signal.remove(); };
}

let current;
function showPreview(poster, keyboard) {
  if (preview.open) return;
  const article = poster.closest('article');
  const visual = poster.querySelector('.visual');
  const box = visual.getBoundingClientRect();
  const title = article.querySelector('h3').textContent;
  const source = preview.querySelector('a');
  source.href = article.querySelector('.source').href;
  source.setAttribute('aria-label','在 GitHub 查看 '+title+' 源码');
  preview.querySelector('h2').textContent = title;
  story.replaceChildren(article.querySelector('template').content.cloneNode(true));
  const dispose = mountIcons(story);
  const backdrop = visual.cloneNode(true);
  backdrop.setAttribute('aria-hidden','true');
  visual.replaceWith(backdrop);
  media.append(visual);
  preview.showModal();
  preview.scrollTop = 0;
  close.focus({preventScroll:true});
  const release = mountStoryVisual(article.id, visual);
  document.dispatchEvent(new CustomEvent('hc-preview',{detail:true}));

  // FLIP the sheet about the selected picture. The same DOM image moves back.
  const end = media.getBoundingClientRect();
  const sheet = preview.getBoundingClientRect();
  const sx = box.width / end.width, sy = box.height / end.height;
  const dx = box.left - sheet.left - (end.left-sheet.left)*sx;
  const dy = box.top - sheet.top - (end.top-sheet.top)*sy;
  const origin = 'translate('+dx+'px,'+dy+'px) scale('+sx+','+sy+')';
  preview.style.transformOrigin='top left';
  const duration = reduce.matches ? 130 : keyboard ? 220 : innerWidth<760 ? 410 : 325;
  const start = reduce.matches ? {opacity:0} : {transform:origin,opacity:.08};
  const transition = preview.animate([start,{transform:'none',opacity:1}], {
    duration, easing:'cubic-bezier(.32,.72,0,1)'
  });
  current = {poster,visual,backdrop,dispose,release,transition};
}

function dismiss() {
  if (!current || current.closing) return;
  const {poster,visual,backdrop,dispose,release,transition} = current;
  current.closing = true;
  const finish = () => {
    release();
    dispose();
    backdrop.replaceWith(visual);
    preview.close();
    story.replaceChildren();
    current = null;
    poster.focus({preventScroll:true});
    document.dispatchEvent(new CustomEvent('hc-preview',{detail:false}));
  };
  // On rotation or a scrolled dialog a short dissolve is more accurate.
  if (preview.scrollTop || reduce.matches || transition.playState === 'idle') return finish();
  transition.reverse();
  transition.playbackRate = -1.55;
  transition.finished.then(finish,finish);
}

// Quick comparison on the cover. A tap/Enter opens the persistent, labelled
// range in the dialog. A horizontal drag can peek without opening it.
function quickCompare(poster) {
  const visual = poster.querySelector('.city');
  let drag, moved = false, timer;
  poster.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0) return;
    moved = false;
    const box = poster.getBoundingClientRect();
    if (Math.abs(e.clientX - box.left - box.width*.55) > 24) return;
    clearTimeout(timer);
    poster.classList.remove('returning');
    drag = {id:e.pointerId,x:e.clientX,box};
    poster.setPointerCapture(e.pointerId);
  });
  poster.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId || (!moved && Math.abs(e.clientX-drag.x)<5)) return;
    moved = true;
    poster.classList.add('peeking');
    const at = 100 * (e.clientX-drag.box.left) / drag.box.width;
    visual.style.setProperty('--split',Math.max(0,Math.min(100,at))+'%');
  });
  poster.addEventListener('lostpointercapture', e => {
    if (drag?.id !== e.pointerId) return;
    drag = null;
    if (!moved) return;
    poster.classList.replace('peeking','returning');
    visual.style.removeProperty('--split');
    timer = setTimeout(()=>poster.classList.remove('returning'),350);
  });
  poster.addEventListener('click', e => {
    if (moved && e.detail) e.stopImmediatePropagation();
    moved = false;
  });
}
quickCompare(document.querySelector('#hst .poster'));
for (const poster of document.querySelectorAll('.poster')) {
  poster.disabled = false;
  poster.addEventListener('click', event => showPreview(poster,event.detail===0));
}
close.addEventListener('click',dismiss);
// Safari's shortened Tab sequence can skip a range control in a dialog.
// Explicitly cycle its three actions for both keyboard directions.
preview.addEventListener('keydown', event => {
  if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return;
  const controls = [...preview.querySelectorAll('a[href], button, input')];
  const at = controls.indexOf(document.activeElement);
  const step = event.shiftKey ? -1 : 1;
  event.preventDefault();
  controls[(at + step + controls.length) % controls.length].focus();
});
preview.addEventListener('cancel',e => { e.preventDefault(); dismiss(); });
preview.addEventListener('click',e => { if (e.target === preview) dismiss(); });
window.addEventListener('resize',()=> { if (current && !current.closing) current.transition.cancel(); });
updateTheme();
mountIcons(document);
root.classList.add('ready');
applyGlass();
activateMark();
