import * as T from 'three';

const {sin,cos,PI,abs,pow}=Math;
const {smoothstep}=T.MathUtils;
const tau=2*PI;

// Cross sections from tail stock to rostrum: x, spine elevation, depth, beam.
const sections=[
  [-3.10,.04,.078,.13],[-2.83,.01,.14,.15],[-2.38,.07,.21,.19],
  [-1.85,.18,.32,.3],[-1.32,.25,.47,.46],[-.74,.29,.64,.64],
  [-.12,.30,.78,.78],[.45,.29,.84,.84],[1,.26,.79,.80],
  [1.54,.22,.67,.72],[2.02,.21,.51,.61],[2.41,.24,.34,.45],
  [2.61,.26,.20,.27],[2.69,.27,.01,.01],
];

function crossSection(u:number) {
  const i=Math.min(Math.floor(u),sections.length-2),t=u-i;
  const a=sections[Math.max(0,i-1)],b=sections[i];
  const c=sections[i+1],d=sections[Math.min(sections.length-1,i+2)];
  return b.map((v,k)=>v+.5*t*(c[k]-a[k]+t*(2*a[k]-5*v+4*c[k]-d[k]+t*(3*(v-c[k])+d[k]-a[k]))));
}

function lipAngle(x:number){
  return 1.87-.37*smoothstep(x,1.2,2.67)+.095*sin(smoothstep(x,1,2.67)*PI);
}

function surface(section:number[],angle:number,offset=0){
  const [x,y,h,w]=section;
  return new T.Vector3(x,y+(h+offset)*cos(angle),(w+offset)*sin(angle));
}

// Stitch closed, smoothly varying sections without a normal seam down the back.
class Skin {
  points:number[]=[];
  colors:number[]=[];
  faces:number[]=[];

  ring(i:number,j:number,count:number,p:T.Vector3,color:T.Color,reverse=false){
    const n=this.points.length/3;
    this.points.push(p.x,p.y,p.z);
    this.colors.push(color.r,color.g,color.b);
    if(i===0)return;
    const next=j===count-1?n-count+1:n+1;
    if(reverse)this.faces.push(n-count,n,next-count,next-count,n,next);
    else this.faces.push(n-count,next-count,n,next-count,next,n);
  }

  geometry(){
    const shape=new T.BufferGeometry();
    shape.setAttribute('position',new T.Float32BufferAttribute(this.points,3));
    shape.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
    shape.setIndex(this.faces);
    shape.computeVertexNormals();
    return shape;
  }
}

function sculptBody(){
  const body=new Skin();
  const navy=new T.Color(0x153168),lagoon=new T.Color(0x168aad);
  const belly=new T.Color(0xf2f1df),crease=new T.Color(0x628aa8);
  const blue=new T.Color(0x2c63a4),line=new T.Color(0x091633);
  for(let i=0;i<=104;i++){
    const s=crossSection(i/8);
    const x=s[0],jaw=lipAngle(x);
    const throat=smoothstep(x,-.64,.42)*(1-smoothstep(x,2.43,2.69));
    const ridge=.23*Math.exp(-(((x+1.32)/.17)**2))+.11*Math.exp(-(((x+1.09)/.41)**2));
    for(let j=0;j<112;j++){
      const a=j*tau/112,b=Math.min(a,tau-a);
      const ventral=smoothstep(b,jaw-.08,jaw+.02);
      const fold=pow(.5+.5*cos((PI-b)*23+.45*x),3)*throat*ventral;
      const p=surface(s,a,-.021*fold);
      p.y+=ridge*pow(Math.max(0,cos(a)),52);
      const tint=navy.clone().lerp(blue,.5+.45*cos(a*5+x*1.8));
      tint.lerp(lagoon,smoothstep(b,.67,1.82));
      tint.lerp(belly,ventral*(.44+.56*smoothstep(x,-2.6,-.15)));
      tint.lerp(crease,.78*fold);
      tint.lerp(line,(1-smoothstep(abs(b-jaw),.006,.053))*smoothstep(x,.98,1.32));
      body.ring(i,j,112,p,tint);
    }
  }

  // Twin flukes are part of the same morphing mesh as the peduncle.
  for(const side of [-1,1]){
    for(let i=0;i<=34;i++){
      const u=i/34;
      const leading=-2.76-.99*pow(u,2.65);
      const trailing=-3.42-.27*sin(u*PI)+.12*Math.exp(-u*14)-.33*pow(u,7);
      for(let j=0;j<24;j++){
        const a=tau*j/24;
        const x=T.MathUtils.lerp(trailing,leading,(1+cos(a))*.5);
        const y=.04+.14*u*u+.42*side*u+.106*sin(a)*(1-u*u)+.16*(leading-x);
        const c=navy.clone().lerp(lagoon,.35+.31*cos(a)+.31*u);
        c.lerp(belly,.88*smoothstep(-sin(a),.06,.8)+.1*u);
        body.ring(i,j,24,new T.Vector3(x,y,side*1.58*u),c,side<0);
      }
    }
  }
  const geometry=body.geometry();
  const delta=new Float32Array(body.points.length);
  const curl=new Float32Array(body.points.length);
  for(let i=0;i<body.points.length;i+=3){
    const x=body.points[i],z=body.points[i+2];
    const weight=pow(Math.max(0,(-x-.28)/3.47),2);
    delta[i+1]=.91*weight;
    delta[i+2]=.19*weight;
    curl[i+1]=.35*weight*z-.28*weight*weight;
  }
  geometry.morphTargetsRelative=true;
  geometry.morphAttributes.position=[new T.BufferAttribute(delta,3),new T.BufferAttribute(curl,3)];
  return geometry;
}

function pectoral(side:number,material:T.Material){
  const skin=new Skin();
  const pearl=new T.Color(0xe0f6f4),turquoise=new T.Color(0x268fa5);
  for(let i=0;i<=36;i++){
    const u=i/36;
    const w=(.23+.17*sin(PI*pow(u,.76)))*Math.sqrt(1-u);
    for(let j=0;j<24;j++){
      const a=tau*j/24;
      const edge=.036*sin(18*PI*u)*Math.max(0,cos(a))*sin(PI*u);
      const x=-1.54*pow(u,1.32)+w*cos(a)+edge;
      const y=-.31*sin(u*PI)-.54*u+.34*w*sin(a)+.12*w*cos(a);
      const p=new T.Vector3(x,y,side*(1.82*u-.44*u*u*u));
      const tint=turquoise.clone().lerp(pearl,.12+.78*smoothstep(-sin(a)+.5*u,-.45,.75));
      skin.ring(i,j,24,p,tint,side<0);
    }
  }
  const fin=new T.Mesh(skin.geometry(),material);
  fin.name='pectoral-fin';
  fin.position.set(.62,.08,side*.63);
  return fin;
}

export function createWhale(scene:T.Scene){
  const skin=new T.MeshStandardMaterial({vertexColors:true,roughness:.43,metalness:.08});
  // Give the back a thin moonlit rim while retaining the directional scene lights.
  skin.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      totalEmissiveRadiance+=.26*vColor.rgb+rim*vec3(.075,.33,.41);
    `);
  };
  const whale=new T.Mesh(sculptBody(),skin);
  whale.name='star-whale';
  scene.add(whale);
  const fins=[pectoral(-1,skin),pectoral(1,skin)];
  whale.add(...fins);

  const starlight=new T.Color(0x9bffff);
  const stars=new T.MeshBasicMaterial({color:starlight});
  const pearl=new T.MeshBasicMaterial({color:0xffdc92});
  const ink=new T.MeshStandardMaterial({color:0x061329,roughness:.15});
  const bumps=new T.MeshStandardMaterial({color:0x3d82a8,roughness:.42});
  const sphere=new T.SphereGeometry(1,12,8);
  const beads:{at:T.Vector3;size:number;material:T.Material}[]=[];
  const figure=[
    [4.75,1.21],[5.27,.94],[5.76,1.26],[6.16,1.07],
    [6.52,1.31],[7.01,1.12],[7.40,.78],[7.94,.93],
  ];
  for(const side of [-1,1]){
    const eye=surface(crossSection(8.36),1.65*side,.017);
    for(const [size,distance,material] of [[.105,0,ink],[.067,.033,pearl],[.049,.048,ink]] as const){
      const orb=new T.Mesh(sphere,material);
      orb.scale.set(size*1.11,size,size*.62);
      orb.position.copy(eye);
      orb.position.z+=distance*side;
      whale.add(orb);
    }
    beads.push({at:eye.clone().add(new T.Vector3(.025,.036,.071*side)),size:.018,material:stars});
    const mouth=[];
    for(let j=0;j<=40;j++){
      const section=crossSection(8.38+4.59*j/40);
      mouth.push(surface(section,side*lipAngle(section[0]),.005));
    }
    const smile=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(mouth),40,.013,6,false),ink);
    whale.add(smile);

    // Interpolate each constellation segment on the skin, following its curvature.
    const path:T.Vector3[]=[];
    figure.forEach(([u,a],index)=>{
      const at=surface(crossSection(u),a*side,.025);
      beads.push({at,size:index%3===0?.044:.028,material:index%3===0?pearl:stars});
      if(index){
        const [v,b]=figure[index-1];
        for(let k=0;k<5;k++){
          path.push(surface(crossSection(v+(u-v)*k/5),side*(b+(a-b)*k/5),.017));
        }
      }
    });
    path.push(surface(crossSection(7.94),.93*side,.017));
    whale.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path),40,.006,4,false),stars));
    for(let k=0;k<37;k++){
      const u=4.85+3.68*((k*.618)%1);
      const a=.48+1.08*((k*.363+.15)%1);
      beads.push({at:surface(crossSection(u),side*a,.009),size:.009+.01*(.5+.5*cos(k*4)),material:stars});
    }
    for(let i=0;i<10;i++){
      const s=crossSection(9.1+.34*i);
      beads.push({at:surface(s,side*(.84+.22*sin(i*1.53)),.006),size:.038-.0014*i,material:bumps});
    }
  }

  const mark=new T.Object3D();
  for(const material of [pearl,stars,bumps]){
    const group=beads.filter(b=>b.material===material);
    const dots=new T.InstancedMesh(sphere,material,group.length);
    group.forEach(({at,size},i)=>{
      mark.position.copy(at);
      mark.scale.setScalar(size);
      mark.updateMatrix();
      dots.setMatrixAt(i,mark.matrix);
    });
    whale.add(dots);
  }

  function animate(phase:number){
    whale.morphTargetInfluences![0]=sin(phase*5-.25);
    whale.morphTargetInfluences![1]=cos(phase*5+.35);
    fins.forEach((fin,i)=>{
      const side=i*2-1;
      fin.rotation.x=side*(.52-.35*sin(phase*3+.8*side)+.13*side);
      fin.rotation.y=side*(.12*cos(phase*3+.5*side)-.12);
      fin.rotation.z=.15*cos(phase*3-.7*side);
    });
    stars.color.copy(starlight).multiplyScalar(.78+.21*sin(phase*9));
  }
  return {whale,animate};
}
