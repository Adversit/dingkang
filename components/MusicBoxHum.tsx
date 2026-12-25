'use client';

import {useEffect, useRef, useState} from 'react';
import {AudioLines, Check, FileAudio, Mic, Minus, Play, Plus, Square, X} from 'lucide-react';
import {decodeClip, recordClip} from '@/lib/astra/music-box-audio';
import {samplePhrase, sampleRate, transcribe, type Phrase} from '@/lib/astra/music-box-hum';
import {frequencies, tones} from '@/lib/astra/music-box-score';
import {pluck} from '@/lib/astra/music-box-player';
import styles from './MusicBoxHum.module.css';

type Melody = Phrase & {pcm:Float32Array; notes:(number|null)[]; example:boolean};
type Action = 'record' | 'sample' | File;
type Mode = '原声' | '原速拨弦' | '纸带';
type Props = {onClose():void; onApply(notes:number[],tempo:number):void};
const names=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];

function tone(midi:number){
  const note=Math.round(midi);
  return names[note%12]+(Math.floor(note/12)-1);
}

function Trace({song,focus}:{song:Melody;focus:number}){
  const {contour,slots}=song;
  const pitches=slots.flatMap(t=>t?[t.pitch]:[]);
  const targets=song.notes.map(k=>k===null?null:69+12*Math.log2(frequencies[k]/440)-12*song.octave);
  const positions=pitches.concat(targets.filter(n=>n!==null));
  const base=Math.min(...positions)-2;
  const range=Math.max(...positions)+2-base;
  const left=Math.max(0,Math.min(...slots.flatMap(t=>t?[t.start]:[]))-6);
  const right=Math.min(contour.length,Math.max(...slots.flatMap(t=>t?[t.end]:[]))+6);
  const x=(t:number)=>12+536*(t-left)/(right-left);
  const y=(pitch:number)=>94-(pitch-base)*82/range;
  let points='', draw=false;
  contour.forEach((n,i)=>{
    if(i>=left && i<=right && n!==null && n>=base && n<base+range) {
      points+=(draw?'L':'M')+x(i).toFixed(1)+' '+y(n).toFixed(1);
      draw=true;
    } else draw=false;
  });
  return <svg aria-hidden="true" className={styles.trace} viewBox="0 0 560 110" preserveAspectRatio="none">
    {[18,36,54,72,90].map(v=><path key={v} d={'M0 '+v+'h560'} stroke="#ffe7b531"/>)}
    {slots.map((p,i)=>p&&<rect key={i} x={x(p.start)} width={x(p.end)-x(p.start)} y={0} height={110}
      fill={i===focus?'#ffdc8d3d':'#ffffff08'}/>)}
    <path d={points} fill="none" stroke="#ffc869" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round"/>
    {slots.map((p,i)=>{
      const target=targets[i];
      if(!p||target===null)return null;
      const center=x((p.start+p.end)/2);
      return <g key={i}>
        <path d={'M'+center+' '+y(p.pitch)+'V'+y(target)} stroke="#e9fbcd" strokeWidth={2} strokeDasharray="3 2"/>
        <circle cx={center} cy={y(target)} r={i===focus?7:4}
          fill="#fffcdd" stroke="#89541f" strokeWidth={1.5}/>
      </g>;
    })}
  </svg>;
}

export default function MusicBoxHum({onClose,onApply}:Props){
  const modal=useRef<HTMLDialogElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const pending=useRef<AbortController|null>(null);
  const speaker=useRef<AudioContext|null>(null);
  const endTake=useRef<(()=>void)|null>(null);
  const clock=useRef(0);
  const [song,setSong]=useState<Melody>();
  const [focus,select]=useState(0);
  const [error,setError]=useState('');
  const [work,setWork]=useState<'idle'|'waiting'|'record'|'reading'>('idle');
  const [seconds,setSeconds]=useState(0);
  const [playing,setPlaying]=useState<Mode>();
  const [beat,setBeat]=useState(-1);

  function stopAudio(){
    clearInterval(clock.current);
    if(speaker.current)void speaker.current.close();
    speaker.current=null;
    setPlaying(undefined);
    setBeat(-1);
  }

  useEffect(()=>{
    const panel=modal.current!;
    panel.showModal();
    function stop(){
      pending.current?.abort();
      pending.current=null;
      endTake.current=null;
      stopAudio();
    }
    function hide(){
      if(!document.hidden)return;
      if(pending.current){
        setWork('idle');
        setError('离开页面已停止录音和处理，请重新开始。');
      }
      stop();
    }
    document.addEventListener('visibilitychange',hide);
    window.addEventListener('pagehide',stop);
    return ()=>{
      stop();
      document.removeEventListener('visibilitychange',hide);
      window.removeEventListener('pagehide',stop);
      panel.close();
    };
  },[]);

  async function listen(source:Action) {
    if(pending.current)return;
    setError('');
    stopAudio();
    const task=pending.current=new AbortController();
    const signal=task.signal;
    try {
      setWork(source==='record'?'waiting':'reading');
      let pcm:Float32Array;
      if(source==='sample')pcm=samplePhrase();
      else {
        const clip=source==='record' ? await recordClip(signal,stop=>{
          endTake.current=stop;
          const start=performance.now();
          setWork('record');
          setSeconds(0);
          clock.current=window.setInterval(()=>setSeconds((performance.now()-start)/1000),100);
        }) : source;
        signal.throwIfAborted();
        clearInterval(clock.current);
        setWork('reading');
        pcm=await decodeClip(clip,signal);
        signal.throwIfAborted();
      }
      const result=transcribe(pcm,frequencies);
      setSong({...result,pcm,example:source==='sample',notes:result.slots.map(slot=>slot?.key??null)});
      const missing=result.slots.indexOf(null);
      select(missing>=0 ? missing : Math.max(0,result.slots.findIndex(p=>p?.adjusted)));
    }catch(e){
      if(!signal.aborted)setError(e instanceof Error && e.name==='Error' ? e.message : '音频暂不可用，请换一段录音或试试示例。');
    }finally{
      if(!signal.aborted){
        clearInterval(clock.current);
        pending.current=null;
        endTake.current=null;
        setWork('idle');
      }
    }
  }

  async function preview(mode:Mode, note?:number) {
    if(!song)return;
    stopAudio();
    if(mode===playing && note===undefined)return;
    setError('');
    let audio:AudioContext | undefined;
    try {
      audio=speaker.current=new AudioContext();
      await audio.resume();
      if(audio!==speaker.current)return;
      if(note!==undefined){
        pluck(audio,note,audio.currentTime);
        clock.current=window.setTimeout(stopAudio,1850);
        return;
      }
      const start=audio.currentTime+.018;
      const times=song.slots.map((slot,i)=>mode==='纸带'?60*i/song.tempo:slot?slot.start/100:Infinity);
      const duration=mode==='纸带'?480/song.tempo:song.pcm.length/sampleRate;
      if(mode==='原声'){
        const buffer=audio.createBuffer(1,song.pcm.length,sampleRate);
        buffer.getChannelData(0).set(song.pcm);
        const src=audio.createBufferSource();
        src.buffer=buffer;
        src.connect(audio.destination);
        src.start(start);
      }else for(const [i,key] of song.notes.entries()){
        if(key!==null && Number.isFinite(times[i]))pluck(audio,key,start+times[i]);
      }
      setPlaying(mode);
      const context=audio;
      clock.current=window.setInterval(()=>{
        const t=context.currentTime-start;
        if(t>=duration+(mode==='原声'?0:.65)){stopAudio();return;}
        setBeat(times.findLastIndex(time=>time<=t));
      },35);
    }catch{
      if(audio&&audio!==speaker.current)return;
      stopAudio();
      setError('声音暂不可用，可以继续看谱或再次试听。');
    }
  }

  function adjust(step:number){
    if(!song)return;
    const previous=song.notes[focus];
    const note=previous===null ? (step>0?0:7) : Math.max(0,Math.min(7,previous+step));
    setSong({...song,notes:song.notes.map((n,i)=>i===focus?note:n)});
    void preview('纸带',note);
  }

  const current=song?.slots[focus];
  const key=song?.notes[focus]??null;
  const missing=song?.notes.filter(n=>n===null).length??0;
  const offline=location.protocol==='file:';
  return <dialog ref={modal} className={styles.modal} data-review={!!song} aria-label="哼成纸谱"
    onCancel={e=>{e.preventDefault();onClose();}}>
    <header>
      <h2>哼成纸谱</h2>
      <button onClick={onClose} aria-label="关闭转谱"><X size={20}/></button>
    </header>
    {song ? <>
      <div className={styles.panel}>
        <div className={styles.legend}>
          <span>{song.example?'合成示例':'原声音高'} · {song.captures} 个音</span>
          <span>{song.octave ? (song.octave>0?'上移 ':'下移 ')+Math.abs(song.octave)+' 个八度' : '原音区'}</span>
        </div>
        <Trace song={song} focus={beat<0?focus:beat}/>
        <div className={styles.key}><span>原声曲线</span><span>纸带音孔</span></div>
        <div className={styles.plays}>
          {(['原声','原速拨弦','纸带'] as const).map(mode=><button key={mode} aria-pressed={playing===mode}
            onClick={()=>preview(mode)}>
            {playing===mode?<Square size={14} fill="currentColor"/>:<Play size={14} fill="currentColor"/>}
            {mode}
          </button>)}
        </div>
      </div>
      <div className={styles.line}>
        <strong>逐拍修音</strong><span>{song.clippedTempo?'调至 ':''}{song.tempo} 拍/分</span>
      </div>
      <div role="group" aria-label="待确认八拍" className={styles.keys}>
        {song.notes.map((n,i)=><button key={i} aria-pressed={focus===i} data-playing={i===beat}
          aria-label={'第 '+(i+1)+' 拍，'+(n===null?'待补':tones[n])}
          data-warn={n===null||song.slots[i]?.adjusted&&song.slots[i]?.key===n}
          onClick={()=>{select(i);if(n!==null)void preview('纸带',n);else stopAudio();}}>
          <span>{i+1}</span><b>{n===null?'缺':tones[n]}</b>
        </button>)}
      </div>
      <div className={styles.edit}>
        <button onClick={()=>adjust(-1)} disabled={key===0} aria-label="降一音"><Minus size={19}/></button>
        <div>第 {focus+1} 拍　{current?tone(current.pitch):'未听清'} → <b>{key===null?'待补':tones[key]}</b></div>
        <button onClick={()=>adjust(1)} disabled={key===7} aria-label="升一音"><Plus size={19}/></button>
      </div>
      <p className={styles.detail}>
        {missing ? '还有 '+missing+' 拍没听清，选中后用加减键补音。' :
          (song.captures>8?'保留首尾，略过较短的音。':'')+
          (song.slots.some((p,i)=>p?.adjusted&&p.key===song.notes[i])?'橙点标出移到邻音的拍。':'')+'纸带用等距孔位，手摇决定快慢。'}
      </p>
      <div className={styles.actions}>
        <button onClick={()=>{stopAudio();setSong(undefined);setError('');}}>换一段</button>
        <button className={styles.main} disabled={missing>0}
          onClick={()=>{if(!missing)onApply(song.notes as number[],song.tempo);}}>
          <Check size={19}/>装入纸谱</button>
      </div>
    </> : work==='idle'? <>
      <div className={styles.intro}>
        <AudioLines size={52} strokeWidth={1.2}/>
        <h3>单独哼八个音</h3>
        <p>每个音轻轻起头，快慢不用完全一致。</p>
      </div>
      <div className={styles.actions}>
        {!offline&&<button className={styles.main} onClick={()=>listen('record')}><Mic size={18}/>开始录音</button>}
        <input ref={input} hidden type="file" accept="audio/*" aria-label="选择本地录音" onChange={e=>{
          const clip=e.currentTarget.files?.[0];
          e.currentTarget.value='';
          if(clip)void listen(clip);
        }}/>
        <button onClick={()=>input.current?.click()}><FileAudio size={18}/>选音频</button>
      </div>
      <p className={styles.limits}>{!offline&&'录音最多 8 秒。'}文件 1 至 12 秒，最大 4 MB。<br/>本机分析音高，不上传声音，分享只带曲谱。</p>
      <button className={styles.sample} onClick={()=>listen('sample')}><AudioLines size={18}/>试试合成示例</button>
    </> : <div className={styles.busy} role="status">
        {work==='record'?<>
          <span>正在录音 · {Math.max(0,8-seconds).toFixed(1)} 秒后停止</span>
          <progress max={8} value={seconds}/>
          <button className={styles.main} onClick={()=>endTake.current?.()}><Square size={14} fill="currentColor"/>停止并转谱</button>
        </> : work==='waiting'?'请在浏览器允许麦克风，或关闭取消。':'正在听取旋律…'}
    </div>}
    {error&&<p role="alert">{error}</p>}
  </dialog>;
}
