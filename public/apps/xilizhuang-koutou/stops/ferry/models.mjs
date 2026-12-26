// The hull, ferry landing and marsh are built in metres. Rigid surfaces in
// each assembly share one draw, including the individual planks and reeds.
export function atelier(T) {
  const shapes={}
  for(const [name,base] of Object.entries({
    box:new T.BoxGeometry(), rock:new T.DodecahedronGeometry(1),
    nut:new T.IcosahedronGeometry(1), round:new T.IcosahedronGeometry(1,1),
    pole:new T.CylinderGeometry(1,1,1,9), cone:new T.CylinderGeometry(.06,1,1,10),
  }))shapes[name]=(base.index?base.toNonIndexed():base).attributes.position.array
  const matrix=new T.Matrix4(), point=new T.Vector3(), axis=new T.Vector3(0,1,0)
  const rotation=new T.Quaternion(), euler=new T.Euler(), size=new T.Vector3()
  const dye=new T.Color()
  const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true})
  return function batch() {
    const xyz=[],rgb=[]
    function shape(kind,color,x,h,z,w,height,depth,rx=0,ry=0,rz=0) {
      if(kind!=='rod')rotation.setFromEuler(euler.set(rx,ry,rz))
      matrix.compose(point.set(x,h,z),rotation,size.set(w,height,depth))
      const source=shapes[kind==='rod'?'pole':kind]
      dye.set(color)
      for(let i=0;i<source.length;i+=3){
        point.fromArray(source,i).applyMatrix4(matrix)
        xyz.push(point.x,point.y,point.z)
        rgb.push(dye.r,dye.g,dye.b)
      }
    }
    function rod(color,from,to,r) {
      const dir=point.set(to[0]-from[0],to[1]-from[1],to[2]-from[2])
      const length=dir.length()
      rotation.setFromUnitVectors(axis,dir.normalize())
      shape('rod',color,(from[0]+to[0])/2,(from[1]+to[1])/2,(from[2]+to[2])/2,r,length,r)
    }
    function face(color,a,b,c,d) {
      dye.set(color)
      for(const p of (d?[a,b,c,a,c,d]:[a,b,c])) {
        xyz.push(...p)
        rgb.push(dye.r,dye.g,dye.b)
      }
    }
    function mesh() {
      const geometry=new T.BufferGeometry()
      geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
      geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
      geometry.computeVertexNormals()
      return new T.Mesh(geometry,material)
    }
    return {shape,face,rod,mesh}
  }
}

export function boat(batch,cargo) {
  const {shape,face,rod,mesh}=batch()
  const timber=0x673327,rail=0xf1b356
  // Cross sections run from the raised prow to the short, squared stern.
  const ribs=[[-1.55,.055,.61],[-1.16,.38,.43],[-.65,.59,.35],[0,.64,.33],[.78,.57,.36],[1.21,.39,.45],[1.33,.34,.48]]
  for(let i=1;i<ribs.length;i++) {
    const [z,w,h]=ribs[i-1],[z2,w2,h2]=ribs[i]
    for(const sign of [-1,1]) {
      const a=[w*sign,h,z],b=[w2*sign,h2,z2]
      const c=[w2*.8*sign,.015,z2],d=[w*.8*sign,.015,z]
      face(i%2?0x954726:0xa5522c,a,b,c,d)
      rod(timber,a,b,.074)
      rod(rail,[a[0],h+.055,z],[b[0],h2+.055,z2],.035)
      rod(0xdb632e,[a[0]*.90,h*.49,z],[b[0]*.90,h2*.49,z2],.026)
    }
    for(let j=0;j<4;j++) {
      const t=(j+.5)/4
      shape('box',[0xc37738,0xe29b51,0xb96a32][(i+j)%3],0,.195,z+(z2-z)*t,(w+(w2-w)*t)*1.82,.095,(z2-z)*.233)
    }
  }
  shape('box',timber,0,.24,1.31,.7,.41,.08)
  shape('box',0xd18139,0,.43,1.22,.72,.085,.24)
  for(const z of [-.64,.48])shape('box',0xde904c,0,.34,z,1.15,.085,.15)
  // Lacquered prow, knotted pennant and brass eye.
  rod(0x853922,[0,.3,-1.23],[0,1.12,-1.32],.048)
  shape('round',0xffce54,0,1.13,-1.32,.08,.08,.08)
  face(0xed3b20,[0,1.12,-1.32],[0,.82,-1.32],[.45,.94,-1.24])
  shape('box',0xd83a20,0,.46,-1.12,.54,.09,.18)
  for(let i=0;i<cargo;i++) {
    const [x,z]=[[-.285,.01],[.285,.01],[0,-.52]][i]
    for(let j=0;j<5;j++){
      const r=.219+j*.015
      shape('pole',j%2?0x9b5226:0xf9bb56,x,.265+j*.057,z,r,.063,r)
    }
    for(let k=0;k<12;k++){
      const a=k*2.4,r=.204*Math.sqrt(k/11)
      shape('round',[0xb12016,0xf74922,0xeb2b18,0xaf1312][k%4],
        x+r*Math.cos(a),.65-r*.49,z+r*Math.sin(a),.086,.092,.115,0,a,.32)
    }
    shape('nut',0x98ab37,x+.12,.69,z,.125,.035,.057,.42,.36,.28)
  }
  // The boatman leans over a real oar mounted at the starboard gunwale.
  shape('round',0x203e54,-.1,.43,.82,.32,.18,.27)
  shape('round',0x247589,-.105,.685,.785,.245,.36,.22,.15)
  rod(0xf9e3a7,[-.11,.86,.69],[.14,.93,.8],.065)
  shape('round',0xca7945,-.11,1.05,.704,.169,.18,.156)
  for(const [x,z] of [[-.29,.64],[.075,.86]]) {
    rod(0x2a5365,[x,.86,.74],[.22,.74,z],.094)
    shape('round',0xffc17d,.23,.74,z,.073,.076,.08)
  }
  shape('cone',0xf2bd5c,-.115,1.237,.696,.42,.275,.42,.12,.1,-.12)
  shape('pole',0xb7733c,-.115,1.113,.685,.42,.034,.42,.12,.1,-.12)
  shape('round',0xb56a28,-.13,1.373,.71,.057,.047,.057)
  return mesh()
}

export function oar(batch) {
  const kit=batch()
  kit.rod(0x7d3925,[-.13,.1,0],[.97,-.82,0],.042)
  kit.shape('box',0xe79143,.93,-.75,0,.63,.09,.22,0,0,-.67)
  kit.shape('box',0xab4623,1.1,-.884,0,.1,.098,.225,0,0,-.67)
  const paddle=kit.mesh()
  paddle.position.set(.21,.76,.74)
  return paddle
}

function lantern(kit,x,h,z,r) {
  kit.shape('round',0xf73716,x,h,z,r,r*1.19,r)
  for(const s of [-1,1])kit.shape('pole',0xffb634,x,h+s*r,z,r*.57,.075,r*.57)
  kit.shape('pole',0xe44014,x,h-r*1.55,z,.036,r,.036)
}

export function lightBoat(batch) {
  const kit=batch()
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    kit.shape('nut',i%2?0xf79022:0xffce49,.24*Math.sin(a),.132,.24*Math.cos(a),.18,.185,.32,-.42,a)
  }
  kit.shape('pole',0xffd55c,0,.34,0,.233,.37,.233)
  kit.shape('cone',0xfff5c2,0,.74,0,.178,.48,.178,0,0,.12)
  return kit.mesh()
}

export function pavilion(batch) {
  const kit=batch(),x=0,z=0
  const {shape,rod,face}=kit
  for(let i=0;i<13;i++) shape('box',[0x9b5d36,0xc48049,0xd99556][i%3],x,.23,z-i*.284,2.43,.17,.267)
  for(const s of [-1,1]) {
    for(let j=0;j<3;j++) {
      const u=x+1.14*s,v=z-j*1.58
      shape('pole',0x633525,u,.45,v,.102,1.14,.102)
      shape('pole',0xf0b764,u,.91,v,.112,.13,.112)
      if(j===0) {
        rod(0x843a22,[u,1,v],[u,1.94,v],.055)
        rod(0x843a22,[u-.09*s,1.88,v],[u+.56*s,1.88,v],.058)
        lantern(kit,u+.4*s,1.53,v,.245)
      } else rod(0xa55029,[u,.72,v],[u,.72,v+1.58],.055)
    }
    for(const dz of [-3.1,-1.72]) {
      const u=x+s*.85,v=z+dz
      shape('pole',0xbc3821,u,1.16,v,.09,1.85,.09)
      shape('pole',0xffc464,u,.51,v,.11,.12,.11)
    }
  }
  // Swept tiled eaves and raised ridge ends.
  shape('box',0x73291e,x,1.96,z-2.42,2.42,.26,2.04)
  for(const s of [-1,1]) {
    const point=(i,f)=>[x+i*1.58,3.05-1.4*f+.43*f*f+.31*i**4*f,z-2.43+s*f*(1.36+.12*i**4)]
    for(let i=-12;i<12;i++) {
      const a=i/12,b=(i+1)/12
      for(let k=0;k<3;k++) {
        const f=k/3,g=(k+1)/3
        face(i%2?0x225163:0x386777,point(a,f),point(b,f),point(b,g),point(a,g))
      }
      rod(0xe0a251,point(a,1),point(b,1),.055)
    }
    rod(0x183d4b,[x,3.06,z-2.43],[x+1.58*s,3.06,z-2.43],.114)
    rod(0x183d4b,[x+1.43*s,3.06,z-2.43],[x+1.7*s,3.3,z-2.43],.09)
  }
  return kit.mesh()
}

export function riverbank(batch,game) {
  const kit=batch(),{shape,face,rod}=kit
  let seed=143+game.index*22+game.voyage
  const random=()=>((seed=seed*16807%2147483647)/2147483647)
  const pick=colors=>colors[Math.floor(random()*colors.length)]
  function reeds(x,z,scale) {
    for(let i=0;i<17;i++) {
      const a=random()*Math.PI*2, dx=Math.cos(a),dz=Math.sin(a)
      const u=x+dx*.34,v=z+dz*.34,h=(.31+random()*.72)*scale
      const t=[u+dx*.33,h,v+dz*.3]
      face(pick([0xb8b746,0x81a243,0xe3c056,0x518447]),[u,0,v],[u+.13,h*.4,v+.05],t)
      if(i%6===0) {
        const head=[u+dx*.13,h+.23,v]
        rod(0x7c8736,[u,0,v],head,.018)
        shape('nut',0xffe1a0,...head,.075,.265,.063,0,0,-dx*.41)
      }
    }
  }
  function tree(x,z,size,gold=false) {
    const h=size*1.5+.12
    const palette=gold?[0xb63f24,0xec8125,0xe35f17,0xd3841e]:
      [0x225b4e,0x448351,0x92a03c,0x5c903e]
    shape('pole',0x677032,x+.33,.158,z+.24,size*1.11,.022,size*.69)
    rod(0x564338,[x,.1,z],[x+.15,h,z],.083*size)
    for(const side of [1,-1]){
      rod(0x523829,[x,.15,z],[x-side*size*.21,.16,z+side*.26],.063*size)
      rod(0x674137,[x+.056,h*.44,z],[x+side*.49*size,h*.88,z+size*.12],.052*size)
    }
    for(let i=0;i<7;i++) {
      const a=i*2.4,u=x+Math.sin(a)*size*.48,v=z+Math.cos(a)*size*.42
      const y=h+(i*.103)*size
      rod(0x694636,[x,h*.69,z],[u,y,v],.052*size)
      shape('rock',pick(palette),u,y,v,size*(.39+.37*random()),size*.45,size*.55,0,a,.13)
      shape('nut',gold?0xffb435:0xa6b34b,u-.09,y+size*.27,v,size*.38,size*.19,size*.32,0,a,.08)
    }
  }
  function house(x,z,r) {
    shape('box',0xd1b16b,x,.13,z,3.8*r,.15,2.4*r)
    shape('box',0x9d7945,x+.12,.22,z+.13,2.98*r,.038,1.9*r)
    shape('box',0x916842,x,.26,z-1.08*r,3.78*r,.44,.105)
    shape('box',0xffe7b2,x,.76*r,z,2.6*r,1.3*r,1.46*r)
    for(const dir of [-1,1]) {
      shape('box',0x394f55,x,1.65*r,z+.46*r*dir,3.12*r,.16*r,1.25*r,dir*.51)
      for(let j=-8;j<=8;j++)rod(0x536568,
        [x+j*.18*r,2.02*r,z],[x+j*.18*r,1.45*r,z+dir*1.02*r],.041*r)
      shape('box',0x654436,x+dir*.79*r,.94*r,z+.742*r,.48*r,.48*r,.045)
      shape('box',0xdf962b,x+dir*.79*r,.97*r,z+.77*r,.35*r,.29*r,.02)
      lantern(kit,x+dir*1.12*r,1.17*r,z+.99*r,.115*r)
    }
    shape('box',0xb13a20,x,.7*r,z+.756*r,.59*r,1.07*r,.09)
    rod(0x263d42,[x-1.62*r,2.04*r,z],[x+1.62*r,2.04*r,z],.09*r)
  }
  for(const s of [-1,1]) {
    const edge=z=>s*(4.95+.33*Math.sin(z*1.51+s)+.29*Math.cos(z*.61))
    const trail=z=>s*(7.35+.59*Math.sin(z*.77+.4*s))
    for(let i=0;i<25;i++) {
      const z=7-i,x=edge(z)
      const strip=(a,b,color,h)=>face(color,[a(z),h,z],[b(z),h,z],[b(z-1),h,z-1],[a(z-1),h,z-1])
      strip(edge,()=>s*34,0x879339,.035)
      strip(trail,v=>trail(v)+s*.84,0xd8af69,.072)
      if(i%2===0) {
        rod(0x735232,[trail(z)-.13*s,0,z],[trail(z)-.13*s,.59,z],.064)
        rod(0x976c42,[trail(z)-.13*s,.41,z],[trail(z-1)-.13*s,.41,z-1],.054)
        rod(0x976c42,[trail(z-1)-.13*s,.41,z-1],[trail(z-2)-.13*s,.41,z-2],.054)
      }
      shape('rock',pick([0x435d61,0x718183,0x958764]),x,.025,z,.44+random()*.39,.2+random()*.52,.9,0,i,.12)
      shape('rock',pick([0x859538,0x98a63b,0x728d37]),x+s*.64,.075,z,1.07,.36+random()*.2,1.13)
      if(random()>.22)reeds(x-.31*s,z,.62+random()*.64)
      if(i%3===0&&z>-15)tree(x+s*1.11,z,.48+random()*.65,(i+3*s)%9===0)
      const pathX=trail(z)
      for(let n=0;n<5;n++) {
        const v=z-n*.19,a=pathX+s*(.14+.58*random())
        shape('nut',pick([0xc2985b,0xfad790,0xdab06e]),a,.081,v,.082,.014,.043)
        shape('nut',pick([0xdbb545,0xfcd778,0x938537]),pathX+s*(1.07+.6*random()),.17,v,.06,.23,.06,0,0,.32)
      }
      if(i%3===1) {
        for(let n=0;n<7;n++) {
          const r=.093+random()*.151
          const u=x-s*(.59+random()*.56),v=z+random()*.91
          shape('pole',pick([0x38836a,0x7daa4a]),u,.019,v,r,.025,r)
          if(!n)shape('nut',0xffada2,u,.13,v,.099,.152,.099)
        }
      }
      for(let j=0;j<3;j++){
        shape('nut',pick([0xb6aa3b,0x918c35,0x597839]),x+s*(.4+random()*1.49),.28,z+random(),.21,.32,.27)
      }
    }
    for(let i=0;i<8;i++) {
      const z=5.85-i*2.85
      const gold=i%3===1
      shape('box',gold?0xdca643:0xb9ab40,s*15,.067,z,9,.055,2.51)
      for(let j=0;j<7;j++)shape('box',gold?0xeec759:0x929438,s*15,.116,z+j*.35-1.1,9,.046,.154)
      if(z< -12||z> -4)tree((9.23+random()*.87)*s,z,.72+random()*.66,i%3===0)
      else tree((11.8+random()*.87)*s,z,.64+random()*.36,i%3===0)
      if(i%2===0)tree((12+random()*1.88)*s,z,1.3+random()*.77,true)
    }
    house(s*9.6,s===-1?-5.2:-8.8,.9)
    house(s*10.72,s===-1?-6.95:-11.02,.84)
    for(let j=0;j<18;j++) {
      const size=.68+random()*.98
      const x=s*(5.55+j*1.22)
      shape('rock',pick([0x436952,0x5a8773,0x547962]),x,.06,-16.11,size*1.42,size*.71,1.16)
      for(let j=0;j<3;j++) {
        const u=x+s*j*.38,h=.84+random()*.94
        shape('cone',pick([0x2f6457,0x23545a,0x417566]),u,h,-16.34,.44,h*.88,.43)
        shape('cone',0x4d7960,u,h*1.28,-16.34,.31,h*.68,.31)
      }
    }
  }
  for(const {x,y,r} of game.rocks) {
    shape('rock',0x334756,x,.03,-y,r,r*.8,r,.1,y,.05)
    shape('rock',0x82908a,x-.07,r*.29,-y,r*.87,r*.64,r*.83,.13,y,.24)
    shape('rock',0x9ca344,x-.09,r*.75,-y,r*.6,r*.21,r*.52,.03,y,.24)
    shape('rock',0x526165,x+r*.59,.13,-y+r*.44,r*.45,r*.54,r*.4)
    if(r>.78)reeds(x-r*.24,-y-.06,.71)
  }
  return kit.mesh()
}
