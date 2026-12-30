// A low-resolution winter sky behind the physical street. Seeded so the
// ridgelines, star field and lit windows don't jump when switching themes.
export function sky(aspect, day) {
  const h = 212, w = Math.round(h*aspect);
  const canvas = document.createElement('canvas');
  canvas.width=w;
  canvas.height=h;
  const p=canvas.getContext('2d');
  let seed=643;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  function rect(x,y,width,height,c) {
    p.fillStyle=c;
    p.fillRect(Math.round(x),Math.round(y),width,height);
  }
  const dark = ['#0a1542','#253579','#7558ad','#f7a7a7'];
  const light = ['#588acb','#88b3e9','#b3dbff','#fff4db'];
  const air=p.createLinearGradient(0,0,0,121);
  (day?light:dark).forEach((c,i)=>air.addColorStop([0,.4,.74,1][i],c));
  rect(0,0,w,h,air);
  // High transparent bands of light in the far north.
  for(let x=0;x<w;x++) {
    const t=x/w;
    const base=38+Math.cos(t*6-2)*18+Math.sin(t*15+1)*9;
    const g=p.createLinearGradient(0,base-66,0,base+8);
    g.addColorStop(0,'#78f5ff00');
    g.addColorStop(.84,day?'#f2feff32':'#4ffce55f');
    g.addColorStop(1,'#55fadc00');
    p.globalAlpha=(.6+.4*Math.sin(t*18))*(.8+.2*rand());
    rect(x,0,1,100,g);
  }
  p.globalAlpha=1;
  const moonX=Math.round(w*.923), moonY=22;
  const halo=p.createRadialGradient(moonX,moonY,7,moonX,moonY,38);
  halo.addColorStop(0,day?'#fffcdfaf':'#ffedb95c');
  halo.addColorStop(1,'#fffef500');
  rect(0,0,w,90,halo);
  for (let y=-10;y<=10;y++) {
    const x=Math.round(Math.sqrt(100-y*y));
    rect(moonX-x,moonY+y,x*2+1,1,y<1?'#fffce8':'#ffebc8');
  }
  for(let i=0;i<w*.42;i++) {
    const x=Math.floor(rand()*w), y=Math.floor(rand()*89);
    p.globalAlpha=(rand()*.75+.2)*(day ? .5:1);
    if(i%14===0) {
      rect(x-2,y,5,1,'#acccff');
      rect(x,y-2,1,5,'#acccff');
    }
    rect(x,y,1,1,'#fcffff');
  }
  p.globalAlpha=1;
  // Fine cloud streaks near the peaks.
  for(let i=0;i<w/4;i++) {
    const x=rand()*w, y=31+rand()*63, l=rand()*35+2;
    rect(x,y,Math.round(l),rand()>.8?2:1,day?'#ffffff6e':'#ffd5dd20');
  }
  for(let i=0;i<3;i++) {
    let drift=0;
    const base=day?['#8c9fdb','#768ec1','#617ab1']:['#6c63ab','#454983','#27366a'];
    const snow=day?['#faffff','#e0f1ff','#bdccf6']:['#c6a6d6','#9f97d8','#848fd1'];
    const side=day?['#c0d1fb','#b2c7f7','#94acdd']:['#9586be','#716ab4','#54559b'];
    for(let x=0;x<w;x++) {
      const a=x*.038+3.5*i;
      drift=.84*drift+(rand()-.5)*3.1;
      const y=60+i*18 - 28*Math.pow(Math.abs(Math.cos(a*.68)),3)
        +Math.sin(a*1.13)*7+Math.sin(a*2.5)*5+drift;
      const front=Math.sin(a*1.36)<0;
      const lip=Math.max(0,Math.round(5+6*Math.cos(a*1.36)+Math.sin(a*5)*3+rand()*2));
      rect(x,y,1,120,base[i]);
      rect(x,y,1,lip+1,front?snow[i]:side[i]);
      if(front && lip>6) rect(x,y+lip+2,1,Math.floor(1+rand()*4),side[i]);
    }
  }
  // Two bands of tiny, distant homes.
  for(let i=0;i<2;i++) {
    for(let x=0;x<w;) {
      const y=84+i*13+Math.sin(x*.026+2*i)*7+rand()*14;
      const width=5+Math.floor(rand()*12);
      rect(x,y,width,43,day?['#6882ac','#435c86'][i]:['#353c7a','#181f4d'][i]);
      rect(x-1,y,width+2,2,day?'#eaf4ff':'#818ad0');
      if(rand()>.7)rect(x+1,y-4,2,4,day?'#6a7ab2':'#353564');
      for(let row=0;row<4;row++) for(let j=2;j<width-1;j+=4) {
        const warm=rand();
        if(warm>.42) rect(x+j,y+4+row*4,2,2,warm>.72?'#ffe194':day?'#ffb68d':'#ff996a');
      }
      x+=width+Math.floor(rand()*3);
    }
  }
  return canvas;
}
