// A quarter-turn moves one string to the right and pulls its neighbour left.
// A repeating pair has two positions, even though it carries four notes.
function turn(offsets,row,period,direction) {
  const next=(row+1)%3;
  offsets[row]=(offsets[row]+period[row]+direction)%period[row];
  offsets[next]=(offsets[next]+period[next]-direction)%period[next];
}

export function tideHash(phrase,accents) {
  return '#tide='+phrase.map((n,i)=>n+(accents[i]?3:0)).join('');
}

export function readTide(hash) {
  if(!/^#tide=[0-5]{12}$/.test(hash))return null;
  const digits=Array.from(hash.slice(6),Number);
  const phrase=digits.map(n=>n%3);
  for(let i=0;i<12;i+=4) {
    if(phrase.slice(i,i+4).every(n=>n===phrase[i]))return null;
  }
  return {phrase,accents:digits.map(n=>n>=3)};
}

export class Tide {
  constructor(phrase) {
    this.phrase=phrase.slice();
    this.period=[0,4,8].map(i=>phrase[i]===phrase[i+2]&&phrase[i+1]===phrase[i+3]?2:4);
    // Traverse the incoming edges from the solved score. There are at most
    // sixteen positions. Every hint lowers the distance by exactly one.
    const origin={offsets:[0,0,0],steps:0};
    this.positions=new Map([['000',origin]]);
    for(const position of this.positions.values()) {
      for(let row=0;row<3;row++) {
        const offsets=position.offsets.slice();
        turn(offsets,row,this.period,-1);
        const key=offsets.join('');
        if(!this.positions.has(key))this.positions.set(key,{offsets,steps:position.steps+1,row});
      }
    }
    const choices=[...this.positions.values()];
    const hardest=choices.filter(p=>p.steps===choices.at(-1).steps);
    const seed=phrase.reduce((n,value)=>n*3+value,0);
    this.start=hardest[seed%hardest.length].offsets;
    this.reset();
  }

  reset() {
    this.offsets=this.start.slice();
    this.history=[];
  }

  get hint() { return this.positions.get(this.offsets.join('')); }
  get solved() { return this.hint.steps===0; }
  get notes() {
    return this.phrase.map((_,i)=>{
      const row=Math.floor(i/4);
      return this.phrase[4*row+(i+4-this.offsets[row])%4];
    });
  }

  play(row) {
    if(this.solved)return;
    turn(this.offsets,row,this.period,1);
    this.history.push(row);
  }

  undo() {
    if(this.history.length)turn(this.offsets,this.history.pop(),this.period,-1);
  }

  get reply() {
    if(!this.solved)return null;
    // Short periodic phrases can be restored with fewer than three turns.
    const tail=this.history.slice(-3);
    return [0,1,2].map(i=>tail[i%tail.length]);
  }
}
