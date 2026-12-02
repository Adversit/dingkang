import type * as Three from 'three';

export type SpatialTheme = 'classic' | 'night-harbor' | 'kinetic';
type ThreeLibrary = typeof Three;
type Pose = (time: number, x: number, y: number, aspect: number, dpr: number, compact: boolean) => void;

function daylight(T: ThreeLibrary, scene: Three.Scene): Pose {
  const glass = new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec3 vNormal, vPosition;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vPosition = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 vNormal, vPosition;
      void main() {
        vec3 n = normalize(vNormal);
        float edge = pow(1. - abs(n.z), 1.8);
        float facet = dot(n, normalize(vec3(-.5,.8,.4)));
        float band = smoothstep(.35,.8, sin(vPosition.y * 4.5 + n.x * 5.));
        vec3 color = mix(vec3(.56,.78,.88), vec3(.91,.96,.99), facet * .5 + .5);
        color = mix(color, vec3(.63,.66,.96), band * edge * .8);
        gl_FragColor = vec4(color, .28 + .33 * edge + .13 * abs(facet));
      }`,
  });
  const edge = new T.LineBasicMaterial({color: 0x80a2bd, transparent: true, opacity: .49});
  const crystals = [
    {size: .79, x: .05, y: .02, shape: new T.IcosahedronGeometry(1, 0)},
    {size: .41, x: .64, y: .29, shape: new T.OctahedronGeometry(1, 0)},
    {size: .29, x: -.58, y: -.51, shape: new T.OctahedronGeometry(1, 0)},
    {size: .16, x: -.82, y: .62, shape: new T.IcosahedronGeometry(1, 0)},
  ].map(({size, x, y, shape}) => {
    const mesh = new T.Mesh(shape, glass);
    mesh.add(new T.LineSegments(new T.EdgesGeometry(shape), edge));
    mesh.scale.set(size, size * 1.15, size);
    scene.add(mesh);
    return {mesh, x, y};
  });
  return (time, pointerX, pointerY, aspect) => {
    crystals.forEach(({mesh, x, y}, index) => {
      mesh.rotation.set(.28 + index * .7, -.55 + time * .06 + index * 1.4, .3 + index * .41);
      mesh.position.set(x * aspect + pointerX * .09, y + Math.sin(time * .23 + index) * .035 + pointerY * .07, 0);
    });
  };
}

function harbor(T: ThreeLibrary, scene: Three.Scene): Pose {
  const uniforms = {uTime: {value: 0}, uPointer: {value: new T.Vector2()}, uDpr: {value: 1}};
  const water = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms,
    vertexShader: `varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `
      uniform float uTime; uniform vec2 uPointer; varying vec2 vUv;
      void main(){
        vec2 p=vUv + uPointer*.006;
        float depth=clamp((.53-p.y)/.53,0.,1.);
        float lane=exp(-pow((p.x-.71+sin(p.y*21.+uTime*.15)*.026)/(depth*.19+.04),2.));
        float ripples=sin(p.y*193.+sin(p.x*41.+uTime*.39)*2.+uTime*.93);
        float crest=pow(ripples*.5+.5,8.)*(.4+.6*pow(sin(p.x*119.+p.y*19.-uTime*.62)*.5+.5,3.));
        float alpha=(crest*(.16+.76*lane)+lane*.07)*smoothstep(0.,.09,depth);
        vec3 color=mix(vec3(.12,.60,.80),vec3(.85,.91,.52),lane*.66);
        gl_FragColor=vec4(color,alpha);
      }`,
  }));
  water.frustumCulled = false;
  scene.add(water);

  const points = new T.BufferGeometry();
  const count = 160, positions = [], seeds = [];
  let seed = 9721;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < count; i++) {
    positions.push(random() * 2 - 1, random() * 1.65 - .63, 0);
    seeds.push(random());
  }
  points.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  points.setAttribute('aSeed', new T.Float32BufferAttribute(seeds, 1));
  const lanterns = new T.Points(points, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms,
    vertexShader: `
      attribute float aSeed; uniform float uTime,uDpr; uniform vec2 uPointer; varying float vSeed,vLight;
      void main(){
        vSeed=aSeed; vLight=.7+.3*sin(uTime*.58+aSeed*62.);
        vec2 drift=vec2(sin(uTime*.15+aSeed*57.),cos(uTime*.18+aSeed*27.))*.009;
        gl_Position=vec4(position.xy+drift+uPointer*(.003+.012*aSeed),0.,1.);
        gl_PointSize=(2.+pow(aSeed,4.)*7.)*uDpr;
      }`,
    fragmentShader: `
      varying float vSeed,vLight; void main(){
        float r=length(gl_PointCoord-.5)*2.;
        vec3 light=mix(vec3(.22,.72,.98),vec3(.94,.96,.50),step(.65,vSeed));
        gl_FragColor=vec4(light,(exp(-r*r*5.)+.25*exp(-r*r*25.))*vLight);
      }`,
  }));
  lanterns.frustumCulled = false;
  lanterns.renderOrder = 1;
  scene.add(lanterns);
  return (time, x, y, _aspect, dpr, compact) => {
    uniforms.uTime.value = time;
    uniforms.uPointer.value.set(x, y);
    points.setDrawRange(0, compact ? 80 : 160);
    uniforms.uDpr.value = dpr;
  };
}

function orbit(T: ThreeLibrary, scene: Three.Scene): Pose {
  const sculpture = new T.Group();
  scene.add(sculpture, new T.HemisphereLight(0xe9eaff, 0x16204d, 1.65));
  for (const [color, x, y, intensity] of [[0xffffff, -3, 4, 4], [0x46deff, 3, 1, 4.8], [0x9c76ff, -2, -4, 6]]) {
    const lamp = new T.DirectionalLight(color, intensity);
    lamp.position.set(x, y, 3);
    scene.add(lamp);
  }
  const alloy = new T.MeshPhysicalMaterial({color: 0x9395e6, metalness: .72, roughness: .25, clearcoat: 1, iridescence: .5});
  const cyan = new T.MeshPhysicalMaterial({color: 0x91dbef, metalness: .7, roughness: .3, clearcoat: 1});
  const enamel = new T.MeshPhysicalMaterial({color: 0x6f70c9, metalness: .48, roughness: .2, flatShading: true, iridescence: .5});
  const glint = new T.MeshBasicMaterial({color: 0xa4f7ff});
  const tracer = new T.MeshBasicMaterial({color: 0xada8fb, transparent: true, opacity: .52});
  const core = new T.Mesh(new T.IcosahedronGeometry(.24, 0), enamel);
  sculpture.add(core);
  const nodeGeometry = new T.SphereGeometry(.036, 12, 8);
  const rings = [
    {r: .86, tube: .026, x: .99, y: -.35, z: -.25, material: alloy},
    {r: .68, tube: .052, x: .43, y: 1.1, z: -.46, material: cyan},
    {r: .49, tube: .045, x: 1.05, y: -.62, z: .7, material: alloy},
  ].map(({r, tube, x, y, z, material}) => {
    const frame = new T.Group();
    frame.rotation.set(x, y, z);
    frame.add(new T.Mesh(new T.TorusGeometry(r, tube, 12, 96), material));
    const node = new T.Mesh(nodeGeometry, glint);
    frame.add(node);
    sculpture.add(frame);
    return {frame, node, r, x, y};
  });
  for (const tilt of [-.23, .18]) {
    const axis = new T.Mesh(new T.TorusGeometry(.99, .004, 6, 96), tracer);
    axis.rotation.set(1.02, tilt, .27);
    sculpture.add(axis);
  }
  return (time, x, y) => {
    sculpture.rotation.set(.11 + y * .12, .29 + x * .18, -.17 + Math.sin(time * .18) * .06);
    sculpture.scale.setScalar(.99);
    core.rotation.set(time * .12, time * .19, -.3);
    rings.forEach(({frame, node, r, x: tiltX, y: tiltY}, i) => {
      frame.rotation.x = tiltX + Math.sin(time * .14 + i) * .13;
      frame.rotation.y = tiltY + time * (.035 + i * .016);
      const phase = time * (.22 + i * .012) + i * 2.1;
      node.position.set(r * Math.cos(phase), r * Math.sin(phase), 0);
    });
  };
}

export function createSpatialArt(T: ThreeLibrary, theme: SpatialTheme, scene: Three.Scene): Pose {
  if (theme === 'classic') return daylight(T, scene);
  if (theme === 'night-harbor') return harbor(T, scene);
  return orbit(T, scene);
}
