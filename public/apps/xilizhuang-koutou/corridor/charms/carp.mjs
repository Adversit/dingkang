import {cloth,craft,flower,print,tau} from './craft.mjs';

function lantern(c) {
  const wash=c.createLinearGradient(0,0,0,512);
  for(const [stop,color] of [[0,'#701021'],[.115,'#e0201f'],[.25,'#fa5722'],[.39,'#ffab51'],[.5,'#fff0ae'],
    [.61,'#ffab51'],[.75,'#fa5722'],[.885,'#e0201f'],[1,'#701021']])wash.addColorStop(stop,color);
  c.fillStyle=wash;c.fillRect(0,0,512,512);
  // Print consecutive rows of scales from the tail, leaving a plain cheek.
  c.lineWidth=2.8;
  for(let col=12;col>=0;col--)for(let j=-1;j<20;j++){
    const x=153+col*30,y=j*29+(col%2)*14;
    const radius=22;
    const ink=c.createLinearGradient(x,y,x+radius,y);
    ink.addColorStop(0,'#8e13266c');ink.addColorStop(.95,'#ffb43772');
    c.fillStyle=ink;c.strokeStyle='#ffe792';
    c.beginPath();c.arc(x,y,radius,-1,1);c.fill();c.stroke();
    c.lineWidth=1.4;
    c.beginPath();c.arc(x,y,radius-6,-.82,.82);c.stroke();
    c.lineWidth=2.8;
  }
  for(let i=0;i<=10;i++){
    c.fillStyle='#8c222295';c.fillRect(i*50,0,7,512);
    c.fillStyle='#ffe795bd';c.fillRect(i*50+1,0,2,512);
  }
  for(const x of [20,121,135,412,428,471]){
    c.fillStyle='#7b1b25';c.fillRect(x,0,9,512);
    c.fillStyle='#ffda6f';c.fillRect(x+2,0,5,512);
  }
  for(const y of [146,366]){
    c.beginPath();c.arc(281,y-34,40,0,tau);
    c.fillStyle='#a92317';c.fill();c.strokeStyle='#ffe791';c.lineWidth=6;c.stroke();
    flower(c,281,y-34,31,'#fff1b7','#fbb35f');
    flower(c,106,y,18,'#ffe3ac','#950e1d');
    flower(c,83,y+18,7,'#fff1b8','#c33320');
  }
  c.fillStyle='#fff8b627';
  for(let i=0;i<512;i+=3)c.fillRect(i,0,1,512);
}

function silk(c){
  const wash=c.createLinearGradient(0,0,512,0);
  for(const [stop,color] of [[0,'#ba1520'],[.3,'#ffa447'],[.48,'#ffdb74'],[.6,'#ff6737'],[.89,'#af192a'],[1,'#ffcc79']])
    wash.addColorStop(stop,color);
  c.fillStyle=wash;c.fillRect(0,0,512,512);
  for(let i=0;i<=12;i++){
    const y=i*512/12;
    c.beginPath();c.moveTo(0,y);c.quadraticCurveTo(191,y+30,512,y);
    c.strokeStyle='#ffdf87';c.lineWidth=i%4?3:7;c.stroke();
  }
  for(const j of [6,490]){
    c.fillStyle='#fff0ae';c.fillRect(0,j,512,9);
  }
}

export function makeCharm(T) {
  const {finish,gold,scarlet,pearl,add,drop,beads,cord,pairOfEyes}=craft(T);
  const group=new T.Group(),fish=new T.Group(),tail=new T.Group(),knot=new T.Group();
  group.add(fish);fish.add(tail,knot);
  tail.position.set(.33,.041,0);
  knot.position.set(-.225,-.229,0);
  const paper=print(T,lantern);
  const shade=finish(0xffffff,18,{side:T.DoubleSide,map:paper,emissive:0xa07c4c,emissiveMap:paper});
  const fin=finish(0xffffff,16,{side:T.DoubleSide,map:print(T,silk),emissive:0x351001});
  const jade=finish(0x09958e,39,{emissive:0x001809});
  const body=(u,v)=>{
    const a=v*tau,r=.05+.355*Math.pow(Math.sin(Math.PI*u),.64)*(1.26-.79*u);
    return [-.83+1.19*u,.086+.053*Math.sin(5*u)+r*Math.cos(a),.79*r*Math.sin(a)];
  };
  add(fish,cloth(T,36,36,body),shade);
  pairOfEyes(fish,-.594,.21,.227,.083);
  const lips=add(fish,new T.TorusGeometry(.073,.023,8,20),gold,[-.834,.082,0]);
  lips.rotation.y=Math.PI/2;
  drop(fish,scarlet,[-.839,.082,0],[.023,.057,.053]);
  const fins=[];
  for(const s of [-1,1]){
    cord(fish,gold,[[-.785,.066,.058*s],[-.936,.048,.133*s],[-1.016,.135,.183*s],
      [-.977,.196,.212*s],[-.934,.157,.223*s]],.009,24);
    drop(fish,pearl,[-.934,.157,.223*s],[.021,.021,.021]);
    // Two fluted lobes share the moving joint at the end of the body.
    const lobe=(u,v)=>{
      const b=Math.sin(Math.PI*u);
      return [u*(.464+.293*v-.085*Math.sin(v*Math.PI))+.068*b,s*(.009+.032*v+u*(.016+.473*v)+.019*b),
        (s*.106-.038)*Math.sin(u*4.8)+.035*Math.cos(v*tau*4)*u];
    };
    add(tail,cloth(T,20,18,lobe),fin);
    cord(tail,gold,Array.from({length:9},(_,i)=>lobe(i/8,1)),.01,20);
    const side=new T.Group();
    fish.add(side);side.position.set(-.26,.102,.264*s);
    add(side,cloth(T,15,10,(u,v)=>[
      .036*v+u*(.32+.147*v),-.06*v-.236*u*v-.06*u,
      s*(.216*u+.073*Math.sin(Math.PI*u)+.019*Math.sin(v*18)*u)
    ]),fin);
    fins.push(side);
  }
  add(fish,cloth(T,27,12,(u,v)=>[
    -.49+.65*u+.116*v,.347-.169*u+v*(.084+.262*Math.pow(Math.sin(Math.PI*u),.73)+.022*Math.cos(tau*8*u)),
    .037*Math.sin(u*6)*v]),fin);
  const cuff=add(tail,new T.CylinderGeometry(.115,.088,.102,20),gold,[.015,0,0]);
  cuff.rotation.z=Math.PI/2;
  // A short suspended silk tassel is weighted by a jade bead.
  cord(knot,gold,[[0,0,0],[.01,-.153,0],[.07,-.231,0]],.012);
  drop(knot,jade,[.041,-.196,0],[.062,.07,.061]);
  drop(knot,gold,[.073,-.264,0],[.061,.03,.062]);
  beads(knot,scarlet,Array.from({length:8},(_,i)=>{
    const t=tau*i/8;
    return [[.156+.05*Math.cos(t),-.392,.055*Math.sin(t)],[.019,.183,.019],.49+.198*Math.cos(t)];
  }));
  function pose(t){
    const swing=t*3.24;
    fish.position.y=.044+.027*Math.sin(swing*.6);
    fish.rotation.set(.08*Math.sin(swing*.72),.29+.12*Math.sin(swing),-.111+.058*Math.sin(swing*.5));
    tail.rotation.y=.368*Math.sin(swing-1.1);
    tail.rotation.z=.183+.09*Math.sin(swing+.42);
    knot.rotation.z=.45+.2*Math.sin(swing-.25);
    fins[0].rotation.y=.22*Math.sin(swing+.49);
    fins[1].rotation.y=-fins[0].rotation.y;
  }
  pose(0);
  return {group,pose};
}
