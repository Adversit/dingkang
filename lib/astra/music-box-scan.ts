// Geometry is independent of the selected score. The pitch we expect must
// never influence the direction of a photo or the location of a detected hole.
import {strip, tracks, trackY} from './music-box-score';

export type Point = {x:number;y:number};
export type Corners = [Point,Point,Point,Point];
export type Picture = {width:number;height:number;data:Uint8ClampedArray};
export type Mark = Point & {row:number;uncertain:boolean};
export type State = 'match'|'missing'|'off'|'extra'|'unclear';
export type Beat = {target:number;marks:Mark[];state:State};
export const density=8; // pixels/mm in the rectified preview
const width=strip.length*density, height=strip.width*density;
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const level=(d:Uint8ClampedArray,p:number)=>(d[p]*3+d[p+1]*6+d[p+2])*.1;
const red=(d:Uint8ClampedArray,p:number)=>d[p]-d[p+1]>35&&d[p]-d[p+2]>30;
const noPaper='没找到完整纸带。请把一条浅色纸带放在深色底板上，四边留出空隙。';

// Consume each connected region with one reusable queue.
function regions(mask:Uint8Array,w:number,visit:(pixels:Int32Array)=>void) {
  const queue=new Int32Array(mask.length);
  for(let i=0;i<mask.length;i++) {
    if(!mask[i])continue;
    let n=0;
    function add(p:number) {
      if(mask[p]){mask[p]=0;queue[n++]=p;}
    }
    add(i);
    for(let j=0;j<n;j++){
      const p=queue[j];
      if(p%w)add(p-1);
      if(p%w<w-1)add(p+1);
      add(p-w);add(p+w);
    }
    visit(queue.subarray(0,n));
  }
}

function checkCorners(c:Corners) {
  const sides=c.map((p,i)=>distance(p,c[(i+1)%4]));
  const ratio=(sides[0]+sides[2])/(sides[1]+sides[3]);
  const signs=c.map((p,i)=>{
    const q=c[(i+1)%4],r=c[(i+2)%4];
    return (q.x-p.x)*(r.y-q.y)-(q.y-p.y)*(r.x-q.x);
  });
  if(!signs.every(x=>x*signs[0]>0)||ratio<3.2||ratio>6.2)
    throw Error('请单独拍下 180 × 41 毫米旋律条，别把整张纸谱放进画面。');
  if(Math.min(sides[0],sides[2])<480||Math.min(sides[1],sides[3])<95)
    throw Error('纸带太小，请靠近拍摄，把四角全部拍进来。');
  return Math.abs(signs[0]+signs[2])/2;
}

export function edges(image:Picture):Corners {
  const {width:w,height:h,data}=image;
  const mask=new Uint8Array(w*h);
  let dark=0;
  for(let i=0;i<mask.length;i++){
    const light=level(data,i*4);
    if(light>142)mask[i]=1;
    if(light<96)dark++;
  }
  if(dark<mask.length*.04)throw Error(noPaper);
  const largest:{count:number;corners?:Corners}={count:0};
  regions(mask,w,points=>{
    const count=points.length;
    if(count<mask.length*.05||count<=largest.count)return;
    largest.count=count;
    // The covariance gives the long axis even when the strip is nearly vertical.
    let xx=0,yy=0,xy=0,sx=0,sy=0;
    for(const p of points) {
      const x=p%w,y=Math.floor(p/w);
      sx+=x;sy+=y;xx+=x*x;yy+=y*y;xy+=x*y;
    }
    const angle=.5*Math.atan2(2*(xy-sx*sy/count),xx-yy-(sx*sx-sy*sy)/count);
    const a=Math.cos(angle),b=Math.sin(angle);
    const limits=[-Infinity,-Infinity,-Infinity,-Infinity];
    const corners:Corners=[{x:0,y:0},{x:0,y:0},{x:0,y:0},{x:0,y:0}];
    function extend(i:number,score:number,x:number,y:number){
      if(score>limits[i]){limits[i]=score;corners[i]={x,y};}
    }
    for(const p of points) {
      const x=p%w,y=Math.floor(p/w);
      const u=a*x+b*y,v=a*y-b*x;
      extend(0,-u-v,x,y);extend(1,u-v,x,y);
      extend(2,u+v,x,y);extend(3,-u+v,x,y);
    }
    largest.corners=corners;
  });
  const {corners,count}=largest;
  if(!corners)throw Error(noPaper);
  if(corners.some(p=>p.x<3||p.x>w-4||p.y<3||p.y>h-4))
    throw Error('纸带靠边或被截断。请留出四周的深色底板，再拍一次。');
  if(count/checkCorners(corners)<.77)throw Error(noPaper);
  return corners;
}

// Projective map of normalized strip coordinates to image pixels.
export function projection([a,b,c,d]:Corners) {
  const dx=b.x-c.x, ex=d.x-c.x, dy=b.y-c.y, ey=d.y-c.y;
  const sx=a.x-b.x+c.x-d.x, sy=a.y-b.y+c.y-d.y;
  const det=dx*ey-ex*dy;
  const g=(sx*ey-ex*sy)/det, h=(sy*dx-dy*sx)/det;
  return (u:number,v:number)=>{
    const bu=(1+g)*u,dv=(1+h)*v, k=1+g*u+h*v;
    return {x:(a.x*(1-u-v)+b.x*bu+d.x*dv)/k,y:(a.y*(1-u-v)+b.y*bu+d.y*dv)/k};
  };
}

export const reverse=([a,b,c,d]:Corners):Corners=>[c,d,a,b];
export const flip=([a,b,c,d]:Corners):Corners=>[d,c,b,a];

function normalize(image:Picture,corners:Corners) {
  checkCorners(corners);
  const map=projection(corners);
  const data=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const pos=map((x+.5)/width,(y+.5)/height);
    const from=(Math.round(pos.y)*image.width+Math.round(pos.x))*4;
    const to=(y*width+x)*4;
    data[to]=image.data[from];data[to+1]=image.data[from+1];data[to+2]=image.data[from+2];data[to+3]=255;
  }
  return {width,height,data};
}

export function orient(image:Picture) {
  let corners=edges(image);
  const map=projection(corners);
  // The red feed label is just above the arrow. A blank commercial strip
  // has no label; the operator has to confirm the leading edge in that case.
  const ink=[0,0,0,0];
  for(let k=0;k<4;k++)for(let y=0;y<24;y++)for(let x=0;x<52;x++){
    const u=(2+x*.23)/strip.length,v=(14+y*.23)/strip.width;
    const p=map(k&1?1-u:u,k&2?1-v:v);
    if(red(image.data,4*(Math.round(p.y)*image.width+Math.round(p.x))))ink[k]++;
  }
  const strongest=Math.max(...ink);
  const at=ink.indexOf(strongest);
  const labeled=strongest>26 && ink.filter(v=>v>strongest*.65).length===1;
  if(labeled){
    if(at&1)corners=reverse(corners);
    if(at===1||at===2)corners=flip(corners);
  }
  return {corners,labeled};
}

export function inspect(image:Picture,corners:Corners,targets:number[]){
  const paper=normalize(image,corners);
  const mask=new Uint8Array(width*height);
  const {data}=paper;
  const bands:Mark[][]=targets.map(()=>[]);
  let dark=0;
  // Include slightly misplaced holes but exclude the printed beat numbers
  // and pitch labels along both long edges of the strip.
  const topInset=Math.round((strip.margin-1.6)*density);
  const sideInset=(strip.lead-.75*strip.step)*density;
  for(let y=topInset;y<height-topInset;y++)for(let x=sideInset;x<width-sideInset;x++){
    const i=y*width+x;
    if(level(data,i*4)<143&&!red(data,i*4)){mask[i]=1;dark++;}
  }
  if(dark>width*height*.035)throw Error('纸面阴影太重，请把纸带铺平，避开反光和阴影。');
  regions(mask,width,pixels=>{
    const size=pixels.length/(density*density);
    if(size<.26)return;
    let sx=0,sy=0,light=0;
    let left=width,right=0,top=height,bottom=0;
    for(const p of pixels){
      const x=p%width,y=Math.floor(p/width);
      sx+=x;sy+=y;light+=level(data,p*4);
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    const x=(sx/pixels.length+.5)/density,y=(sy/pixels.length+.5)/density;
    const beat=Math.max(0,Math.min(targets.length-1,Math.round((x-strip.lead)/strip.step)));
    const row=Math.floor((trackY(0)-y)/strip.track+.5);
    const diameter=Math.max(right-left+1,bottom-top+1)/density;
    const uncertain=size<1.35 || size>5.05 || diameter>2.8 || light/pixels.length>102
      || Math.abs(x-strip.lead-beat*strip.step)>.65 || Math.abs(y-trackY(row))>.52 || row<0 || row>=tracks.length;
    bands[beat].push({row,x,y,uncertain});
  });
  const count=bands.reduce((n,band)=>n+band.length,0);
  if(!count)throw Error('没看到打穿的暗孔。请放在深色底板上，红点要打透后再拍。');
  if(count>24)throw Error('暗点太多，请单独拍一条平整的纸带。');
  const beats:Beat[]=bands.map((marks,i)=>{
    const target=targets[i];
    const state=marks.some(m=>m.uncertain)?'unclear':marks.length>1?'extra':
      !marks.length?'missing':marks[0].row===target?'match':'off';
    return {target,marks,state};
  });
  return {paper,beats};
}
