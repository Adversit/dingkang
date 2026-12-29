import * as T from 'three';
import {TAU,random,clamp} from './forms.mjs';
import {altitude,river,waterLevel,houses,stalls,walls,trees,stage,gates,well} from './land.mjs';

const left=-32,first=-80,width=64,height=104;
const roads=[
  [5.2,[[0,23],[0,14],[0,4],[0,-4],[1,-9],[0,-15],[0,-17],[-.8,-20],[-1,-25],[1,-30],[3.5,-35],[3.5,-39]]],
  [3.7,[[-20,14],[-8,13.5],[0,14],[9,14],[20,14]]],
  [4.3,[[-22,-7],[-17,-7],[-6,-6],[1,-6],[9,-6],[16,-6],[21,-8]]],
  [3.1,[[-.3,-18],[-8,-20],[-11.6,-22],[-13.1,-26],[-10.6,-28],[-6,-28.5],[1.3,-29]]],
  [1.7,[[-18,-36],[-12,-33],[-6,-33],[2.5,-35],[9,-34],[17,-33]]],
  [2.1,[[12,14],[11,11],[11,9],[10,5],[12.7,2],[13,-6]]],
  [5.6,[[3.5,-44],[3.5,-48],[2,-52],[.3,-56],[0,-61],[0,-67]]],
  [3.6,[[-19,-57],[-14,-58],[-7,-57],[1,-57],[9,-57],[16,-58],[23,-57]]],
  [3.1,[[-23,-63],[-14,-61],[-8,-64],[2,-64],[9,-66],[16,-69],[23,-72]]],
];
function earth(small){
  const canvas=document.createElement('canvas');
  const px=small?25:34;
  canvas.width=width*px;canvas.height=height*px;
  const p=canvas.getContext('2d',{alpha:false});
  const rnd=random(71367),pick=arr=>arr[Math.floor(rnd()*arr.length)];
  p.scale(px,px);p.translate(-left,-first);
  p.fillStyle='#99b656';
  p.fillRect(left,first,width,height);
  p.lineCap='round';p.lineJoin='round';
  function mark(x,z,w,d,color,t=0){
    p.fillStyle=color;p.beginPath();p.ellipse(x,z,w,d,t,0,TAU);p.fill();
  }
  for(let i=0;i<8000;i++){
    const x=left+rnd()*width,z=first+rnd()*height;
    const shade=z>-17||z<-48?['#6c973b40','#bac64250','#edd54859','#849d3148']:['#4f9b4f48','#afc5405b','#87a94340','#e9c85042'];
    mark(x,z,.22+rnd()*1.74,.18+rnd()*.69,pick(shade),rnd()*.61-.3);
  }
  for(const [x,z,w,d,t] of houses){
    const a=t%2?d:w,b=t%2?w:d;
    p.fillStyle=pick(['#d3b371','#c7a772','#d8bf7e']);
    p.fillRect(x-a/2-.76,z-b/2-.86,a+1.52,b+1.72);
  }
  for(const [x,z,w,d] of [[.3,-1.4,8,7],[0,8.5,6.2,8],[.3,-58.75,12.4,15.6],[-11,-6,5,5]]){
    p.fillStyle='#dcbc85';p.beginPath();p.roundRect(x-w/2,z-d/2,w,d,1.4);p.fill();
  }
  for(const [extra,color] of [[1.12,'#efd26248'],[.64,'#eed27680'],[.22,'#d8b878'],[-.6,'#e9c88a']]){
    for(const [w,line] of roads){
      p.beginPath();p.lineWidth=w+extra;p.strokeStyle=color;
      for(const [x,z] of line)p.lineTo(x,z);
      p.stroke();
    }
  }

  // Broken pavers with a worn lime edge, mortar and a couple of wheel ruts.
  function stone(x,z,w,h,rot){
    p.save();p.translate(x,z);p.rotate(rot);
    p.fillStyle='#8764405e';
    p.beginPath();p.roundRect(-w/2,-h/2+.043,w,h,.056);p.fill();
    p.fillStyle=pick(['#f4deae','#d3b288','#edd2a3','#e2c295','#f8ddae','#cbaa7a']);
    p.beginPath();p.roundRect(-w/2,-h/2,w,h,.059);p.fill();
    p.strokeStyle='#fff7d2a4';p.lineWidth=.034;p.beginPath();
    p.moveTo(-w*.43,h*.46);p.lineTo(.42*w,h*.46);p.stroke();
    p.restore();
  }
  for(let z=-16;z<18;z+=.52){
    const n=z<6?3:2;
    for(let j=0;j<n;j++){
      if(rnd()<(z>6?.28:.08))continue;
      stone((j-(n-1)/2)*.827+Math.sin(z*.38)*.26,z,.73+rnd()*.11,.39+rnd()*.11,rnd()*.17-.085);
    }
  }
  for(let i=0;i<153;i++){
    const z=-49.4-rnd()*16;
    stone((rnd()-.5)*6.7+Math.max(0,(z+55)*.46),z,.43+rnd()*.71,.21+rnd()*.24,rnd()*.23-.115);
  }
  for(const [w,line] of roads){
    for(let i=0;i<line.length-1;i++){
      const [x,z]=line[i],[ex,ez]=line[i+1];
      const l=Math.hypot(ex-x,ez-z);
      for(let j=0;j<l*14;j++){
        const t=rnd(),v=(rnd()-.5)*(w+1.4);
        const at=x+(ex-x)*t+(ez-z)/l*v,bz=z+(ez-z)*t-(ex-x)/l*v;
        if(Math.abs(v)>w/2-.3)mark(at,bz,.08+rnd()*.23,.04+rnd()*.16,pick(['#9da8408f','#e6c579ac','#ebc67796']),rnd());
        else mark(at,bz,.035+rnd()*.09,.02+rnd()*.04,pick(['#fefddb69','#85512b33','#dd844830']),rnd());
      }
    }
  }
  for(const s of [-1,1]){
    p.lineWidth=.1;p.strokeStyle='#ad64252b';
    p.beginPath();p.moveTo(s*1.28,17);p.bezierCurveTo(s*1.46,9,s*1.12,-3,s*1.28,-16.3);p.stroke();
  }
  for(let i=0;i<26500;i++){
    const x=left+rnd()*width,z=first+rnd()*height;
    p.fillStyle=i%2?'#fbf6be28':'#483a2310';
    p.fillRect(x,z,rnd()*.091+.023,.03+rnd()*.066);
  }
  function contact(x,z,w,d,alpha=.38){
    p.save();p.translate(x,z);p.scale(w,d);
    const shade=p.createRadialGradient(0,0,.18,0,0,1);
    shade.addColorStop(0,'rgba(55,31,25,'+alpha+')');shade.addColorStop(1,'rgba(55,31,25,0)');
    p.fillStyle=shade;p.fillRect(-1,-1,2,2);p.restore();
  }
  function brush(x,z,w,d){
    for(const side of [-1,1]){
      for(let i=-w/2;i<=w/2;i+=.77)contact(x+i,z+side*d/2,1.17,1.12,.39);
      for(let i=-d/2;i<=d/2;i+=.76)contact(x+side*w/2,z+i,.97,1,.35);
    }
  }
  for(const [x,z,w,d,t] of houses)brush(x,z,t%2?d:w,t%2?w:d);
  for(const [x,z,w,d] of walls)brush(x,z,w,d);
  brush(stage.x,stage.z,stage.w,stage.d);
  for(const [x,z,t] of stalls)contact(x,z,t?1.6:2.8,t?2.8:1.6,.58);
  contact(well.x,well.z,1.85,1.85,.62);
  for(const [x,z,,scale] of trees)contact(x,z,scale*1.81,scale*1.67,.68);
  for(const [x,z,w] of gates)for(const side of [-1,1])contact(x+side*w/2,z,.94,.9,.74);
  const map=new T.CanvasTexture(canvas);
  map.anisotropy=4;
  map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function floor(scene,kit,small){
  const geometry=new T.PlaneGeometry(width,height,width,height*2);
  geometry.rotateX(-Math.PI/2);
  geometry.translate(left+width/2,0,first+height/2);
  const v=geometry.attributes.position;
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),z=v.getZ(i);
    const bank=clamp((river.depth/2-Math.abs(z-river.z))*1.2);
    v.setY(i,altitude(x,z)*(1-bank)-bank*.9);
  }
  geometry.computeVertexNormals();
  const road=new T.MeshLambertMaterial({map:earth(small),color:0xf7efdf});
  // A small variation in the earthen surface keeps the low-res baked path legible close up.
  road.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec2 grid=floor(vMapUv*vec2(2688.,4368.));
      vec3 seed=fract(vec3(grid.xyx)*vec3(.107,.11369,.101));
      seed+=dot(seed,seed.yzx+19.19);
      float grit=fract((seed.x+seed.y)*seed.z);
      diffuseColor.rgb*=1.+.078*(grit-.5)*(1.-smoothstep(4.,11.,1./gl_FragCoord.w));
    `);
  };
  const hill=new T.Mesh(geometry,road);
  hill.receiveShadow=true;scene.add(hill);
  const rnd=random(438),s=kit.shape;
  const stream=new T.PlaneGeometry(185,9,92,8);
  stream.rotateX(-Math.PI/2);
  const hues=[],sv=stream.attributes.position;
  for(let i=0;i<sv.count;i++){
    const color=new T.Color(0x269aaa).lerp(new T.Color(0xa0e6c1),.1+.58*(Math.abs(sv.getZ(i))/4.6)**2+.22*rnd());
    hues.push(color.r,color.g,color.b);
  }
  stream.setAttribute('color',new T.Float32BufferAttribute(hues,3));
  const water=new T.Mesh(stream,new T.MeshLambertMaterial({vertexColors:true}));
  water.receiveShadow=true;water.position.set(0,waterLevel,river.z);
  scene.add(water);
  const glints=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:0xcdfff3,transparent:true,opacity:.76}),110);
  glints.position.set(0,waterLevel+.076,river.z);
  const sparkle=Array.from({length:glints.count},()=>[rnd()*55-27.5,rnd()*6.8-3.4,.4+rnd()*.87,rnd()*TAU]);
  glints.instanceMatrix.setUsage(T.DynamicDrawUsage);
  scene.add(glints);
  for(let i=0;i<223;i++){
    const x=rnd()*62-31,side=i%2?1:-1;
    if(Math.abs(x-river.x)<2.38)continue;
    const z=river.z+(3.54+rnd()*.33)*side;
    const size=.31+rnd()*.68;
    s('stone',i%3?0x999578:0x6c7d75,x,-.29,z,size*1.8,size*1.12,size*1.23,.32,rnd()*2);
    if(i%4===0)for(let j=0;j<4;j++)s('point',i%3?0x899f42:0x658b50,x+j*.076,-.08,z-side*.14,.097,.86+rnd()*.65,.08,.2,.31,rnd()*.61-.31);
  }
  for(let i=-32;i<26;i++){
    const z=.481*i;
    for(let j=-1;j<=1;j++){
      if(rnd()<(z>6?.44:.16))continue;
      const x=j*.705+Math.sin(z*.388)*.251;
      s('box',i%3?0xddb786:0xd7b289,x,altitude(x,z)-.027,z,.633+rnd()*.064,.073,.391,0,rnd()*.103-.051);
    }
  }
  const planks=new T.Group();
  scene.add(planks);
  const center=river.x;
  for(let i=0;i<=18;i++){
    const z=river.z+(i-9)*.5,y=altitude(center,z);
    const tilt=(altitude(center,z-.1)-altitude(center,z+.1))*5;
    const plank=kit.joint(planks,center,y,z,()=>{
      s('box',i%3?0xb66835:0xde9750,0,-.1,0,river.width+.34,.235,.485);
      s('box',0xe3a559,0,.02,-.19,river.width+.31,.009,.024);
      for(const k of [-1,1]){
        s('rod',0x643835,k*1.57,.024,0,.082,.025,.082);
      }
    });
    plank.rotation.x=tilt;
  }
  for(const sign of [-1,1]){
    const x=center+sign*1.92;
    for(let i=-4;i<=4;i+=2){
      const z=river.z+i,y=altitude(center,z);
      s('rod',0x6d3f2b,x,y-.73,z,.273,3,.278);
      s('rod',0xcd9146,x,y+.79,z,.285,.083,.285);
      s('sphere',0x874a26,x,y+.838,z,.274,.133,.274);
      if(i<4){
        for(const h of [.3,.68])kit.beam(0xb87535,[x,y+h,z],[x,altitude(center,z+2)+h,z+2],.093);
      }
    }
  }
  const plane=new T.Plane(new T.Vector3(0,1,0),0),cursor=new T.Vector3();
  const unit=new T.Object3D();
  function update(time,bridge,viewZ){
    for(let i=0;i<planks.children.length;i++){
      const plank=planks.children[i],z=plank.position.z;
      const stage=clamp(bridge*2.14-(18-i)*.065);
      plank.visible=stage>0;
      if(!plank.visible)continue;
      plank.position.y=altitude(center,z)-(1-stage)**2*1.5;
      plank.rotation.z=(1-stage)**2*(i%2?1:-1)*1.04;
    }
    glints.visible=Math.abs(water.position.z-viewZ)<40;
    if(!glints.visible)return;
    for(let i=0;i<glints.count;i++){
      const [x,z,w,t]=sparkle[i],light=Math.sin(time*2.8+t);
      unit.position.set(x+Math.sin(t+time*.5)*1.8,0,z+light*.08);
      unit.rotation.set(-Math.PI/2,0,.1*Math.cos(t+time));
      unit.scale.set(w*(.57+.5*light),.019+.016*light,1);
      unit.updateMatrix();
      glints.setMatrixAt(i,unit.matrix);
    }
    glints.instanceMatrix.needsUpdate=true;
  }
  function pick(ray){
    if(ray.direction.y>-.034)return null;
    plane.constant=0;
    for(let i=0;i<4;i++){
      if(!ray.intersectPlane(plane,cursor))return null;
      plane.constant=-altitude(cursor.x,cursor.z);
    }
    return {x:cursor.x,z:cursor.z};
  }
  return {update,pick};
}
