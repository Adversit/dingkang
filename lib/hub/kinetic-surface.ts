import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

type Point = [number, number, number];

// One material and one draw for all the static parts of each item. The viewing
// angle changes the two softbox reflections, the horizon and the coloured rim.
export function studioFinish() {
  return new T.ShaderMaterial({
    vertexShader:`
      attribute vec4 finish;
      varying vec4 coating;
      varying vec3 N;
      void main() {
        coating=finish;
        N=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec3 N;
      varying vec4 coating;
      float strip(float d) {return exp(-d*d);}
      void main() {
        vec3 n=normalize(N), r=reflect(vec3(0.,0.,-1.),n);
        vec3 paint=coating.rgb;
        float metal=coating.a;
        float edge=pow(1.-max(n.z,0.),2.);
        float key=dot(n,normalize(vec3(-.48,.74,.5)));
        float diffuse=smoothstep(-.87,.83,key);
        vec3 fill=mix(vec3(.36,.43,.66),vec3(.98,.982,1.),diffuse);
        fill+=vec3(.08,.12,.22)*smoothstep(.45,1.,n.x);
        float horizon=r.y+.1*r.x;
        vec3 sky=mix(vec3(.26,.31,.49),vec3(.94,.98,1.),smoothstep(-.18,.72,horizon));
        sky+=vec3(.65,.69,.78)*strip((horizon+.65)*3.3);
        sky-=vec3(.18,.15,.11)*strip((horizon+.22)*17.);
        sky+=vec3(.28)*strip((horizon-.36)*32.);
        vec3 ink=mix(paint*fill,paint*sky,metal);
        float l=dot(r,normalize(vec3(-.8,.64,.18)));
        float light=pow(max(l,0.),14.)*.42+pow(max(l,0.),88.)*.69;
        light+=strip((r.x+.53*r.y-.81)*13.)*smoothstep(-.3,.5,r.z)*.45;
        light+=strip((r.y-.21*r.x+.67)*18.)*.25;
        ink+=light*mix(.61,1.,metal)*mix(vec3(1.),paint,.32*metal);
        ink+=vec3(.16,.18,.32)*edge+vec3(.018,.014,.005)*max(n.y,0.);
        gl_FragColor=vec4(ink,1.);
      }
    `,
  });
}

const zero:Point = [0,0,0];

export class Parts {
  private solids:T.BufferGeometry[]=[];

  // RGB values specify the painted finish in display space, w is metal content.
  private add(source:T.BufferGeometry,point:Point,color:number,angles:Point,metal:number) {
    const geo=source.index?source.toNonIndexed():source;
    geo.deleteAttribute('uv');
    const n=geo.getAttribute('position').count;
    const finish=new Uint8Array(n*4);
    const r=color>>16, g=color>>8&255, b=color&255, reflectivity=Math.round(metal*255);
    for(let i=0;i<n;i++){
      finish[4*i]=r;
      finish[4*i+1]=g;
      finish[4*i+2]=b;
      finish[4*i+3]=reflectivity;
    }
    geo.setAttribute('finish',new T.BufferAttribute(finish,4,true));
    geo.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...angles)));
    geo.translate(...point);
    this.solids.push(geo);
  }

  box(point:Point, size:Point, radius:number, color:number, angles:Point=zero, metal=0) {
    const geometry=radius>0 ? new RoundedBoxGeometry(...size,radius>.08?3:1,radius) : new T.BoxGeometry(...size);
    this.add(geometry,point,color,angles,metal);
  }

  orb(point:Point, radius:number, color:number, metal=0) {
    // Rail ticks and the pins of the drum project to just a few pixels.
    const tiny=radius<=.05;
    this.add(new T.SphereGeometry(radius,tiny?8:18,tiny?5:12),point,color,zero,metal);
  }

  rod(point:Point, radius:number, length:number, color:number, angles:Point=zero, metal=0, top=radius) {
    this.add(new T.CylinderGeometry(top,radius,length,radius<.1?14:24),point,color,angles,metal);
  }

  ring(point:Point, radius:number, tube:number, color:number, angles:Point=zero, metal=0) {
    this.add(new T.TorusGeometry(radius,tube,10,48),point,color,angles,metal);
  }

  tube(points:Point[], radius:number, color:number, metal=0, closed=false) {
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),closed);
    this.add(new T.TubeGeometry(path, Math.max(28,points.length*2), radius,8,closed),zero,color,zero,metal);
  }

  build(material:T.Material) {
    const geometry=mergeGeometries(this.solids);
    this.solids=[];
    return new T.Mesh(geometry,material);
  }
}

export function softShadow(width:number,height:number,opacity:number) {
  const shadow=new T.Mesh(new T.PlaneGeometry(width,height),new T.ShaderMaterial({
    transparent:true, depthWrite:false, uniforms:{density:{value:opacity}},
    vertexShader:`
      varying vec2 coord;
      void main(){
        coord=uv-.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader:`
      varying vec2 coord;
      uniform float density;
      void main(){
        gl_FragColor=vec4(.15,.21,.48,density*exp(-21.*dot(coord,coord)));
      }
    `,
  }));
  return shadow;
}

export function glassScreen() {
  const canvas=document.createElement('canvas');
  canvas.width=720;
  canvas.height=440;
  const ctx=canvas.getContext('2d')!;
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  const mesh=new T.Mesh(new T.PlaneGeometry(2.78,1.7),new T.MeshBasicMaterial({map,transparent:true}));
  const two=(n:number)=>String(n).padStart(2,'0');

  function paint(time:Date,action?:string) {
    const c=ctx;
    c.clearRect(0,0,720,440);
    c.save();
    c.beginPath();
    c.roundRect(0,0,720,440,56);
    c.clip();
    const sky=c.createLinearGradient(0,0,0,427);
    sky.addColorStop(0,'#071744');
    sky.addColorStop(.39,'#293dbe');
    sky.addColorStop(.64,'#cd83c8');
    sky.addColorStop(.78,'#ffb485');
    sky.addColorStop(1,'#102960');
    c.fillStyle=sky;
    c.fillRect(0,0,720,440);
    c.fillStyle='#cff5ff';
    for(let i=0;i<114;i++) {
      const x=(47*i+31)%719,y=(91*i*i+77)%222;
      c.fillRect(x,y,i%12?1.5:4,i%12?1.5:4);
    }
    c.save();
    c.translate(548,206);
    const sun=c.createLinearGradient(0,-83,0,83);
    sun.addColorStop(0,'#fffcba');
    sun.addColorStop(.76,'#ff9366');
    sun.addColorStop(1,'#ff578c');
    c.fillStyle=sun;
    c.shadowColor='#ff8e61';
    c.shadowBlur=22;
    c.beginPath(); c.arc(0,0,84,0,Math.PI*2); c.fill();
    c.shadowBlur=0;
    c.rotate(-.38);
    c.strokeStyle='#fff4cc';
    c.lineWidth=6;
    c.beginPath(); c.ellipse(0,0,151,28,0,-.85,Math.PI+.85); c.stroke();
    c.lineWidth=1.5;
    c.beginPath(); c.ellipse(0,0,173,35,0,-.99,Math.PI+.99); c.stroke();
    c.restore();
    // A printed horizon on the clock face.
    const peaks=['#8b72c8','#414ab3','#182f84','#101e5b'];
    for(const [i,fill] of peaks.entries()){
      c.fillStyle=fill;
      c.beginPath(); c.moveTo(0,440);
      for(let j=0;j<=24;j++){
        const h=(1+Math.sin(j*.77-i*.94))*33+(Math.cos(j*13.67+i)+1)*16;
        c.lineTo(j*30,329+i*34-h);
      }
      c.lineTo(720,440);c.fill();
    }
    c.fillStyle='#fcffff';
    c.font='bold 150px Arial';
    c.fillText(two(time.getHours())+':'+two(time.getMinutes()),39,217);
    c.font='600 45px Arial, sans-serif';
    c.fillText(action??((time.getMonth()+1)+' 月 '+time.getDate()+' 日  周'+'日一二三四五六'[time.getDay()]),53,304);
    const shine=c.createLinearGradient(0,0,610,273);
    shine.addColorStop(0,'#fff2');shine.addColorStop(.62,'#fff1');shine.addColorStop(.63,'#fff0');
    c.fillStyle=shine;c.fillRect(0,0,720,440);
    c.fillStyle='#0a164221';
    for(let y=0;y<440;y+=5)c.fillRect(0,y,720,1);
    c.strokeStyle='#bde9ff44';c.lineWidth=5;
    c.beginPath();c.roundRect(2,2,716,436,54);c.stroke();
    c.restore();
    map.needsUpdate=true;
  }

  return {mesh,paint};
}
