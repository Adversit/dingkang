import {cloth,craft,flower,print,tau} from './craft.mjs';

function indigo(c) {
  const base=c.createLinearGradient(0,0,80,512);
  base.addColorStop(0,'#142b59');
  base.addColorStop(.25,'#146693');
  base.addColorStop(.68,'#144580');
  base.addColorStop(1,'#0f1b42');
  c.fillStyle=base;c.fillRect(0,0,512,512);
  c.fillStyle='#10315b';
  for(let i=0;i<8;i++){
    c.beginPath();
    c.moveTo(i*64,256);c.lineTo((i+1)*64,256);c.lineTo(i*64+36,484);
    c.fill();
    for(let j=0;j<3;j++) {
      c.strokeStyle=j===0?'#ffce74':'#c9eff1';
      c.lineWidth=j===0?6:4;
      c.beginPath();
      c.moveTo(i*64+6,310+j*37);c.lineTo(i*64+32,390+j*37);c.lineTo(i*64+57,310+j*37);
      c.stroke();
    }
  }
  c.fillStyle='#169188';c.fillRect(0,241,512,58);
  c.fillStyle='#061c44';c.fillRect(0,0,512,59);
  for(const y of [14,52,238,301,480]){
    c.fillStyle='#ffd381';c.fillRect(0,y,512,6);
  }
  c.setLineDash([7,7]);c.lineWidth=4;c.strokeStyle='#fff6cf';
  for(const y of [33,318,502]){
    c.beginPath();c.moveTo(0,y);c.lineTo(512,y);c.stroke();
  }
  c.setLineDash([]);
  for(let x=0;x<530;x+=34){
    c.fillStyle='#fff4ce';
    c.beginPath();c.arc(x,272,8,0,tau);c.fill();
  }
  for(let x=24;x<540;x+=125){
    flower(c,x,148,58,'#fff6df','#ffc669');
    flower(c,x+61,92,17,'#92e1ed','#ffe3a0');
    flower(c,x+61,206,17,'#92e1ed','#ffe3a0');
    c.fillStyle='#ffe4ad';
    for(let i=0;i<12;i++){
      const a=i/12*tau;
      c.beginPath();c.arc(x+61*Math.cos(a),148+70*Math.sin(a),3.4,0,tau);c.fill();
    }
  }
  // A fine diagonal weave holds up when the camera is very close.
  c.fillStyle='#beeeee15';
  for(let i=0;i<512;i+=4){c.fillRect(i,0,1,512);c.fillRect(0,i,512,1);}
}

export function makeCharm(T) {
  const {finish,gold,pearl,scarlet,lacquer,add,drop,cord,beads}=craft(T);
  const group=new T.Group(),bird=new T.Group();
  group.add(bird);
  const blue=finish(0x103867,42,{specular:0x36759a});
  const indigoSilk=finish(0xffffff,18,{map:print(T,indigo),side:T.DoubleSide,specular:0x1c3152});
  const azure=finish(0x29a2a2,25);
  drop(bird,blue,[0,0,.025],[.219,.18,.47]);
  drop(bird,pearl,[0,-.079,.15],[.200,.156,.321]);
  drop(bird,scarlet,[0,.003,.351],[.212,.168,.208]);
  drop(bird,blue,[0,.112,.393],[.223,.207,.237]);
  drop(bird,scarlet,[0,.036,.559],[.12,.064,.056]);
  const beak=add(bird,new T.ConeGeometry(.087,.197,10),gold,[0,.083,.682]);
  beak.rotation.x=Math.PI*.53;beak.scale.z=.57;

  const wings=[],tails=[],spots=[];
  for(const s of [-1,1]){
    const eye=new T.Group();
    eye.position.set(s*.148,.16,.53);
    eye.rotation.y=s*.76;
    bird.add(eye);
    drop(eye,gold,[0,0,0],[.055,.059,.028]);
    drop(eye,lacquer,[0,0,.015],[.047,.052,.042]);
    drop(eye,pearl,[-.013,.018,.054],[.014,.014,.009]);
    cord(bird,pearl,[[s*.059,.239,.566],[s*.142,.247,.494],[s*.204,.181,.410]],.015);
    const wing=new T.Group();
    wing.position.set(s*.123,.035,.11);
    bird.add(wing);
    // A cupped, swept wing with eight scalloped primary feathers.
    const feather=(u,v)=>{
      const arch=Math.sin(Math.PI*u),flare=Math.sin(Math.PI*v);
      const lead=.196+.29*arch-.55*u*u,chord=.056+.49*(1-u)+.332*arch;
      const ribs=Math.cos(tau*u*8);
      return [s*(.94*u+.083*v*arch),.04+.133*flare*arch+.16*u*u-.063*v+.016*ribs*v,
        lead-chord*v+.056*ribs*Math.pow(v,4)*arch];
    };
    add(wing,cloth(T,48,18,feather),indigoSilk);
    cord(wing,gold,Array.from({length:12},(_,i)=>feather(i/11,0)),.012,24);
    const tail=new T.Group();
    tail.position.set(s*.044,0,-.252);
    bird.add(tail);
    add(tail,cloth(T,24,9,(u,v)=>[
      s*(.034+.382*u*u+.124*(v-.35)*(1.2-u)),.025+.194*u*u+.036*Math.sin(v*Math.PI),-.71*u-.09*v*(1-u)
    ]),indigoSilk);
    cord(tail,gold,[[s*.019,.038,0],[s*.113,.09,-.38],[s*.412,.213,-.714]],.009);
    for(let i=0;i<4;i++)spots.push([[s*(.057+.009*i),.17-.018*i,.14-.089*i],[.032,.02,.054],s*.34]);
    wings.push(wing);tails.push(tail);
  }
  beads(bird,azure,spots);
  beads(bird,gold,[-1,0,1].map(i=>[[0,.185+.013*i,.045+.087*i],[.018,.016,.027]]));
  function pose(t) {
    const beat=Math.sin(3.3*t-.4);
    bird.rotation.set(1.03+.075*Math.cos(2.1*t),-.245+.08*Math.sin(1.97*t),.19+.065*beat,'YXZ');
    bird.position.y=-.121+.022*Math.sin(t*3.3+.5);
    for(const [i,s] of [[0,-1],[1,1]]){
      wings[i].rotation.z=s*(.012+.195*beat);
      tails[i].rotation.x=.055*Math.sin(3.3*t-1.2);
      tails[i].rotation.y=s*.04*Math.sin(t*3.3);
    }
  }
  pose(0);
  return {group,pose};
}
