import * as T from 'three';

// The centre strip is sampled every metre from the same triangular ground as the tyres.
// Route segments have shared mitres, including both right-angle turns in the village.
export const deck=.145;
const sideSteps=[-1.13,-1,-.66,-.33,0,.33,.66,1,1.13];
function normal({a,b,length}) {
  return {x:-(b.y-a.y)/length,z:(b.x-a.x)/length};
}
function join(edge,adjacent) {
  const n=normal(edge);
  if(!adjacent)return n;
  const v=normal(adjacent);
  const d=Math.max(.8,1+n.x*v.x+n.z*v.z);
  return {x:(n.x+v.x)/d,z:(n.z+v.z)/d};
}

function laneMaterial() {
  const mat=new T.MeshLambertMaterial({side:T.DoubleSide});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 ground;varying vec2 road;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n ground=position; road=uv;');
    shader.fragmentShader=`
      varying vec3 ground;
      varying vec2 road;
      float gravel(vec2 p) {
        vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
        q += dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float flecks(vec2 p) {
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(gravel(i),gravel(i+vec2(1.,0.)),f.x),
          mix(gravel(i+vec2(0.,1.)),gravel(i+vec2(1.)),f.x),f.y);
      }
      vec3 tarmac() {
        float w=abs(road.x);
        float r=road.y;
        vec2 p=ground.xz;
        float stripe=step(4.,r);
        float d=flecks(p*.87);
        float pixel=1.-smoothstep(.025,.12,fwidth(p.x)+fwidth(p.y));
        float stone=(gravel(floor(p*27.))-.5)*pixel;
        float sand=1.-smoothstep(.0,.25,1.-w-.1*d);
        vec3 ink=mix(vec3(.46,.403,.31),vec3(.238,.239,.218),stripe);
        ink*=.84+flecks(p*.17)*.23+d*.09+stone*.13;
        ink*=1.-.06*(1.-smoothstep(.0,.10,abs(w-.61)));
        ink=mix(ink,vec3(.51,.35,.175),sand*(.21+d*.22));
        vec3 outer=mix(vec3(.30,.22,.111),vec3(.49,.40,.209),d+stone*.41);
        ink=mix(ink,outer,smoothstep(.975,1.018,w+.024*d));
        float width=max(.007,fwidth(road.x));
        float stripeEdge=1.-smoothstep(.009,.009+width,abs(w-.92));
        float centre=1.-smoothstep(.012,.012+width,w);
        ink=mix(ink,vec3(.99,.905,.743),stripeEdge*.82*stripe);
        ink=mix(ink,vec3(.99,.6,.112),centre*.84*stripe);
        return ink;
      }
    `+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb=tarmac();');
  };
  return mat;
}

export function streets(corridor,groundAt) {
  const position=[],index=[],uv=[];
  function strip(edge,main,prev,next) {
    const {a,b,length,r}=edge;
    const n=normal(edge),start=join(edge,prev),end=join(edge,next);
    const count=Math.max(2,Math.ceil(length/(main?1.1:3.5)));
    const take=sideSteps.length;
    for(let j=0;j<=count;j++){
      const along=j/count;
      const from=Math.max(0,1-along*length/(r*1.39)),to=Math.max(0,1-(1-along)*length/(r*1.39));
      const k={x:n.x+(start.x-n.x)*from+(end.x-n.x)*to,z:n.z+(start.z-n.z)*from+(end.z-n.z)*to};
      const joinStart=Math.min(1,j*.25),joinEnd=Math.min(1,(count-j)*.25);
      const w=prev&&prev.r>r?r+(prev.r-r)*(1-joinStart):next&&next.r>r?r+(next.r-r)*(1-joinEnd):r;
      for(const [i,t] of sideSteps.entries()){
        const cap=main ? 0 : j===0 ? -.62 : j===count ? .62 : 0;
        const x=a.x+(b.x-a.x)*along+k.x*t*w+n.z*cap,z=a.y+(b.y-a.y)*along+k.z*t*w-n.x*cap;
        const p=position.length/3;
        const lip=Math.abs(t)>1 ? .16 : Math.abs(t)*.024;
        position.push(x,groundAt(x,z)+(main?deck:.09)-lip,z);
        uv.push(t,r);
        if(i && j)index.push(p-take-1,p-1,p-take,p-take,p-1,p);
      }
    }
  }
  corridor.roads.forEach(edge=>{if(!edge.main)strip(edge,false);});
  corridor.route.forEach((edge,i,route)=>strip(edge,true,route[i-1],route[i+1]));
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(position,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh=new T.Mesh(g,laneMaterial());
  mesh.receiveShadow=true;
  return mesh;
}
