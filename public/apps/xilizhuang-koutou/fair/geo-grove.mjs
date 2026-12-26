import * as T from 'three';

// Work in 5 m cells and exclude mapped roads, reservoir and roof footprints.
// The tree crowns illustrate the satellite classes, never individual surveyed trees.
function openings(world,buildings){
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=2400;
  const c=sheet.getContext('2d');
  c.setTransform(.2,0,0,.2,780,1680);
  function boundary(points){
    c.moveTo(...points[0]);
    for(const p of points)c.lineTo(...p);
    c.closePath();
  }
  c.beginPath();
  for(const r of world.data.reservoir.rings)boundary(r);
  c.fill('evenodd');
  c.strokeStyle='#111';
  c.lineWidth=10;
  c.beginPath();
  for(const f of buildings)boundary(f.points);
  c.fill('evenodd');c.stroke();
  c.lineCap='round';c.lineWidth=18;
  c.beginPath();
  for(const {a,b} of world.edges){
    c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
  }
  c.stroke();
  const mask=c.getImageData(0,0,2400,2400).data;
  return (x,z)=>!mask[(Math.floor(780+x/5)+Math.floor(1680+z/5)*2400)*4+3];
}

const foliage=[0x597d48,0x87a540,0x68782d,0x4d8058,0x456b41,0x9b9e43,0x547347,0x59764d,0xdb8623,0xdbaa35,0xbd6625];
const treePaint=foliage.map(c=>new T.Color(c));

function crownMesh() {
  const g=new T.IcosahedronGeometry(1,0);
  const p=g.getAttribute('position'),colors=[];
  for(let i=0;i<p.count;i++) {
    const y=p.getY(i);
    const light=.64+Math.max(0,y+.23)*.31;
    colors.push(light,light,light*.97);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return g;
}

export function orchard(world,buildings,groundAt,cover,exclude,crop,tile) {
  const group=new T.Group();
  group.name='Autumn grove';
  const open=openings(world,buildings);
  let seed=4213;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const patches=new Map();
  const trunk=new T.CylinderGeometry(.18,.3,1,4,1,true);
  const leaves=crownMesh();
  const bark=new T.MeshLambertMaterial({color:0x765038});
  const pigment=new T.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const transform=new T.Object3D();
  const total=cover.length;
  for(let i=0;i<total;i++){
    const tag=cover[i];
    if(tag!==10&&tag!==50&&tag!==30)continue;
    const x=(i%1200)*10-3900+Math.floor(random()*10),z=Math.floor(i/1200)*10-8400+Math.floor(random()*10);
    if(x<-1600||x>5730||z<-5840||z>1510)continue;
    const chance=tag===10?.63:tag===50?.115:.0083;
    if(random()>chance||!open(x,z)||exclude?.(x,z))continue;
    const height=tag===10?5.33+8.25*random():3.77+6.02*random();
    const key=Math.floor(x/712)+100*Math.floor(z/712);
    if(!patches.has(key))patches.set(key,[]);
    const gold=tag!==10 && random()<.32;
    const tint=gold?8+Math.floor(3*random()):Math.floor(8*random());
    // Crop after the random draws so the field positions stay identical to the full atlas.
    if(!crop || crop(x,z))patches.get(key).push({x,y:groundAt(x,z),z,height,tint});
  }
  // Keep the original random sequence even when flight mode splits a patch.
  const shape=()=>[random(),random(),random(),random()];
  let batches=patches;
  if(tile){
    batches=new Map();
    for(const patch of patches.values())for(const tree of patch){
      tree.shape=shape();
      const key=Math.floor(tree.x/tile)+100*Math.floor(tree.z/tile);
      if(!batches.has(key))batches.set(key,[]);
      batches.get(key).push(tree);
    }
  }
  let totalTrees=0;
  for(const batch of batches.values()) {
    if(!batch.length)continue;
    totalTrees+=batch.length;
    const branches=new T.InstancedMesh(trunk,bark,batch.length);
    const tops=new T.InstancedMesh(leaves,pigment,batch.length);
    for(let j=0;j<batch.length;j++){
      const {x,y,z,height:h,tint}=batch[j];
      transform.position.set(x,y+h*.279-.21,z);
      transform.scale.set(.75+h*.08,h*.578+.48,.75+h*.08);
      transform.updateMatrix();
      branches.setMatrixAt(j,transform.matrix);
      const [width,lean,yaw,tilt]=batch[j].shape??shape();
      const r=h*(.209+width*.187);
      transform.position.set(x,y+h*.676,z);
      transform.scale.set(r,h*.421,r*.92);
      transform.rotation.set(lean*.33,yaw*6.28,tilt*.34-.17);
      transform.updateMatrix();
      tops.setMatrixAt(j,transform.matrix);
      tops.setColorAt(j,treePaint[tint]);
      transform.rotation.set(0,0,0);
    }
    branches.castShadow=tops.castShadow=true;
    branches.receiveShadow=tops.receiveShadow=true;
    group.add(branches,tops);
  }
  group.userData.count=totalTrees;
  return group;
}
