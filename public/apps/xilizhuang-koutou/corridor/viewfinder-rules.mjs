export const sights=[
  {id:'swallow',name:'蓝布燕',light:'晨光',metres:82,tint:0xffeeb7},
  {id:'carp',name:'花灯鲤',light:'暮色',metres:2775,tint:0xffb347,evening:true},
  {id:'deer',name:'枣枝鹿',light:'入夜',metres:5310,tint:0x8efce7,evening:true},
];

// A shot uses the pose already presented to the player, even on a slow device.
// The horizontal error is expressed in units of travel, independent of pixels.
export function focusAt(round,time,step){
  const manual=step!==undefined;
  const side=round%2?1:-1;
  const offset=manual?step/3:side*Math.cos(time*(.79+.15*round));
  const error=Math.abs(offset);
  const stars=manual&&step!==0||error>.34?0:error>.22?1:error>.106?2:3;
  return {offset,stars};
}

export function framing(width,height,layoutHeight=height) {
  const short=Math.min(width,height);
  const radius=Math.min(short*.285,height*.235);
  const x=width*.5,y=height*(layoutHeight<481?.455:.48);
  return {x,y,radius,range:Math.min(short*.36,width*.304)};
}

export function negative(width,height,layoutHeight) {
  const {x,y}=framing(width,height,layoutHeight);
  const w=Math.min(width,height*1.78),h=w/1.78;
  return [x-w/2,Math.max(0,y-h/2),w,h];
}

// The two gates are viewed from road level. In the middle the unrolled
// road crosses the frame at an angle like a ribbon on the plain.
export function sightCamera(sight,path,ground,aspect){
  const p=path.locate(sight.metres);
  const morning=sight.id==='swallow',overhead=sight.id==='carp';
  const yaw=p.heading+Math.PI+(overhead?.84:morning?.3:-.46);
  const height=overhead?217:morning?21:30;
  const distance=overhead?167:(morning?96:69)/Math.min(1,Math.max(.61,aspect*1.28));
  const dx=Math.sin(yaw),dz=Math.cos(yaw);
  const targetY=ground(p.x,p.z)+(overhead?7:morning?20:25);
  const pan=(overhead?.11:morning?.29:-.265)*distance*Math.min(1.24,aspect);
  return {
    eye:[p.x+dx*distance,ground(p.x,p.z)+height,p.z+dz*distance],
    look:[p.x+dz*pan,targetY,p.z-dx*pan],yaw,
  };
}
