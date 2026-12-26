import type {Scene} from './project';

const rate = 48000;
const tau = 2 * Math.PI;
const frame = (seconds: number) => Math.round(seconds * rate);
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

// Linear interpolation keeps the oscillator error below the WAV quantisation floor.
const table = Float64Array.from({length:4097}, (_, i) => Math.sin(i*tau/4096));
function sine(phase: number) {
  const step = phase*(4096/tau);
  const i = step|0, index = i&4095;
  return table[index]+(step-i)*(table[index+1]-table[index]);
}

// The time in each part is absolute. Only the articulation and texture use the seed.
function ensemble(seed: number) {
  const mix = new Float32Array(8 * rate);
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // A damped complex oscillator. Each partial has its own decay time in seconds.
  function tone(at: number, frequency: number, level: number, decay: number, attack = .003, length = 6*decay) {
    const start = frame(at), count = Math.min(frame(length), mix.length-start);
    const fadeIn = 1 / frame(attack);
    const fadeOut = 1 / frame(Math.min(.35, length*.29));
    const angle = tau * frequency / rate;
    const damping = Math.exp(-1 / (rate*decay));
    const re = Math.cos(angle)*damping, im = Math.sin(angle)*damping;
    let x = level, y = 0;
    for (let i = 0; i < count; i++) {
      mix[start+i] += y * Math.min(1, i*fadeIn, (count-i)*fadeOut);
      const next = x*re - y*im;
      y = x*im + y*re;
      x = next;
    }
  }

  // Two low-pass responses isolate a shifting noise band for paper, water and air.
  function air(at: number, length: number, level: number, low: number, high: number, crest = .45) {
    const start = frame(at), n = frame(length);
    const slow = 1 - Math.exp(-tau*low/rate), fast = 1 - Math.exp(-tau*high/rate);
    let a = 0, b = 0;
    for (let i = 0; i < n && start+i < mix.length; i++) {
      const u = i/n;
      const e = u < crest ? u / crest : (1-u) / (1-crest);
      const noise = 2*random()-1;
      a += slow*(noise-a);
      b += fast*(.35+.65*e)*(noise-b);
      mix[start+i] += (b-a)*e*e*level;
    }
  }

  // Exponential pitch falls give mass to a strike. A negative offset rises like a bubble.
  function sweep(at: number, target: number, offset: number, glide: number, level: number, decay: number) {
    const start = frame(at), n = Math.min(frame(6*decay), mix.length-start);
    const bend = Math.exp(-1/(rate*glide)), loss = Math.exp(-1/(rate*decay));
    let phase = 0;
    for (let i = 0; i < n; i++) {
      phase += (target+offset)*tau/rate;
      mix[start+i] += sine(phase)*level*Math.min(1, i/96, (n-i)/220);
      offset *= bend;
      level *= loss;
    }
  }

  // Bowed strings in close pairs. A slow attack leaves space for the soloist.
  function strings(at: number, notes: number[], length: number, gain: number) {
    notes.forEach((note, i) => {
      const pitch = hz(note);
      const t = at + i*.017;
      const level = gain * (i ? .63 : 1);
      tone(t, pitch*.998, level, length, .21, length);
      tone(t+.03, pitch*1.002, level*.76, length, .32, length);
      tone(t, pitch*2, level*.36, length*.72, .17, length);
      tone(t, pitch*3, level*.13, length*.52, .22, length);
    });
  }

  // Longer partials at the octave, stretched upper modes and a brief finger noise.
  function pluck(at: number, note: number, gain: number) {
    const p = hz(note);
    const g = gain*(.91 + random()*.16);
    sweep(at, p, p*.011, .038, g*.87, .58);
    tone(at+.005, p*1.003, .28*g, .43);
    tone(at, 2.002*p, .66*g, .32, .0015);
    tone(at, 3.007*p, .48*g, .22, .0015);
    tone(at, 4.02*p, .17*g, .11);
    tone(at, 5.04*p, .11*g, .08);
    tone(at, 6.08*p, .12*g, .075, .001);
    tone(at, 8.12*p, .083*g, .047, .0015);
    // A short unpitched knock through the bridge into the wooden soundboard.
    tone(at, 182, .22*g, .041);
    tone(at, 416, .19*g, .027, .001);
    air(at, .042, g*.49, 1470, 7600, .085);
  }

  function bell(at: number, note: number, gain: number, decay: number) {
    const p = hz(note);
    tone(at, p, gain, decay, .007);
    tone(at, p*2.006, gain*.28, .64*decay);
    tone(at, p*2.71, gain*.24, .21*decay);
    tone(at, p*4.08, gain*.12, .28*decay);
  }

  return {mix, random, tone, air, sweep, strings, pluck, bell};
}

type Ensemble = ReturnType<typeof ensemble>;

// D pentatonic, four bars of 6/8. The rising string figure is answered by bamboo flute.
function paper({mix, tone, pluck, air, sweep, strings, bell}: Ensemble) {
  air(0, .74, .22, 380, 2800, .27);
  air(.12, .57, .09, 1900, 5800, .55);
  air(.96, 1.86, .14, 220, 1350, .63);
  air(3.38, 1.07, .16, 550, 3200, .37);
  air(4.14, .48, .11, 950, 3400, .5);

  strings(.02, [38,45,54], 2.4, .113);
  strings(1.89, [35,42,50,57], 2.34, .12);
  strings(3.9, [31,43,50,59], 1.53, .14);
  strings(4.95, [33,45,52], 1.2, .113);
  strings(5.84, [38,45,54,64], 2.15, .124);

  // The last sweep follows the foreground folds just before the title appears.
  for (const [at, note, level] of [
    [.022,50,.31],[.084,57,.26],[.147,62,.43],[.35,66,.31],[.68,69,.47],
    [1.16,76,.23],[1.31,74,.38],[1.68,69,.31],
    [2.02,47,.32],[2.35,54,.19],[2.68,62,.22],[3,66,.25],[3.36,69,.16],[3.7,66,.21],
    [4,43,.29],[4.34,50,.2],[4.7,59,.25],[5,45,.26],[5.34,57,.23],
    [5.64,62,.14],[5.71,64,.17],[5.78,66,.19],[5.85,69,.2],[5.92,71,.21],
    [6,74,.32],[6.35,69,.17],[6.67,66,.15],[6.93,62,.24],
  ]) pluck(at, note, level);

  for (const [at, note, length, level, bend] of [
    [1.94,71,.47,.28,-.025],[2.34,74,.37,.31,-.009],[2.65,76,.36,.29,-.013],
    [2.96,78,.94,.33,-.035],[3.83,76,.21,.21,.022],
    [3.98,74,.72,.32,.009],[4.63,71,.41,.28,.018],[4.97,69,.59,.29,-.025],
    [5.49,66,.21,.23,.014],[5.66,69,.36,.26,-.04],[5.96,74,1.23,.32,-.02],
  ]) {
    const start = frame(at), n = frame(length), step = hz(note)*tau/rate;
    let phase = 0;
    let glide = bend;
    const release = Math.min(.09, length*.26);
    for (let i = 0; i < n; i++) {
      const t = i/rate;
      const breath = Math.min(1, t/.048, (length-t)/release);
      const vibrato = sine(5.3*tau*t)*Math.min(1,t*3);
      phase += step * (1 + glide + .004*vibrato);
      glide *= .99943;
      mix[start+i] += level*breath*(1-.24*i/n+.068*vibrato)
        * (sine(phase) + .24*sine(2*phase) + .076*sine(3*phase) + .046*breath*sine(4*phase));
    }
    air(at, length, level*.11, 1650, 5700, .18);
  }
  // Seal and a final harmonic.
  sweep(6.84, 127, 122, .012, .26, .053);
  tone(6.84, 528, .08, .031);
  air(6.84, .068, .16, 470, 3900, .08);
  bell(6.91, 86, .082, .38);
}

// A swaying electric piano over Dm9, Bbmaj9, Gm9, C13sus and the harbour light in F.
function harbor({tone, random, strings, bell, air, sweep}: Ensemble) {
  function keys(at: number, note: number, gain: number, hold: number) {
    const p = hz(note), g = gain * (.93+random()*.13);
    tone(at, p, g, .79, .009, hold);
    tone(at+.006, p*1.002, g*.36, .61, .015, hold);
    tone(at, p*2, g*.25, .38, .004, hold);
    tone(at, p*3.006, g*.19, .16);
    tone(at, p*5.015, g*.095, .067);
  }

  for (const [t, bass, length, ...chord] of [
    [.035,38,2.1,53,57,60,64], [2,34,1.66,53,57,60,62],
    [3.45,31,.92,50,53,58,65], [4.18,36,.75,46,53,57,62],
    [5.025,41,2.8,52,57,60,67],
  ]) {
    tone(t, hz(bass), .35, 1.1, .035, length);
    tone(t, hz(bass)*2, .14, .49, .028, length);
    chord.forEach((note,i) => keys(t+.03+.036*i, note, .115, length));
  }
  strings(.1, [50,57,60], 2.2, .038);
  strings(2.2, [46,53,62], 2.54, .052);
  strings(5.02, [41,48,57,64], 2.9, .09);

  for (const [at, note, gain, hold] of [
    [.22,69,.26,.66],[.73,72,.24,.75],[1.08,76,.31,.68],[1.68,74,.27,1.25],
    [2.38,69,.19,.56],[2.75,65,.24,.39],[3.02,69,.23,.75],
    [3.53,67,.22,.79],[4.18,65,.18,.56],[4.45,62,.15,.37],
    [5.68,72,.18,.92],[6.04,69,.26,.98],[6.53,67,.18,.61],[6.9,65,.24,1.1],
  ]) keys(at, note, gain, hold);

  for (const [t, duration] of [[0,2.05],[1.41,2.26],[3.35,1.65],[5.02,2.88]]) {
    air(t, duration, .128, 90, 880, .38);
    air(t+.08, duration*.9, .034, 760, 3200, .52);
  }
  for (const t of [.51,.69,2.18,3.64,5.12,5.26,5.47]) {
    sweep(t, 780+random()*550, -480, .017, .043, .041);
  }

  // Wet wood at sample 240000. The lamp comes on above the decaying knock.
  sweep(5, 183, 90, .011, .45, .078);
  tone(5, 466, .29, .049, .0015);
  tone(5, 807, .13, .023, .001);
  air(5, .091, .22, 690, 4900, .035);
  air(5.025, .42, .17, 360, 3600, .19);
  bell(5.062, 81, .21, .7);
  bell(5.2, 84, .102, .56);
  bell(5.33, 89, .096, .61);
  bell(6.18, 81, .064, .5);
}

// Match the eight pieces in orbit.ts: a 1.8 s travel, staggered by 455 ms.
// C#m9 -> Amaj7 -> Bsus -> Eadd9. The glass motif opens out as the title settles.
function orbit({tone, sweep, air, strings, bell, random}: Ensemble) {
  function pulse(at: number, note: number, level: number, length: number) {
    const f = hz(note);
    tone(at, f, level, .62, .026, length);
    tone(at, 2*f, level*.52, .28, .012, length);
    tone(at, 3*f, level*.25, .12, .007, length);
    tone(at, 4*f, level*.15, .11, .012, length);
  }
  function glass(at: number, note: number, level: number, decay: number) {
    const p = hz(note);
    tone(at, p, level*.76, decay, .0017);
    tone(at, p*1.008, level*.45, decay*.68, .0021);
    tone(at, p*2.6, level*.37, decay*.33, .001);
    tone(at, p*4.18, level*.26, decay*.23, .0008);
    tone(at, p*6.73, level*.13, decay*.145, .0008);
    tone(at+.022, p*2, level*.38, decay*.69, .018);
  }
  function kick(at: number, level: number) {
    sweep(at, 51, 154, .021, level, .095);
    air(at, .038, level*.26, 620, 5500, .09);
  }

  strings(.012, [49,56,59,63], 1.93, .086);
  strings(1.77, [45,52,56,61], 1.97, .094);
  strings(3.57, [47,54,59,64], 1.15, .109);
  air(.012, 1.64, .078, 740, 4600, .56);
  for (const [i, note] of [68,75,71,64].entries()) {
    const at = Math.max(.025,1.80-(4-i)*.455);
    pulse(at+.027,37,.39,.4);
    if (i%2 === 0) kick(at, .55);
    glass(at+.02, note, .21, .27);
    glass(at+.248, note+12, .069, .14);
  }

  for (const [i, note] of [69,76,73,80,78,73,71,83].entries()) {
    const at = 1.80+i*.455;
    const last = i === 7;
    const fundamental = i < 4 ? 33 : 35;
    if (!last) {
      if (i%2===0) kick(at, .56);
      pulse(at+.039, fundamental, .35, .35);
      pulse(at+.243, fundamental+12, .21, .154);
      air(at+.184, .063, .047, 3100, 9300, .09);
      if (i===3 || i===5) glass(at+.23, note-7, .098, .128);
    }
    air(at-.128, .13, .049, 1100, 7500, .85);
    tone(at, 1230+random()*280, .064, .017, .001);
    tone(at, 2760+random()*490, .035, .011, .001);
    glass(at, note, last ? .133 : .20, last ? .53 : .245);
  }

  // A short intake, then a low impact and the sustained logo. The title enters at 5.38.
  air(3.82, .995, .19, 370, 4800, .86);
  sweep(5, hz(28), 122, .033, .66, .289);
  tone(5, 164, .25, .11);
  air(5, .28, .159, 980, 8600, .03);
  air(5, 1.42, .115, 120, 3100, .22);
  strings(5, [40,47,52,56,66], 2.92, .163);
  pulse(5.055, 40, .3, 1.43);
  for (const [at, note, gain] of [
    [5,76,.29],[5.388,78,.18],[5.62,80,.28],[5.846,83,.25],[6.36,88,.20],
  ]) {
    glass(at, note, gain, .46);
    tone(at, hz(note-12), gain*.86, .53, .041);
    bell(at+.228, note+12, gain*.19, .36);
  }
}

// A small diffuse room with independent damped returns. Keep direct attacks on their frame.
// Five quiet mechanical steps, then the two needles line up with the bright chord.
function showcase({tone,strings,bell,air,sweep,pluck,random}:Ensemble){
  strings(0,[33,45,52,59],2.42,.105);
  strings(2.25,[29,41,48,57],2.34,.11);
  strings(4.15,[31,43,50],.61,.095);
  air(.06,1.71,.14,90,1360,.51);
  air(2.08,1.31,.14,550,2700,.28);
  air(3.7,1.16,.083,520,3030,.73);
  for(const [at,n,g] of [
    [0,57,.33],[.188,64,.17],[.492,71,.23],[.88,69,.16],[1.24,64,.15],
    [1.61,60,.21],[1.88,57,.22],[2.26,53,.31],[2.61,60,.2],[2.99,69,.21],
    [3.32,67,.16],[3.74,64,.13],[4.07,62,.15],[4.43,59,.13],
  ])pluck(at,n,g);
  for(let i=0;i<10;i++){
    const t=.18+i*.45;
    tone(t,1180+random()*75,.068,.018,.001);
    sweep(t+.032,392,-170,.004,.062,.024);
    air(t,.03,.11,720,5300,.075);
  }
  sweep(5,73,71,.029,.38,.32);
  tone(5,522,.2,.39,.001);
  bell(5,76,.43,.63);
  bell(5.024,81,.22,.57);
  strings(5,[33,45,52,60,67],2.88,.125);
  air(5,1.62,.12,530,2510,.32);
  for(const [at,n] of [[5.08,57],[5.33,64],[5.61,69],[6.03,71],[6.42,67],[6.7,64],[7.08,69]]){
    pluck(at,n,.168);
  }
}

// A plucked pentatonic phrase. The second answer arrives with the lid.
function gift({strings,pluck,air,tone,bell,sweep}:Ensemble){
  strings(0,[38,50,57,64],2.15,.12);
  strings(2,[35,47,54,62],1.48,.105);
  strings(3.45,[33,45,52,59],1.08,.071);
  for(const [at,n,g] of [
    [0,62,.34],[.21,69,.15],[.55,74,.22],[.84,76,.23],[1.23,71,.25],[1.7,69,.22],
    [2.04,59,.32],[2.34,66,.18],[2.48,71,.22],[2.88,74,.24],[3.36,69,.21],
    [3.83,66,.18],[4.14,64,.15],[4.31,62,.096],
    [5.12,62,.32],[5.36,66,.18],[5.51,69,.24],[5.76,74,.22],[6.25,76,.23],
    [6.65,71,.17],[6.8,69,.18],[7.02,74,.2],
  ])pluck(at,n,g);
  air(.12,1.44,.084,260,1730,.27);
  air(1.94,.53,.13,520,2900,.35);
  air(2.54,1.29,.131,260,2200,.52);
  for (const at of [1.93,2.03,2.87,3.36]) {
    tone(at,388,.09,.15,.001);
    sweep(at,116,-27,.015,.13,.2);
  }
  sweep(5,92,57,.022,.34,.33);
  tone(5,587,.18,.385,.001);
  bell(5,74,.42,.67);
  bell(5.03,81,.17,.57);
  strings(5,[38,45,54,62,69],2.76,.12);
  air(5.08,1.43,.095,270,3600,.41);
}

function master(mix: Float32Array) {
  const wet = new Float32Array(mix.length);
  for (const delay of [1487,1789,1999,2297]) {
    const line = new Float32Array(delay);
    let damp = 0, head = 0;
    for (let i=0; i<mix.length; i++) {
      damp += .34*(line[head]-damp);
      wet[i] += damp*.159;
      line[head] = mix[i] + damp*.68;
      if (++head === delay) head = 0;
    }
  }
  // All-pass diffusion breaks up the discrete reflections without colouring the decay.
  for (const delay of [251,419]) {
    const line = new Float32Array(delay);
    let head = 0;
    for (let i=0; i<wet.length; i++) {
      const input = wet[i];
      wet[i] = line[head] - input*.56;
      line[head] = input + wet[i]*.56;
      if (++head === delay) head = 0;
    }
  }
  // Remove DC, ease both ends to rest and match mean power before the soft knee.
  let dc = 0, sum = 0;
  for (let i=0; i<mix.length; i++) {
    const input = mix[i]+wet[i];
    dc += .0026*(input-dc);
    const edge = Math.min(1, i/frame(.016), (mix.length-1-i)/frame(.74));
    const s = (input-dc)*edge*edge*(3-2*edge);
    mix[i] = s;
    sum += s*s;
  }
  const gain = .162 / Math.sqrt(sum/mix.length);
  for (let i=0; i<mix.length; i++) {
    const s = mix[i]*gain;
    const over = Math.abs(s)-.48;
    mix[i] = over > 0 ? Math.sign(s)*(.48+over/(1+over/.39)) : s;
  }
  return mix;
}

export function score(template: Scene, seed: number): Float32Array {
  const voices = ensemble(seed);
  switch (template) {
    case 'paper': paper(voices); break;
    case 'harbor': harbor(voices); break;
    case 'orbit': orbit(voices); break;
    case 'showcase': showcase(voices); break;
    case 'gift': gift(voices); break;
    default: throw new RangeError('这套作品暂时没有对应的配乐。');
  }
  return master(voices.mix);
}

export function wav(samples: Float32Array): Blob {
  const bytes = samples.length*2;
  const buffer = new ArrayBuffer(44+bytes);
  const view = new DataView(buffer);
  const tag = (at: number, name: string) => {
    for (let i=0; i<4; i++) view.setUint8(at+i, name.charCodeAt(i));
  };
  tag(0,'RIFF');
  view.setUint32(4,36+bytes,true);
  tag(8,'WAVE');
  tag(12,'fmt ');
  view.setUint32(16,16,true);
  view.setUint16(20,1,true);
  view.setUint16(22,1,true);
  view.setUint32(24,rate,true);
  view.setUint32(28,rate*2,true);
  view.setUint16(32,2,true);
  view.setUint16(34,16,true);
  tag(36,'data');
  view.setUint32(40,bytes,true);
  for (let i=0; i<samples.length; i++) {
    const sample = samples[i];
    if (!Number.isFinite(sample)) throw new RangeError('配乐包含无效的声音样本，无法导出。');
    view.setInt16(44+i*2, Math.max(-32768, Math.min(32767, Math.round(sample*32768))), true);
  }
  return new Blob([buffer], {type:'audio/wav'});
}
