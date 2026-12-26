import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Clip} from './project';
import {coverPrint, frontPrint, stock, surface} from './gift-art';
import {carton, lidPose, scaleInMetres} from './gift-motion';

const position=(pose:ReturnType<typeof lidPose>)=>new T.Vector3(pose.x,pose.y,pose.z);
const orientation=(pose:ReturnType<typeof lidPose>)=>
  new T.Quaternion().setFromEuler(new T.Euler(pose.pitch,pose.yaw,0,'YXZ'));

function animation(name:string) {
  const times:number[]=[],path:number[]=[],rotations:number[]=[];
  for(let i=0;i<=240;i++) {
    if(i>0&&i<57||i>150&&i<240)continue;
    const pose=lidPose(i/30);
    times.push(i/30);
    path.push(...position(pose).toArray());
    rotations.push(...orientation(pose).toArray());
  }
  return new T.AnimationClip('Unwrap',8,[
    new T.VectorKeyframeTrack(name+'.position',times,path),
    new T.QuaternionKeyframeTrack(name+'.quaternion',times,rotations),
  ]);
}

function material(color:string,roughness=.72,metalness=0) {
  return new T.MeshStandardMaterial({color,roughness,metalness});
}
function decal(parent:T.Group,name:string,w:number,h:number,canvas:HTMLCanvasElement) {
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  // Use glTF's upper-left image origin in preview and in both embedded PNGs.
  map.flipY=false;
  const plane=new T.PlaneGeometry(w,h);
  const uv=plane.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setY(i,1-uv.getY(i));
  return mesh(parent,name,plane,new T.MeshStandardMaterial({map,roughness:.59}));
}
function mesh(parent:T.Group,name:string,geometry:T.BufferGeometry,finish:T.MeshStandardMaterial) {
  const part=new T.Mesh(geometry,finish);
  part.name=name;
  parent.add(part);
  return part;
}

// Join static details by material, independent of the lid's moving parts.
function join(parent:T.Group,name:string,parts:T.BufferGeometry[],finish:T.MeshStandardMaterial) {
  const geometry=mergeGeometries(parts);
  for(const g of parts)g.dispose();
  return mesh(parent,name,geometry,finish);
}
function box(x:number,y:number,z:number,w:number,h:number,d:number,r=.008) {
  return new RoundedBoxGeometry(w,h,d,1,r).translate(x,y,z);
}
function frame(w:number,d:number,y:number,height:number,wall:number) {
  return [
    ...[-1,1].map(sign=>box(0,y,(d-wall)/2*sign,w,height,wall,wall*.24)),
    ...[-1,1].map(sign=>box((w-wall)/2*sign,y,0,wall,height,d-2*wall,wall*.24)),
  ];
}

// Corrugated cups hold individual fruit. The wrinkles run along the long axis.
function fruit(n:number) {
  const g=new T.SphereGeometry(1,36,20);
  const p=g.getAttribute('position');
  const color=new T.BufferAttribute(new Float32Array(p.count*3),3);
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const a=Math.atan2(z,x);
    const furrows=.048*Math.sin(a*13+3.1*y+n)+.027*Math.cos(a*9-y*5-n)+.016*Math.sin(y*28+n);
    const r=(1+furrows+.03*Math.cos(y*8)+y*.057)*(1+.113*y*y);
    p.setXYZ(i,x*r*(.125+.008*Math.sin(n)),y*.238*(1-.061*y**10),z*r*.135);
    const speck=.75+.14*Math.cos(n*34+x*138+y*71)+.1*Math.sin(y*39+n);
    const value=Math.max(.12,(speck+2*furrows)*(1-.47*y**8)*(.85-.29*z));
    color.setXYZ(i,value,value*.76,value*.55);
  }
  g.setAttribute('color',color);
  g.computeVertexNormals();
  // At the duplicated UV poles some vertices have no adjacent triangle.
  const normals=g.getAttribute('normal');
  for(let i=0;i<=36;i++) {
    normals.setXYZ(i,0,1,0);
    normals.setXYZ(p.count-i-1,0,-1,0);
  }
  return g;
}

function sweets(tray:T.Group,gold:T.MeshStandardMaterial) {
  const folds:T.BufferGeometry[]=[],centers:T.BufferGeometry[]=[],stalks:T.BufferGeometry[]=[];
  const plums:T.BufferGeometry[][]=[[],[],[]];
  for(let n=0;n<16;n++) {
    const x=(n%4-1.5)*.504, z=(Math.floor(n/4)-1.5)*.504;
    const edge=new T.CylinderGeometry(.221,.166,.148,64,1,true);
    const p=edge.getAttribute('position');
    for(let j=0;j<p.count;j++){
      const r=j%65%2?1.04:.96;
      p.setX(j,p.getX(j)*r);p.setZ(j,p.getZ(j)*r*1.03);
    }
    edge.computeVertexNormals();
    folds.push(edge.translate(x,.19,z));
    centers.push(new T.CircleGeometry(.179,36).rotateX(-Math.PI/2).translate(x,.122,z));
    const angle=(n%3===1?-1:1)*(1.22+.46*Math.cos(n*8.7))+.11;
    const pitch=1.57+.23*Math.sin(n*2.41);
    const item=fruit(n).rotateX(pitch).rotateY(angle);
    plums[(n*11+Math.floor(n/4))%3].push(item.translate(x,.298,z));
    const stem=new T.SphereGeometry(.022,10,5);
    stem.scale(.86,.53,.86).translate(0,.221,0).rotateX(pitch).rotateY(angle);
    stalks.push(stem.translate(x,.298,z));
  }
  const cups=material('#c08447',.65,.18);
  cups.side=T.DoubleSide;
  join(tray,'Pleated_paper_cups',folds,cups);
  join(tray,'Paper_shade',centers,material('#491a0e'));
  join(tray,'Stems',stalks,material('#67270d'));
  plums.forEach((list,i)=>{
    const skin=material(['#9b211c','#81141a','#ae361c'][i],.33,.03);
    skin.vertexColors=true;
    join(tray,'Jujubes_'+i,list,skin);
  });
  const dividers:T.BufferGeometry[]=[];
  for(let i=-1;i<=1;i++) {
    dividers.push(box(i*.504,.224,0,.018,.253,2.02,.004));
    dividers.push(box(0,.223,i*.504,2.02,.25,.018,.004));
  }
  join(tray,'Gilded_dividers',dividers,gold);
}

export function makePackage(image?:HTMLImageElement) {
  const product=new T.Group();
  product.name='Shanli';
  const tray=new T.Group(),lid=new T.Group();
  tray.name='Tray';lid.name='Lid';
  product.add(tray,lid);
  const {width:w,height:h,lid:l,wall,top,skirt}=carton;
  const paper=material('#962824',.78),gold=material('#f6c46a',.35,.52);
  const mat=material('#79351b',.84);
  join(tray,'Case',[box(0,.047,0,w,.094,w,.013),...frame(w,w,(h+.08)/2,h-.08,.067)],paper);
  join(tray,'Trim',[...frame(w+.004,w+.004,.078,.018,.009),...frame(w-.003,w-.003,h-.009,.021,.063)],gold);
  mesh(tray,'Insert',box(0,.106,0,2.026,.028,2.026),mat);
  sweets(tray,gold);
  join(lid,'Box_lid',[
    box(0,0,0,l,top,l,.011),
    ...frame(l,l,-(skirt+top/2)/2,skirt-top/2,wall),
  ],paper);
  join(lid,'Foil',[
    ...frame(l+.004,l+.004,-skirt+.023,.013,.006),
    ...frame(l-.057,l-.057,.022,.004,.008),
  ],gold);

  const panel=surface(1024,1024),label=surface(1024,128);
  const face=decal(lid,'Cover_art',2.151,2.151,panel.canvas);
  face.rotation.x=-Math.PI/2;face.position.y=top/2+.0015;
  const tag=decal(tray,'Nameplate',1.234,.155,label.canvas);
  tag.position.set(0,.205,w/2+.0015);
  let design='';
  function finish(clip:Clip) {
    const next=JSON.stringify([clip.accent,clip.seed,clip.title]);
    if(design===next)return;
    const colors=stock(clip);
    paper.color.set(colors.paper);
    gold.color.set(colors.gold);
    coverPrint(panel,clip,image);
    frontPrint(label,clip);
    face.material.map!.needsUpdate=true;
    tag.material.map!.needsUpdate=true;
    design=next;
  }
  function placeLid(state:ReturnType<typeof lidPose>) {
    lid.position.copy(position(state));
    lid.quaternion.copy(orientation(state));
  }
  function dispose(){
    const materials=new Set<T.MeshStandardMaterial>();
    product.traverse(node=>{
      if(node instanceof T.Mesh) {
        node.geometry.dispose();
        materials.add(node.material);
      }
    });
    for(const m of materials) {m.map?.dispose();m.dispose();}
  }
  function pose(t:number) {placeLid(lidPose(t));}
  return {product,tray,finish,pose,placeLid,dispose};
}

export async function modelFile(clip:Clip, image:HTMLImageElement|undefined, signal:AbortSignal, report:(ratio:number)=>void) {
  const {GLTFExporter}=await import('three/addons/exporters/GLTFExporter.js');
  signal.throwIfAborted();
  report(.2);
  const model=makePackage(image);
  try {
    model.finish(clip);model.pose(0);
    model.product.scale.setScalar(scaleInMetres);
    report(.52);
    const file=await new GLTFExporter().parseAsync(model.product,{
      binary:true, animations:[animation('Lid')],maxTextureSize:1024,
    });
    signal.throwIfAborted();
    if(!(file instanceof ArrayBuffer))throw Error('未能生成三维文件，请重试。');
    report(1);
    return new Blob([file],{type:'model/gltf-binary'});
  } finally {
    model.dispose();
  }
}
