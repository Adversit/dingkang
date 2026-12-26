import * as T from 'three';
import {Parts, glassScreen, softShadow} from './kinetic-surface';
import {stationSlot, type DeskTool} from './kinetic-workstation';

const white=0xfdfdff, ice=0xd9e5ff, ink=0x162557, blue=0x4052dd, chrome=0xe2efff;
const copper=0xffac54, clay=0xf2572c, mint=0x38d5ce;
const half=Math.PI/2;
type Animate=(t:number,focus:number)=>void;

export function computer(finish:T.Material) {
  const rig=new T.Group();
  const p=new Parts();
  // Three independent shell pieces, a recessed glass display and a speaker.
  p.box([0,.49,-.41],[4.04,2.65,1.34],.34,blue);
  p.box([0,.49,-.05],[4.1,2.72,.88],.31,0xb5c8eb);
  p.box([0,.49,.05],[4.12,2.74,.92],.32,white);
  p.box([-.275,.54,.47],[3.13,2.07,.32],.16,0x93a9cf);
  p.box([-.275,.54,.515],[3.07,2.015,.35],.172,ink);
  p.box([-.275,.54,.592],[2.88,1.83,.24],.114,0x071531);
  const screen=glassScreen();
  screen.mesh.position.set(-.275,.54,.72);
  for(let i=0;i<9;i++){
    p.box([1.635,1.345-i*.089,.512],[.36,.04,.06],.019,0x334779);
  }
  p.rod([1.63,.305,.532],.219,.092,ink,[half,0,0]);
  p.rod([1.63,.305,.623],.183,.135,chrome,[half,0,0],1);
  p.rod([1.63,.305,.69],.14,.035,blue,[half,0,0]);
  p.box([1.685,.364,.717],[.028,.087,.024],.012,white,[0,0,-.72]);
  p.rod([1.63,-.24,.54],.117,.09,0x7c340a,[half,0,0]);
  p.rod([1.63,-.24,.61],.1,.085,clay,[half,0,0]);
  for(let i=0;i<3;i++)p.box([-1.64+i*.14,-.66,.51],[.093,.05,.045],.022,[mint,blue,clay][i]);
  for(let j=0;j<12;j++)p.box([1.94,.6-j*.068,-.61],[.15,.034,.36],.016,ink);
  p.box([0,-.927,-.15],[3.47,.25,1.19],.105,ink);
  p.box([0,-1.092,-.15],[3.84,.235,1.43],.117,blue);
  p.box([0,-1.238,-.107],[3.77,.113,1.28],.054,chrome,[0,0,0],.96);
  // Cable and low profile keyboard. Keys are individually bevelled.
  p.tube([[-1.7,-.99,0],[-2.3,-1,0],[-2.4,-1,.48],[-1.51,-1.03,.91]],.041,blue);
  p.box([-.015,-1.145,1.33],[3.2,.22,1.16],.11,0x39438d);
  p.box([-.015,-1.083,1.33],[3.22,.18,1.18],.089,ice);
  p.box([-.015,-1.005,1.33],[3.05,.064,1.04],.032,0x677dc1);
  for(let row=0;row<4;row++)for(let col=0;col<12;col++){
    if(row===3&&col>3&&col<9)continue;
    const bar=row===3&&col===3;
    const color=col===11&&row===2||col===0&&!row ? clay
      : row===3||col===11||col===0 ? blue : white;
    p.box([-1.384+.248*(bar?5.5:col),-.936,.954+row*.248],[bar?1.46:.212,.118,.213],.03,color);
  }
  p.tube([[1.66,-1,.1],[2.06,-1,.03],[2.37,-1,.37],[2.015,-1,.87]],.027,0x8391ce);
  p.box([1.97,-1.08,1.14],[.508,.29,.81],.145,white);
  p.box([1.97,-1.09,1.14],[.512,.054,.82],.027,0x8b9ee0);
  p.rod([1.965,-.923,1.03],.071,.068,blue,[0,0,half]);
  const shadow=softShadow(6.4,1.62,.56);
  shadow.position.set(.03,-1.37,.35);
  shadow.rotation.x=-half;
  const floor=softShadow(6.88,1.29,.38);
  floor.position.set(0,-1.92,-1.81);
  const keys=softShadow(5.54,1.11,.59);
  keys.position.set(-.055,-1.319,1.41);
  keys.rotation.x=-half;
  const pulse=new Parts();
  pulse.orb([0,0,0],.046,0x7dffb8);
  const light=pulse.build(finish);
  light.position.set(1.638,-.583,.523);
  rig.add(p.build(finish),screen.mesh,shadow,keys,light);
  return {rig, floor, light, update:screen.paint};
}

function musicBox(group:T.Group,finish:T.Material):Animate {
  const p=new Parts();
  p.box([-.08,-.24,0],[1.37,.6,1.12],.11,0x9f4020);
  p.box([-.08,-.46,0],[1.4,.107,1.13],.052,copper,[0,0,0],.69);
  p.box([-.08,.02,0],[1.4,.115,1.15],.055,copper,[0,0,0],.67);
  p.box([-.08,.12,0],[1.24,.146,1.01],.06,0x44315a);
  p.box([-.08,-.231,.557],[.51,.22,.055],.027,copper,[0,0,0],.67);
  for(const x of [-.26,.1])p.orb([x,-.233,.582],.027,ink);
  for(let i=0;i<8;i++)p.box([-.47+.115*i,.259,.26],[.078,.051,.47],.022,white,[.32,0,0],.7);
  p.rod([.568,.285,-.103],.053,.56,copper,[0,0,half],.78);
  const cylinder=new Parts();
  cylinder.rod([0,0,0],.269,1.015,copper,[0,0,half],.79);
  for(const x of [-.54,.54])cylinder.rod([x,0,0],.31,.09,0xffd579,[0,0,half],.76);
  for(let i=0;i<40;i++){
    const phase=i*2.55;
    cylinder.orb([(i%8-3.5)*.122,.263*Math.cos(phase),.263*Math.sin(phase)],.025,0x653415);
  }
  cylinder.rod([.91,.18,0],.04,.42,copper,[0,0,0],.78);
  cylinder.rod([1.02,.38,0],.082,.27,clay,[0,0,half]);
  const drum=cylinder.build(finish);
  drum.position.set(-.08,.32,-.103);
  group.add(p.build(finish),drum);
  return (t,focus)=>{group.rotation.set(.5,-.38,.083);drum.rotation.x=t*.73+focus*.64;};
}

function research(group:T.Group,finish:T.Material):Animate {
  const p=new Parts();
  p.box([-.12,0,0],[1.07,1.29,.236],.092,0x007575);
  p.box([-.11,0,.106],[1,1.22,.074],.037,0xecfff9);
  p.box([-.13,.44,.15],[.69,.116,.021],.01,0x008783);
  for(let i=0;i<5;i++)p.box([-.145,.25-i*.143,.15],[.65,.044,.024],.012,0x6ca7a7);
  p.box([-.5,0,.15],[.059,1.33,.063],.03,0x128583);
  const g=new Parts();
  g.ring([0,0,0],.412,.078,chrome,[0,0,0],.97);
  g.ring([0,0,0],.343,.024,0x246598);
  g.rod([.472,-.472,0],.09,.521,ink,[0,0,.785]);
  g.rod([.419,-.419,0],.095,.08,mint,[0,0,.785]);
  g.tube([[-.285,.045,0],[-.245,.164,0],[-.113,.256,0]],.023,white);
  const glass=g.build(finish);
  const lens=new T.Mesh(new T.CircleGeometry(.34,32),new T.MeshBasicMaterial({color:0x6afbfa,transparent:true,opacity:.35}));
  lens.position.z=-.018;
  glass.add(lens);
  group.add(p.build(finish),glass);
  return (t,focus)=>{
    group.rotation.set(.135,.31,-.22);
    glass.position.set(.195+.07*Math.sin(t*1.21)-focus*.18,.082+.09*Math.cos(t*1.3)+focus*.2,.31+focus*.105);
  };
}

function typewriter(group:T.Group,finish:T.Material):Animate {
  const p=new Parts();
  p.box([0,-.21,0],[1.58,.51,1.13],.145,blue);
  p.box([0,-.113,.2],[1.37,.3,.86],.135,0x253182);
  p.box([0,-.34,0],[1.575,.092,1.14],.045,0x223598);
  for(let i=0;i<7;i++)for(let j=0;j<3;j++){
    p.rod([-.526+i*.174,.088,.088+.18*j],.068,.155,i===6&&j===2?clay:white);
  }
  p.box([0,.087,.638],[.81,.086,.137],.043,ice);
  p.rod([0,.184,-.33],.165,1.36,ink,[0,0,half]);
  for(const x of [-.713,.713])p.rod([x,.184,-.33],.119,.13,copper,[0,0,half],.43);
  const leaf=new Parts();
  leaf.box([0,0,0],[.961,.789,.039],.019,white);
  for(let i=0;i<4;i++)leaf.box([0,.235-i*.12,.024],[.669,.05,.012],0,i?0x6b84c6:blue);
  const paper=leaf.build(finish);
  paper.rotation.x=-.21;
  group.add(p.build(finish),paper);
  return (t,focus)=>{
    group.rotation.set(.354,.266,-.07);
    paper.position.set(.075*Math.sin(t*.91),.418+.159*focus,-.409);
  };
}

function village(group:T.Group,finish:T.Material):Animate {
  const p=new Parts();
  p.rod([0,-.331,0],.633,.22,0xab6336,[0,0,0],0,.831);
  p.rod([0,-.191,0],.843,.11,0x88bd4f);
  p.box([-.056,.068,.084],[.798,.512,.656],.035,0xfff0bf);
  p.box([-.06,.051,.415],[.264,.349,.049],.024,0x743f2b);
  for(const x of [-.33,.205])p.box([x,.111,.414],[.125,.151,.046],.018,0x455c87);
  for(const dir of [-1,1]){
    p.box([-.06,.385,.066+dir*.226],[1.038,.106,.601],.052,0xc8492d,[dir*.502,0,0]);
    for(let i=0;i<8;i++)p.box([-.503+i*.127,.429,.066+dir*.229],[.065,.084,.59],.032,0xf47e3b,[dir*.502,0,0]);
    p.rod([.598*dir,.121,-.132],.063,.515,0x905c3f);
    p.orb([.598*dir,.346+dir*.09,-.132],.222,dir>0?0x70ae38:0x398956);
  }
  p.rod([-.06,.562,.063],.064,1.115,0x8b3727,[0,0,half]);
  p.box([-.267,.516,-.109],[.145,.33,.15],.024,0x993b31);
  const chimney=new Parts();
  chimney.orb([0,0,0],.094,white);
  chimney.orb([.1,.128,0],.062,white);
  const smoke=chimney.build(finish);
  group.add(p.build(finish),smoke);
  return (t,focus)=>{
    group.rotation.set(.348,-.46,.026);
    smoke.position.set(-.267+.062*Math.sin(t),.769+.042*Math.cos(t)+focus*.079,-.109);
  };
}

function deskLamp(group:T.Group,finish:T.Material):Animate {
  const p=new Parts();
  p.rod([-.124,-.523,.02],.488,.16,0xbd4524);
  p.rod([-.124,-.448,.02],.465,.078,copper,[0,0,0],.64,.397);
  p.tube([[-.163,-.41,0],[-.539,.176,0],[.16,.562,0]],.057,ink);
  p.orb([-.54,.173,0],.13,copper,.43);
  p.rod([-.525,.171,.033],.066,.233,chrome,[half,0,0],1);
  const shade=new Parts();
  shade.rod([0,0,0],.451,.532,clay,[0,0,0],0,.184);
  shade.ring([0,-.24,0],.436,.032,copper,[half,0,0],.53);
  shade.rod([0,-.27,0],.421,.025,0xffea93);
  shade.rod([0,.259,0],.15,.183,ink);
  shade.orb([0,-.261,0],.186,0xffffce);
  const head=shade.build(finish);
  head.position.set(.245,.308,0);
  group.add(p.build(finish),head);
  return (t,focus)=>{
    group.rotation.set(.194,-.384,-.086);
    head.rotation.set(-.28,0,.36+.074*Math.sin(t*1.1)+focus*.273);
  };
}

function controller(group:T.Group,finish:T.Material):Animate {
  const p=new Parts();
  for(const side of [-1,1]){
    p.box([.576*side,-.11,0],[.545,.942,.551],.262,0x7553dc,[0,0,.307*side]);
  }
  p.box([0,.119,0],[1.654,.689,.556],.264,0x9672fc);
  p.box([-.464,.112,.312],[.466,.139,.093],.042,ink);
  p.box([-.464,.112,.315],[.139,.465,.096],.044,ink);
  for(const x of [-.09,.09])p.box([x,.245,.274],[.114,.056,.038],.018,white);
  const keys=new Parts();
  for(let i=0;i<4;i++)keys.rod([.466+.157*Math.sin(i*half),.11+.157*Math.cos(i*half),.29],
    .085,.164,[0xffec8e,mint,clay,ice][i],[half,0,0]);
  const dots=keys.build(finish);
  group.add(p.build(finish),dots);
  return (t,focus)=>{
    group.rotation.set(.263,-.38,.31);
    dots.position.z=.027*Math.sin(t*3.52)-focus*.058;
  };
}

export function toolModel(id:DeskTool,finish:T.Material) {
  const pivot=new T.Group(), group=new T.Group();
  const animate={
    'music-box':musicBox, 'zhizheng-research':research, 'novel-studio':typewriter,
    'xilizhuang-koutou':village, 'wandeng-evening':deskLamp, 'starfall-creature-isles':controller,
  }[id](group,finish);
  const shadow=softShadow(2.63,.53,.36);
  shadow.position.set(.076,-.64,-.62);
  pivot.add(group,shadow);
  return {pivot,group,shadow,animate,focus:0};
}

export function guideRail(finish:T.Material) {
  const track=new Parts();
  const path=Array.from({length:144},(_,i)=>stationSlot(i*Math.PI/72));
  track.tube(path.map(({x,y,z})=>[x,y,z-1.04]),.027,chrome,.87,true);
  for(let i=0;i<path.length;i+=3){
    const {x,y,z}=path[i];
    track.orb([x*.93,y*.93,z*.93-1.08],i%12?.017:.036,0x7184d8,.45);
  }
  const arc=new T.CatmullRomCurve3(path.map(({x,y,z})=>new T.Vector3(x*.822,y*.822,z*.822-1.35)),true);
  const ribbon=new T.Mesh(new T.TubeGeometry(arc,192,.106,16,true),new T.ShaderMaterial({
    uniforms:{phase:{value:0}},
    vertexShader:`
      varying float u;
      varying vec3 N;
      void main(){
        u=uv.x;
        N=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform float phase;
      varying float u;
      varying vec3 N;
      void main() {
        vec3 n=normalize(N);
        float sheen=dot(reflect(vec3(0.,0.,-1.),n),normalize(vec3(.8,.9,.33)));
        float band=sin(sheen*6.)*.1+sin(u*19.)*.062;
        float facing=.44+.5*dot(n,normalize(vec3(-.74,.84,.23)))+band;
        vec3 color=mix(vec3(.37,.47,.86),vec3(.98,.996,1.),facing);
        float wake=exp(-16.*fract(phase-u));
        float shine=(sheen+.45)*6.;
        color+=vec3(.08,.16,.16)*exp(-shine*shine);
        color+=vec3(.3,.25,.22)*pow(max(sheen,0.),7.);
        color=mix(color,vec3(.16,.53,.99),wake);
        gl_FragColor=vec4(color,1.);
      }
    `,
  }));
  const glint=new T.Mesh(new T.SphereGeometry(.144,20,12),new T.MeshBasicMaterial({color:0x4761ed}));
  const assembly=track.build(finish);
  assembly.add(ribbon,glint);
  return {
    assembly,
    move(phase:number) {
      const unit=((phase/(2*Math.PI))%1+1)%1;
      arc.getPointAt(unit,glint.position);
      ribbon.material.uniforms.phase.value=unit;
    },
  };
}
