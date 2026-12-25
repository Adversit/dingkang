// The first and last frames include real time for the encoder and a readable coda.
export function sequence(tempo:number) {
  const beat=60/tempo;
  const attacks=Array.from({length:8},(_,i)=>.68+i*beat);
  const coda=attacks[7]+beat;
  return {beat,attacks,coda,duration:coda+2.65};
}
export type Sequence=ReturnType<typeof sequence>;

export function frameAt(plan:Sequence,time:number,motion:boolean) {
  const t=Math.min(plan.duration,Math.max(0,time));
  const beat=plan.attacks.findLastIndex(at=>t>=at);
  const age=beat<0?Infinity:t-plan.attacks[beat];
  const elapsed=(t-plan.attacks[0])/plan.beat;
  return {beat,age,elapsed:motion?elapsed:0,seconds:motion?t:0,
    ending:t>=plan.coda,light:motion?Math.exp(-age*5):0};
}

export function recordingTypes(recorder:Pick<typeof MediaRecorder,'isTypeSupported'>|undefined,webmOnly=false) {
  if(!recorder?.isTypeSupported)return [];
  const mp4=['video/mp4;codecs=avc1.420028,mp4a.40.2','video/mp4;codecs=avc1,mp4a.40.2','video/mp4'];
  const webm=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'];
  return (webmOnly?webm:[...mp4,...webm]).filter(type=>recorder.isTypeSupported(type));
}
