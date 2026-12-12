export const openingHour = 16.5;
export const crestHour = 20;
export const loopSeconds = 18;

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
