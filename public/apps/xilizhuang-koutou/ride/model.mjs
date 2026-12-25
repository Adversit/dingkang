import * as T from 'three';

// Bake rigid, coloured pieces together. Articulated parts keep their own pivots.
const up = new T.Vector3(0,1,0);
const axis = new T.Vector3();
export function link(mesh, a, b) {
  axis.subVectors(b,a);
  mesh.scale.y = axis.length();
  mesh.position.lerpVectors(a,b,.5);
  mesh.quaternion.setFromUnitVectors(up,axis.normalize());
}
export function clay() {
  const vertices=[], normals=[], colors=[], indices=[];
  function put(geometry, tone, x,y,z) {
    geometry.translate(x,y,z);
    const {position,normal} = geometry.attributes;
    const off=vertices.length/3;
    const color=new T.Color(tone);
    for(let i=0;i<position.count;i++){
      colors.push(color.r,color.g,color.b);
      vertices.push(position.getX(i),position.getY(i),position.getZ(i));
      normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
    }
    if(geometry.index) for(const i of geometry.index.array)indices.push(off+i);
    else for(let i=0;i<position.count;i++)indices.push(off+i);
    geometry.dispose();
  }
  function tube(tone,start,end,r,r2=r,sides=8) {
    const a=new T.Vector3(...start), b=new T.Vector3(...end);
    const d=b.clone().sub(a);
    const shell=new T.CylinderGeometry(r2,r,d.length(),sides);
    const c=a.lerp(b,.5);
    shell.applyQuaternion(new T.Quaternion().setFromUnitVectors(up,d.normalize()));
    put(shell,tone,c.x,c.y,c.z);
  }
  function box(tone,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    const piece=new T.BoxGeometry(w,h,d);
    piece.rotateX(rx);piece.rotateY(ry);piece.rotateZ(rz);
    put(piece,tone,x,y,z);
  }
  function egg(tone,x,y,z,w,h,d,detail=10) {
    put(new T.SphereGeometry(1,detail,Math.max(5,Math.ceil(detail*.75))).scale(w,h,d),tone,x,y,z);
  }
  function geometry(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(indices);
    return g;
  }
  function mesh(name,material) {
    const m=new T.Mesh(geometry(),material);
    m.castShadow=m.receiveShadow=true;
    m.name=name;
    return m;
  }
  return {tube,box,egg,put,geometry,mesh};
}
