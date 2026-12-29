import * as T from 'three';

export const TAU=Math.PI*2;
export const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
export const smooth=x=>clamp(x)**2*(3-2*clamp(x));
export const turn=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
export const ease=(rate,dt)=>1-Math.exp(-rate*dt);
export function random(seed){
  return ()=>{
    seed=Math.imul(seed,1664525)+1013904223|0;
    return (seed>>>0)/4294967296;
  };
}

function softBox(){
  const geo=new T.BoxGeometry(1,1,1,4,4,4);
  const positions=geo.getAttribute('position'),normals=geo.getAttribute('normal');
  const v=new T.Vector3(),corner=new T.Vector3();
  for(let i=0;i<positions.count;i++){
    v.fromBufferAttribute(positions,i);
    corner.copy(v).clampScalar(-.35,.35);
    v.sub(corner).normalize();
    normals.setXYZ(i,v.x,v.y,v.z);
    v.multiplyScalar(.15).add(corner);
    positions.setXYZ(i,v.x,v.y,v.z);
  }
  return geo;
}

function forms(){
  const pieces={
    box:new T.BoxGeometry(1,1,1),
    cushion:softBox(),
    sphere:new T.SphereGeometry(.5,12,8),
    face:new T.SphereGeometry(.5,24,16),
    pip:new T.SphereGeometry(.5,7,5),
    stone:new T.IcosahedronGeometry(.5,0),
    cloud:new T.IcosahedronGeometry(.5,1),
    rod:new T.CylinderGeometry(.5,.5,1,8),
    band:new T.CylinderGeometry(.473,.5,1,28),
    jar:new T.CylinderGeometry(.5,.36,1,12),
    skirt:new T.CylinderGeometry(.35,.5,1,12),
    point:new T.CylinderGeometry(.018,.5,1,8),
    ring:new T.TorusGeometry(.42,.075,5,16),
  };
  for(const geo of Object.values(pieces)){
    const v=geo.attributes.position;
    const tints=[];
    for(let i=0;i<v.count;i++){
      const factor=.88+.12*v.getY(i)*2;
      tints.push(factor,factor,factor);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  }
  return pieces;
}

const up=new T.Vector3(0,1,0);
const color=new T.Color(),local=new T.Object3D();
const a=new T.Vector3(),b=new T.Vector3();
function palette(){
  const library=forms();
  const clay=new T.MeshLambertMaterial({vertexColors:true});
  return {library,clay};
}

// Assemble small movable parts into one draw call per joint. Write the final
// transformed vertices once; the joints themselves animate in their local frames.
function join(parts,material){
  const positions=[],normals=[],colors=[],indices=[];
  const normalMatrix=new T.Matrix3(),v=new T.Vector3();
  for(const {geo,matrix,tint} of parts){
    const {position,normal,color:t}=geo.attributes,start=positions.length/3;
    normalMatrix.getNormalMatrix(matrix);
    for(let i=0;i<position.count;i++){
      v.fromBufferAttribute(position,i).applyMatrix4(matrix);
      positions.push(v.x,v.y,v.z);
      v.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix);
      normals.push(v.x,v.y,v.z);
      const shade=t.getX(i);
      colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
    }
    if(geo.index){
      for(const i of geo.index.array)indices.push(start+i);
    }else for(let i=0;i<position.count;i++)indices.push(start+i);
  }
  const geo=new T.BufferGeometry();
  for(const [key,values] of [['position',positions],['normal',normals],['color',colors]]){
    geo.setAttribute(key,new T.Float32BufferAttribute(values,3));
  }
  geo.setIndex(indices);
  const mesh=new T.Mesh(geo,material);
  mesh.receiveShadow=true;
  return mesh;
}

export function workshop(scene){
  const {library,clay}=palette();
  const warm=new T.MeshBasicMaterial({vertexColors:true});
  const matte=clay.clone();
  // Keep the actor readable through a close wall, an arch or a tree canopy.
  // Only static scenery is cut. The floor, characters and distant objects stay intact.
  const cut=new T.Vector4();
  function cutaway(shader){
    shader.uniforms.aperture={value:cut};
    shader.fragmentShader='uniform vec4 aperture;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      #include <clipping_planes_fragment>
      float depth=1./gl_FragCoord.w;
      if(depth<aperture.w){
        vec2 p=(gl_FragCoord.xy-aperture.xy)*aperture.z;
        float radius=length(p*vec2(1.3,1.0));
        float fade=.16+.34*pow(1.-depth/aperture.w,.55)+.45*smoothstep(.0,.37,p.y);
        float grain=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.005837))));
        if(radius<fade+.055*grain)discard;
      }`);
  }
  matte.onBeforeCompile=warm.onBeforeCompile=cutaway;
  const batches=new Map();
  let current=null,origin=new T.Matrix4(),unlit=false;
  function add(id,ink){
    local.updateMatrix();
    const matrix=local.matrix.clone().premultiply(origin);
    const geo=library[id],tint=color.set(ink).clone();
    if(current){
      current.push({geo,matrix,tint});
      return;
    }
    const key=id+'/'+Number(unlit);
    let group=batches.get(key);
    if(!group){
      group={geometry:geo,material:unlit?warm:matte,items:[]};
      batches.set(key,group);
    }
    const pos=new T.Vector3().setFromMatrixPosition(matrix);
    const span=new T.Vector3().setFromMatrixScale(matrix);
    const radius=span.length()*.56;
    const range=[span.x,span.y,span.z].sort((u,v)=>u-v)[1];
    // Remove sub-pixel details before full roofs and tree crowns.
    const far=radius>1.98?54:radius>.46?37:range<.095?20:range<.19?22:range<.38?27:range<.91?35:48;
    group.items.push({matrix,tint,pos,radius,limit:(far+radius)**2});
  }
  function shape(id,ink,x,y,z,w,h=w,d=w,rx=0,ry=0,rz=0){
    local.position.set(x,y,z);
    local.rotation.set(rx,ry,rz,'YXZ');
    local.scale.set(w,h,d);
    add(id,ink);
  }
  function beam(ink,from,to,width,depth=width,id='rod'){
    a.set(...from);b.set(...to);
    local.position.lerpVectors(a,b,.5);
    local.scale.set(width,b.distanceTo(a),depth);
    local.quaternion.setFromUnitVectors(up,b.sub(a).normalize());
    add(id,ink);
  }
  function at(x,y,z,yaw,draw,scale=1){
    const previous=origin;
    origin=new T.Matrix4().makeRotationY(yaw).scale(a.setScalar(scale)).setPosition(x,y,z).premultiply(previous);
    draw();origin=previous;
  }
  function joint(parent,x,y,z,draw){
    current=[];
    draw();
    const mesh=join(current,clay);
    mesh.position.set(x,y,z);
    current=null;
    parent.add(mesh);
    return mesh;
  }
  function glow(draw){
    unlit=true;draw();unlit=false;
  }
  const eye=new T.Vector3(Infinity,0,0),frustum=new T.Frustum(),lastLook=new T.Vector3();
  const here=new T.Vector3(),direction=new T.Vector3(),matrix=new T.Matrix4();
  function finish(){
    for(const group of batches.values()){
      const {geometry,material,items}=group;
      const mesh=group.mesh=new T.InstancedMesh(geometry,material,items.length);
      mesh.setColorAt(0,items[0].tint);
      mesh.instanceColor.setUsage(T.DynamicDrawUsage);
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.receiveShadow=mesh.castShadow=material===matte;
      mesh.frustumCulled=false;
      scene.add(mesh);
    }
  }
  function focus(camera,target,surface,shadow){
    camera.updateMatrixWorld();
    if(target){
      const depth=-here.copy(target).applyMatrix4(camera.matrixWorldInverse).z;
      here.applyMatrix4(camera.projectionMatrix);
      cut.set(surface.width*(here.x+1)/2,surface.height*(here.y+1)/2,1/surface.height,depth-.31);
    }else cut.w=0;
    camera.getWorldDirection(direction);
    if(!shadow&&eye.distanceToSquared(camera.position)<.75&&lastLook.dot(direction)>.995)return;
    eye.copy(camera.position);
    lastLook.copy(direction);
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const {mesh,items} of batches.values()){
      let count=0;
      for(const item of items){
        const {pos,radius}=item,distance=eye.distanceToSquared(pos);
        if(distance>item.limit)continue;
        if(!(shadow&&distance<395)){
          const pad=-radius-1.19-.121*Math.sqrt(distance);
          if(frustum.planes.some(p=>p.distanceToPoint(pos)<pad))continue;
        }
        mesh.setMatrixAt(count,item.matrix);
        mesh.setColorAt(count,item.tint);
        count++;
      }
      mesh.count=count;
      mesh.instanceColor.needsUpdate=true;
      mesh.instanceMatrix.needsUpdate=true;
    }
    if(shadow)eye.x=Infinity;
  }
  function place(node){
    node.material.onBeforeCompile=cutaway;
    node.applyMatrix4(origin);
    scene.add(node);
    return node;
  }
  return {shape,beam,at,joint,glow,finish,place,focus};
}

export function disposeScene(scene){
  const all=new Set();
  scene.traverse(mesh=>{
    if(mesh.isInstancedMesh)all.add(mesh);
    if(mesh.geometry)all.add(mesh.geometry);
    if(mesh.shadow)all.add(mesh.shadow);
    if(mesh.skeleton)all.add(mesh.skeleton);
    if(mesh.material)for(const mat of [mesh.material].flat()){
      all.add(mat);
      for(const v of Object.values(mat))if(v?.isTexture)all.add(v);
    }
  });
  if(scene.background?.isTexture)all.add(scene.background);
  for(const item of all)item.dispose();
  scene.clear();
}
