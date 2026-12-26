export const clamp=(x,low,high)=>Math.max(low,Math.min(x,high));
export const stopNames={route:'全程',village:'西李庄村',town:'口头镇',lake:'口头水库'};
const viewpoints={
  village:{x:211,z:-92,tilt:.61,yaw:-.31,span:932},
  town:{x:3965,z:-1070,tilt:.584,yaw:.29,span:672},
  lake:{x:2100,z:-3560,tilt:.738,yaw:-.12,span:5450},
};

export function project(view,point,groundAt,flat) {
  const x=point.x-view.x,z=point.z-view.z;
  const {width,height,mpp}=view;
  if(flat)return {x:width*.5+x/mpp,y:height*.5+z/mpp};
  const c=Math.cos(view.yaw),s=Math.sin(view.yaw);
  const lift=groundAt(point.x,point.z)-groundAt(view.x,view.z);
  return {
    x:width*.5+(c*x-s*z)/mpp,
    y:height*.5+((s*x+c*z)*Math.sin(view.tilt)-lift*Math.cos(view.tilt))/mpp,
  };
}

// Offset in metres of a screen displacement on the horizontal plane at the focus.
function unproject(view,dx,dy,flat){
  const a=flat?0:view.yaw;
  const across=dx*view.mpp,ahead=dy*view.mpp/(flat?1:Math.sin(view.tilt));
  const c=Math.cos(a),s=Math.sin(a);
  return {x:c*across+s*ahead,z:c*ahead-s*across};
}

export function preset(place,stops,width,height,flat) {
  const portrait=width<height*.87;
  const short=height<=475&&width>height;
  if(place==='lake'&&portrait&&!flat)return {width,height,x:2140,z:-3480,tilt:.911,yaw:-1.87,mpp:3620/width};
  if(place!=='route'){
    const {x,z,tilt,yaw,span}=viewpoints[place];
    const detail=place!=='lake';
    const extent=detail&&portrait?span*.69:span;
    const space=Math.min(width,height*(detail?1.72:1.55));
    return {width,height,x,z,tilt,yaw,mpp:extent/space};
  }
  const yaw=portrait?-.978:short?.092:-.125;
  const tilt=portrait?.663:short?.528:.738;
  const view={x:0,z:0,yaw,tilt,mpp:1,width:0,height:0};
  const plane=stops.map(point=>project(view,point,()=>0,flat));
  const left=Math.min(...plane.map(p=>p.x)),right=Math.max(...plane.map(p=>p.x));
  const top=Math.min(...plane.map(p=>p.y)),bottom=Math.max(...plane.map(p=>p.y));
  const xRoom=width-(short?Math.min(242,Math.max(195,width*.34)):Math.min(242,width*.35));
  // Leave room for both rows of tabs and the scrubber in the embedded phone view.
  const yRoom=short?Math.max(42,height-188):Math.max(112,height-(width<=570?318:width<=888?290:233));
  const mpp=Math.max((right-left)/xRoom,(bottom-top)/yRoom);
  const shift=(short?22:height*.016)*mpp;
  const center=unproject(view,(right+left)/2,(top+bottom)/2+shift,flat);
  return {...center,width,height,mpp,tilt,yaw};
}

function shift(view,x,z){
  view.x=clamp(view.x+x,-1740,5830);
  view.z=clamp(view.z+z,-5920,1710);
}

export function pan(view,dx,dy,flat) {
  const move=unproject(view,dx,dy,flat);
  shift(view,-move.x,-move.z);
}

export function magnify(view,factor,flat,x=0,y=0,angle=0){
  const before=unproject(view,x,y,flat);
  view.mpp=clamp(view.mpp*factor,.091,Math.max(8,6250/Math.min(view.width,view.height)));
  if(!flat)view.yaw+=angle;
  const after=unproject(view,x,y,flat);
  shift(view,before.x-after.x,before.z-after.z);
}

export function blend(before,after,f) {
  if(f>=1)return {...after};
  const arc=after.yaw-before.yaw;
  return {
    x:before.x+(after.x-before.x)*f,
    z:before.z+(after.z-before.z)*f,
    yaw:before.yaw+Math.atan2(Math.sin(arc),Math.cos(arc))*f,
    tilt:before.tilt+(after.tilt-before.tilt)*f,
    mpp:Math.exp((1-f)*Math.log(before.mpp)+f*Math.log(after.mpp)),
    width:after.width,height:after.height,
  };
}

export function follow(path,m,width,height) {
  // Look beyond sharp bends; keep the moving marker exactly on the recorded road.
  const a=path.locate(m-155),b=path.locate(m+224);
  const yaw=Math.atan2(a.x-b.x,a.z-b.z);
  const turn=clamp(yaw>2?yaw-2*Math.PI:yaw,-2.19,.56);
  const focus=path.locate(m+Math.min(64,width*.08));
  const open=Math.sin(Math.PI*m/path.length);
  return {
    width,height,x:focus.x,z:focus.z,
    yaw:turn*.77-.16,tilt:.522+open*.13,
    mpp:(374+324*open)/Math.min(Math.max(width,550),height*1.85),
  };
}
