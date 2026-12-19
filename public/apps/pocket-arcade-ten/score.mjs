// The game, replay and exported score share the same three bells and tempo.
export const pitches=[69,74,78];
export const noteMs=305;

export function bellScore(phrase) {
  if(phrase.length!==12 || !phrase.every(n=>Number.isInteger(n)&&n>=0&&n<pitches.length)) {
    throw Error('需要十二个有效的风铃音符');
  }
  // SMF format 0. At 96 ticks per quarter, each chime lasts 44 ticks with
  // four ticks between strikes. General MIDI program 10 is the glockenspiel.
  const tempo=noteMs*2000;
  const track=[
    0,0xff,0x51,3,tempo>>16,(tempo>>8)&255,tempo&255,
    0,0xc0,10,
  ];
  for(const [i,note] of phrase.entries()) {
    const key=pitches[note];
    track.push(i?4:0,0x90,key,i%4===0?106:85,44,0x80,key,0);
  }
  track.push(4,0xff,0x2f,0);
  return Uint8Array.from([
    0x4d,0x54,0x68,0x64,0,0,0,6,0,0,0,1,0,96,
    0x4d,0x54,0x72,0x6b,0,0,0,track.length,
    ...track,
  ]);
}
