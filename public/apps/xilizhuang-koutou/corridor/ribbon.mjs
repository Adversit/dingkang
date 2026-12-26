import * as T from 'three';

// A continuous narrow inlay. Sampling the centre and edges separately keeps
// the line on the road as the ground rises. The normal depth test lets a roof
// or a tree naturally conceal it when the flying camera dips down.
export function wayfinding(path,groundAt){
  const line=new T.BufferGeometry();
  const steps=Math.ceil(path.length/2.5);
  const vertices=[],tints=[],indices=[];
  const across=[-1.15,-.83,.83,1.15];
  const colors=[0xad4018,0xffba30,0xffef99,0xb54416].map(n=>new T.Color(n));
  for(let i=0;i<=steps;i++){
    const m=i/steps*path.length;
    const p=path.locate(m),a=path.locate(m-3),b=path.locate(m+3);
    const scale=1/Math.hypot(b.x-a.x,b.z-a.z);
    for(let j=0;j<across.length;j++){
      const x=p.x+(b.z-a.z)*across[j]*scale,z=p.z-(b.x-a.x)*across[j]*scale;
      vertices.push(x,groundAt(x,z)+.46,z);
      colors[j].toArray(tints,tints.length);
      if(i&&j){
        const k=vertices.length/3-1;
        indices.push(k-5,k-4,k-1,k-4,k,k-1);
      }
    }
  }
  line.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  line.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  line.setIndex(indices);
  const strip=new T.Mesh(line,new T.MeshBasicMaterial({
    side:T.DoubleSide,vertexColors:true,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
  }));
  strip.name='乡路 · 行进线';
  const marker=new T.Group();
  const outer=new T.Mesh(new T.TorusGeometry(3.2,.58,6,24),new T.MeshBasicMaterial({color:0xfffcec}));
  outer.rotation.x=Math.PI/2;
  const inset=new T.Mesh(new T.CylinderGeometry(2.8,2.8,.51,20),new T.MeshBasicMaterial({color:0xd3391b}));
  const arrow=new T.Mesh(new T.ConeGeometry(1.95,4.6,4),new T.MeshBasicMaterial({color:0x055553}));
  arrow.rotation.x=Math.PI/2;arrow.position.z=6.2;
  marker.add(outer,inset,arrow);
  const group=new T.Group();
  group.add(strip,marker);group.visible=false;
  return {group,follow(progress,game,dusk){
    group.visible=true;
    marker.visible=!game;
    strip.material.color.setScalar(1+dusk*.55);
    if(!game){
      const p=path.locate(progress);
      marker.position.set(p.x,groundAt(p.x,p.z)+1.38,p.z);
      marker.rotation.y=p.heading;
    }
  }};
}
