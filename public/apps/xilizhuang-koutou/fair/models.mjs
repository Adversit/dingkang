import * as T from 'three';
import {asset} from '../files.mjs';
import {GLTFLoader} from '../../yourwar-battle-forge/assets/vendor/GLTFLoader.js';
import {clone} from '../../yourwar-battle-forge/assets/vendor/utils/SkeletonUtils.js';

export const MODELS = [
  'ShibaInu','Donkey','CommonTree_3','BirchTree_2','PineTree_3','Willow_1','Bush_1',
  'cabbage','pumpkin','corn','pear','steamer','Flower_4','Wheat_4','Corn_4',
  'Cart','Crate','MarketStand_2','Bag_Open','Well',
];

export async function loadVillageModels(ids=MODELS) {
  const loader=new GLTFLoader();
  const models=new Map();
  await Promise.all(ids.map(async id=>{
    const {scene,animations}=await loader.loadAsync(asset('fair/models/'+id+'.glb'));
    if(['CommonTree_3','Willow_1','PineTree_3','BirchTree_2','Bush_1'].includes(id)) {
      const foliage = {
        CommonTree_3:['#98aa42','#497f46'],BirchTree_2:['#e4b026','#dc730f'],PineTree_3:['#49774d','#345e49'],
        Willow_1:['#71af43','#679337'],Bush_1:['#789037','#52763b'],
      }[id];
      scene.traverse(obj=>{
        if(!obj.isMesh)return;
        const name=obj.material.name;
        if(!name.includes('Green'))return;
        obj.material=new T.MeshLambertMaterial({color:foliage[name.includes('Dark')?1:0],flatShading:true});
      });
    }
    const bounds=new T.Box3().setFromObject(scene,true);
    const center=bounds.getCenter(new T.Vector3());
    const size=bounds.getSize(new T.Vector3());
    scene.position.sub(new T.Vector3(center.x,bounds.min.y,center.z));
    const mesh=new T.Group();
    mesh.add(scene);
    mesh.updateMatrixWorld();
    const clips=Object.fromEntries(animations.map(c=>[c.name.split('|').at(-1).toLowerCase(),c]));
    models.set(id,{mesh,size,clips});
  }));
  return models;
}

export function actor(scene,models,id,x,z,height,angle=0) {
  const {mesh,size,clips}=models.get(id);
  const body=clone(mesh);
  body.traverse(o=>{
    if (o.isMesh) {
      o.castShadow=true;
      o.receiveShadow=true;
      // The GLB bounding box reflects the rest pose. Animated limbs can extend beyond it.
      o.frustumCulled=false;
    }
  });
  body.scale.setScalar(height/size.y);
  body.position.set(x,0,z);
  body.rotation.y=angle;
  scene.add(body);
  const mixer=new T.AnimationMixer(body);
  let active;
  function play(name) {
    const clip=clips[name];
    if(!clip||active===clip)return;
    if(active)mixer.clipAction(active).fadeOut(.16);
    mixer.clipAction(clip).reset().fadeIn(.16).play();
    active=clip;
  }
  play('idle');
  mixer.update(.32);
  return {body,play,update:dt=>mixer.update(dt)};
}

export function instancer(scene, models) {
  const cube=new T.BoxGeometry(1,1,1);
  const sphere=new T.IcosahedronGeometry(1,1);
  const pebble=new T.IcosahedronGeometry(1,0);
  const log=new T.CylinderGeometry(1,1,1,8);
  const cone=new T.CylinderGeometry(.1,1,1,8);
  const matte=new T.MeshLambertMaterial({flatShading:true});
  const bright=new T.MeshBasicMaterial();
  const batches=new Map(),dummy=new T.Object3D(),tint=new T.Color();
  function add(geo,material,color,matrix,shadows) {
    // Keep distant groves and courtyards out of both the camera and shadow passes.
    const x=Math.floor((matrix.elements[12]+6)/12),z=Math.floor((matrix.elements[14]+4)/12);
    const key=geo.uuid+material.uuid+shadows+':'+x+':'+z;
    let batch=batches.get(key);
    if(!batch) {
      batch={geo,material,shadows,matrices:[],colors:[]};
      batches.set(key,batch);
    }
    batch.matrices.push(matrix.clone());
    batch.colors.push(tint.set(color).clone());
  }
  function place(x,y,z,w,h,d,rx=0,ry=0,rz=0){
    dummy.position.set(x,y,z);
    dummy.rotation.set(rx,ry,rz,'YXZ');
    dummy.scale.set(w,h,d);
    dummy.updateMatrix();
    return dummy.matrix;
  }
  function shape(geo,material=matte,shadows=true) {
    return (color,...values)=>add(geo,material,color,place(...values),shadows);
  }
  function beam(color,start,end,radius) {
    const a=new T.Vector3(...start),b=new T.Vector3(...end);
    const dir=b.clone().sub(a);
    dummy.position.lerpVectors(a,b,.5);
    dummy.scale.set(radius,dir.length(),radius);
    dummy.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());
    dummy.updateMatrix();
    add(log,matte,color,dummy.matrix,true);
  }
  function prop(id,x,y,z,height,rotation=0,color=0xffffff) {
    const {mesh,size}=models.get(id);
    const s=height/size.y, transform=place(x,y,z,s,s,s,0,rotation);
    mesh.traverse(node=>{
      if(node.isMesh)add(node.geometry,node.material,color,new T.Matrix4().multiplyMatrices(transform,node.matrixWorld),height>.22);
    });
  }
  function finish() {
    for(const {geo,material,shadows,matrices,colors} of batches.values()){
      const m=new T.InstancedMesh(geo,material,matrices.length);
      m.castShadow=shadows;
      m.receiveShadow=material!==bright;
      for(let i=0;i<matrices.length;i++) {
        m.setMatrixAt(i,matrices[i]);
        m.setColorAt(i,colors[i]);
      }
      m.computeBoundingSphere();
      scene.add(m);
    }
    batches.clear();
  }
  return {
    box:shape(cube), stone:shape(pebble), blob:shape(sphere), post:shape(log), cone:shape(cone),
    glow:shape(sphere,bright,false), window:shape(cube,bright,false), ground:shape(cube,matte,false),
    beam,prop,finish,
  };
}
