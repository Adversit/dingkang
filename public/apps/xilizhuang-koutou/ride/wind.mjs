import * as T from 'three';
import {token} from './goods.mjs';
import {clay} from './model.mjs';

export function markers(scene,path,groundAt) {
  const labels=[0,1,2].map(id=>{
    const image=new T.CanvasTexture(token(id));
    image.colorSpace=T.SRGBColorSpace;
    const mat=new T.MeshBasicMaterial({map:image,alphaTest:.51});
    const medallion=new T.Group();
    const coin=new T.Mesh(new T.PlaneGeometry(1,1),mat);
    const bezel=new T.Mesh(new T.TorusGeometry(.496,.037,8,36),
      new T.MeshStandardMaterial({color:0xffb636,roughness:.4,metalness:.22}));
    medallion.add(coin,bezel);
    const loop=new T.Mesh(new T.RingGeometry(.452,.528,32),new T.MeshBasicMaterial({
      color:0xffce4d,side:T.DoubleSide,
    }));
    loop.rotation.x=-Math.PI/2;
    scene.add(medallion,loop);
    return {medallion,loop};
  });
  return (camera,m,time,pair,stop,side,lane)=>{
    for (const {medallion,loop} of labels)medallion.visible=loop.visible=false;
    if(!pair||stop===undefined)return;
    const {x,z,heading}=path.locate(stop);
    const distance=stop-m;
    const r=Math.min(1,distance/2);
    for(let i=0;i<2;i++){
      const sign=i?1:-1;
      if(side&&sign!==side)continue;
      const {medallion,loop}=labels[pair[i]];
      loop.visible=medallion.visible=true;
      const shift=lane+sign*1.27;
      const px=x-Math.cos(heading)*shift,pz=z+Math.sin(heading)*shift;
      const ground=groundAt(px,pz);
      const size=Math.min(1.68,1.03+distance*.023)*r;
      loop.position.set(px,ground+.2,pz);
      loop.scale.setScalar((1.40+.09*Math.sin(time*3.3))*r);
      medallion.position.set(px,ground+1.44+.123*Math.sin(time*2.84+i),pz);
      medallion.quaternion.copy(camera.quaternion);
      medallion.rotateY(.165*Math.sin(time*2.1+i));
      medallion.scale.setScalar(size);
    }
  };
}

export function autumnWind(scene) {
  // Local leaves wrap around a fixed world grid. Camera motion, not a screen
  // overlay, supplies the parallax. The path seed also fixes each bird's phase.
  const paint=new T.MeshLambertMaterial({side:T.DoubleSide});
  const geometry=new T.OctahedronGeometry(1,0).scale(.034,.009,.093);
  const leaves=new T.InstancedMesh(geometry,paint,117);
  leaves.frustumCulled=false;
  const dummy=new T.Object3D(), gold=new T.Color();
  const palette=[0xea7522,0xffbd19,0xeacc41,0xbe411f,0xf1ac17];
  for(let i=0;i<leaves.count;i++)leaves.setColorAt(i,gold.set(palette[i%5]));
  const birds=new T.Group(),feathers=new T.MeshLambertMaterial({vertexColors:true});
  for(let i=0;i<9;i++) {
    const s=i%2?1:-1;
    const body=clay();
    body.egg(0x2b3336,0,0,0,.084,.075,.283,6);
    body.tube(0x232e33,[0,0,-.1],[.156,.05,-.487],.063,.004,4);
    body.tube(0x232e33,[0,0,-.1],[-.156,.05,-.487],.063,.004,4);
    const bird=body.mesh('飞燕',feathers);
    bird.position.set(s*i,Math.sin(4*i),-i*1.53);
    for(const f of [-1,1]){
      const wingShape=clay();
      wingShape.tube(0x192229,[0,0,.052],[.49*f,.14,-.072],.099,.051,4);
      wingShape.tube(0x192229,[.49*f,.14,-.072],[.83*f,.02,-.451],.063,.009,4);
      bird.add(wingShape.mesh('翼',feathers));
    }
    birds.add(bird);
  }
  scene.add(leaves,birds);
  const wrap=(v,span)=>v-Math.floor(v/span+.5)*span;
  return (x,y,z,time,view,quiet)=>{
    leaves.visible=!quiet;
    if(!quiet)for(let i=0;i<leaves.count;i++) {
      const dx=wrap(31.361*i+time*1.67-x+Math.sin(i+time),29);
      const dz=wrap(13.125*i+time*.55-z+Math.cos(time+i*2),29);
      const high=wrap(i*8.976-time*.923+.267*Math.sin(i+time*2),9);
      dummy.position.set(x+dx,y+high+4.52,z+dz);
      dummy.rotation.set(time*4+i,i+time*2.1,time*.85);
      dummy.updateMatrix();leaves.setMatrixAt(i,dummy.matrix);
    }
    leaves.instanceMatrix.needsUpdate=true;
    const flight=wrap(time*4,98);
    birds.position.set(x+Math.sin(view)*45+Math.cos(view)*flight,y+12+Math.sin(time*.8)*2,
      z+Math.cos(view)*45-Math.sin(view)*flight);
    birds.rotation.y=view+Math.PI/2;
    birds.visible=flight> -44 && flight<44;
    for(let i=0;i<birds.children.length;i++) {
      const bird=birds.children[i];
      const tilt=.38*Math.sin(time*8+i*1.75);
      bird.children[0].rotation.z=-tilt;
      bird.children[1].rotation.z=tilt;
    }
  };
}
