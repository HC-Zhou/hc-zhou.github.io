// Each landmark is a real anchor. Three, the CSS fallback and the article
// previews share one route and one actor, even if WebGL is lost en route.
const guides = [
  ['mint','GPT'], ['whale','DeepSeek'], ['sun','Claude']
];
const venues = [
  ['观测站','拖动分界线，看看屋顶的轮廓。'],
  ['代码屋','比较两种接收回复的方式。'],
  ['广播塔','试着打断语音回答。']
];
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const hover = matchMedia('(hover: hover)');
const lerp = (a,b,p) => a+(b-a)*p;

export function initDistrict(showPreview) {
  const root = document.querySelector('.district');
  const map = root.querySelector('.map');
  const canvas = map.querySelector('canvas');
  const actor = map.querySelector('.actor');
  const pins = [...map.querySelectorAll('.landmark')];
  const cards = pins.map(pin=>document.querySelector(pin.hash));
  const portrait = root.querySelector('.portrait img');
  const guide = root.querySelector('#guide');
  const note = root.querySelector('[role=status]');
  const weather = root.querySelector('#weather');
  const pose = { x:.424, y:.894, row:0, frame:0, left:false, focus:-1, selected:-1, yaw:0 };
  let stops, scene, journey, generation=0, sceneDirty=true;
  let inView = true, hidden = document.hidden, busy = false, paused = false;
  let now = 0, weatherTime = 0, wakeFrame = 0, lastTick = 0, waveUntil = 1000, yaw = 0;
  const awake = () => inView && !hidden && !busy;
  const moving = () => !reduce.matches && !paused;
  const directions = i => i < 0 ? '选个地标，我来带路。' : venues[i][1];
  const announce = text => { if (note.textContent !== text) note.textContent = text; };

  function measure() {
    const box = map.getBoundingClientRect();
    stops = pins.map(pin=>{
      const b = pin.querySelector('img').getBoundingClientRect();
      return {x:(b.left+b.width/2-box.left)/box.width, y:(b.bottom-box.top)/box.height, size:b.width};
    });
    if (journey) journey.to = destination(journey.index);
    else if (pose.selected >= 0) Object.assign(pose,destination(pose.selected));
    sceneDirty = true;
    wake();
  }

  function destination(i) {
    // The studio is recessed. The two outer doorsteps share a street.
    return {x:stops[i].x, y:stops[i].y + (i === 1 ? .145 : .13)};
  }

  function highlight(index) {
    pose.selected = index;
    pins.forEach((pin,i)=>{
      if (i === index) pin.setAttribute('aria-current','location');
      else pin.removeAttribute('aria-current');
      cards[i].toggleAttribute('data-visit', i===index);
    });
  }

  function paint() {
    if (scene) {
      if (sceneDirty) {
        scene.layout(map.clientWidth,map.clientHeight,stops,document.documentElement.dataset.theme==='light');
        sceneDirty = false;
      }
      scene.draw(pose,weatherTime);
      if (root.dataset.view !== 'webgl') root.dataset.view = 'webgl';
    } else {
      const dx=(pose.x-.424)*map.clientWidth, dy=(pose.y-.894)*map.clientHeight;
      actor.style.backgroundPosition = (pose.frame/3*100)+'% '+(pose.row*50)+'%';
      actor.style.transform = 'translate('+dx+'px,'+dy+'px) translate(-50%,-100%) scaleX('+(pose.left?-1:1)+')';
    }
  }

  function wake() {
    if (!wakeFrame && awake()) wakeFrame = requestAnimationFrame(frame);
  }

  function frame(time) {
    wakeFrame = 0;
    if (!awake()) return;
    const ambient = moving();
    const animate = ambient && !!scene;
    const animating = journey || (animate && Math.abs(yaw-pose.yaw)>.002);
    const elapsed = time-lastTick;
    if (lastTick && elapsed < (animating ? 15 : 46) && !sceneDirty && !reduce.matches) return wake();
    const delta = lastTick ? Math.min(76,elapsed) : 17;
    lastTick = time;
    now += delta;
    if (ambient) weatherTime += delta;
    pose.yaw = ambient ? lerp(pose.yaw,yaw,1-Math.exp(-delta/160)) : 0;
    pose.frame = now<waveUntil && !reduce.matches ? 1 : 0;
    pose.left = false;
    let open;
    if (journey) {
      const {from,to,index,keyboard,start,duration} = journey;
      const t = reduce.matches ? 1 : Math.min(1,(now-start)/duration);
      // Walk out to the promenade, then turn up the spur to the door.
      const departure = Math.max(0,1-5*t);
      const approach = Math.max(0,5*t-4);
      const lane = .895;
      const u = Math.min(1,Math.max(0,(t-.08)/.84));
      pose.x = lerp(from.x,to.x,u*(1+(1-u)*(2*u-1)*.48));
      pose.y = lane + (from.y-lane)*departure + (to.y-lane)*approach;
      pose.frame = 2+(Math.floor((now-start)/92)%2);
      pose.left = to.x < from.x;
      if (t===1) {
        journey = null;
        waveUntil = now+880;
        pose.frame = reduce.matches ? 0 : 1;
        pose.left = false;
        root.dataset.travel = 'arrived';
        announce(directions(index));
        open = () => showPreview(cards[index].querySelector('.poster'),keyboard,pins[index]);
      }
    }
    paint();
    if (open) open();
    if (animate || journey || (!reduce.matches && now<waveUntil)) wake();
    else lastTick = 0;
  }

  function visit(id) {
    const index = cards.findIndex(card=>card.id===id);
    if (index<0) return;
    journey = null;
    highlight(index);
    Object.assign(pose,destination(index),{left:false,frame:reduce.matches?0:1});
    waveUntil = now+800;
    root.dataset.travel = 'arrived';
    announce(directions(index));
    if (awake()) paint();
  }
  function cancel() {
    if (!journey) return;
    journey = null;
    root.dataset.travel = 'idle';
    highlight(-1);
    announce(directions(-1));
    pose.left = false;
    pose.frame = 0;
    wake();
  }
  function travel(index,keyboard) {
    const to = destination(index);
    const distance = Math.hypot(pose.x-to.x,pose.y-to.y);
    const duration = (420+Math.min(.65,distance)*1150)*(keyboard ? .75 : 1);
    highlight(index);
    journey = {index,from:{x:pose.x,y:pose.y},to,start:now,duration,keyboard};
    root.dataset.travel = 'walking';
    announce('去'+venues[index][0]+'，跟我来！');
    if (reduce.matches || distance<.005) {
      showPreview(cards[index].querySelector('.poster'),keyboard,pins[index]);
    } else wake();
  }

  measure();
  pins.forEach((pin,i)=>{
    pin.setAttribute('aria-haspopup','dialog');
    pin.addEventListener('click',e=>{
      if (e.altKey || e.shiftKey || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      travel(i,e.detail===0);
    });
    pin.addEventListener('keydown',e=>{
      if (e.key===' ') { e.preventDefault(); if(!e.repeat) travel(i,true); }
      const step = e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
      if (!step) return;
      e.preventDefault();
      cancel();
      pins[(i+step+pins.length)%pins.length].focus();
    });
    pin.addEventListener('pointerenter',e=>{
      if (hover.matches && e.pointerType!=='touch') { pose.focus = i; wake(); }
    });
    pin.addEventListener('pointerleave',()=>{ pose.focus=-1; wake(); });
    pin.addEventListener('focus',()=>{ if (pin.matches(':focus-visible')) {pose.focus=i;wake();} });
    pin.addEventListener('blur',()=>{ pose.focus=-1; wake(); });
  });
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape' || e.key==='Tab') cancel();
  });
  document.addEventListener('pointerdown', e=>{
    if (!map.contains(e.target)) cancel();
  },{passive:true});
  guide.addEventListener('click',()=>{
    cancel();
    pose.row = (pose.row+1)%guides.length;
    const [key,name] = guides[pose.row];
    root.dataset.guide = key;
    portrait.src = './assets/district/'+key+'.webp';
    guide.querySelector('b').textContent = name;
    guide.setAttribute('aria-label','切换向导，当前为 '+name);
    announce(name+' 来带路。'+(pose.selected<0?'去哪一站？':venues[pose.selected][0]+'到了。'));
    waveUntil = now+900;
    if (!reduce.matches) portrait.animate([{opacity:.5,transform:'translateY(6px)'},{opacity:1,transform:'none'}],
      {duration:235,easing:'cubic-bezier(.22,1,.36,1)'});
    wake();
  });
  weather.addEventListener('click',()=>{
    paused=!paused;
    weather.setAttribute('aria-pressed',String(paused));
    weather.setAttribute('aria-label',paused?'继续飘雪':'暂停飘雪');
    wake();
  });
  map.addEventListener('pointermove',e=>{
    if (!moving() || !hover.matches || e.pointerType!=='mouse') return;
    const b = map.getBoundingClientRect();
    yaw = ((e.clientX-b.left)/b.width-.5)*2;
  });
  map.addEventListener('pointerleave',()=>{ yaw=0; });
  function sync() {
    cancelAnimationFrame(wakeFrame);
    wakeFrame=lastTick=0;
    if (awake()) wake();
    else cancel();
  }
  new ResizeObserver(measure).observe(map);
  new IntersectionObserver(([e])=>{ inView=e.isIntersecting; sync(); }).observe(map);
  document.addEventListener('visibilitychange',()=>{ hidden=document.hidden; sync(); });
  document.addEventListener('hc-preview',e=>{ busy=e.detail; sync(); });
  document.addEventListener('hc-theme',()=>{ sceneDirty=true; wake(); });
  reduce.addEventListener('change',sync);
  function fallback() {
    root.dataset.view = 'static';
    weather.disabled=true;
    scene = null;
    paint();
  }
  async function start() {
    const attempt=++generation;
    const gl = canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'low-power'});
    if (!gl) return fallback();
    const images = pins.map(p=>p.querySelector('img'));
    for (const name of ['tree','lane','guides']) {
      const image = new Image();
      image.src = './assets/district/'+name+'.webp';
      images.push(image);
    }
    const [{ village }] = await Promise.all([
      import('./village.js'), ...images.map(img=>img.decode())
    ]);
    if (attempt!==generation || gl.isContextLost()) return;
    weather.disabled=false;
    scene=village(canvas,gl,images);
    sceneDirty=true;
    wake();
  }
  // A restored context cannot release buffers owned by the lost one.
  // Keep the guide and the trip in the DOM controller, discard only the GPU.
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    generation++;
    scene?.dispose();
    fallback();
  });
  canvas.addEventListener('webglcontextrestored',()=>start().catch(fallback));
  start().catch(fallback);
  return {visit};
}
