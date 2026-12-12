import * as T from 'three';

type SprayShot = {
  pitch: number;
  phase: number; flight: number; tide: number;
};

// The ribbons and loose drops sample the same two surfaces. Their age is a
// function of the shot, so dragging the clock backwards reverses every drop.
const flow = `
  uniform vec3 whale;
  uniform mat4 orientation;
  uniform vec2 flukes;
  uniform float pitch, phase, tide, air, surf;

  vec3 wake(float age, float edge, float lane) {
    float side = lane < .5 ? -1. : 1.;
    float lengthwise = age * (lane < .5 ? 5.45 : 4.18);
    float beat = 5. * phase - 3.4 * age;
    float twist = 4.5 * age + side * .87 + .5 * sin(beat);
    float span = edge * (.24 + .86 * age);
    // Launch inside each fluke at x=-3.35, then let older water lag the beat.
    // Apply the same two relative morphs and ZYX rotation as the whale.
    float z = side * (.87 + .48 * age) + span * cos(twist);
    float w = .783;
    float lag = smoothstep(0., .52, age);
    float lift = mix(flukes.x, sin(beat), lag);
    float curl = mix(flukes.y, cos(beat), lag);
    float y = .20 + .078 * side + .91 * w * lift + w * (.35 * z - .28 * w) * curl;
    z += .19 * w * lift;
    vec3 p = whale + mat3(orientation) * vec3(-3.35, y, z);
    p.x -= lengthwise * (.72 + .28 * cos(pitch));
    p.y += span * sin(twist) + .32 * sin(10. * age - 4. * phase + lane) * age
           - lengthwise * .65 * sin(pitch) - 3.85 * age * age;
    p.z += age * (.78 * sin(beat + lane) + .53 * cos(9. * age - 3. * phase));
    return p;
  }

  // A fan of ballistic arcs erupts at the breach and again at re-entry.
  vec3 crest(float age, float edge, float seed) {
    float bank = sign(whale.x);
    float theta = 6.283185 * seed + edge * (.07 + .15 * age);
    vec2 dir = vec2(cos(theta), sin(theta));
    float gust = .5 + .5 * sin(53. * seed + 5. * phase);
    float extent = .36 + age * (1.17 + 1.47 * gust);
    float height = (.47 + 1.47 * gust + .34 * sin(91. * seed)) * surf;
    height *= 1. + .12 * edge * sin(theta * 4. + phase * 12.);
    return vec3(bank * 5.6 + dir.x * extent + .48 * age,
                tide - .045 + 4. * age * (1. - age) * height,
                -3.9 + .73 * bank + dir.y * extent);
  }
`;

export function createSpray(scene: T.Scene, body: T.Mesh) {
  const uniforms = {
    orientation: {value: new T.Matrix4()}, flukes: {value: new T.Vector2()},
    whale: {value: body.position}, pitch: {value: 0}, phase: {value: 0},
    tide: {value: 0}, air: {value: 0}, surf: {value: 0},
  };
  let seed = 63149;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;

  // A single mesh carries both fluttering fluke edges and the thinner sea fans.
  const vertices: number[] = [], indices: number[] = [];
  for (let i = 0; i < 12; i++) {
    const lane = i < 2 ? i : 2 + random();
    const rows = i < 2 ? 60 : 24, cols = i < 2 ? 8 : 4;
    for (let u = 0; u <= rows; u++) {
      for (let v = 0; v <= cols; v++) {
        const n = vertices.length / 3;
        vertices.push(u / rows, 2 * v / cols - 1, lane);
        if (u && v) indices.push(n - cols - 2, n - 1, n, n, n - cols - 1, n - cols - 2);
      }
    }
  }
  const cloth = new T.BufferGeometry();
  cloth.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  cloth.setIndex(indices);
  const silk = new T.Mesh(cloth, new T.ShaderMaterial({
    uniforms, side: T.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true,
    vertexShader: flow + `
      varying vec3 ribbon;
      void main() {
        ribbon = position;
        vec3 point = position.z < 2. ? wake(position.x, position.y, position.z)
                                    : crest(position.x, position.y, position.z - 2.);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(point, 1.);
      }
    `,
    fragmentShader: `
      varying vec3 ribbon;
      uniform float phase, air, surf;
      void main() {
        float u = ribbon.x, v = ribbon.y, k = ribbon.z;
        float ripple = sin(12. * u - phase * 7. + k * 8.) * .13
                     + sin(23. * u - phase * 12. + 2. * v) * .045;
        float fold = v + ripple;
        float edge = 1. - smoothstep(.36, 1., abs(v));
        float silk = pow(.5 + .5 * cos(13. * fold + 2. * sin(5. * u + k)), 5.);
        float lace = pow(.5 + .5 * sin(39. * fold + 6. * u + 2. * sin(9. * v + phase * 4.)), 8.);
        float light = smoothstep(-.65, .6, sin(15. * u + k * 9. - phase * 9. + v));
        vec3 color = mix(vec3(.15,.54,.93), vec3(.36,.95,.99), .5 + .5 * sin(fold * 4. + k));
        color = mix(color, vec3(1.,.67,.47), smoothstep(.2,.73,fold) * light);
        color = mix(color, vec3(.93,1.,1.), .53 * silk + .28 * lace);
        float alpha = edge * (.18 + .34 * silk + .24 * lace) * (.64 + .36 * light);
        alpha *= smoothstep(0.,.09,u) * (1. - smoothstep(.26,1.,u));
        gl_FragColor = vec4(color, alpha * (k < 2. ? air : surf));
      }
    `,
  }));

  const drops = new T.BufferGeometry();
  const seeds = new Float32Array(760 * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = random();
  drops.setAttribute('position', new T.BufferAttribute(seeds, 3));
  const mist = new T.Points(drops, new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: flow + `
      varying vec4 tint;
      void main() {
        float a = position.x, b = position.y, c = position.z;
        bool airborne = c < .56;
        float age = fract(a + phase * (airborne ? 7. : 11.) / 6.2831853);
        float angle = 6.283185 * b;
        float spread = .15 + age * (1.1 + c);
        vec3 point;
        if (airborne) {
          point = wake(age, cos(angle), step(.28,c));
          point += spread * vec3(sin(43. * c), sin(angle) - .48, cos(57. * a));
        } else {
          point = crest(age, sin(85. * c), b);
          point.y += (c - .61) * 3.5 * age * (1. - age) * surf;
        }
        vec4 eye = modelViewMatrix * vec4(point, 1.);
        gl_Position = projectionMatrix * eye;
        float gem = pow(fract(41. * c), 5.);
        float haze = step(.88, c);
        gl_PointSize = clamp((44. + 164. * gem + 530. * haze) / max(1., -eye.z), 1., 52.);
        float bloom = smoothstep(0., .13, age) * (1. - smoothstep(.49, 1., age));
        float wink = .68 + .32 * sin(phase * 15. + a * 65.);
        vec3 hue = mix(vec3(.38,.86,1.), vec3(1.,.60,.28), smoothstep(.6,.81,fract(37. * b)));
        tint = vec4(hue, wink * bloom * (airborne ? air : surf) * (1. - .89 * haze));
      }
    `,
    fragmentShader: `
      varying vec4 tint;
      void main() {
        vec2 p = 2. * gl_PointCoord - 1.;
        float r = dot(p,p);
        float halo = .31 * exp(-4.6 * r);
        float core = 1. - smoothstep(.015,.16,r);
        gl_FragColor = vec4(mix(tint.rgb, vec3(1.), .52 * core), (halo + core) * tint.a);
      }
    `,
  }));
  silk.frustumCulled = mist.frustumCulled = false;
  mist.renderOrder = 1;
  scene.add(silk, mist);

  return ({pitch, phase, flight, tide}: SprayShot) => {
    uniforms.orientation.value.makeRotationFromQuaternion(body.quaternion);
    uniforms.flukes.value.fromArray(body.morphTargetInfluences!);
    uniforms.pitch.value = pitch;
    uniforms.phase.value = phase;
    uniforms.tide.value = tide;
    uniforms.air.value = T.MathUtils.smoothstep(flight, .12, .46);
    uniforms.surf.value = uniforms.air.value * (1 - T.MathUtils.smoothstep(flight, .56, .96));
    silk.visible = mist.visible = uniforms.air.value > 0;
  };
}
