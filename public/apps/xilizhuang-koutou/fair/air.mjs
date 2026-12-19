import * as T from 'three';
import {surface} from './prints.mjs';

function glowMap(falloff){
  const sheet=surface(96),ctx=sheet.getContext('2d');
  const gradient=ctx.createRadialGradient(48,48,0,48,48,48);
  for(const [r,alpha] of falloff)gradient.addColorStop(r,'rgba(255,255,255,'+alpha+')');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);
  return new T.CanvasTexture(sheet);
}

function dust(scene,map) {
  const geometry=new T.BufferGeometry(),count=68;
  const xyz=new T.BufferAttribute(new Float32Array(count*3),3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',xyz);
  const points=new T.Points(geometry,new T.PointsMaterial({
    map,color:0xffd87c,size:.18,blending:T.AdditiveBlending,transparent:true,depthWrite:false,
  }));
  points.frustumCulled=false;
  scene.add(points);
  return (time,x,z,dusk)=>{
    points.visible=dusk>.03;
    if(!points.visible)return;
    points.material.opacity=dusk*.95;
    for(let i=0;i<count;i++){
      const t=time*.44+i*2.4;
      const radius=2+5.5*(.5+.5*Math.sin(i*350.1));
      xyz.setXYZ(i,x+Math.cos(i*143)*radius+Math.sin(t)*.61,
        .23+(1+Math.cos(i*313+time*.56))*.47+.15*Math.sin(t*2),
        z+.39+Math.sin(i*93.4)*radius*.6+.76*Math.cos(t));
    }
    xyz.needsUpdate=true;
  };
}

function swallows(scene) {
  const count=7,geo=new T.BufferGeometry();
  const xyz=new T.BufferAttribute(new Float32Array(count*12*3),3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position',xyz);
  const birds=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x273341,side:T.DoubleSide,fog:true}));
  birds.frustumCulled=false;
  scene.add(birds);
  return (t,x,z,dusk)=>{
    birds.visible=dusk<.74;
    if(!birds.visible)return;
    const along=(t*1.93+5)%47-23.5;
    for(let i=0;i<count;i++){
      const u=i%2===0?1:-1,wing=Math.sin(t*9+i*1.73)*.14;
      const a=x+along-i*.91,b=5.65+i*.16+.3*Math.sin(t+i),c=z-21+i*.74*u;
      for(let k=0;k<2;k++){
        const side=k?1:-1,j=i*12+k*6;
        xyz.setXYZ(j,a+.13,b,c);
        xyz.setXYZ(j+1,a-.17,b,c+side*.03);
        xyz.setXYZ(j+2,a+.01,b+wing*.34+.025,c+side*.18);
        xyz.setXYZ(j+3,a+.048,b-.012,c+side*.085);
        xyz.setXYZ(j+4,a-.12,b+wing,c+side*.32);
        xyz.setXYZ(j+5,a+.01,b+wing*.34+.025,c+side*.18);
      }
    }
    xyz.needsUpdate=true;
  };
}

export function air(scene,actors,lamps) {
  const halo=glowMap([[0,1],[.09,.94],[.25,.46],[.54,.16],[1,0]]);
  const shadow=glowMap([[0,1],[.18,.95],[.57,.53],[1,0]]);
  const ground=new T.MeshBasicMaterial({map:shadow,color:0x361c0d,transparent:true,opacity:.51,depthWrite:false});
  const quad=new T.PlaneGeometry();
  const feet=actors.map(({body,role},i)=>{
    const base=new T.Mesh(quad,ground);
    base.rotation.x=-Math.PI/2;
    base.scale.set(role?.83:i===actors.length-1?.87:1.31,role?.45:.81,1);
    scene.add(base);
    return {body,base};
  });
  const light=new T.SpriteMaterial({map:halo,color:0xff9d44,opacity:.5,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending});
  for(const [x,y,z,r] of lamps){
    const lamp=new T.Sprite(light);
    lamp.position.set(x,y,z+r*.87);
    lamp.scale.setScalar(10.34*r);
    scene.add(lamp);
  }
  const moths=dust(scene,halo),birds=swallows(scene);
  return (time,dusk,where)=>{
    light.opacity=(.095+dusk*.78)*(.96+.04*Math.sin(time*2.5));
    for(const {body,base} of feet){
      base.visible=body.visible;
      if(!base.visible)continue;
      const {x,y,z}=body.position;
      base.position.set(x,y>.2?.356:Math.abs(x)<.74&&z>=5.84&&z<9.95?.038:.008,z);
    }
    const [x,z]=where;
    moths(time,x,z,dusk);
    birds(time,x,z,dusk);
  };
}
