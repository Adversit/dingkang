import {clamp} from '../fair/geo-camera.mjs';

export const airspeed=94;
export const seals=['花布','枣花','山风','乡音'];
const pairs=[
  [0,0],[1,-1],[-1,1],[0,-1],[1,1],
  [-1,0],[1,-1],[0,1],[-1,-1],[1,0],
  [0,1],[-1,-1],[1,0],[-1,1],[0,-1],
  [1,1],[0,0],[-1,1],[1,-1],[0,0],
];

// Targets and controls use the same three lanes, independent of display size.
// In solo play the second kite only joins at the four joint seals.
export function flight(length,players){
  if(!(length>0)||![1,2].includes(players))throw RangeError('航程或人数无效');
  const gates=pairs.map((lanes,i)=>({
    m:length*((i+1)/(pairs.length+.8)),lanes,seal:i%5===4?seals[(i-4)/5]:null,
  }));
  const lanes=[0,0];
  const state={m:0,players,gates,lanes,next:0,streak:0,high:0,score:0,hits:0,song:[],seals:[],done:false};
  function steer(id,lane){
    if(id>=0&&id<players&&!state.done&&Number.isFinite(lane))lanes[id]=clamp(Math.round(lane),-1,1);
  }
  function advance(metres){
    if(!Number.isFinite(metres)||metres<=state.m||state.done)return [];
    const events=[];
    state.m=Math.min(metres,length);
    while(state.next<gates.length&&gates[state.next].m<=state.m){
      const gate=gates[state.next++];
      const hits=gate.lanes.map((lane,i)=>i>=players||lane===lanes[i]);
      const ok=hits.every(Boolean);
      state.song.push([lanes[0],players===2?lanes[1]:gate.lanes[1],Number(hits[0])+2*Number(hits[1])]);
      if(ok){
        state.streak++;
        state.high=Math.max(state.high,state.streak);
        state.hits++;
        if(gate.seal)state.seals.push(gate.seal);
      }else state.streak=0;
      const points=ok?100+Math.min(state.streak-1,5)*10+(gate.seal?160:0):hits.slice(0,players).includes(true)?40:0;
      state.score+=points;
      events.push({hits,ok,points,gate});
    }
    if(players===1)lanes[1]=gates[state.next]?.lanes[1]??0;
    state.done=state.m>=length;
    return events;
  }
  return {state,steer,advance};
}

export const laneName=n=>['左','中','右'][n+1];
export function laneFraction(lane,player,paired){
  return paired?.25+player*.5+lane*.155:.5+lane*.28;
}

export function screenLanes(width,height){
  const span=Math.min(width,height*1.72);
  return (lane,player,paired)=>width*.5+span*(laneFraction(lane,player,paired)-.5);
}

export function stopIndex(progress,length){
  return Math.min(3,Math.floor(progress*4/length));
}
