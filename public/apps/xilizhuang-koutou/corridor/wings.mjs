import * as T from 'three';
import {screenLanes} from './flight.mjs';
import {releaseScene} from './relief.mjs';

// Cut two mirrored fabric wings, then crease, arch and bank them in 3D.
// Local units run from -1 to 1 along the bamboo spar.
function printedCloth(russet){
  const tile=document.createElement('canvas');
  tile.width=tile.height=512;
  const ctx=tile.getContext('2d');
  ctx.translate(256,256);
  ctx.fillStyle=russet?'#b9331f':'#143f92';
  ctx.fillRect(-256,-256,512,512);
  ctx.fillStyle=russet?'#fe9e27':'#2ebcdd';
  for(let j=-9;j<=9;j++)for(let i=-9;i<=9;i++){
    const x=i*32+(j%2)*16,y=j*32;
    ctx.beginPath();ctx.ellipse(x,y,4,6,.24,0,Math.PI*2);ctx.fill();
  }
  for(let side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    ctx.strokeStyle='#ffe7ae';ctx.lineWidth=12;
    ctx.beginPath();ctx.moveTo(0,44);ctx.bezierCurveTo(68,25,154,95,255,-75);ctx.stroke();
    ctx.translate(110,-68);
    for(let i=0;i<8;i++){
      ctx.rotate(Math.PI/4);
      ctx.fillStyle='#fffbea';ctx.beginPath();ctx.ellipse(0,35,10,23,0,0,Math.PI*2);ctx.fill();
    }
    ctx.fillStyle='#ffbb38';ctx.beginPath();ctx.arc(0,0,16,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }
  const texture=new T.CanvasTexture(tile);
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

function bird(russet){
  const root=new T.Group();
  const gold=new T.MeshStandardMaterial({color:0xffbf42,roughness:.43,metalness:.35});
  const cloth=new T.MeshLambertMaterial({map:printedCloth(russet),side:T.DoubleSide});
  const cord=new T.MeshLambertMaterial({color:0xfff1c4});
  const bands=new T.MeshLambertMaterial({color:russet?0xff503b:0x139cdc,side:T.DoubleSide});
  const wings=[],tails=[];
  const outline=[[0,.64,.1],[.19,.37,.07],[.7,.67,-.06],[1,.54,-.14],[.81,.08,-.15],[.54,-.2,-.1],
    [.22,-.12,.016],[.45,-.7,-.16],[.15,-.51,-.03],[0,-.25,.04]];
  for(const sign of [-1,1]){
    const wing=new T.Group();
    const vertices=[],uv=[],index=[];
    const path=outline.map(([a,b,c])=>{
      vertices.push(sign*a,b,c);uv.push(.5+.5*a*sign,.5+.5*b);
      return new T.Vector2(a,b);
    });
    for(const face of T.ShapeUtils.triangulateShape(path,[]))index.push(...face);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);
    g.computeVertexNormals();wing.add(new T.Mesh(g,cloth));
    const spar=new T.CatmullRomCurve3(outline.concat([outline[0]]).map(([a,b,c])=>new T.Vector3(a*sign,b,c+.004)),false,'catmullrom',.04);
    wing.add(new T.Mesh(new T.TubeGeometry(spar,34,.022,5),gold));
    const rib=new T.CatmullRomCurve3([new T.Vector3(0,.2,.135),new T.Vector3(.51*sign,.31,.01),new T.Vector3(.94*sign,.55,-.128)]);
    wing.add(new T.Mesh(new T.TubeGeometry(rib,10,.014,4),cord));
    root.add(wing);wings.push(wing);
    const strip=new T.PlaneGeometry(.085,1.5,1,16);
    const ribbon=new T.Mesh(strip,sign===1?bands:gold);
    ribbon.material.side=T.DoubleSide;ribbon.frustumCulled=false;
    root.add(ribbon);tails.push(strip);
  }
  const body=new T.Mesh(new T.SphereGeometry(.126,10,9),gold);
  body.scale.set(.75,4.7,1);body.position.set(0,.16,.08);root.add(body);
  const head=new T.Mesh(new T.SphereGeometry(.145,12,9),cord);
  head.position.set(0,.58,.12);root.add(head);
  for(const sign of [-1,1]){
    const spot=new T.Mesh(new T.SphereGeometry(.037,6,4),bands);
    spot.position.set(sign*.073,.605,.238);root.add(spot);
  }
  function pose(t,bank){
    root.rotation.z=bank;
    root.rotation.x=-.21+Math.sin(3*t)*.071;
    for(let i=0;i<2;i++){
      const sign=i?1:-1;
      wings[i].rotation.y=sign*(.18+.16*Math.sin(4*t));
      const pos=tails[i].getAttribute('position');
      for(let j=0;j<pos.count;j++){
        const u=(j>>1)/16;
        const a=7*u-6*t+sign*.75;
        const shift=sign*(.31+.16*u)+.205*Math.sin(a)*u+bank*u;
        pos.setXYZ(j,shift+((j%2)-.5)*(.138-.069*u),-.48-u*1.45,-.09+Math.cos(a)*u*.28);
      }
      pos.needsUpdate=true;
    }
  }
  return {root,pose};
}

export function makeKites(){
  const stage=new T.Scene();
  const lens=new T.OrthographicCamera(-1,1,1,-1,.01,1000);
  lens.position.z=400;
  const sun=new T.DirectionalLight(0xfff5d5,2.25);
  sun.position.set(-3,5,5);
  const fleet=[bird(false),bird(true)];
  stage.add(sun,new T.HemisphereLight(0xf3fcff,0xe4af95,1.7),...fleet.map(b=>b.root));
  let last=-1;
  function draw(renderer,game,w,h,t){
    const dt=Math.min(.15,Math.max(0,t-last));
    lens.left=-w/2;lens.right=w/2;lens.top=h/2;lens.bottom=-h/2;lens.updateProjectionMatrix();
    const paired=game.players===2||!!game.gates[game.next]?.seal;
    const x=screenLanes(w,h);
    fleet.forEach((b,i)=>{
      const to=x(game.lanes[i],i,paired)-w/2;
      const old=b.root.visible&&last>=0&&t>last?b.root.position.x:to;
      const diff=to-old;
      b.root.visible=paired||i===0;
      b.root.position.set(old+diff*(1-Math.exp(-dt*23)),-h*.094+3*Math.sin(t*3+i),0);
      b.root.scale.setScalar(Math.min(paired?w*.074:w*.114,h*.091,59));
      b.pose(t+.37*i,-T.MathUtils.clamp(diff/w*6,-.62,.62));
    });
    last=t;
    renderer.clearDepth();renderer.render(stage,lens);
  }
  return {draw,dispose(){releaseScene(stage);}};
}
