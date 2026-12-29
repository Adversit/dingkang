import {hole, positions, type Pose, type Recipe} from './recipe';

export type Angle={yaw:number; pitch:number; roll:number; zoom:number};
export type View=Recipe & Angle & {name:string; open:number; iris:number};
export type Point={x:number;y:number};
export type Display = {
  render(view:View,width:number,height:number):Point|null;
  select(x:number,y:number):number;
  dispose():void;
};

const poses:Record<Pose,Angle>={
  product:{yaw:-.58,pitch:.285,roll:.037,zoom:1},
  front:{yaw:0,pitch:0,roll:0,zoom:1},
  rear:{yaw:-Math.PI-.37,pitch:-.23,roll:-.14,zoom:1},
  inside:{yaw:-.94,pitch:.32,roll:.21,zoom:1},
};
export function shot(recipe:Recipe,name:string,pose?:Pose):View {
  const preset=poses[pose || (recipe.part?'inside':'product')];
  return {...recipe,...preset,name,open:recipe.part?1:0,iris:hole(recipe.stop)};
}

const sizes = [
  {r:1.25,d:.27},{r:1.29,d:.38},{r:1.22,d:.22},{r:1.22,d:.31},{r:1.11,d:.25},
];

/** Project the optical axis with order ZXY. The tangent of each cylinder sets a
 * tight crop for every angle, shared by WebGL, the flat illustration and export. */
export function projection(view:View,w:number,h:number) {
  const {roll,pitch,yaw,open}=view;
  const sx=Math.sin(pitch),cx=Math.cos(pitch),sy=Math.sin(yaw),cy=Math.cos(yaw);
  const sz=Math.sin(roll),cz=Math.cos(roll);
  const ax=cz*sy+sz*sx*cy, ay=sz*sy-cz*sx*cy, az=cx*cy;
  const rx=Math.sqrt(Math.max(0,1-ax*ax)),ry=Math.sqrt(Math.max(0,1-ay*ay));
  let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity;
  const points=positions(open).map((z,i)=>{
    const lift=view.part===i+1 ? .18*open : 0;
    const x=z*ax-sz*cx*lift, y=z*ay+cz*cx*lift;
    const {r,d}=sizes[i];
    const dx=rx*r+d*Math.abs(ax),dy=ry*r+d*Math.abs(ay);
    left=Math.min(left,x-dx);
    right=Math.max(right,x+dx);
    top=Math.max(top,y+dy);
    bottom=Math.min(bottom,y-dy);
    return {x,y,z,lift};
  });
  const x=-(right+left)/2, y=-(top+bottom)/2;
  const scale=Math.max((right-left)/w,(top-bottom)/h)/view.zoom/(.907+.026*open);
  const groups=points.map(({x:u,y:v,z,lift},i)=>({
    x:.5+(u+x)/scale/w, y:.5-(v+y)/scale/h, z,lift,...sizes[i],
  }));
  return {ax,ay,az,groups,x,y,scale,mark:view.part?groups[view.part-1]:null};
}
