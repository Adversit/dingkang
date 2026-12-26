// The three travelling ornaments use stitched cloth, lacquer and small gilt fittings.
export const tau=2*Math.PI;

export function print(T,paint) {
  const tile=document.createElement('canvas');
  tile.width=tile.height=512;
  const c=tile.getContext('2d');
  paint(c);
  const map=new T.CanvasTexture(tile);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

export function flower(c,x,y,r,color,center) {
  c.save();
  c.translate(x,y);
  c.fillStyle=color;
  for(let i=0;i<6;i++){
    c.rotate(tau/6);
    c.beginPath();
    c.ellipse(0,-.62*r,.25*r,.38*r,0,0,tau);
    c.fill();
  }
  c.fillStyle=center;
  c.beginPath();c.arc(0,0,r*.21,0,tau);c.fill();
  c.restore();
}

export function cloth(T,columns,rows,point) {
  const positions=[],uv=[],triangles=[];
  for(let i=0;i<=rows;i++)for(let j=0;j<=columns;j++){
    const u=j/columns,v=i/rows;
    positions.push(...point(u,v));
    uv.push(u,1-v);
    if(i&&j){
      const a=i*(columns+1)+j,b=a-columns-1;
      triangles.push(b-1,b,a,b-1,a,a-1);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(triangles);
  g.computeVertexNormals();
  return g;
}

export function craft(T) {
  const finish=(color,shine=27,options={})=>new T.MeshPhongMaterial({color,shininess:shine,...options});
  const gold=finish(0xf2b54d,39,{specular:0xffe7b1,emissive:0x442000});
  const pearl=finish(0xffedca,32);
  const lacquer=finish(0x102331,62,{specular:0x3e6186});
  const scarlet=finish(0xbb2927,35,{emissive:0x220502});
  const add=(parent,geometry,material,p=[0,0,0])=>{
    const item=new T.Mesh(geometry,material);
    item.position.set(...p);
    parent.add(item);
    return item;
  };
  let round;
  function drop(parent,material,p,size,angle=0){
    round??=new T.SphereGeometry(1,18,12);
    const piece=add(parent,round,material,p);
    piece.scale.set(...size);
    piece.rotation.z=angle;
    return piece;
  }
  function beads(parent,material,specimens) {
    const pieces=new T.InstancedMesh(new T.SphereGeometry(1,9,6),material,specimens.length);
    const matrix=new T.Object3D();
    specimens.forEach(([p,size,angle=0,tilt=0],i)=>{
      matrix.position.set(...p);
      matrix.scale.set(...size);
      matrix.rotation.set(tilt,0,angle);
      matrix.updateMatrix();
      pieces.setMatrixAt(i,matrix.matrix);
    });
    parent.add(pieces);
    return pieces;
  }
  function cord(parent,material,points,radius,steps=14){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
    return add(parent,new T.TubeGeometry(path,steps,radius,6,false),material);
  }
  function pairOfEyes(parent,x,y,z,r){
    const rims=[],pupils=[],glints=[];
    for(const s of [-1,1]){
      rims.push([[x,y,s*z],[r*1.23,r*1.23,r*.54]]);
      pupils.push([[x,y,s*(z+.28*r)],[r,r,.8*r]]);
      glints.push([[x-.3*r,y+.32*r,s*(z+r)],[.31*r,.31*r,.23*r]]);
    }
    beads(parent,gold,rims);
    beads(parent,lacquer,pupils);
    beads(parent,pearl,glints);
  }
  return {finish,gold,pearl,lacquer,scarlet,add,drop,beads,cord,pairOfEyes};
}
