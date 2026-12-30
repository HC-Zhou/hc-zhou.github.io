import * as T from './vendor/three-0.187.0.js';
import { sky } from './sky.js';

// Orthographic stage. Units in front of the camera correspond to CSS pixels.
// Positive Z points toward the viewer, +Y is up. Doorsteps, not labels, are
// the world anchors. Front textures have genuine depth and receive a snow cap.
const tilt=.44, sine=Math.sin(tilt), cosine=Math.cos(tilt);
const tones = [0x8fdbff,0x55efba,0xff937c];
const white = 0xf4f9ff;

function texture(source) {
  const t=new T.Texture(source);
  t.colorSpace=T.SRGBColorSpace;
  t.magFilter=T.NearestFilter;
  t.minFilter=T.NearestMipmapLinearFilter;
  t.needsUpdate=true;
  return t;
}

function radial(sharp) {
  const c=document.createElement('canvas');
  c.width=c.height=64;
  const p=c.getContext('2d');
  const g=p.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'#fff');
  g.addColorStop(sharp ? .66:.25,sharp?'#ffffffdb':'#ffffff88');
  g.addColorStop(1,'#ffffff00');
  p.fillStyle=g;
  p.fillRect(0,0,64,64);
  return texture(c);
}

// Take a shallow cross section of each local façade. Blocks are batched into
// a single instanced hull. The front retains every detail from the atlas.
function section(image) {
  const n=46;
  const c=document.createElement('canvas');
  c.width=c.height=n;
  const p=c.getContext('2d');
  p.drawImage(image,0,0,n,n);
  const pixels=p.getImageData(0,0,n,n).data;
  const slices=[];
  for(let x=0;x<n;x++) {
    let start=-1;
    for(let y=0;y<=n;y++) {
      const alpha=y<n?pixels[4*(y*n+x)+3]:0;
      if (alpha>163 && start===-1) start=y;
      if (alpha<=163 && start!==-1) {
        if (y>start+1) slices.push([(x+.5)/n-.5,1-start/n,(y-start)/n,1/n]);
        start=-1;
      }
    }
  }
  return slices;
}

export function village(canvas,gl,images) {
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:false,antialias:false});
  const stage=new T.Scene();
  const eye=new T.OrthographicCamera(-1,1,1,-1,.1,10000);
  const images3D=images.map(texture);
  const hulls=images.slice(0,3).map(section);
  const glow=radial(false), shade=radial(true);
  const skyLamp=new T.HemisphereLight(0xe2efff,0xaa9bdd,1.6);
  const moon=new T.DirectionalLight(0xffeddb,2.1);
  moon.position.set(-4,8,3);
  stage.add(skyLamp,moon);
  const dot=new T.Object3D();
  const rgb=new T.Color();
  const unit=new T.BoxGeometry();
  const flat=new T.PlaneGeometry();
  const snow=new T.MeshLambertMaterial();
  const agent=new T.Sprite(new T.SpriteMaterial({
    map:images3D[5], transparent:true, depthTest:false, depthWrite:false,alphaTest:.15
  }));
  agent.renderOrder=15;
  agent.center.set(.5,0);
  stage.add(agent);
  let width,height,edge,daylight,street,shadow,ice,trail,focus=[],flakes=[],lights=[],domes=[];
  const planeZ=y=>(y-height/2)/sine;
  const wx=x=>x-width/2;
  const cleanup = [];
  let seed;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;

  function patch(parent,material,width,height,x,y,z,ground=false) {
    const obj=new T.Mesh(flat,material);
    obj.scale.set(width,height,1);
    obj.position.set(x,y,z);
    if (ground) obj.rotation.x=-Math.PI/2;
    parent.add(obj);
    cleanup.push(material);
    return obj;
  }
  function halo(group,x,y,z,w,h,color,power,ground=false,soft=true) {
    const light = new T.MeshBasicMaterial({
      map:soft?glow:shade,color,transparent:true,depthWrite:false,
      blending:color===0x18133b ? T.NormalBlending : T.AdditiveBlending,
      opacity:power
    });
    return patch(group,light,w,h,x,y,z,ground);
  }
  function batch(parent) {
    const cubes=[];
    const box=(x,y,z,w,h,d,c,rx=0,ry=0)=>cubes.push([x,y,z,w,h,d,c,rx,ry]);
    const commit=()=>{
      const mesh=new T.InstancedMesh(unit,snow,cubes.length);
      cubes.forEach(([x,y,z,w,h,d,c,rx,ry],i)=>{
        dot.position.set(x,y,z);
        dot.scale.set(w,h,d);
        dot.rotation.set(rx,ry,0);
        dot.updateMatrix();
        mesh.setMatrixAt(i,dot.matrix);
        mesh.setColorAt(i,rgb.setHex(c));
      });
      parent.add(mesh);
      cleanup.push(mesh);
    };
    return {box,commit};
  }
  function groupAt(x,y) {
    const group=new T.Group();
    group.position.set(wx(x),0,planeZ(y));
    street.add(group);
    return group;
  }
  function landmark(stop,i) {
    const s=stop.size, h=s/cosine;
    const group=groupAt(stop.x*width,stop.y*height);
    const {box,commit}=batch(group);
    const deep=s*(i===1 ? .19:.11);
    group.rotation.y=[.105,0,-.105][i];
    const color=tones[i];
    for(const [x,top,len,dx] of hulls[i]) {
      const depth=deep*(i===1 ? 1 : (.75+.22*Math.cos(x*9)));
      box(x*s,(top-len/2)*h,-depth/2-1,dx*s*1.01,h*len,depth,0x384472);
      box(x*s,top*h-1.5,-depth/2-1,dx*s*1.01,3,depth,top>.81&&i===2?0xf3818e:0xbac8f5);
    }
    patch(group,new T.MeshBasicMaterial({map:images3D[i],alphaTest:.14,transparent:true}),s,h,0,h/2,.3);
    // A raised snow-covered foundation and steps that project onto the path.
    box(0,2,-s*.16,s*1.06,10,s*.5,0x414072);
    box(0,8,-s*.16,s*1.08,6,s*.5,0xb8c4ff);
    for(let j=0;j<3;j++){
      box(0,3-j*.8,s*(.115+j*.047),s*(.42+j*.045),8-j*2,s*.055,0x585687);
      box(0,7-j*1.7,s*(.115+j*.047),s*(.42+j*.045),2.2,s*.055,0xd5dafa);
    }
    halo(group,0,.6,0,s*1.36,s*1.07,0x18133b,.63,true);
    const glowEdge=halo(group,0,1.2,s*.22,s*1.1,s*.44,color,.45,true);
    const glowTop=halo(group,0,h*.57,-deep-3,s*1.8,s*1.52,color,.22);
    focus.push({glowEdge,glowTop});
    if (i===0) {
      // A faceted, independently rotating radome on the observation deck.
      const geometry=new T.IcosahedronGeometry(s*.222,1);
      const face=new T.MeshLambertMaterial({color:0xc2e0ff,emissive:0x192654,flatShading:true});
      const dome=new T.Mesh(geometry,face);
      dome.position.set(-.055*s,.739*h,s*.01);
      const frame=new T.EdgesGeometry(geometry,1);
      const line=new T.LineBasicMaterial({color:0x304b8c,transparent:true,opacity:.86});
      const net=new T.LineSegments(frame,line);
      net.scale.setScalar(1.008);
      dome.add(net);
      group.add(dome);
      domes.push(dome);
      halo(group,-s*.095,h*.745,s*.245,s*.59,s*.59,0xb9cdff,.36);
      cleanup.push(geometry,face,frame,line);
      lights.push(halo(group,s*.303,h*.84,s*.025,s*.13,s*.13,0xff5967,.7));
    } else if(i===1) {
      const scale=s*.018;
      if (width<570) for (const side of [-1,1]) {
        const x=side*s*.4;
        box(x,s*.19,s*.10,scale*1.6,s*.3,scale*1.7,0x382c55);
        box(x,s*.35,s*.10,scale*2.8,scale*3,scale*2.6,0xffd88c);
        box(x,s*.39,s*.10,scale*3.6,scale,scale*3.6,0x41365d);
        halo(group,x,s*.35,s*.17,s*.29,s*.29,0xffb253,.88);
      }
      lights.push(halo(group,0,h*.72,s*.05,s*.57,s*.55,0x39ffbf,.32));
    } else {
      lights.push(halo(group,0,h*.9,s*.025,s*.5,s*.5,0xff4630,.96));
      halo(group,0,h*.85,.5,s*.97,s*.41,0xf96770,.28);
    }
    commit();
  }

  function town(stops) {
    const tiny=width<570;
    const {box,commit}=batch(street);
    const floor=daylight?0xbacded:0x858bd0;
    // Lanes at two depths. Street bricks are cropped from the local town lot.
    const horizon=height*(tiny ? .453:.525);
    const boundary=planeZ(horizon);
    const front=planeZ(height*1.35);
    box(0,-7,(front+boundary)*.5,width*1.32,14,front-boundary,floor);
    box(0,1,boundary,width*1.28,6,8,0xdce5ff);
    const lane=height*.748, end=height*1.08;
    patch(street,new T.MeshBasicMaterial({map:images3D[4],color:daylight?0xfffdff:0xdde3ff}),
      width*1.08,(end-lane)/sine,0,.35,planeZ((lane+end)/2),true);
    const high=daylight?0xf8fcff:0xdae4ff;
    const scale=stops[0].size/190;
    // A tiled snow ledge, undergrowth and little drifts lining the pavement.
    for(let i=0;i<95;i++) {
      const x=(rand()-.5)*width*1.22, z=planeZ(horizon+(lane-horizon)*rand());
      const w=(5+rand()*23)*scale,d=w*.66;
      box(x,rand(),z,w,rand()*3,d,rand()>.56?0xa5afe6:0xd3d9ff);
    }

    function fir(px,py,s,front=false) {
      const x=wx(px),z=planeZ(py);
      const trunk=s*.073;
      box(x,s*.125,z,trunk,s*.25,trunk,0x23264d);
      const leaf=front?0x182951:daylight?0x496396:0x263560;
      const dust=front?high:daylight?0xafc5ed:0x697fbd;
      const shadow=front?0x7389c5:daylight?0x7592c8:0x3d5494;
      // Stepped boughs narrow independently inside each snowy tier.
      for(let i=0;i<4;i++) {
        const y=s*(.14+i*.202), breadth=s*(.275-.043*i);
        const a=rand()*.24;
        for(let j=0;j<4;j++) {
          const b=breadth*(1-j*.186);
          const l=y+j*(i===3 ? .061:.055)*s;
          const near=j===0 ? leaf : j===1?shadow:dust;
          box(x,l,z,b*1.72,s*.084,b*1.47,near,0,a);
          if(j===1) {
            box(x-.41*b,l-.021*s,z+.70*b,.24*b,.04*s,.22*b,dust,0,a);
            box(x+.43*b,l-.025*s,z+.62*b,.15*b,.061*s,.23*b,dust,0,a);
          }
          if (j===0 && front && i<3) {
            for(let k=-1;k<=1;k++) {
              box(x+k*b*.56,l-s*.006,z+b*.84,3.1*scale,3.1*scale,2,rand()>.5?0xffb752:0xfe847b);
            }
          }
        }
      }
      box(x,s*.96,z,s*.061,s*.097,s*.068,dust);
    }
    // Path to the recessed studio. Twin rails stop at the stairway.
    const first=height*(tiny ? .58:.69);
    const depth=(lane-first)/sine;
    const path=stops[1].size*.55;
    for(let n=0;n<4;n++) {
      const z=planeZ(first)+(n+.5)*depth/4;
      const size=path*(1+n*.07);
      box(0,1.7,z,size,1.8,depth/4,0x5b5990);
      box(0,3,z,size,1.9,Math.max(1,depth/4-2),0xc8d4ff);
    }
    if(tiny) {
      for (const side of [-1,1]) {
        const z=planeZ(.674*height),x=side*path*.81;
        box(x,scale*12,z,6*scale,24*scale,6*scale,0x30234a);
        box(x,scale*26,z,10*scale,11*scale,10*scale,0xffce72);
        box(x,scale*32,z,14*scale,4*scale,14*scale,high);
        halo(street,x,scale*26,z+4,48*scale,48*scale,0xffb557,.69);
        halo(street,x,1,z+2,88*scale,76*scale,0xff9f53,.5,true);
      }
    }
    const count=tiny?17:29;
    for(let j=-1;j<=count;j++) {
      const x=width*(j+rand()*.4)/count;
      const s=(.11+rand()*.17)*height;
      if(Math.abs(x-width/2)>width*.14) fir(x,horizon+rand()*height*.06,s);
    }
    for(const side of [1,-1]) {
      const pos=v=>side===1?width*v:width*(1-v);
      fir(pos(.006),height*.638,height*.414,true);
      fir(pos(.075),height*.62,height*.224,true);
      if(!tiny) {
        fir(pos(.318),height*.575,height*.24,true);
        fir(pos(.371),height*.55,height*.173);
      }
      const at=groupAt(pos(tiny ? .018:.34),height*(tiny ? .68:.711));
      const s=stops[0].size*(tiny ? .41:.615);
      const tree=patch(at,new T.MeshBasicMaterial({map:images3D[3],transparent:true,alphaTest:.17}),s,s,0,s/2,0);
      tree.scale.x*=side;
      halo(at,-.13*s*side,s*.728,3,s*.68,s*.68,0xffb156,.66);
      halo(at,0,1,0,s*1.36,s*.66,0xffc777,.36,true);
      halo(at,0,1,0,s*1.38,s*.66,0x18133b,.42,true);
      // A low railing between plots, separate from the painted shop fronts.
      const point=pos(.35);
      const z=planeZ(height*(tiny ? .496:.584));
      box(wx(point),scale*13,z,width*.29,scale*8,scale*5,0x514377);
      box(wx(point),scale*17,z,width*.29,scale*2,scale*6,high);
      for(let k=0;k<8;k++) {
        const x=wx(pos(.22+.035*k));
        box(x,scale*10,z+3,scale*6,scale*24,scale*6,0x604573);
        box(x,scale*23,z+3,scale*8,scale*4,scale*8,high);
      }
    }
    if (!tiny) {
      for(const t of [.064,.43,.57,.936]) {
        const x=wx(t*width),y=t===.064||t===.936 ? .768:.698;
        const z=planeZ(y*height);
        const s=scale*(y>.72?1.2:.93);
        box(x,26*s,z,4*s,52*s,4*s,0x231d45);
        box(x,4*s,z,10*s,8*s,9*s,0x332654);
        box(x,50*s,z,12*s,4*s,12*s,0x352148);
        box(x,58*s,z,10*s,13*s,10*s,0xffdf94);
        box(x,66*s,z,16*s,4*s,16*s,0x362543);
        box(x,70*s,z,12*s,4*s,12*s,high);
        halo(street,x,58*s,z+8*s,57*s,57*s,0xffb440,.85);
        halo(street,x,.9,z+16,113*s,104*s,0xffae44,.52,true);
      }
    }
    commit();
  }

  function snowfall() {
    for (const [n,size,opacity] of [[108,1.6,.5],[46,2.4,.82],[14,3,.86]]) {
      const k=Math.round(Math.min(1,width/780)*n);
      const positions=new T.BufferAttribute(new Float32Array(k*3),3);
      const geometry=new T.BufferGeometry().setAttribute('position',positions);
      const material=new T.PointsMaterial({size,color:white,opacity,transparent:true,depthWrite:false});
      const cloud=new T.Points(geometry,material);
      cloud.frustumCulled=false;
      street.add(cloud);
      const speeds=Array.from({length:k},()=>[rand(),rand(),(5+rand()*8)*size]);
      flakes.push({positions,speeds});
      cleanup.push(material,geometry);
    }
  }
  function layout(w,h,stops,day) {
    if (!w || !h) return;
    if(street) stage.remove(street);
    cleanup.splice(0).forEach(obj=>obj.dispose());
    flakes=[]; focus=[]; lights=[]; domes=[]; seed=4971;
    width=w; height=h; daylight=day;
    edge=Math.max(52,Math.min(78,w*.096));
    street=new T.Group();
    stage.add(street);
    const ratio=Math.min(1.65,window.devicePixelRatio||1);
    renderer.setDrawingBufferSize(w,h,ratio);
    // Match the floored backing store even at fractional mobile pixel ratios.
    renderer.setViewport(0,0,canvas.width/ratio,canvas.height/ratio);
    stage.background=texture(sky(w/h,day));
    cleanup.push(stage.background);
    skyLamp.intensity=day?2.25:1.63;
    moon.intensity=day?2.25:1.81;
    eye.left=-w/2; eye.right=w/2;
    eye.top=h/2; eye.bottom=-h/2;
    eye.updateProjectionMatrix();
    town(stops);
    stops.forEach(landmark);
    ice=halo(street,0,1,0,edge*1.5,edge*1.2,0x65f8fb,.4,true);
    shadow=halo(street,0,1,0,edge*.84,edge*.42,0x18133b,.64,true,false);
    const mark=new T.MeshBasicMaterial({color:0xffedb0,transparent:true,opacity:.94});
    trail=new T.InstancedMesh(flat,mark,32);
    trail.frustumCulled=false;
    street.add(trail);
    cleanup.push(mark,trail);
    snowfall();
  }

  function draw(pose,ms) {
    if (!street) return;
    const t=ms*.001;
    const {x,y,frame,row,left,yaw,selected}=pose;
    eye.position.set(58*yaw,1600*sine,1600*cosine);
    eye.lookAt(0,0,0);
    const foot=planeZ(y*height);
    const tx=wx(x*width);
    const atlas=images3D[5];
    const mid=[.134,.374,.616,.865][frame];
    const span=.234;
    const start=[0,.329,.67][row], end=[.324,.664,.998][row];
    atlas.repeat.set(left?-span:span,end-start);
    atlas.offset.set(mid-(left?-1:1)*span/2,1-end);
    agent.scale.set(edge*.97,edge,1);
    agent.position.set(tx,frame===3?edge*.045:1,foot);
    // Receding lights mark the street ahead of a running guide.
    trail.count=0;
    if (frame>1 && selected>=0) {
      const dx=focus[selected].glowEdge.parent.position.x-tx;
      const n=Math.min(32,Math.floor(Math.abs(dx)/(edge*.31)));
      const r=edge*.076;
      for (let i=1;i<n;i++) {
        dot.position.set(tx+i*dx/n,1.4,planeZ(height*.895));
        dot.rotation.set(-Math.PI/2,0,Math.PI/4);
        dot.scale.set(r,r*1.42,1);
        dot.updateMatrix();
        trail.setMatrixAt(trail.count++,dot.matrix);
      }
      trail.instanceMatrix.needsUpdate=true;
    }
    shadow.position.set(tx,1.1,foot+1);
    ice.position.set(tx,1,foot);
    ice.material.color.setHex([0x70ffdc,0x98d2ff,0xffb275][row]);
    domes[0].rotation.y=t*.16+yaw*.22;
    lights.forEach((lamp,i)=>{
      lamp.material.opacity=[.66,.3,.69][i]+(.13+.11*(i===2))*Math.sin(t*2+i*2);
    });
    focus.forEach(({glowTop,glowEdge},i)=>{
      const on=selected===i || pose.focus===i;
      glowTop.material.opacity=on ? .5:.17;
      glowEdge.material.opacity=on ? .93:.34;
    });
    for (const {positions,speeds} of flakes) {
      speeds.forEach(([u,v,s],i)=>{
        const sx=((u*width+t*4+Math.cos(t+v*9)*5+width)%width)-width/2;
        const sy=(v*height+t*s)%height-height/2;
        const z=height*1.45;
        positions.setXYZ(i,sx,(sine*z-sy)/cosine,z);
      });
      positions.needsUpdate=true;
    }
    renderer.render(stage,eye);
  }
  return {layout,draw,dispose:()=>renderer.dispose()};
}
