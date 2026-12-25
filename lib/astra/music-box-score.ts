// The first edge goes into the movement. Coordinates in mm from the top left.
export const strip = {length: 180, width: 41, lead: 48, step: 12, margin: 6.5, track: 2, radius: 1};
export const tracks = ['C4','D4','E4','F4','G4','A4','B4','C5','D5','E5','F5','G5','A5','B5','C6'];
export const rows = [0, 1, 2, 4, 5, 7, 8, 9];
export const tones = rows.map(row => tracks[row]);
function midiPitch(row:number) {
  return 60+12*Math.floor(row/7)+[0,2,4,5,7,9,11][row%7];
}
export function trackFrequency(row:number) {
  return 440*2**((midiPitch(row)-69)/12);
}
export const frequencies = rows.map(trackFrequency);

// Format 0, a single track. At 96 ticks per beat all the deltas fit one byte.
export function midiFile(notes:number[],tempo:number) {
  const micros=Math.round(60000000/tempo);
  const track=[
    0,0xff,0x51,3,micros>>>16,(micros>>>8)&255,micros&255,
    0,0xc0,10, // General MIDI Music Box
  ];
  for(const [i,key] of notes.entries()){
    const pitch=midiPitch(rows[key]);
    track.push(i===0?0:16,0x90,pitch,88,80,0x80,pitch,0);
  }
  track.push(16,0xff,0x2f,0);
  return Uint8Array.of(
    0x4d,0x54,0x68,0x64,0,0,0,6,0,0,0,1,0,96,
    0x4d,0x54,0x72,0x6b,0,0,0,track.length,...track,
  );
}

export function trackY(row: number) {
  return strip.width - strip.margin - strip.track * row;
}

export function holes(notes: number[]) {
  return notes.map((pitch, beat) => ({
    x: strip.lead + strip.step * beat,
    y: trackY(rows[pitch]),
  }));
}

export function cuttingSvg(notes: number[]) {
  const {length, width, radius} = strip;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${length}mm" height="${width}mm" viewBox="0 0 ${length} ${width}" fill="none" stroke-width="0.1">
  <g id="punch" stroke="#000000">
    ${holes(notes).map(({x,y}) => `<circle cx="${x}" cy="${y}" r="${radius}"/>`).join('\n    ')}
  </g>
  <rect id="trim" x="0" y="0" width="${length}" height="${width}" stroke="#ff0000"/>
</svg>`;
}

// Continuous paper advance, in beats. The picker releases at the trailing edge of a hole.
export const release = .25;
export function strikesAt(position: number) {
  return Math.floor(position - release) + 1;
}

export function crankDelta(angle: number, previous: number) {
  const delta = angle - previous;
  // Four steps per turn. Unwrap the angle where atan2 jumps from π to −π.
  return Math.atan2(Math.sin(delta), Math.cos(delta)) * 2 / Math.PI;
}
