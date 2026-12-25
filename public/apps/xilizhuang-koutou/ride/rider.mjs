import * as T from 'three';
import {clay,link} from './model.mjs';

const ink=0x192833, trim=0xe5c58b, gold=0xffb943, steel=0xabccca;
const sea=0x087c77, white=0xfff0cd, russet=0x8f3522, red=0xd83d20;
const denim=0x174b72, sky=0x316f91, hair=0x3c2023, face=0xf0a367;
const axle=.342, tau=2*Math.PI;

function spokedWheel(material) {
  const w=clay();
  function ring(color, radius, thick, dx) {
    w.put(new T.TorusGeometry(radius,thick,6,32).rotateY(Math.PI/2),color,dx,0,0);
  }
  ring(ink,.319,.023,0);
  for (const s of [-1,1]) {
    ring(white,.309,.009,s*.018);
    ring(steel,.292,.009,s*.009);
  }
  w.tube(steel,[-.069,0,0],[.069,0,0],.035);
  for(let i=0;i<18;i++){
    const a=i*tau/18;
    w.tube(steel,[i%2?.038:-.038,0,0],[0,.29*Math.cos(a),.29*Math.sin(a)],.0025,.0025,4);
  }
  w.box(gold,0,.234,0,.017,.061,.027);
  return w.mesh('青轮与反光片',material);
}

function bicycle(material) {
  const f=clay();
  const post=[0,.833,-.144], crown=[0,.802,.37], crank=[0,.34,.016];
  f.tube(sea,crank,post,.028);
  f.tube(sea,crank,[0,.722,.39],.033);
  f.tube(sea,post,crown,.021);
  f.tube(white,[0,.7,.397],[0,.866,.353],.034);
  f.tube(steel,[0,.86,.353],[0,.998,.32],.019);
  f.tube(steel,[0,.99,.32],[0,1.01,.415],.025);
  f.tube(steel,[-.256,1.01,.415],[.256,1.01,.415],.014);
  for(const s of [-1,1]) {
    f.tube(sea,[s*.056,axle,-.53],post,.015);
    f.tube(sea,[s*.056,axle,-.53],crank,.017);
    f.tube(sea,[s*.056,axle,.53],[0,.71,.393],.022,.028);
    f.tube(russet,[s*.179,1.01,.415],[s*.271,1.01,.415],.021);
    f.tube(steel,[s*.052,axle,-.53],[s*.11,.733,-.63],.012);
    f.tube(steel,[s*.052,axle,-.53],[s*.11,.733,-.349],.012);
    f.tube(steel,[s*.11,.733,-.685],[s*.11,.733,-.345],.012);
  }
  f.egg(gold,.136,1.04,.414,.034,.027,.034);
  f.tube(steel,post,[0,.893,-.165],.021);
  f.egg(0x5d3021,0,.9,-.154,.102,.036,.126);
  f.egg(ink,0,.765,.455,.06,.061,.066);
  f.egg(white,0,.77,.483,.056,.05,.052);
  f.tube(ink,[-.095,.34,.016],[.095,.34,.016],.025);
  f.tube(steel,[-.079,.34,.016],[-.073,.34,.016],.104,.104,22);
  for(const s of [-1,1]) f.tube(ink,[-.075,axle+.1*s,.016],[-.075,axle+.05*s,-.53],.006);

  // Woven willow pannier with an indigo liner and a small rear reflector.
  f.box(0xb16a2c,0,.751,-.539,.339,.028,.28);
  for (let i=0;i<10;i++) {
    const w=.174+.003*i,d=.139+.002*i,y=.77+i*.018;
    for(const s of [-1,1]) {
      f.box(i%2?0xd89247:0xe5ad64,0,y,-.54+s*d,w*2,.018,.015);
      f.box(i%2?0xc57635:0xd79541,s*w,y,-.54,.015,.018,2*d);
    }
  }
  for (let j=-3;j<4;j++)f.box(0x97562b,j*.057,.845,-.695,.009,.175,.011,.104);
  f.box(trim,0,.948,-.54,.431,.029,.34);
  f.box(denim,.071,.921,-.713,.157,.107,.012);
  for(let j=0;j<3;j++)f.box(white,.024+.046*j,.932,-.723,.018,.018,.005,0,0,.785);
  f.box(ink,0,.706,-.707,.099,.05,.024);
  f.box(0xff3221,0,.708,-.723,.077,.026,.017);
  return f.mesh('赶集的青绿单车',material);
}

function jacket(material) {
  const r=clay();
  r.egg(ink,0,.969,-.133,.176,.118,.135);
  r.tube(denim,[0,1,-.128],[0,1.334,.034],.173,.181,12);
  r.tube(sky,[0,1.04,-.114],[0,1.071,-.098],.174,.174,12);
  r.egg(sky,0,1.322,.043,.213,.119,.147,14);
  r.tube(0x599db9,[-.07,1.33,.213],[.09,1.21,.145],.008);
  for(let i=0;i<3;i++){
    const y=1.27-.081*i,z=.189-.04*i;
    r.tube(sky,[-.043,y,z],[.043,y,z],.007);
    r.egg(trim,.032,y,z+.006,.011,.009,.009);
  }
  r.tube(face,[0,1.389,.058],[0,1.478,.082],.087);
  r.tube(red,[0,1.35,.04],[0,1.428,.071],.19,.145,14);
  for(const side of [-1,1]){
    const hand=[side*.213,1.024,.41], elbow=[side*.237,1.134,.181];
    r.tube(denim,[side*.155,1.334,.042],elbow,.08,.061);
    r.egg(denim,...elbow,.062,.061,.064);
    r.tube(sky,elbow,hand,.061,.048);
    r.tube(white,[side*.216,1.045,.366],hand,.052,.048);
    r.egg(face,...hand,.049,.045,.043);
    r.tube(0x69341d,[side*.125,1.381,-.035],[side*.095,1.127,-.238],.019);
    r.tube(russet,[side*.122,1.382,.043],[side*.14,1.327,.14],.014);
    r.tube(russet,[side*.14,1.327,.14],[side*.147,1.164,.044],.013);
    r.egg(gold,side*.144,1.266,.112,.015,.011,.014);
  }
  r.box(0x814429,0,1.216,-.195,.27,.222,.128,.37);
  r.box(0xbd662e,0,1.235,-.216,.258,.182,.136,.37);
  r.box(0xda8343,0,1.277,-.272,.284,.102,.043,.37);
  r.box(trim,0,1.235,-.301,.046,.045,.011,.37);
  return r.mesh('蓝衣与小皮包',material);
}

function head(material) {
  const r=clay();
  const eye=clay();
  r.egg(face,0,0,.026,.155,.17,.151,24);
  r.egg(0xfaa464,0,-.035,.173,.017,.014,.016);
  let prior;
  for(let i=-4;i<=4;i++){
    const next=[i*.007,-.072+i*i*.00068,.165+.00028*i*i];
    if(prior)r.tube(0x792618,prior,next,.0046);
    prior=next;
  }
  r.egg(hair,0,.035,-.029,.176,.179,.169,16);
  for(const side of [-1,1]) {
    r.egg(face,side*.156,-.011,.031,.027,.04,.032);
    r.tube(hair,[side*.046,.035,.166],[side*.084,.039,.147],.006,.004);
    eye.egg(ink,side*.062,0,.166,.013,.019,.011);
    eye.egg(white,side*.061-.003,.008,.175,.005,.005,.004);
    r.egg(0xf07b55,side*.165,-.014,.05,.015,.021,.017);
    r.egg(gold,side*.17,-.044,.037,.009,.011,.01);
    r.egg(0xdb704d,side*.097,-.042,.141,.023,.011,.011);
    r.tube(hair,[side*.13,.094,.094],[side*.151,.014,.08],.034,.021);
    r.tube(0x83372a,[side*.172,.066,0],[side*.131,-.095,.052],.011);
  }
  r.egg(hair,0,.109,.112,.149,.056,.066,14);
  // Bright terracotta cycle helmet, vents, brim and a painted crescent.
  r.egg(red,0,.122,-.008,.207,.156,.212,16);
  r.egg(russet,0,.077,-.017,.21,.037,.222,16);
  r.egg(0xf26327,0,.103,.123,.19,.027,.153,16);
  for(const s of [-1,1]) {
    r.egg(0x672923,s*.083,.253,-.038,.023,.012,.059);
    r.egg(white,s*.097,.142,-.192,.029,.019,.012);
    r.egg(white,s*.201,.135,.041,.007,.032,.039);
    r.egg(red,s*.207,.14,.041,.005,.019,.024);
  }
  r.egg(gold,0,.163,-.208,.031,.03,.013);
  r.egg(hair,0,-.075,-.159,.077,.052,.059);
  r.egg(gold,0,-.086,-.2,.04,.04,.032);
  const helmet=r.mesh('红盔',material),eyes=eye.mesh('眼睛',material);
  helmet.add(eyes);
  return {helmet,eyes};
}

function ribbon(material) {
  const g=clay();
  for(const s of [-1,1]){
    const p=[.10,1.398,-.086];
    let prev=p;
    for(let i=1;i<=5;i++){
      const at=[.1+i*(s<0?.036:.025),1.398-i*(s<0?.027:.012),-.086-i*(s<0?.065:.1)];
      g.tube(i===4?gold:red,prev,at,.033,.035,5);
      prev=at;
    }
  }
  return g.mesh('秋风领巾',material);
}

function leg(s,material) {
  const top=clay(),lower=clay(),shoe=clay(),arm=clay();
  top.tube(0x1b304a,[0,-.5,0],[0,.5,0],.083,.06,9);
  lower.tube(0x213758,[0,-.5,0],[0,.38,0],.061,.044,8);
  lower.tube(white,[0,.338,0],[0,.5,0],.046,.045);
  shoe.egg(russet,0,-.04,.035,.052,.042,.102);
  shoe.box(white,0,-.067,.041,.103,.019,.194);
  shoe.box(ink,0,-.092,0,.108,.025,.075);
  arm.tube(steel,[0,0,0],[0,.17,0],.012);
  const thigh=top.mesh('裤腿',material), shin=lower.mesh('小腿',material);
  const foot=shoe.mesh('鞋和踏板',material), crank=arm.mesh('曲柄',material);
  crank.position.set(s*.09,.34,.016);
  const hip=new T.Vector3(s*.108,.958,-.136),knee=new T.Vector3();
  return {
    parts:[thigh,shin,foot,crank],
    pose(phase) {
      const a=phase+(s<0?Math.PI:0);
      crank.rotation.x=a;
      const ankle=foot.position.set(s*.124,.437+Math.cos(a)*.17,.016+Math.sin(a)*.17);
      const dy=hip.y-ankle.y,dz=ankle.z-hip.z,reach=Math.hypot(dy,dz);
      const bend=Math.sqrt(.395**2-.25*reach*reach);
      knee.lerpVectors(hip,ankle,.5);
      knee.z+=bend*dy/reach;knee.y+=bend*dz/reach;
      link(thigh,hip,knee);
      link(shin,knee,ankle);
    },
  };
}

export function cyclist() {
  const material = new T.MeshLambertMaterial({vertexColors:true});
  const group=new T.Group(), wheels=[], legs=[];
  const coat=jacket(material),{helmet:faceMesh,eyes}=head(material),scarf=ribbon(material);
  const lean=new T.Group();
  lean.add(coat,faceMesh,scarf,bicycle(material));
  group.add(lean);
  for(const s of [-1,1]){
    const wheel=spokedWheel(material);
    wheel.position.set(0,axle,s*.53);
    wheels.push(wheel);
    const limb=leg(s,material);
    legs.push(limb);
    lean.add(wheel,...limb.parts);
  }
  const cargo=[];
  for(let i=0;i<4;i++) {
    const pack=clay(), xx=i%2?.097:-.097,zz=i<2?-.622:-.473;
    pack.egg([red,sky,sea,0xffbc3a][i],xx,.965,zz,.099,.072,.082);
    pack.tube(gold,[xx,.973,zz-.083],[xx,.982,zz+.083],.012);
    pack.egg(white,xx,1.034,zz,.025,.013,.026);
    const gift=pack.mesh('礼篮',material);
    cargo.push(gift);
    lean.add(gift);
  }
  function pose(m,time,phase,bank,count) {
    for(const wheel of wheels)wheel.rotation.x=m/axle;
    for(const limb of legs)limb.pose(phase);
    lean.rotation.z=bank;
    const bob=.007*Math.cos(phase*2);
    faceMesh.position.set(.014*Math.sin(phase),1.569+bob,.097);
    faceMesh.rotation.set(-.064+.026*Math.sin(time*2),-.079*Math.sin(time*1.43)-bank*.91,.04*Math.sin(phase));
    eyes.scale.y=.06+.94*Math.min(1,Math.abs((time+.27)%3.82-1.45)/.087);
    coat.position.y=bob;
    scarf.position.y=.013*Math.sin(7*time)+bob;
    scarf.rotation.y=.12*Math.sin(4.5*time);
    for(let i=0;i<4;i++)cargo[i].visible=i<count;
  }
  pose(0,0,0,0,0);
  return {group,pose,lean};
}
