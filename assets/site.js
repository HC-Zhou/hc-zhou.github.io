import { initDistrict } from './district.js';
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

// Both views share a single native range. It stays on the divider on the
// cover, and gains the full image as a hit area in the expanded view.
const range = document.querySelector('#split');
const frame = range.closest('.frame');
const city = frame.querySelector('.city');
function setSplit() {
  const value = range.value+'%';
  city.style.setProperty('--split',value);
  frame.style.setProperty('--split',value);
  range.setAttribute('aria-valuetext','街区图占 '+value);
  if (range.parentElement === media) story.querySelector('output').value = value;
  else frame.querySelector('.poster').dispatchEvent(new Event('hc-split'));
}
range.disabled = false;
range.addEventListener('input',setSplit);
// WebKit stops dragging its range thumb at the clipped edge. Keep the
// native keyboard semantics, and track a single pointer until it is released.
let drag;
function slide(e) {
  if (drag?.id !== e.pointerId) return;
  const value = Math.round((e.clientX-drag.left)*100/drag.width);
  if (value === range.valueAsNumber) return;
  range.valueAsNumber = value;
  setSplit();
}
range.addEventListener('pointerdown',e => {
  if (!e.isPrimary || e.button !== 0) return;
  e.preventDefault();
  const {left,width} = range.getBoundingClientRect();
  drag = {id:e.pointerId,left,width};
  range.focus({preventScroll:true});
  range.setPointerCapture(e.pointerId);
  if (range.parentElement === media) slide(e);
});
range.addEventListener('pointermove',slide);
range.addEventListener('lostpointercapture',() => { drag = null; });
setSplit();

function mountComparison() {
  media.append(range);
  story.querySelector('.compare').after(document.querySelector('#hst .legend').cloneNode(true));
  setSplit();
  return () => frame.append(range);
}

function mountClient() {
  const example = story.querySelector('.example');
  const dispose = mountIcons(story);
  media.append(example);
  const setting = example.querySelector('strong');
  const field = example.querySelector('.field');
  const output = example.querySelector('.answer code');
  const announce = example.querySelector('[role=status]');
  const modes = story.querySelector('.modes');
  const answer = 'def reverse(s):\n    return s[::-1]';
  let tick = 0;

  // Only a timed fixture is displayed. No SDK, interpreter or remote call.
  function play() {
    const streaming = modes.querySelector(':checked').value === 'stream';
    setting.textContent = streaming ? 'True' : 'False';
    field.textContent = streaming ? 'response.output_text.delta' : 'response.output_text';
    cancelAnimationFrame(tick);
    output.textContent = announce.textContent = '';
    output.classList.add('writing');
    const start = performance.now();
    function draw(now) {
      const elapsed = now - start;
      const length = reduce.matches ? answer.length :
        streaming ? Math.min(answer.length, Math.floor(elapsed / 48)) :
        elapsed >= 680 ? answer.length : 0;
      if (output.textContent.length !== length) output.textContent = answer.slice(0,length);
      if (length < answer.length) {
        tick = requestAnimationFrame(draw);
      } else {
        output.classList.remove('writing');
        announce.textContent = (streaming ? '流式返回完成。' : '完整返回完成。') + answer;
      }
    }
    draw(start);
  }
  modes.addEventListener('change',play);
  story.querySelector('.run').addEventListener('click',play);
  play();
  return () => {
    cancelAnimationFrame(tick);
    dispose();
    example.remove();
  };
}

function mountConversation(visual) {
  const run = story.querySelector('.run');
  const label = run.querySelector('span');
  const status = story.querySelector('[role=status]');
  const icon = run.querySelector('i');
  const lines = ['我问　哪边的山峰最亮？','助手　左边的山峰最亮。','助手　右边的山脊还在阴影里。'];
  let tick, cursor, clear = mountIcons(run);
  function action(text,name) {
    label.textContent = text;
    icon.dataset.icon = name;
    clear();
    clear = mountIcons(run);
  }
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
  return () => { clear(); clearTimeout(tick); visual.classList.remove('speaking'); };
}
const demos = {hst:mountComparison, codex:mountClient, sight:mountConversation};

let current;
function showPreview(poster, keyboard, opener = poster) {
  if (preview.open) return;
  const article = poster.closest('article');
  const visual = poster.querySelector('.visual');
  district.visit(article.id);
  const box = (opener === poster ? visual : opener.querySelector('img')).getBoundingClientRect();
  const source = preview.querySelector('a');
  const link = article.querySelector('.source');
  source.href = link.href;
  source.setAttribute('aria-label',link.getAttribute('aria-label'));
  preview.querySelector('h2').textContent = article.querySelector('h3').textContent;
  story.replaceChildren(article.querySelector('template').content.cloneNode(true));
  const backdrop = visual.cloneNode(true);
  backdrop.setAttribute('aria-hidden','true');
  visual.replaceWith(backdrop);
  media.append(visual);
  const release = demos[article.id](visual);
  preview.showModal();
  preview.scrollTop = 0;
  close.focus({preventScroll:true});
  document.dispatchEvent(new CustomEvent('hc-preview',{detail:true}));

  // The opaque sheet starts clipped to the actual cover. Reveal the controls
  // after the image has travelled, and reverse the same timeline on close.
  const end = media.getBoundingClientRect();
  const sheet = preview.getBoundingClientRect();
  const content = visual.getBoundingClientRect();
  const sx = box.width / end.width, sy = box.height / end.height;
  const dx = box.left - sheet.left - (end.left-sheet.left)*sx;
  const dy = box.top - sheet.top - (end.top-sheet.top)*sy;
  const origin = 'translate('+dx+'px,'+dy+'px) scale('+sx+','+sy+')';
  const inset = [end.top-sheet.top,sheet.right-end.right,sheet.bottom-end.bottom,end.left-sheet.left];
  const corners = getComputedStyle(media).borderTopLeftRadius;
  const clip = 'inset('+inset.map(n=>Math.max(0,n)+'px').join(' ')+' round '+corners+')';
  const duration = reduce.matches ? 130 : keyboard ? 220 : innerWidth<760 ? 410 : 325;
  const easing = getComputedStyle(root).getPropertyValue('--curve').trim();
  const frames = reduce.matches ? [{opacity:0},{opacity:1}] :
    [{transform:origin,clipPath:clip},{transform:'none',clipPath:'inset(0 round '+getComputedStyle(preview).borderTopLeftRadius+')'}];
  const transition = preview.animate(frames,{duration,easing});
  const parts = [preview.querySelector('.detail-head'),story,media.querySelector('.example')].filter(Boolean);
  const details = reduce.matches ? [] : parts.map(el=>el.animate([
    {opacity:0},{opacity:0,offset:.45},{opacity:1}
  ],{duration}));
  // The client cover shifts right to make room for the code on a wide sheet.
  if (!reduce.matches && content.width < end.width-1) {
    details.push(visual.animate([
      {transform:'translateX(' + (end.left-content.left) + 'px) scaleX(' + end.width/content.width + ')'},
      {transform:'none'}
    ],{duration,easing}));
  }
  current = {opener,visual,backdrop,release,transition,details};
}

function dismiss() {
  if (!current || current.closing) return;
  const {opener,visual,backdrop,release,transition,details} = current;
  current.closing = true;
  const finish = () => {
    [transition,...details].forEach(anim=>anim.cancel());
    release();
    backdrop.replaceWith(visual);
    if (visual === city) setSplit();
    preview.close();
    story.replaceChildren();
    current = null;
    opener.focus({preventScroll:true});
    document.dispatchEvent(new CustomEvent('hc-preview',{detail:false}));
  };
  if (preview.scrollTop || reduce.matches || transition.playState === 'idle') return finish();
  if (visual === city) backdrop.style.setProperty('--split',range.value+'%');
  for (const animation of [transition,...details]) {
    animation.reverse();
    animation.playbackRate = -1.55;
  }
  transition.finished.then(finish,finish);
}

for (const poster of document.querySelectorAll('.poster')) {
  poster.disabled = false;
  poster.addEventListener('click', event => showPreview(poster,event.detail===0));
}
close.addEventListener('click',dismiss);
// Safari's shortened Tab sequence can skip a range control in a dialog.
// Use normal tab stops, including just the selected radio in a group.
preview.addEventListener('keydown', event => {
  if (event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return;
  const controls = [...preview.querySelectorAll('a[href],button,input[type=range],input:checked')];
  const at = controls.indexOf(document.activeElement);
  const step = event.shiftKey ? -1 : 1;
  event.preventDefault();
  controls[(at + step + controls.length) % controls.length].focus();
});
preview.addEventListener('cancel',e => { e.preventDefault(); dismiss(); });
preview.addEventListener('click',e => { if (e.target === preview) dismiss(); });
function stopTransition() {
  if (current) [current.transition,...current.details].forEach(anim=>anim.cancel());
}
window.addEventListener('resize',stopTransition);
reduce.addEventListener('change',stopTransition);
updateTheme();
const district = initDistrict(showPreview);
mountIcons(document);
root.classList.add('ready');
applyGlass();
activateMark();
