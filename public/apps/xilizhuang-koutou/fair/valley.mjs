import {villager} from './people.mjs';
import * as T from 'three';
import {surface,makeCloth} from './prints.mjs';
import {actor,instancer} from './models.mjs';
import {courtyard,paintedPlane} from './houses.mjs';
import {lanes,arrivals} from './paths.mjs';
import {keepsakes} from './keepsakes.mjs';
import {air} from './air.mjs';
import {FRUIT} from './rules.mjs';

export const STOPS = {
  village:{focus:[-.3,1.46,5.7], distance:11.4, angle:.27, pitch:.174, walk:[arrivals.village.x,arrivals.village.z,2.24,.91], pin:[-3.32,2.82,6.18]},
  orchard:{focus:[-18.3,1.83,1.35], distance:11.65, angle:-.31, pitch:.184, walk:[arrivals.orchard.x,arrivals.orchard.z,2.26,1.02], pin:[-18,4.47,1.6]},
  market: {focus:[18.35,1.53,.55], distance:11.31, angle:.17, pitch:.191, walk:[arrivals.market.x,arrivals.market.z,2.16,1.08], pin:[18.2,3.97,-.12]},
  lake:   {focus:[.23,1.34,-16.6], distance:8.81, angle:.08, pitch:.122, walk:[arrivals.lake.x,arrivals.lake.z,2.3,.77], pin:[1.57,2.38,-19]},
};

function terrain(scene,random) {
  const sheet=surface(2048,1536),c=sheet.getContext('2d');
  const rect=(color,...values)=>{c.fillStyle=color;c.fillRect(...values);};
  rect('#a5b360',0,0,sheet.width,sheet.height);
  c.setTransform(24,0,0,24,1024,408);
  for(let n=0;n<1600;n++) {
    const x=random()*88-44, z=random()*63-17;
    c.fillStyle=['#cad47232','#6d8f5725','#d4964327','#74623923'][n%4];
    c.beginPath();c.ellipse(x,z,.4+random()*3,.12+random()*1.95,random()*1.6,0,Math.PI*2);c.fill();
  }
  const road = (width,...points)=>{
    c.beginPath();c.moveTo(...points[0]);
    for(const p of points.slice(1))c.lineTo(...p);
    c.lineCap='round';c.lineJoin='round';
    for(const [w,color] of [[1.31,'#c7ad68'],[1.15,'#d8ab68'],[1,'#e6bd81']]) {
      c.strokeStyle=color;c.lineWidth=width*w;c.stroke();
    }
  };
  const coords=({x,z})=>[x,z];
  for(const [name,nodes] of Object.entries(lanes)){
    road(name==='lake'?3.17:4.15,...nodes.map(coords));
  }
  road(3.35,[2,23],[1,16],coords(arrivals.village));
  road(3.45,[-30,1],coords(arrivals.orchard));
  road(3.65,coords(arrivals.market),[28,4],[42,14]);
  road(3.4,coords(arrivals.market),[19,20]);
  road(2.4,[-18.4,4.6],[-27.4,16]);
  road(3.25,[-16,-14],[7,-13.4],[16,-13]);
  function terrace(x,z,w,d){
    rect('#bb994c',x,z,w,d);
    for(let t=z+.15;t<z+d-.21;t+=.43)rect('#998038',x,t,w,.17);
  }
  terrace(-13.5,10,9,9);terrace(-31,6,6,7);terrace(5,10,8,9);terrace(-28,-5,5,6);
  for(let i=0;i<24000;i++){
    const x=random()*70-35,z=random()*45-17;
    rect(i%2?'#592b1610':'#ffffc525',x,z,.035+random()*.19,.017+random()*.07);
  }
  const tex=new T.CanvasTexture(sheet);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;
  const ground=new T.Mesh(new T.PlaneGeometry(2048/24,64),new T.MeshLambertMaterial({map:tex}));
  ground.rotation.x=-Math.PI/2;ground.position.z=15;ground.receiveShadow=true;
  scene.add(ground);
  // The playable central field is surrounded by the foothills.
  const plain=new T.Mesh(new T.PlaneGeometry(370,184),new T.MeshLambertMaterial({color:0x84944e}));
  plain.rotation.x=-Math.PI/2;
  plain.position.set(0,-.17,75.1);
  scene.add(plain);
}

export function valley(scene,models,fair) {
  let seed=1229;
  const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const sample=values=>values[Math.floor(random()*values.length)];
  terrain(scene,random);
  const p=instancer(scene,models),build=courtyard(scene,p,random);
  const {box,prop,post,beam,stone,blob,ground}=p;
  const timber='#865333',earth='#895132',cream='#ffde91';
  const locals={};
  const tags=[],cloth=[],actors=[],banners=[],tails=[];
  const drawShadow=(x,z,r,w=r*.75)=>stone('#977942',x,.008,z,r,.023,w);
  function resident(id,x,z,h,angle) {
    const model=models.has(id)?actor(scene,models,id,x,z,h,angle):villager(scene,id,x,z,h,angle);
    actors.push(model);
    return model;
  }
  function tree(x,z,h=3,kind='CommonTree_3') {
    prop(kind,x,0,z,h,random()*6);
    drawShadow(x,z,h*.21,h*.2);
  }
  function house(x,z,w=6) { build.house(x,z,w,4.5,2.62+random()*.72,false); }
  function fruitTree(x,z,s=1,primary=false) {
    const branch=(a,b,w)=>beam('#66462c',[x+a[0]*s,a[1]*s,z+a[2]*s],[x+b[0]*s,b[1]*s,z+b[2]*s],w*s);
    branch([0,0,0],[.1,1.8,0],.166);
    const rows=[[-1.46,2.79,.04],[-.75,3.56,.1],[.25,3.96,-.27],[1.34,3.02,.08],[.4,2.91,.5]];
    for(const [cx,cy,cz] of rows) {
      branch([.08,1.24,0],[cx*.62,cy-.66,cz],.08);
      branch([cx*.62,cy-.66,cz],[cx,cy,cz],.066);
      for(let k=0;k<4;k++) {
        const dx=(k%2-.5)*.8, dz=(Math.floor(k/2)-.5)*.85;
        const tone=sample(['#79913c','#9da036','#608338','#466c38','#7b963b']);
        blob(tone,x+(cx+dx)*s,(cy+random()*.56-.28)*s,z+(cz+dz)*s,.85*s,.68*s,.77*s,random(),random(),0);
      }
      for(let k=0;k<(primary?14:4);k++) {
        const x0=x+(cx+random()*1.32-.66)*s,y0=(cy-.58+random()*.56)*s,z0=z+(cz+.79+random()*.41)*s;
        stone(sample(['#da351b','#ec4b16','#b92313']),x0,y0,z0,.086*s,.123*s,.082*s,0,0,.27);
      }
    }
    drawShadow(x,z,s*.91,s*.64);
  }
  function fence(x,z,count,dir=0) {
    const end=[x+count*Math.cos(dir),z+count*Math.sin(dir)];
    for(let t=0;t<=count;t++)post('#80502c',x+t*Math.cos(dir),.39,z+t*Math.sin(dir),.064,.83,.064);
    for(const h of [.27,.63])beam('#bb8452',[x,h,z],[end[0],h,end[1]],.05);
  }
  function wild(x,z,w,d,n) {
    for(let i=0;i<n;i++){
      const xx=x+w*(random()-.5),zz=z+d*(random()-.5);
      if(i%6===0)prop('Flower_4',xx,0,zz,.26+random()*.36,random()*6);
      else {
        const length=.11+random()*.29;
        for(let j=-1;j<=1;j++)stone(i%3?'#96a53f':'#7b933d',xx+j*.058,length*.54,zz,.052,length*.59,.031,random()*.47,random(),j*-.46);
      }
    }
  }
  function cable(x1,z1,x2,z2,y,n=7) {
    for(const [x,z] of [[x1,z1],[x2,z2]])post(timber,x,y/2,z,.06,y+.12,.06);
    let prev=[x1,y,z1];
    for(let i=1;i<=n;i++) {
      const t=i/(n+1),a=x1+(x2-x1)*t,b=z1+(z2-z1)*t,h=y-Math.sin(t*Math.PI)*.42;
      beam('#3d4b4b',prev,[a,h,b],.014);prev=[a,h,b];
      const flag=new T.Mesh(new T.PlaneGeometry(.35,.49),new T.MeshLambertMaterial({color:sample(['#d8462b','#f7b933','#279284','#fef1c8','#d4472b']),side:T.DoubleSide}));
      flag.position.set(a,h-.24,b);flag.rotation.y=Math.atan2(z1-z2,x2-x1);
      scene.add(flag);banners.push(flag);
    }
    beam('#3d4b4b',prev,[x2,y,z2],.014);
  }
  function showPrint(x,z,w,h,y,place='village') {
    const mesh=paintedPlane(makeCloth(fair.print),w,h);
    mesh.geometry.dispose();mesh.geometry=new T.PlaneGeometry(w,h,10,12);
    mesh.position.set(x,y-h/2,z);
    scene.add(mesh);cloth.push(mesh);
    tags.push({object:mesh,place});
    return mesh;
  }

  // West courtyard and dye line.
  const entrance=new T.Group(),gateKit=instancer(entrance,models);
  const porch=courtyard(entrance,gateKit,random);
  porch.gate(.1,4.14,'西李庄');
  build.lamps.push(...porch.lamps);
  gateKit.finish();scene.add(entrance);
  const screens=new Set(entrance.children.map(child=>child.material));
  let faded=false;
  build.wall(-5.4,4.07,7.5);build.wall(5.55,4.07,7.45);
  build.house(-4.04,-2.33,4.4,4.4,3.06,true);
  build.house(4.27,-2.9,4.78,4.34,3.13,true);
  build.house(-8.65,.02,3.77,4.1,2.86,true);
  build.house(8.93,.12,3.86,4.18,3.24,true);
  house(6.36,-8.55);house(-5.24,-8.06);house(12.99,1.24,3.26);house(-31,-3.4,4.16);
  for(const side of [-1,1]){
    for(const z of [-5.26,-8.05,-11]){
      const x=side*(z===-5.26?2.34:1.87);
      post('#73472a',x,1.35,z,.072,2.7,.072);
      box('#593425',x-side*.255,2.64,z,.71,.081,.077);
      build.lantern(x-side*.47,2.23,z,.221);
      prop('Flower_4',x+side*.31,.01,z-.12,.72,1.3);
      prop('Bush_1',x+side*.51,.01,z+.42,.75,1.3);
    }
  }
  function sign(x,z,words,angle){
    post('#624427',x,.514,z,.073,1.02,.073);
    const panel=build.board(words,x,1.23,z+.062,1.83,.52,'#245144','#fff5b2');
    panel.rotation.y=angle;
  }
  sign(-9.01,6.29,'← 枣园',.08);sign(9.31,5.71,'口头集 →',-.11);
  sign(1.88,1.93,'↑ 水库',-.43);
  for(let i=0;i<30;i++){
    const side=i%2?1:-1;
    ground(i%3?'#caae84':'#d9c29c',side*.342,.017,2.86-Math.floor(i/2)*1.017,.58,.036,.71,0,.04*Math.cos(i));
  }
  tree(2.83,3.15,5.67);tree(-4.07,2.39,5.74,'BirchTree_2');
  tree(7.35,5.21,4.78,'Willow_1');tree(-8.16,5.37,4.48);
  prop('Well',-6.88,0,5.94,2.26,-.45);
  for(let i=0;i<9;i++){
    const x=1.03+random()*.35;
    ground(i%2?'#aa9876':'#bda888',.02,.008+i*.001,5.9+i*.477,x*1.18,.026,.397,0,random()*.07);
  }
  for(const x of [-5.12,-1.9])post(timber,x,1.25,6.11,.06,2.5,.06);
  beam(timber,[-5.39,2.42,6.1],[-1.64,2.42,6.1],.043);
  showPrint(-3.86,6.12,1.97,1.86,2.4);
  showPrint(-2.45,6.12,.73,1.35,2.4);
  for(const x of [-4.73,-3.07,-2.70,-2.17])box('#d59c51',x,2.43,6.17,.06,.17,.075);
  for(const z of [6.6,7.28]){
    post('#644331',-4.89,.255,z,.4,.54,.4);
    post('#243969',-4.89,.53,z,.36,.015,.36);
    for(const y of [.16,.41])post('#463630',-4.89,y,z,.414,.049,.414);
  }
  prop('Cart',3.86,0,6.15,1.77,-.42);
  prop('Crate',2.66,0,6.08,.68,.15);
  for(let i=0;i<12;i++)prop('pumpkin',2.66+(i%3-1)*.26,i<6?.63:.04,5.86+Math.floor(i/3)*.32,.23+random()*.12,i);
  for(let i=0;i<22;i++)prop('corn',1.94+random()*.31,1.3+random()*.61,4.5+random()*.12,.32,random()*2);
  for(let i=0;i<4;i++)prop('Bush_1',3.56+random()*2.3,0,4.69+random()*.51,.67+random()*.44);
  wild(-5.93,9,3.1,2.55,35);wild(4.71,9.65,3.8,1.99,30);
  const dyer=resident('lan',-2.18,6.89,1.41,.44);
  locals.village=dyer;

  // Grove. All five harvestable clusters have stable world positions on the front boughs.
  for(let j=0;j<3;j++)for(let i=0;i<5;i++){
    if(i===2&&j===2)continue;
    fruitTree(-18+(i-2)*3.98+random()*.43,1-(2-j)*4.53,.79+random()*.35);
  }
  fruitTree(-18,1,1,true);
  const clusters=FRUIT.map(({x,y,ripe},i)=>{
    const fruit=new T.Group();
    fruit.position.set(-18+(x-.5)*5.31,4.79-3.64*y,2.79+(y-.47)*.52);
    beam('#69462b',[-17.9,1.84,1],[fruit.position.x,fruit.position.y+.19,fruit.position.z-.07],.032);
    const skin=new T.MeshStandardMaterial({color:ripe?'#d52616':'#75ad2f',roughness:.39});
    for(let j=-1;j<=1;j++){
      const date=new T.Mesh(new T.SphereGeometry(.15,13,9),skin);
      date.position.set(j*.139,Math.abs(j)*.155,Math.abs(j)*-.081);
      date.scale.set(.9,1.37,1);date.rotation.z=j*-.31;date.castShadow=true;fruit.add(date);
    }
    scene.add(fruit);tags.push({object:fruit,place:'orchard',i});
    return fruit;
  });
  prop('Bag_Open',-16.36,0,3.36,.67,.27);
  const harvest=Array.from({length:5},(_,i)=>{
    const date=new T.Mesh(new T.IcosahedronGeometry(.113,1),new T.MeshLambertMaterial({color:'#d7300f'}));
    date.position.set(-16.3+Math.sin(i*1.31)*.15,.6+i*.023,3.35+Math.cos(i*1.31)*.144);
    date.scale.y=1.35;scene.add(date);return date;
  });
  const donkey=resident('Donkey',-20.74,3.41,1.69,1.3);
  donkey.play('eating');
  const grower=resident('shun',-15.43,3.43,1.49,-.66);
  locals.orchard=grower;
  fence(-15.37,2.9,7);fence(-27,3.13,5);
  wild(-20.2,2.1,2,1.55,32);wild(-14,2.1,2.51,1.45,30);
  for(let n=0;n<12;n++)prop('Corn_4',-13.5+random()*3.6,0,2.03-random()*2,1.5+random()*.5,random()*6);
  for(let i=0;i<140;i++)prop('Wheat_4',-14+random()*8,0,10.14+random()*7,.37+random()*.6,random()*6);

  // Market. The central platform and produce stalls open the verse game.
  for(const x of [12.7,18.43,24.53])build.house(x,-5.1,5.62,4.57,3.01,true);
  for(const side of [-1,1]){
    const x=18.32+3.8*side;
    prop('MarketStand_2',x,0,.25,2.79,Math.PI/2-side*.28+Math.PI);
    const stand=resident(side<0?'vendor':'man',x-1.51*side,1.06,1.42,-side*.74);
    if(side>0) {
      stand.body.position.set(20.49,0,2.08);
      locals.market=stand;
    } else tags.push({object:stand.body,place:'market'});
    for(let i=0;i<2;i++) {
      const bx=x+side*(i-.5)*1.15;
      prop('Crate',bx,.01,1.78,.74,i*.044);
      for(let j=0;j<6;j++)prop(side>0?(i?'cabbage':'pear'):(i?'corn':'pumpkin'),bx+(j%3-1)*.275,.65,1.88+Math.floor(j/3)*.2,.2+random()*.09,j);
    }
    post('#762817',18.33+side*1.78,1.45,-.21,.095,2.95,.095);
    build.lantern(18.33+side*1.97,2.28,.17,.234);
  }
  build.roof(18.33,-.82,3.98,1.98,3,.86,true);
  box('#8b452c',18.33,.17,-.39,4.08,.34,2.11);
  box('#b15332',18.33,.12,.95,2.91,.24,.67);
  build.board('口头集',18.33,2.72,.566,2.18,.54,'#8d271c','#ffdda1');
  showPrint(18.32,-1.17,3.16,2.67,2.95,'market');
  const singer=resident('singer',18.33,.17,1.67,0);
  singer.body.position.y=.35;tags.push({object:singer.body,place:'market'});
  cable(11.63,2.87,23.47,2.49,4.74,17);
  tree(13.21,-2.05,5.59);tree(24.24,-2.06,6.81,'BirchTree_2');
  prop('steamer',15.75,.08,2.12,.58);
  house(31,-3);house(29,-8);house(28,5.78,5.2);
  for(let i=0;i<8;i++)tree(28.7+random()*6,-7+random()*10,4+random()*2.44);

  // Overlook, with a low rail between the visitor and the water.
  for(let i=0;i<74;i++){
    const x=-36+i,sz=.47+random()*.76;
    stone(i%2?'#8c8678':'#ad9268',x,-.28,-16.82+random()*.22,sz,.31+random()*.32,sz*.78,0,random());
  }
  for(let i=0;i<13;i++){
    const side=i%2?1:-1;
    const x=(6.5+random()*8)*side;
    tree(x,-15+random()*3.41,2.95+random()*3.3,i%4===0?'Willow_1':'CommonTree_3');
  }
  tree(-5.34,-15.03,5.82,'Willow_1');
  tree(5.86,-15.46,5.26,'BirchTree_2');
  for(let side of [-1,1]) {
    for(let i=0;i<7;i++){
      const x=(7.8+i*2.48)*side;
      const z=-16.53-i*.85-Math.sin(i*.82)*1.4;
      const height=.48+.78*random();
      stone('#728240',x,-1.5,z,3.29,1.57+height,3.55);
      stone('#a3aa53',x+side*.52,-.52,z-.65,2.65,height+.43,2.35);
      prop(i%3===0?'PineTree_3':'CommonTree_3',x,.24+height*.58,z,1.21+random()*2.37,i);
      prop('Bush_1',x-.81,height*.73,z+.3,.7,i*1.3);
    }
    wild(3.8*side,-13.3,2.22,2.75,46);
  }
  fence(-7,-16.07,14);
  build.board('口头水库',1.993,1.21,-15.86,1.61,.49,'#263936',cream);
  post(earth,1.993,.73,-15.94,.072,1.32,.07);
  locals.lake=resident('qing',-1.93,-15.3,1.43,.44);
  const kite=new T.Group(),wing=paintedPlane(makeCloth(fair.print),1.46,1.46);
  wing.rotation.z=Math.PI/4;kite.add(wing);
  for(let j=0;j<3;j++){
    const tail=new T.Mesh(new T.PlaneGeometry(.112,.64),new T.MeshLambertMaterial({color:j===1?'#f6c04d':'#f0441f',side:T.DoubleSide}));
    tail.position.set((j-1)*.18,-1.12,0);kite.add(tail);tails.push(tail);
  }
  scene.add(kite);tags.push({object:kite,place:'lake'});
  const string=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3()]),
    new T.LineBasicMaterial({color:'#fff9dc',transparent:true,opacity:.64}));
  string.frustumCulled=false;scene.add(string);

  // Outlying farms and hedges provide depth during the overhead move between stops.
  for(let i=0;i<68;i++){
    const x=-39+random()*77;
    if(Math.abs(x)>7.8)tree(x,-10.6-random()*4.71,2.81+random()*3.55,sample(['CommonTree_3','PineTree_3','BirchTree_2']));
  }
  for(let side of [-1,1])for(let i=0;i<11;i++) {
    tree((12+random()*13)*side,18+random()*5,2.6+random()*3.22);
  }
  for(let i=0;i<64;i++){
    const x=-24+random()*50;
    const z=random()<.5?5.71:10.64;
    if(Math.abs(x)>7.37 && Math.abs(Math.abs(x)-18)>5.4)stone('#acb64b',x,.16,z,.38,.41,.43,0,random());
  }
  // Winding bays, field rows and dry-stone margins are also visible from above.
  for(const side of [-1,1]){
    for(let i=0;i<43;i++){
      const x=side*(.29+i*.92),z=-16.75-Math.abs(Math.sin(i*.13))*(i>5?2.06:.62);
      stone(sample(['#918372','#a6a197','#aaa07c']),x,-.32,z,.42+random()*.73,.23+random()*.57,.52,0,random());
      if(i>=5)stone('#799344',x,-.4,z+.83,.83,.49+random()*.38,1.44);
    }
    for(let i=0;i<25;i++){
      const x=side*(18.83+random()*17.41);
      if(side===1&&x<25)continue;
      tree(x,-10.35-random()*5.5,2.7+random()*3.1,sample(['BirchTree_2','CommonTree_3','PineTree_3']));
    }
  }
  for(let i=0;i<88;i++){
    const x=5.42+(i%11)*.64,z=10.28+Math.floor(i/11)*.96;
    prop('Wheat_4',x+random()*.2,0,z,.39+random()*.26,random()*6);
    if(i%2===0)prop('Corn_4',x+.16,0,z+.36,.53+random()*.24,random()*6);
  }
  p.finish();
  const traveler=resident('guest',0,8.3,1.29,.2);
  const pup=resident('ShibaInu',1,8.4,.78,-.31);
  for(const [place,npc] of Object.entries(locals))tags.unshift({kind:'meet',object:npc.body,place});
  const placeGifts=keepsakes(scene,locals,tags);
  let oldPrint=fair.print;
  function decorate(progress) {
    placeGifts(progress.encounters);
    for(let i=0;i<clusters.length;i++)clusters[i].visible=!(progress.picked & 1<<i);
    for(let i=0;i<harvest.length;i++)harvest[i].visible=!!(progress.picked & 1<<i);
    if(oldPrint!==progress.print) {
      oldPrint=progress.print;
      const art=makeCloth(oldPrint);
      for(const obj of [...cloth,wing]) {
        obj.material.map.image=art;obj.material.map.needsUpdate=true;
      }
    }
  }
  const atmosphere=air(scene,actors,build.lamps);
  function animate(time,dt,place,currentKite,dusk,mode,bearing) {
    for(const npc of actors) {
      const visitor=npc===traveler||npc===pup;
      const visible=visitor?mode!=='meet':npc.body.position.distanceToSquared(traveler.body.position)<128;
      npc.body.visible=visible;
      if(visible)npc.update(dt,bearing,dusk,mode==='meet'&&npc===locals[place]);
    }
    const {x,z}=traveler.body.position;
    const strolling=mode==='walk';
    if(strolling||faded){
      const delta=strolling&&Math.abs(x)<1.9?Math.abs(z-2.46):10;
      const opening=delta<3.4;
      for(const surface of screens) {
        if(faded!==opening) {
          surface.transparent=opening;
          surface.depthWrite=!opening;
          surface.needsUpdate=true;
        }
        surface.opacity=opening?.075+.925*T.MathUtils.smoothstep(delta,2.14,3.4):1;
      }
      faded=opening;
    }
    atmosphere(time,dusk,strolling?[x,z]:STOPS[place].walk);
    for(const obj of cloth){
      const positions=obj.geometry.attributes.position;
      for(let i=0;i<positions.count;i++){
        const x=positions.getX(i),v=1-obj.geometry.attributes.uv.getY(i);
        positions.setZ(i,v*(.193+.107*Math.sin(4*x+time*2.03+3*v)));
      }
      positions.needsUpdate=true;
    }
    for(const [i,b] of banners.entries())b.rotation.x=.23+Math.sin(time*3.13-i*.45)*.24;
    for(const [i,t] of tails.entries())t.rotation.z=.34*Math.sin(time*3.42+i*.64);
    kite.visible=strolling?z<-11:place==='lake';
    string.visible=kite.visible&&mode!=='meet';
    if(kite.visible){
      if(currentKite)kite.position.copy(currentKite);
      else kite.position.set(-2.15+.78*Math.sin(time*.64),4.23+.3*Math.cos(time*.8),-19);
      kite.rotation.set(-.06,.24,Math.sin(time*.66)*.23);
      const line=string.geometry.attributes.position;
      line.setXYZ(0,traveler.body.position.x-.22,1.13,traveler.body.position.z);
      line.setXYZ(1,kite.position.x,kite.position.y,kite.position.z);
      line.needsUpdate=true;
    }
  }
  decorate(fair);
  return {traveler,pup,clusters,tags,animate,decorate,singer,locals};
}
