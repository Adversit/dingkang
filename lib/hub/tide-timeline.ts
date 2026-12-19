import type { TideProject } from './tide-project';

export const openingHour = 16.5;
export const crestHour = 20;
export const loopSeconds = 18;

// Hours before 16:30 belong to the next morning. Keep the unwrapped values
// for interpolation and fold them only at the scene and clock boundaries.
export const marks = [
  {name: '启幕', hour: openingHour, action: '岛屿入画，压低场灯'},
  {name: '落日', hour: 18, action: '暮色点灯，准备主画面'},
  {name: '鲸跃', hour: crestHour, action: '星鲸越塔，留出画面'},
  {name: '夜航', hour: 24, action: '鲸尾入水，转向海面'},
  {name: '日出', hour: 30, action: '晨光升起，准备登台'},
  {name: '晴昼', hour: 36, action: '俯瞰灯塔，交给主持人'},
] as const;
export function position(hour: number) {
  return ((hour - openingHour + 24) % 24) / 24;
}
export function timeLabel(hour: number) {
  const minutes = Math.floor((hour % 24) * 60 + .000001);
  return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
}
export function markTime(index: number, duration: number) {
  return index === marks.length ? duration : position(marks[index].hour) * duration;
}
export function titleWindow(project: TideProject) {
  const {duration, reveal} = project;
  if (reveal === 'all') return {from: 0, to: duration, fade: 0};
  const index = reveal === 'crest' ? 2 : 4;
  const fade = duration / 30;
  // Finish opening the letters when the image reaches the marked instant.
  return {from: markTime(index, duration) - fade, to: markTime(index + 1, duration), fade};
}
export function sampleProject(project: TideProject, hour: number) {
  const t = hour < openingHour ? hour + 24 : hour;
  let index = 0;
  while (index + 1 < marks.length && t >= marks[index + 1].hour) index++;
  const start = marks[index].hour;
  const end = marks[index + 1]?.hour ?? openingHour + 24;
  const u = (t - start) / (end - start);
  const weight = u * u * (3 - 2 * u);
  const a = project.shots[index], b = project.shots[(index + 1) % marks.length];
  const elapsed = (t - openingHour) / 24 * project.duration;
  const {from, to, fade} = titleWindow(project);
  const opacity = fade ? Math.max(0, Math.min(1, (elapsed - from) / fade, (to - elapsed) / fade)) : 1;
  return {
    elapsed, index, opacity,
    pan: a.pan + (b.pan - a.pan) * weight,
    light: a.light + (b.light - a.light) * weight,
  };
}
export function schedule(project: TideProject) {
  return {
    title: titleWindow(project),
    rows: marks.map(({name, hour, action}, index) => ({
      name, clock: timeLabel(hour), action, ...project.shots[index],
      from: markTime(index, project.duration), to: markTime(index + 1, project.duration),
    })),
  };
}

export function panAngle(start: number, delta: number, width: number) {
  return Math.round(Math.max(-65, Math.min(65, start + delta * 130 / width)));
}

const cues = [
  {hour: 0, hz: 220}, {hour: 6, hz: 587.33}, {hour: 12, hz: 440},
  {hour: 15, hz: 146.83}, {hour: 18, hz: 329.63}, {hour: crestHour, hz: 293.66},
];

export function crossedCue(from: number, to: number) {
  return cues.find(({hour}) => to < from ? hour > from || hour <= to : hour > from && hour <= to)?.hz;
}

/** One breach per cycle. Sample in world units, with the submerged interval at noon. */
export function tideShot(hour: number, angle: number, aspect: number) {
  const phase = hour * Math.PI / 12;
  const arc = ((hour + 16) % 24 - 12) * Math.PI / 14;
  const lift = Math.cos(arc);
  const flight = Math.max(0, lift);
  const x = 5.9 * Math.sin(arc);
  const y = 8.1 * lift - 1.88;
  const z = -3.9 + 1.2 * Math.sin(arc * 2);
  const pitch = -.85 * Math.sin(arc);
  const swing = .4 * Math.sin(phase) + .17 * Math.cos(phase * 2) + .22;
  const tracking = Math.min(1, flight * 2);
  const azimuth = angle * Math.PI / 180 + swing;
  const distance = 11.4 + 2.25 * flight + Math.max(0, 1.65 - aspect) * 6.1;
  const cameraHeight = 2.4 + 6.5 * Math.pow((1 - Math.cos(phase)) / 2, 4) + 1.25 * flight;
  return {
    phase, x, y, z, pitch, flight, azimuth, distance, cameraHeight,
    targetX: .56 * x * tracking * tracking * (3 - 2 * tracking),
    targetY: 1.58 + 1.76 * flight * flight,
    tide: .05 + .095 * Math.sin(2 * phase),
  };
}
