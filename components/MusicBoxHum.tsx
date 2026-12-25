'use client';

import {useId, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {ArrowUpRight, Check, Download, FileAudio, Mic, Minus, Play, Plus, Repeat2, Square, X} from 'lucide-react';
import {decodeClip, recordClip} from '@/lib/astra/music-box-audio';
import {samplePhrase, sampleRate, transcribe, type Phrase} from '@/lib/astra/music-box-hum';
import {frequencies, midiFile, rows, strip, tones, tracks, trackY} from '@/lib/astra/music-box-score';
import {comparison, wavePeaks, type Strike} from '@/lib/astra/music-box-sound';
import {pluck, pluckAt} from '@/lib/astra/music-box-player';
import styles from './MusicBoxHum.module.css';

type Melody = Phrase & {pcm:Float32Array; notes:(number|null)[]; example:boolean};
type Action = 'record' | Float32Array | File;
type Mode = '原声' | '原速拨弦' | '纸带' | '对比';
type Props = {onClose():void; onApply(notes:number[],tempo:number):void};
const names=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];

function tone(midi:number){
  const note=Math.round(midi);
  return names[note%12]+(Math.floor(note/12)-1);
}

function Wave({pcm}:{pcm:Float32Array}){
  const path=useMemo(()=>{
    const peaks=wavePeaks(pcm,134);
    const top=Math.max(...peaks);
    return peaks.map((peak,i)=>{
      const size=Math.max(.5,14*peak/top);
      return 'M'+(14+4*i)+' '+(17-size).toFixed(1)+'v'+(size*2).toFixed(1);
    }).join('');
  },[pcm]);
  return <path data-wave="" d={path} stroke="currentColor" strokeWidth={2.4} strokeLinecap="round"/>;
}

function TryPhrase({onPlay}:{onPlay:(pcm:Float32Array)=>void}){
  const [pcm]=useState(samplePhrase);
  return <div className={styles.intro}>
    <svg aria-hidden="true" viewBox="0 0 560 34" preserveAspectRatio="none"><Wave pcm={pcm}/></svg>
    <h3>听听第四拍的变化</h3>
    <p>先听升调后的旋律，再听纸带选的音。</p>
    <button className={styles.sample} onClick={()=>onPlay(pcm)}>
      <Play size={17} fill="currentColor"/>试试合成示例
    </button>
  </div>;
}

function Trace({song,focus,heard}:{song:Melody;focus:number;heard?:Strike}){
  const {contour,slots}=song;
  const pitches=slots.flatMap(t=>t?[t.pitch]:[]);
  const targets=song.notes.map(k=>k===null?null:69+12*Math.log2(frequencies[k]/440)-12*song.octave);
  const positions=pitches.concat(targets.filter(n=>n!==null));
  const base=Math.min(...positions)-2;
  const range=Math.max(...positions)+2-base;
  const x=(t:number)=>12+536*(t/100)*sampleRate/song.pcm.length;
  const y=(pitch:number)=>122-(pitch-base)*83/range;
  let points='', draw=false;
  contour.forEach((n,i)=>{
    if(n!==null && n>=base && n<base+range) {
      points+=(draw?'L':'M')+x(i).toFixed(1)+' '+y(n).toFixed(1);
      draw=true;
    } else draw=false;
  });
  return <svg aria-hidden="true" className={styles.trace} viewBox="0 0 560 134" preserveAspectRatio="none">
    {[42,62,82,102,122].map(v=><path key={v} d={'M0 '+v+'h560'} stroke="#ffe7b531"/>)}
    {slots.map((p,i)=>p&&<rect key={i} x={x(p.start)} width={x(p.end)-x(p.start)} y={0} height={133} rx={4}
      fill={i===heard?.beat?'#ffd88e45':i===focus?'#ffdc8d20':'#ffffff06'}/>)}
    <Wave pcm={song.pcm}/>
    <path data-contour="" d={points} fill="none" stroke="#ffc869" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round"/>
    {slots.map((p,i)=>{
      const target=targets[i];
      if(!p||target===null)return null;
      const center=x((p.start+p.end)/2);
      const active=heard?.beat===i;
      const pitch=active&&!heard.after?p.pitch:target;
      return <g key={i}>
        {active&&<g>
          <path d={'M'+center+' 2V'+y(pitch)} stroke="#fff2bd" strokeOpacity=".8" strokeWidth={1.5}/>
          <circle className={styles.ripple} cx={center} cy={y(pitch)} r={15} fill="#ffe6a6" opacity=".28"/>
        </g>}
        <path d={'M'+center+' '+y(p.pitch)+'V'+y(target)} stroke="#e9fbcd" strokeWidth={2} strokeDasharray="3 2"/>
        <circle cx={center} cy={y(target)} r={i===focus||active?6:4}
          fill="#e9fff8" stroke="#144736" strokeWidth={1.5}/>
        {active&&<circle cx={center} cy={y(pitch)} r={6} fill={heard.after?'#e9fff8':'#ffc869'} stroke="#144736" strokeWidth={1.5}/>}
      </g>;
    })}
  </svg>;
}

// Show the middle of the real 15-lane paper in millimetres, at equal beat spacing.
function Paper({song,beat}:{song:Melody;beat?:number}){
  const wash=useId();
  const x=(i:number)=>strip.lead+i*strip.step;
  return <svg className={styles.trace} data-paper="" aria-hidden="true" viewBox="20 -1 140 43">
    <defs>
      <linearGradient id={wash}>
        <stop stopColor="#b67c45"/>
        <stop offset=".075" stopColor="#ffeac2"/>
        <stop offset=".56" stopColor="#fff6d9"/>
        <stop offset=".92" stopColor="#fee7bc"/>
        <stop offset="1" stopColor="#b5804a"/>
      </linearGradient>
    </defs>
    <rect x={20} width={140} height={strip.width} fill={'url(#'+wash+')'}/>
    <path d="M20 2.5H160M20 38.5H160" stroke="#b2663c" strokeWidth=".35"/>
    <path d="M21.2 -.6V41.6M158.8 -.6V41.6" stroke="#dfad54" strokeWidth={2.2} strokeLinecap="round"/>
    {tracks.map((name,i)=><path key={name} d={'M23 '+trackY(i)+'H157'} fill="none"
      stroke={rows.includes(i)?'#8d6838':'#c9ac79'} strokeWidth={.14}/>)}
    {beat!==undefined&&<rect x={x(beat)-4.5} y={2.6} width={9} height={35.8} fill="#d07a213a"/>}
    {song.notes.map((n,i)=><g key={i}>
      <path d={'M'+x(i)+' 3V38'} stroke="#996337" strokeWidth={.22} strokeDasharray="1 .8"/>
      {n!==null&&<>
        {beat===i&&<circle className={styles.ripple} cx={x(i)} cy={trackY(rows[n])} r={3.1}
          fill="#e67d2b" fillOpacity=".3" stroke="#b44518" strokeWidth={.45}/>}
        <circle data-beat={i+1} cx={x(i)} cy={trackY(rows[n])} r={strip.radius}
          fill={beat===i?'#a83219':'#17352d'} stroke="#624326" strokeWidth={.3}/>
      </>}
    </g>)}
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
  const [heard,setHeard]=useState<Strike>();

  function stopAudio(){
    clearInterval(clock.current);
    if(speaker.current)void speaker.current.close();
    speaker.current=null;
    setPlaying(undefined);
    setHeard(undefined);
  }

  useLayoutEffect(()=>{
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
      if(source instanceof Float32Array)pcm=source;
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
      const melody={...result,pcm,example:source instanceof Float32Array,notes:result.slots.map(slot=>slot?.key??null)};
      const missing=result.slots.indexOf(null);
      const selected=missing>=0 ? missing : Math.max(0,result.slots.findIndex(p=>p?.adjusted));
      setSong(melody);
      select(selected);
      if(melody.example)void preview('对比',undefined,melody,selected);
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

  async function preview(mode:Mode,note?:number,melody=song,selected=focus) {
    if(!melody)return;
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
      const strikes=mode==='对比'?comparison(melody,melody.notes,selected,frequencies):
        melody.notes.flatMap((key,beat)=>{
          const slot=melody.slots[beat];
          if(key===null || (!slot&&mode!=='纸带'))return [];
          const at=mode==='纸带'?60*beat/melody.tempo:slot!.start/100;
          return [{beat,at,hz:frequencies[key],after:mode!=='原声'}];
        });
      const duration=mode==='对比'?strikes.at(-1)!.at+.4:
        mode==='纸带'?480/melody.tempo:melody.pcm.length/sampleRate;
      if(mode==='原声'){
        const buffer=audio.createBuffer(1,melody.pcm.length,sampleRate);
        buffer.getChannelData(0).set(melody.pcm);
        const src=audio.createBufferSource();
        src.buffer=buffer;
        src.connect(audio.destination);
        src.start(start);
      }else for(const {hz,at} of strikes){
        pluckAt(audio,hz,start+at);
      }
      setPlaying(mode);
      if(strikes[0]?.at===0)setHeard(strikes[0]);
      const context=audio;
      clock.current=window.setInterval(()=>{
        const t=context.currentTime-start;
        if(t>=duration+(mode==='原声'?0:.65)){stopAudio();return;}
        const current=strikes.findLast(s=>s.at<=t);
        setHeard(current);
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
  const comparing=playing==='对比';
  const shifted=current&&song?tone(current.pitch+12*song.octave):null;
  const midi=song&&!missing ? 'data:audio/midi;base64,'+btoa(String.fromCharCode(...midiFile(song.notes as number[],song.tempo))) : null;
  return <dialog ref={modal} className={styles.modal} data-review={!!song} aria-label="哼成纸谱"
    onCancel={e=>{e.preventDefault();onClose();}}>
    <header>
      <h2>哼成纸谱</h2>
      <button onClick={onClose} aria-label="关闭转谱"><X size={20}/></button>
    </header>
    {song ? <>
      <div className={styles.panel}>
        <div className={styles.legend}>
          <span>{song.example?'合成示例':'本机测音'} · {song.captures} 个音</span>
          <span>{song.clippedTempo?'调至 ':''}{song.tempo} 拍/分</span>
        </div>
        {playing==='纸带'||(comparing&&heard?.after)
          ? <Paper song={song} beat={heard?.beat}/>
          : <Trace song={song} focus={focus} heard={heard}/>}
        {comparing ? <div className={styles.hear} data-part={heard?.after?'after':'before'}>
          <span>{heard?.after?'修后':'修前'}</span>
          {heard&&<>第 {heard.beat+1} 拍　<b>{tone(69+12*Math.log2(heard.hz/440))}</b> · {Math.round(heard.hz)} Hz</>}
        </div> : playing==='纸带'?<div className={styles.key}>纸带中段 · 每拍 {strip.step} 毫米</div>:
          <div className={styles.key}><span>原声音高</span><span>纸带音孔</span></div>}
        <div className={styles.plays}>
          {(['原声','原速拨弦','纸带'] as const).map(mode=><button key={mode} aria-pressed={playing===mode}
            onClick={()=>preview(mode)}>
            {playing===mode?<Square size={14} fill="currentColor"/>:<Play size={14} fill="currentColor"/>}
            {mode}
          </button>)}
        </div>
      </div>
      <div className={styles.line}>
        <strong>逐拍修音</strong>
        <button className={styles.compare} aria-pressed={comparing} disabled={!current}
          onClick={()=>preview('对比')}>
          {comparing?<Square size={15} fill="currentColor"/>:<Repeat2 size={18}/>}
          {comparing?'停止对比':'听修前后'}
        </button>
      </div>
      <div role="group" aria-label="待确认八拍" className={styles.keys}>
        {song.notes.map((n,i)=><button key={i} aria-pressed={focus===i} data-playing={i===heard?.beat}
          aria-label={'第 '+(i+1)+' 拍，'+(n===null?'待补':tones[n])}
          data-warn={n===null||song.slots[i]?.adjusted&&song.slots[i]?.key===n}
          onClick={()=>{select(i);if(n!==null)void preview('纸带',n);else stopAudio();}}>
          <span>{i+1}</span><b>{n===null?'缺':tones[n]}</b>
        </button>)}
      </div>
      <div className={styles.edit}>
        <button onClick={()=>adjust(-1)} disabled={key===0} aria-label="降一音"><Minus size={19}/></button>
        <div aria-live="polite">第 {focus+1} 拍{'　'}
          {current&&song.octave!==0&&<>{tone(current.pitch)} → </>}
          {!current?'未听清 → ':key!==null&&shifted!==tones[key]?shifted+' → ':''}
          <b>{key===null?'待补':tones[key]}</b></div>
        <button onClick={()=>adjust(1)} disabled={key===7} aria-label="升一音"><Plus size={19}/></button>
      </div>
      <p className={styles.detail}>
        {missing ? '还有 '+missing+' 拍没听清，选中后用加减键补音。' :
          (song.captures>8?'保留首尾，略过较短的音。':'')+
          (song.octave?'全曲'+(song.octave>0?'升 ':'降 ')+Math.abs(song.octave)+' 个八度。':'')+
          (!current?'这拍由你补上，没有原音可对比。':
            current.key!==key?'已手动调音。点「听修前后」对比这一句。':
            current.adjusted?shifted+' 不在这套八音里，选了最近的 '+tones[current.key]+'。':'纸带等距打孔，手摇决定快慢。')}
      </p>
      <div className={styles.finish}>
        <button onClick={()=>{stopAudio();setSong(undefined);setError('');}}>换一段</button>
        {midi&&<a href={midi} download={'八音盒-'+song.tempo+'bpm.mid'} title="下载 MIDI 乐谱，用于编曲">
          <Download size={17}/>存 MIDI</a>}
        <button className={styles.main} disabled={missing>0}
          onClick={()=>{if(!missing)onApply(song.notes as number[],song.tempo);}}>
          <Check size={19}/>装入纸谱</button>
      </div>
    </> : work==='idle'? <>
      <TryPhrase onPlay={listen}/>
      <h3 className={styles.own}>自己哼八个音</h3>
      <div className={styles.actions}>
        {!offline&&<button className={styles.main} onClick={()=>listen('record')}><Mic size={18}/>开始录音</button>}
        <input ref={input} hidden type="file" accept="audio/*" aria-label="选择本地录音" onChange={e=>{
          const clip=e.currentTarget.files?.[0];
          e.currentTarget.value='';
          if(clip)void listen(clip);
        }}/>
        <button onClick={()=>input.current?.click()}><FileAudio size={18}/>选音频</button>
      </div>
      <p className={styles.limits}>每个音轻轻起头，快慢不用完全一致。<br/>
        {!offline&&'录音最多 8 秒。'}文件 1 至 12 秒，最大 4 MB。<br/>
        本机算法测音，不上传声音，不调用模型。</p>
      {!offline&&<a className={styles.source} href="https://community.openai.com/t/gpt-6-3-astra-for-developers-four-demos-with-romain-huet/1442266"
        target="_blank" rel="noopener noreferrer">灵感来自 Astra 的吉他配谱演示<ArrowUpRight size={15}/></a>}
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
