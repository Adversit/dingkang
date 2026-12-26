// Fictional festival gates. Chainage is measured on the public village-to-town path.
export const landmarkMetres = Object.freeze([82, 1954, 3396, 5310]);
const titles = ['启程', '山风', '枣香', '归乡'];
const signs = [-1, 1];
const brass = 0xe89e39, light = 0xffdc7a, umber = 0x5e251d;
const wood = 0xb5391d, red = 0xe85529, jade = 0x178784, teal = 0x104856;
const slate = 0x203446, ivory = 0xf3dcaa;

function ease(from, to, x) {
  const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

export function landmarkApproach(m) {
  for (const gate of landmarkMetres) {
    const d = m - gate;
    if (d > -310 && d < 135) return ease(-310, -75, d) * (1 - ease(14, 135, d));
  }
  return 0;
}

// One stream of flat-shaded faces per moving part. The colour variation on
// each course of tiles and each facet of the column is baked into the mesh.
function brush(T) {
  const vertices = [], colours = [], inks = new Map();
  function quad(ink, a, b, c, d) {
    if (!inks.has(ink)) inks.set(ink, new T.Color(ink));
    const {r, g, b:blue} = inks.get(ink);
    vertices.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < 6; i++) colours.push(r, g, blue);
  }

  // Extrude a straight or slanted piece of joinery between two cross sections.
  function strip(ink, a, b, h, depth) {
    const corners = ([x, y, z]) => [
      [x, y-h, z+depth], [x, y+h, z+depth], [x, y+h, z-depth], [x, y-h, z-depth],
    ];
    const p = corners(a), q = corners(b);
    for (let i = 0; i < 4; i++) {
      const next = (i+1)%4;
      quad(ink, p[i], q[i], q[next], p[next]);
    }
    quad(ink, ...p);
    quad(ink, ...q.reverse());
  }
  function box(ink, x, y, z, w, h, depth) {
    strip(ink, [x-w/2, y, z], [x+w/2, y, z], h/2, depth/2);
  }

  // Lathe a profile around the vertical axis. The final field is the pigment
  // for the band that ends at this ring.
  function turned(x, z, rings, n = 10) {
    let last;
    for (const [height, radius, ink] of rings) {
      const row = [];
      for (let i = 0; i < n; i++) {
        const a = (i+.5)*Math.PI*2/n;
        row.push([x + Math.sin(a)*radius, height, z + Math.cos(a)*radius]);
      }
      if (last) {
        for (let i = 0; i < n; i++) {
          const j = (i+1)%n;
          quad(Array.isArray(ink) ? ink[i%ink.length] : ink, last[i], last[j], row[j], row[i]);
        }
      }
      last = row;
    }
  }
  function finish() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colours, 3));
    g.computeVertexNormals();
    return g;
  }
  return {box, strip, turned, quad, finish, vertices};
}

function roof({quad, strip, box}, x, y, width, depth, rise, tiles) {
  const half = width/2;
  const palette = [0x425865, 0x4b6476, 0x526575, 0x345062, 0x354958, 0x4a5868];
  // Tile gutters fan out at the hips; the outer corners lift away from the
  // lintel. Paint both the top and the soffit so the overhang has real depth.
  for (const side of signs) {
    function at(i, v, lift = 0, over = 0) {
      const u = i*2/tiles-1;
      const hip = Math.abs(u)**3;
      const curve = rise*((1-v)**1.75 + hip*(.13+.38*v*v));
      return [x+half*u*(.72+.28*v), y+curve+lift, side*(v*depth+over)];
    }
    const courses = 6;
    for (let i = 0; i < tiles; i++) {
      for (let j = 0; j < courses; j++) {
        const v = j/courses, t = (j+1)/courses;
        const tone = palette[(i*17+j*13+(i%3)*j)%palette.length];
        quad(tone, at(i,v), at(i+1,v), at(i+1,t), at(i,t));
        quad(0x80939a, at(i,v), at(i+.13,v,.12), at(i+.13,t,.12), at(i,t));
        quad(slate, at(i+.13,v,.12), at(i+.32,v), at(i+.32,t), at(i+.13,t,.12));
        quad(umber, at(i,t,-.84), at(i+1,t,-.84), at(i+1,v,-.84), at(i,v,-.84));
      }
      quad(slate, at(i,1), at(i+1,1), at(i+1,1,-.38), at(i,1,-.38));
      quad(brass, at(i,1,-.38), at(i+1,1,-.38), at(i+1,1,-.6), at(i,1,-.6));
      quad(wood, at(i,1,-.6), at(i+1,1,-.6), at(i+1,1,-.84), at(i,1,-.84));
      const [u,h,w] = at(i+.13, 1, -.1, .09);
      box(0xa3afad, u, h, w, .31, .31, .29);
    }
    for (const i of [0, tiles]) {
      for (let j = 0; j < courses; j++) {
        const v = j/courses, t = (j+1)/courses;
        quad(teal, at(i,v,.22), at(i,t,.22), at(i,t,-.84), at(i,v,-.84));
        strip(brass, at(i,v,.22), at(i,t,.22), .14, .2);
      }
    }
  }
  // Swept ridge and gilt cloud finials.
  for (const side of signs) {
    let p = [x, y+rise+.14, 0];
    for (let i = 1; i <= 6; i++) {
      const u = i/6;
      const q = [x+side*u*.72*half, y+rise*(1+.13*u**3)+.14, 0];
      strip(teal, p, q, .45, .54);
      strip(light, [p[0],p[1]+.48,0], [q[0],q[1]+.48,0], .105, .52);
      p = q;
    }
    const [a,b] = p;
    const curl = [[.3,.51],[1.24,1.58],[1.31,2.15],[.55,2.51],[-.33,2.16],[-.52,1.72]];
    for (const [dx,dy] of curl) {
      const q = [a+side*dx*width/33,b+dy*width/33,0];
      strip(brass,p,q,.23,.35);
      p = q;
    }
  }
}

function bracket({box,strip}, x, y, size) {
  // Three ascending tiers of interlocking transverse and cantilever arms.
  const tier = (t, span, width, ink) => {
    const v = y+t*size;
    box(ink,x,v,0,span*size,.62*size,width*size);
    box(light,x,v-.32*size,0,span*size,.13*size,width*size+.12);
    for (const side of signs) {
      const u = x+side*span*.39*size;
      box(wood,u,v+.49*size,0,.85*size,.42*size,width*size+1.3*size);
      strip(jade, [u,v+.19*size,width*.5*size], [u+side*.54*size,v+.68*size,width*.5*size], .19*size, .2*size);
    }
  };
  tier(0,2.5,3.7,teal);
  tier(.93,4.1,5.4,red);
  tier(1.86,5.8,7.6,teal);
}

function lattice({box,strip}, x, y, z, width, height, cells) {
  box(teal,x,y,z,width,height,.55);
  for (const side of signs) {
    box(brass,x,y+side*(height/2-.08),z+.3,width,.17,.23);
    box(wood,x+side*width*.5,y,z,.26,height,.86);
  }
  for (let i = 0; i < cells; i++) {
    const a = x-width/2+i*width/cells;
    const b = a+width/cells;
    const u = (a+b)*.5;
    for (const side of signs) {
      const v = [u,y+side*(height*.5-.14),z+.39];
      strip(ivory,[a,y,z+.39],v,.13,.095);
      strip(ivory,v,[b,y,z+.39],.13,.095);
    }
    box(jade,u,y,z+.38,.48,.5,.19);
  }
}

function guardian({turned,box}, x, z) {
  const stone = 0xbfc2b3, silver = 0xdedbc4, blue = 0x818e91;
  // Little stone lions at the feet of the outer columns. The layered mane
  // and wide muzzle keep their silhouette readable in a travelling shot.
  function bead(a,y,d,r,ink) {
    turned(x+a,z+d,[[y-r,.06],[y-r*.44,r*.93,ink],[y+r*.44,r,ink],[y+r,.06,ink]],7);
  }
  box(blue,x,-.24,z,3.42,1.64,3.28);
  box(silver,x,.67,z,3.66,.28,3.49);
  box(stone,x,.99,z,3.15,.43,3.12);
  box(silver,x,1.3,z,3.58,.26,3.46);
  turned(x,z-.34,[[1.39,1.19],[2.31,1.27,blue],[3.57,.89,stone],[3.76,1.09,wood],[4,.88,brass]],9);
  for (const side of signs) {
    const a = side*.66;
    turned(x+a,z+.64,[[1.46,.52],[3.01,.41,silver],[3.33,.18,stone]],7);
    bead(a,1.72,1.1,.47,stone);
    bead(side*.96,4.85,.01,.46,blue);
    bead(side*1.29,4.29,-.42,.42,stone);
    bead(side*1.1,3.81,-.27,.4,blue);
    bead(side*.6,5.18,-.27,.52,stone);
  }
  bead(0,4.17,.16,1.18,stone);
  bead(0,5.41,-.24,.42,blue);
  for (const side of signs) {
    bead(side*.42,4.29,1.22,.19,slate);
    bead(side*.28,3.87,1.32,.4,silver);
    box(silver,x+side*.45,4.59,z+1.11,.69,.2,.28);
  }
  bead(0,4.14,1.64,.21,slate);
  bead(0,3.34,1.04,.29,brass);
}

function woodwork(T) {
  const b = brush(T);
  const {box,turned,strip} = b;
  const feet = [];
  function onGround(x,z,build) {
    const start = b.vertices.length;
    build();
    const heights = [];
    for (let n = start+1; n < b.vertices.length; n+=3) heights.push(b.vertices[n]);
    feet.push({x,z,start:start/3,heights});
  }
  for (const x of [-21,-9,9,21]) {
    const outer = Math.abs(x) > 10;
    const top = outer ? 14.8 : 25.4;
    const r = outer ? .99 : 1.18;
    turned(x,0,[
      [-1.7,r],[3.11,r,wood],[3.16,r+.13,brass],[3.57,r+.13,light],[3.66,r,brass],
      [top-2,r*.89,[wood,red,wood,0x962519]],[top-1.9,r,brass],
      [top-1.41,r,light],[top-1.3,r,umber],[top,r,red],
    ],12);
    onGround(x,0,() => {
      box(0x666058,x,-.78,0,4.58,2.84,4.58);
      box(0xd4c6a9,x,.8,0,4.64,.4,4.64);
      box(0x999483,x,1.36,0,3.77,.74,3.77);
      box(ivory,x,1.89,0,4.04,.35,4.04);
      turned(x,0,[[1.98,1.41],[2.26,1.68,0x868982],[2.56,1.64,0xc7c2ae],[2.79,r,ivory]]);
    });
    bracket(b,x,top-(outer?1.7:2.3),outer?.82:1.15);
  }
  for (const side of signs) {
    const x = side*15;
    onGround(x,4.86,() => guardian(b,x,4.86));
    box(umber,x,9.32,0,13.6,.83,2.74);
    box(brass,x,9.84,0,13.6,.24,2.94);
    lattice(b,x,11.02,1.02,11.65,2.18,4);
    box(wood,x,12.47,0,13.6,.6,3);
    box(umber,x,13.91,0,14.1,2.3,2.62);
    box(teal,x,15.46,0,15.36,1.7,5.26);
    bracket(b,x,13,.86);
    roof(b,side*17.9,16.28,19.42,4.65,3.46,18);
    // A swallow-tail brace at either shoulder of the central opening.
    strip(umber,[side*9,11,0],[side*4.8,16.4,0],.87,.82);
    strip(brass,[side*9,11,.83],[side*4.8,16.4,.83],.17,.1);
    box(jade,side*7,15.22,0,3.8,1.37,1.28);
    bracket(b,side*3.13,23.34,.99);
    box(wood,side*11,21.42,0,.89,5.7,1.09);
    lattice(b,side*9.86,20.18,1.21,4.23,3.88,2);
  }
  box(umber,0,16.96,0,24,1.5,3.2);
  box(brass,0,16.52,1.66,24,.27,.26);
  box(wood,0,20.12,0,18,5.46,2);
  box(red,0,22.83,0,24,1.12,3.2);
  box(light,0,22.85,1.68,23,.23,.29);
  box(umber,0,24.77,0,22.4,2.78,2.92);
  box(teal,0,26.16,0,27.5,1.37,7);
  box(brass,0,26.14,3.56,27.5,.23,.19);
  box(wood,0,20.34,2,15.88,6.39,1.38);
  roof(b,0,27.21,32.8,6.8,5.37,32);
  turned(0,0,[[32.93,.7],[33.59,.72,brass],[34.51,.13,light]],8);
  return {geometry:b.finish(),feet};
}

function lantern(T) {
  const b = brush(T);
  b.turned(0,0,[
    [-7.24,.62],[-5.38,.17,[0xa41717,red,0xff8237]],[-5.19,.3,brass],
    [-5.02,.3,light],[-4.8,.09,wood],[-4.72,.72,brass],[-4.37,.72,light],
    [-4.31,.55,umber],[-3.99,1.21,red],[-3.49,1.71,0xff6434],
    [-3.04,1.91,[red,0xff9723,0xff631e]],[-2.51,1.97,[0xff962b,0xffb834,0xff982e]],[-1.98,1.91,[0xffb323,0xff962b]],
    [-1.53,1.71,0xff922d],[-1.03,1.21,0xff6434],[-.71,.55,red],
    [-.65,.79,brass],[-.25,.79,light],[-.23,.09,wood],[.51,.09,brass],
  ],12);
  for (const s of signs) {
    b.strip(wood,[s*.09,-5.29,0],[s*1.15,-6.94,0],.14,.29);
    b.strip(brass,[s*.31,-5.66,.51],[s*.89,-6.96,.44],.065,.05);
  }
  for (const y of [-3.51,-1.51]) {
    b.turned(0,0,[[y-.09,1.84],[y+.09,1.84,0xffde77]],12);
  }
  return b.finish();
}

function inscription(T) {
  const tile = document.createElement('canvas');
  tile.width = 768;
  tile.height = 312;
  const ctx = tile.getContext('2d');
  const texture = new T.CanvasTexture(tile);
  texture.colorSpace = T.SRGBColorSpace;
  function paint(i) {
    ctx.save();
    ctx.fillStyle = ['#203e50','#105456','#773020','#253c64'][i];
    ctx.fillRect(0,0,768,312);
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#efac44';
    ctx.strokeRect(6,6,756,300);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffe8a5';
    ctx.strokeRect(23,23,722,266);
    ctx.lineWidth = 8;
    ctx.translate(384,156);
    for (const s of signs) {
      ctx.save();
      ctx.scale(s,1);
      ctx.beginPath();
      ctx.moveTo(350,17);
      ctx.lineTo(274,17);
      ctx.bezierCurveTo(224,17,241,-40,267,-30);
      ctx.bezierCurveTo(271,-77,345,-66,331,-25);
      ctx.bezierCurveTo(327,-4,288,-11,301,-34);
      ctx.moveTo(317,36);
      ctx.lineTo(252,36);
      ctx.bezierCurveTo(289,41,299,84,261,73);
      ctx.stroke();
      ctx.restore();
    }
    ctx.font = 'bold 224px KaiTi,"STKaiti","SimSun",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffde7a';
    ctx.shadowColor = '#511b13';
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 5;
    ctx.fillText(titles[i],0,9);
    ctx.restore();
    texture.needsUpdate = true;
  }
  return {texture, paint};
}

// Project the silhouette onto the terrain as ink. The scene caches real
// shadow maps across long stretches, so writing a transient gate there would
// leave a ghost at its previous location when the user drags the timeline.
function underpainting(T, feet) {
  const tile = document.createElement('canvas');
  tile.width = 384;
  tile.height = 256;
  const ctx = tile.getContext('2d');
  const map = new T.CanvasTexture(tile);
  map.colorSpace = T.SRGBColorSpace;
  const geo = new T.PlaneGeometry(96,64,32,22).rotateX(-Math.PI/2);
  const shade = new T.Mesh(geo,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  ctx.setTransform(4,0,0,4,192,128);
  function cast(dx, dz, ground) {
    ctx.clearRect(-48,-32,96,64);
    ctx.save();
    ctx.fillStyle = ctx.strokeStyle = '#32213b';
    ctx.filter = 'blur(2px)';
    for (const side of signs) {
      for (const [x,h] of [[9,23],[21,16]]) {
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(side*x,0);
        ctx.lineTo(side*x+dx*h,dz*h);
        ctx.stroke();
      }
      ctx.fillRect(side*17.9+dx*16-9.7,dz*16-4.7,19.4,9.4);
    }
    ctx.fillRect(dx*27-16.4,dz*27-6.8,32.8,13.6);
    ctx.restore();
    for (const {x,z} of feet) {
      const ink = ctx.createRadialGradient(x,z,1,x,z,5);
      ink.addColorStop(0,'#160f17');
      ink.addColorStop(1,'#160f1700');
      ctx.fillStyle = ink;
      ctx.fillRect(x-5,z-5,10,10);
    }
    map.needsUpdate = true;
    const soil = geo.attributes.position;
    for (let j = 0; j < soil.count; j++) soil.setY(j,ground(soil.getX(j),soil.getZ(j))+.62);
    soil.needsUpdate = true;
  }
  return {shade,cast};
}

// Both lamp coronas share a single additive pass, disabled by daylight.
function nightGlow(T) {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 64;
  const ctx = tile.getContext('2d');
  const wash = ctx.createRadialGradient(32,32,0,32,32,32);
  wash.addColorStop(0,'#ffe269d4');
  wash.addColorStop(.32,'#ff9b44a1');
  wash.addColorStop(.57,'#ff671e54');
  wash.addColorStop(1,'#ff531400');
  ctx.fillStyle = wash;
  ctx.fillRect(0,0,64,64);
  const map = new T.CanvasTexture(tile);
  map.colorSpace = T.SRGBColorSpace;
  const glow = new T.BufferGeometry();
  glow.setAttribute('position',new T.Float32BufferAttribute([-17.4,13.97,6.9,17.4,13.97,6.9],3));
  return new T.Points(glow,new T.PointsMaterial({
    size:22,map,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  }));
}

function build(T) {
  const root = new T.Group();
  const {geometry,feet} = woodwork(T);
  const timber = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,forceSinglePass:true});
  const body = new T.Mesh(geometry,timber);
  const {shade,cast} = underpainting(T,feet);
  const {texture,paint} = inscription(T);
  const board = new T.Mesh(new T.PlaneGeometry(15.66,6.35),new T.MeshBasicMaterial({map:texture,transparent:true}));
  board.position.set(0,20.34,2.72);
  const lamp = new T.Mesh(lantern(T),new T.MeshBasicMaterial({vertexColors:true,transparent:true,forceSinglePass:true,side:T.DoubleSide}));
  const lights = [lamp,lamp.clone()];
  lights.forEach((mesh,i) => mesh.position.set(signs[i]*17.9,15.6,4.34));
  const glow = nightGlow(T);
  shade.renderOrder = -1;
  board.renderOrder = lamp.renderOrder = lights[1].renderOrder = 1;
  glow.renderOrder = 2;
  root.add(body,shade,board,glow,...lights);

  function place(id, {x,z,heading}, groundAt) {
    const h = groundAt(x,z);
    root.position.set(x,h,z);
    root.rotation.y = heading+Math.PI;
    const s = Math.sin(root.rotation.y), c = Math.cos(root.rotation.y);
    const localGround = (u,v) => groundAt(x+c*u+s*v,z-s*u+c*v)-h;
    // Keep the lintels level and seat each stepped plinth on its own slope.
    const post = geometry.attributes.position;
    for (const foot of feet) {
      const offset = localGround(foot.x,foot.z);
      for (let n = 0; n < foot.heights.length; n++) post.setY(foot.start+n,foot.heights[n]+offset);
    }
    post.needsUpdate = true;
    // Inverse yaw of the sun's horizontal shadow direction (-1400,2100,-950).
    cast((c*1400-s*950)/2100,(s*1400+c*950)/2100,localGround);
    paint(id);
    root.name = '游戏创作 · '+titles[id];
  }

  const materials = [timber,board.material,lamp.material,shade.material];
  function frame(seconds, opacity, evening) {
    glow.visible = evening;
    glow.material.opacity = opacity*.78;
    for (let i = 0; i < lights.length; i++) {
      lights[i].rotation.z = .105*Math.sin(3.4*seconds+i*.45) + .045*Math.sin(5.53*seconds);
      lights[i].rotation.x = .062*Math.sin(2.45*seconds+i*.72);
    }
    for (const material of materials) material.opacity = opacity;
    shade.material.opacity *= .29;
  }

  function release() {
    root.removeFromParent();
    for (const mesh of [body,board,shade,lamp,glow]) {
      mesh.geometry.dispose();
      mesh.material.map?.dispose();
      mesh.material.dispose();
    }
  }
  return {root, place, frame, release};
}

export function makeLandmarks(T, scene, {path}, groundAt) {
  let gate, current = -1;
  function frame({airborne, progress, game, seconds, evening = false}) {
    const id = airborne ? landmarkMetres.findIndex(m =>
      m <= path.length && progress > m-360 && progress < m+83) : -1;
    let opacity = 0;
    if (id >= 0) {
      const m = landmarkMetres[id], d = progress-m;
      opacity = ease(-360,-225,d) * (1-ease(64,83,d));
      // Never introduce the next gateway into the previous ring's approach.
      if (game) {
        const previous = game.gates.findLast(g => g.m < m);
        if (previous) opacity *= ease(previous.m,previous.m+51,progress);
      }
    }
    if (opacity <= .001) {
      if (gate) gate.root.visible = false;
      return false;
    }
    if (!gate) {
      gate = build(T);
      scene.add(gate.root);
    }
    if (current !== id) {
      gate.place(id,path.locate(landmarkMetres[id]),groundAt);
      current = id;
    }
    gate.frame(seconds,opacity,evening);
    gate.root.visible = true;
    return true;
  }
  return {frame, dispose() {
    gate?.release();
    gate = undefined;
    current = -1;
  }};
}
