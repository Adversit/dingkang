// A walkable story set, in metres. Surveyed roads remain in world.mjs and fair/geo.mjs.
export const spawn={x:0,z:12.5};
export const bounds={left:-25,right:25,near:19,far:-75};
export const river={x:3.5,z:-41.5,width:3.8,depth:8};
export const waterLevel=-.52;
export const goals=[
  {id:'dyer', x:-1.1,z:-1, name:'兰姨',heading:-.236,task:'去染坊找兰姨',action:'和兰姨说话',range:2.65},
  {id:'tree', x:-10,z:-21.98, name:'枣树',heading:-.256,task:'找枣树下的小驴',action:'摇下红枣',range:3.05},
  {id:'planks', x:3.5,z:-34.8, name:'枣木桥',heading:0,task:'把小驴带过河',action:'敲响枣木板',range:2.75},
  {id:'stage', x:0,z:-63.72, name:'戏台',heading:0,task:'去口头集开场',action:'登台伴奏',range:3.8},
];
export const relics=[
  {id:'whistle',x:13,z:-6,name:'燕子泥哨',action:'拾起泥哨',range:2.1,clue:'染坊东边，顺着蓝布过两个门洞。',story:'捏住两边的小孔，吹一长两短。巷口的燕子飞了回来。'},
  {id:'print',x:-18.6,z:-33,name:'枣木花版',action:'捡起花版',range:2.1,clue:'沿着枣林往河边走，去看大柳树。',story:'翻过来看，枣花心里刻的是两只长耳朵。'},
  {id:'lamp',x:16,z:-69,name:'走马灯',action:'提起走马灯',range:2.1,clue:'戏台右后方，穿过卖灯的摊子。',story:'灯里一头小驴，驮着一盏小灯。灯里还有一头小驴。'},
];
export function district(z){
  return z>-16?'西李庄村':z>-31?'山坡枣园':z>-49?'枣木桥':'口头集';
}

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
export function altitude(x,z){
  // Leave flat foundations in the village and at the stage. The hillside slopes down to the ford.
  const slope=smooth((-z-13)/11)*smooth((z+38)/14);
  const arch=smooth((5.6-Math.abs(z-river.z))/5.6)*smooth((4-Math.abs(x-river.x))/1.8);
  return slope*(1.36+Math.cos(x*.23)*.53)+arch*.83+smooth((-z-46)/7)*1.12;
}

// Roof and wall dimensions also define collisions, camera clearance and ground shadows.
export const houses=[
  // x,z,width,depth,rotation in quarter turns, facade
  [-6.3,8.4,5.7,5,1,0], [6.5,8.4,6.8,5,-1,1],
  [-16.1,10.6,8,5.4,2,2], [15.7,10,7.8,5,2,0],
  [-7.8,.4,6,5.2,1,2], [-16.6,.5,6.7,5.4,0,0],
  [7,.5,5.7,5.3,-1,2], [16,1.4,7.4,5.4,2,1],
  [-8.9,-12.7,7.9,5.1,0,0], [-18.7,-11.2,6.5,4.8,0,1],
  [5.9,-11.9,6.7,5,0,1], [16.8,-12.2,7.5,5,0,0],
  [-22.4,3,6.7,4.8,1,2], [22.4,-4,6.7,4.6,-1,0],
  // shopfronts in town
  [-9.3,-54,6.6,5,1,1], [10.3,-54,6.6,5,-1,0],
  [-18.4,-54,6,4.8,0,2], [19.5,-54,7,5,0,1],
  [-12.3,-63,6.4,4.8,1,2], [12.3,-63,6.4,4.8,-1,1],
  [-20.7,-66.8,6.5,5,1,1], [21.3,-66,7,5,-1,2],
  [-12,-73.6,8.4,5.4,0,1], [12,-73.6,8,5,0,2],
];

export const gates=[[0,4.3,5.7],[0,-15.2,5.2],[3.5,-48.3,5.8]];
export const walls=[
  [-4.2,4.4,2,.46],[4.2,4.4,2,.46],[-13,4.4,2.35,.42],[12.6,4.4,2.1,.42],
  [-14.3,-3.6,7,.45],[10,-3.1,3,.45],[16,-3.1,3,.45],
  [-15,16.5,14,.43],[15,16.5,14,.43],[-.4,18.8,12,.45],
  [-17,-15.2,9,.45],[17,-15.2,9,.45],[-3.8,-15.2,2,.45],
  [-12.9,-48.8,18,.45],[15.2,-48.8,14,.45],
  [-2,-73,13,.45],
];
export const stalls=[
  [-4.8,-54,1,0], [5.4,-54,-1,1], [-5.6,-59,1,2], [6.1,-59,-1,0],
  [-17.6,-59.9,0,1], [16.5,-59.9,0,2], [-7.8,-67,0,0],[8.2,-67,0,1],
];
export const trees=[
  // shape 0 apricot, 1 autumn poplar, 2 willow, 3 jujube
  [-3.2,14.1,1,.94],[3.5,15.1,0,1.12],[-10.5,12.5,0,1.04],[11.1,4.4,1,1.3],
  [-10,3,1,.99],[3.8,-2.8,0,1.05],[-4.5,-8.2,1,.86],
  [-11,-4,0,.96],[21,6.8,0,1],[14,-8.9,1,1.1],[-18,-4,1,1.05],
  [-10.5,-25,3,1.28],[3,-21,3,1.08],[-3,-18.5,0,1],[12,-24,0,.92],
  [-6,-30.5,3,.94],[18.7,-31,0,1.5],[-17,-36,2,1.4],[-4,-36.6,2,1.18],
  [12,-37,2,1.35],[20,-46.4,2,1.36],[-15.5,-47,1,1.2],
  [-1,-49.5,0,1.2],[8,-49.5,1,1],[-9,-59.4,1,.8],[7.85,-63.4,0,.97],
  [-6.8,-70,1,1.08],[6.7,-69.9,1,1.08],[-16.8,-69,0,1.02],
];
for(const x of [-21,-16,-10,-4,9,15,21])for(const z of [-20,-25,-30]){
  if(trees.some(([a,b])=>Math.hypot(x-a,z-b)<4.2))continue;
  trees.push([x+.9*Math.sin(x+z),z+.7*Math.cos(x-z),3,.77+.13*Math.sin(2*x+z)]);
}

export const stage={x:0,z:-69.6,w:10,d:5.5};
export const well={x:-10.8,z:-6.9};
const pad=.34;
export const blocks=[];
function block(x,z,w,d){
  blocks.push({left:x-w/2-pad,right:x+w/2+pad,far:z-d/2-pad,near:z+d/2+pad});
}
for(const [x,z,w,d,t] of houses)block(x,z,t%2?d:w,t%2?w:d);
for(const [x,z,w,d] of walls)block(x,z,w,d);
for(const [x,z,w] of gates)for(const s of [-1,1])block(x+s*w/2,z,.86,.9);
for(const [x,z,t] of stalls)block(x,z,t?1.33:3.3,t?3.3:1.33);
for(const [x,z,,s] of trees)block(x,z,.42*s,.42*s);
block(stage.x,stage.z,stage.w,stage.d);
block(well.x,well.z,2,2);
block(-2.1,-2.26,.4,.4); // dyer
block(-3.85,-1.6,1.1,2.3);
block(5.8,-36,1,1.2); // footbridge instrument
for(const side of [-1,1]){
  const edge=river.x+side*river.width/2;
  const far=side<0?bounds.left:bounds.right;
  block((far+edge)/2,river.z,Math.abs(edge-far),river.depth);
}
const bins=new Map();
function key(x,z){return Math.floor(x/6)+Math.floor(z/6)*32;}
for(const shape of blocks){
  for(let x=shape.left;x<shape.right+6;x+=6)for(let z=shape.far;z<shape.near+6;z+=6){
    const k=key(x,z);
    if(!bins.has(k))bins.set(k,[]);
    bins.get(k).push(shape);
  }
}
const empty=[];
export function canStand(x,z,phase){
  if(x<bounds.left+pad||x>bounds.right-pad||z<bounds.far+pad||z>bounds.near-pad)return false;
  if(phase<3&&z<river.z+river.depth/2+pad)return false;
  for(const box of bins.get(key(x,z))||empty){
    if(x>box.left&&x<box.right&&z>box.far&&z<box.near)return false;
  }
  return true;
}
