// Midnight, dawn, noon, sunset. Three converts these sRGB swatches to linear light.
// Each row supplies zenith, horizon, open water, reef and key light respectively.
export const seaPalette = [
  [0x050927, 0x265199, 0x041232, 0x007995, 0xc3eaff],
  [0x5056aa, 0xffb666, 0x123d74, 0x29bfae, 0xffd487],
  [0x0667be, 0x92dbff, 0x005793, 0x12cbba, 0xfff5d8],
  [0x61265b, 0xff8049, 0x102e62, 0x10a8ab, 0xffb451],
];

const fragmentHeader = `
  varying vec3 pos;
  uniform float night, phase;
  uniform vec3 top, bottom, deep, shallow, glow, orb;

  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031, .1030, .0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  float noise2d(vec2 p) {
    vec2 cell = floor(p), f = fract(p);
    f = f * f * (3. - 2. * f);
    return mix(mix(hash(cell), hash(cell + vec2(1., 0.)), f.x),
               mix(hash(cell + vec2(0., 1.)), hash(cell + 1.), f.x), f.y);
  }
`;

export const skyFragment = fragmentHeader + `
  // Offset the stars within each cell. The larger stars have diffraction spikes.
  float stars(vec2 uv, float radius, float threshold) {
    vec2 cell = floor(uv);
    float seed = hash(cell);
    vec2 point = fract(uv) - .22 - .56 * vec2(hash(cell + 9.), hash(cell - 5.));
    float size = radius * (.56 + .44 * fract(47. * seed));
    float aa = max(.01, .56 * fwidth(uv.y));
    float disc = 1. - smoothstep(size - aa, size + aa, length(point));
    vec2 delta = abs(point) / size;
    float rays = max(0., 1. - min(delta.x, delta.y) * 3.) *
                 max(0., 1. - max(delta.x, delta.y) * .22);
    return step(threshold, seed) * (disc + .55 * rays) *
           (.68 + .32 * sin(phase * 4. + seed * 481.));
  }

  void main() {
    vec3 d = normalize(pos - cameraPosition);
    float h = max(0., d.y);
    vec2 uv = vec2(atan(d.x, -d.z), d.y);
    float dist = length(d - orb);
    float dusk = smoothstep(.4, .9, bottom.r);
    float grad = smoothstep(-.02, mix(.38, .22, dusk), h);
    vec3 tint = mix(sqrt(bottom), sqrt(top), grad);
    vec3 col = tint * tint;

    // Cirrus catches the light along its lower edge, leaving the sun unobstructed.
    vec2 drift = vec2(sin(phase), cos(phase));
    vec2 bank = vec2(uv.x * 5.4, uv.y * 53. + 1.3 * sin(5. * uv.x)) + drift;
    float clouds = .68 * noise2d(bank) + .32 * noise2d(bank * 2.47 + 3.);
    float edge = smoothstep(.56, .73, clouds) * (1. - smoothstep(.73, .86, clouds));
    col += (1. - night) * (1. - smoothstep(.14, .31, h)) * edge *
           mix(vec3(.24, .35, .42), vec3(.45, .13, .04), dusk);
    col += dusk * vec3(.35, .14, .014) * exp(-8. * abs(h - .046));

    // A crooked dust lane crosses a wider blue emission cloud. Rotate the noise
    // between octaves so its grid cannot line up with the curvature of the sky.
    float lane = uv.y - .22 - .137 * sin(2.63 * uv.x + .13 * drift.x);
    vec2 q = vec2(uv.x, lane) * vec2(6., 15.) + .22 * drift;
    mat2 twist = mat2(1.64, 1.23, -1.23, 1.64);
    float dust = noise2d(q) * .50 + noise2d(twist * q) * .29 +
                 noise2d(twist * twist * q) * .15 + noise2d(9.7 * q) * .06;
    float ribbon = lane + (dust - .5) * .15;
    float veil = exp(-abs(ribbon) * 13.) * smoothstep(.22, .81, dust);
    float core = exp(-abs(ribbon + .028) * 52.) * smoothstep(.4, .76, dust);
    float dark = exp(-abs(ribbon - .007) * 132.);
    vec3 nebula = mix(vec3(.012, .174, .35), vec3(.145, .047, .33),
                      smoothstep(-.055, .075, ribbon));
    float lights = stars(uv * 44., .073, .933);
    float embers = stars(uv * 130. + 17., .107, .954);
    float darkness = night * night * smoothstep(.012, .135, h);
    col += darkness * (nebula * veil * (1. - .68 * dark) + core * vec3(.031, .092, .15));
    col += darkness * (lights * vec3(.9, .96, 1.) + embers * (.11 + veil) * vec3(.63, .79, 1.));

    float size = mix(.046, .038, night);
    float disk = 1. - smoothstep(size - .0008, size + .0008, dist);
    float halo = exp(-max(0., dist - size) * 28.);
    vec3 aura = mix(vec3(1., .41, .053), vec3(.073, .29, .68), night);
    col += aura * (.55 * exp(-dist * 7.5) + .53 * halo);
    vec3 face = mix(vec3(1.5, 1.17, .69), vec3(.81, .943, 1.), night);
    col = mix(col, face + .21 * smoothstep(.024, .045, dist), disk);
    gl_FragColor = vec4(col, 1.);
    #include <colorspace_fragment>
  }
`;

export const oceanFragment = fragmentHeader + `
  void main() {
    vec2 p = pos.xz;
    vec3 ray = normalize(pos - cameraPosition);
    vec2 view = normalize(ray.xz);
    vec2 across = vec2(-view.y, view.x);
    float range = length(p);

    // The swells and capillary ripples travel in different directions. All time
    // terms are periodic so that 00:00 and 24:00 yield the same wave field.
    vec2 q = mat2(.98, -.2, .2, .98) * p;
    float swell = sin(2.46 * q.y + .76 * sin(1.3 * q.x + phase * 3.) - phase * 8.);
    vec2 current = vec2(sin(phase * 3.), cos(phase * 2.));
    vec2 uv = q * vec2(1.37, 6.8) + current + vec2(.17, .65) * swell;
    float broad = noise2d(uv);
    float fine = noise2d(uv * vec2(3.17, 2.41) - 2. * current + broad * 1.34);
    float ripple = mix(broad, fine, .37);
    float chop = ripple - .5 + swell * .075;
    float ridge = smoothstep(.53, .79, ripple);
    float sparkle = smoothstep(.66, .86, fine) * smoothstep(.49, .78, broad);
    float r = length((p - vec2(.25, -.3)) * vec2(.88, 1.19)) + .19 * chop;
    float reef = 1. - smoothstep(2.4, 5.6, r);
    vec3 col = mix(deep, shallow, reef * (.70 + .29 * broad));
    col *= .83 + .41 * ripple;
    col = mix(col, bottom, .47 * smoothstep(7., 41., range));
    col += mix(vec3(.025, .123, .14), vec3(.005, .028, .079), night) * ridge;

    // Project the reflected ray back onto the island's plane. Its distance to
    // the two windows and tower determines which broken amber streaks survive.
    vec2 tower = vec2(.58, -.34) - p;
    float reach = dot(tower, view);
    float height = reach * (-ray.y / length(ray.xz));
    float offset = dot(tower, across) + chop * (1.05 + .08 * abs(reach));
    float shadow = smoothstep(0., 1., reach) * (1. - smoothstep(.64, 2.15, height)) *
                   (1. - smoothstep(1.7, 3.1, abs(offset - .33)));
    col *= 1. - .65 * shadow;
    float cabinA = offset + dot(across, vec2(-1.45, .68));
    float cabinB = offset + dot(across, vec2(1.19, .48));
    float windows = exp(-3.8 * abs(cabinA)) + .79 * exp(-5.2 * abs(cabinB));
    float beam = exp(-5.1 * abs(offset)) * smoothstep(.4, 2.4, height);
    float amber = windows * exp(-abs(height - 1.) * 1.17) + beam;
    col += vec3(1., .36, .045) * night * amber * smoothstep(0., 1., reach) *
           (.043 + .54 * ridge + .96 * sparkle);

    // A grazing ray catches a long path of sunlight or moonlight. Restrict the
    // highlight to the forward hemisphere as the camera turns around the bay.
    vec2 bearing = normalize(orb.xz);
    float slope = abs(dot(across, bearing) + .32 * chop);
    float path = smoothstep(.78, .99, dot(view, bearing)) * exp(-slope * 12.);
    float shine = .086 + .58 * ridge + 2.46 * sparkle;
    col += glow * path * shine;
    col += vec3(.39, .84, 1.) * sparkle * mix(.25, .069, night);
    float lace = abs(sin(r * 8.3 - phase * 6. + chop * 2.7));
    float foam = (1. - smoothstep(.018, .22, lace)) * reef * smoothstep(.33, .67, fine);
    col += mix(vec3(.48, .91, .94), vec3(.035, .55, .63), night) * foam;
    gl_FragColor = vec4(col, 1.);
    #include <colorspace_fragment>
  }
`;
