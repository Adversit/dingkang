import test from 'node:test';
import assert from 'node:assert/strict';
import {canEncodeAac,encodeMp4} from '../components/motion-studio/mp4.ts';

const pcm=()=>new Float32Array(384000).fill(.25);
const empty=()=>{};

function setup(t,mode='ok'){
  const globals=['AudioEncoder','AudioData','VideoEncoder','VideoFrame','document'];
  const previous=globals.map(key=>globalThis[key]);
  t.after(()=>globals.forEach((key,i)=>{
    if(previous[i]===undefined)delete globalThis[key];
    else globalThis[key]=previous[i];
  }));
  const state={released:0,closed:0,drawn:0,opened:0,progress:[]};
  const controller=new AbortController();
  globalThis.document={createElement:()=>({getContext:()=>({reset:empty})})};
  globalThis.VideoFrame=class {
    constructor(_,init){this.timestamp=init.timestamp;}
    close(){}
  };
  globalThis.VideoEncoder=class {
    static async isConfigSupported(){return {supported:true};}
    constructor(callback){this.callback=callback;}
    configure(){}
    encode(frame,{keyFrame}){
      this.callback.output({
        type:keyFrame?'key':'delta',timestamp:frame.timestamp,byteLength:1,copyTo(dest){dest[0]=0xaa;},
      },{decoderConfig:{description:Uint8Array.of(1,66,192,31,255,225,1)}});
    }
    async flush(){}
    close(){}
  };
  globalThis.AudioData=class {
    constructor({format,data,numberOfChannels,numberOfFrames,sampleRate,timestamp}){
      assert.equal(format,'f32-planar');
      assert.equal(numberOfChannels,1);
      assert.equal(sampleRate,48000);
      assert.equal(data.length,numberOfFrames);
      assert.equal(data[0],.25);
      this.timestamp=timestamp;
      state.opened++;
    }
    close(){state.closed++;}
  };
  globalThis.AudioEncoder=class {
    static async isConfigSupported(config){
      assert.equal(config.codec,'mp4a.40.2');
      assert.equal(config.numberOfChannels,1);
      assert.equal(config.sampleRate,48000);
      if(mode==='reject-probe')throw new TypeError('unsupported config');
      return {supported:mode!=='unsupported'};
    }
    constructor(callback){this.callback=callback;this.index=0;this.state='unconfigured';}
    configure(){this.state='configured';}
    emit(i){
      const decoderConfig={codec:'mp4a.40.2',sampleRate:48000,numberOfChannels:1,
        description:Uint8Array.of(99,17,mode==='wrong-channels'?144:136,99).subarray(1,3)};
      const timestamp=Math.floor((i-(mode==='priming'?1:0))*1024e6/48000);
      this.callback.output({
        type:'key',timestamp:mode==='reordered'&&i===3?0:timestamp,byteLength:mode==='empty'?0:2,
        copyTo(dest){dest[0]=0xbb;dest[1]=i;},
      },i===0&&mode!=='no-config'?{decoderConfig}:undefined);
    }
    encode(frame){
      if(mode==='encode')throw Error('encoding failed');
      const i=this.index++;
      assert.equal(Math.round(frame.timestamp*.048),i*1024);
      if(mode==='gap'&&i===2||mode==='short'&&i===374)return;
      this.emit(i);
    }
    async flush(){
      if(mode==='priming')this.emit(this.index);
      if(mode==='pending')return new Promise((_,reject)=>{
        this.cancel=reject;
        queueMicrotask(()=>controller.abort());
      });
      if(mode==='codec'){
        this.close();
        this.callback.error(new DOMException('codec fault','EncodingError'));
        throw Error('flush failed');
      }
    }
    close(){
      assert.notEqual(this.state,'closed');
      this.state='closed';state.released++;
      this.cancel?.(new DOMException('closed','AbortError'));
    }
  };
  const run=(input,duration)=>encodeMp4(720,1280,()=>state.drawn++,controller.signal,n=>state.progress.push(n),input,duration);
  return {state,controller,run};
}

test('AAC probe absent and five-argument silent export does not need audio APIs',async t=>{
  const {run,state}=setup(t);
  delete globalThis.AudioEncoder;
  delete globalThis.AudioData;
  assert.equal(await canEncodeAac(),false);
  const data=Buffer.from(await (await run()).arrayBuffer());
  assert.equal(data.includes('mp4a'),false);
  assert.equal(state.drawn,240);
  await assert.rejects(run(pcm()),{name:'NotSupportedError'});
  assert.equal(state.drawn,240);
});

for(const mode of ['unsupported','reject-probe'])test('explicit sound must fail: '+mode,async t=>{
  const {state,run}=setup(t,mode);
  assert.equal(await canEncodeAac(),false);
  await assert.rejects(run(pcm()),{name:'NotSupportedError'});
  assert.equal(state.opened,0);
  assert.equal(state.drawn,0);
});

test('reject bad length, type or nonfinite PCM before starting',async t=>{
  const {state,run}=setup(t);
  for(const data of [new Float32Array(0),new Float32Array(383999),new Float32Array(384001),new Int32Array(384000),pcm().fill(NaN,383999)]){
    await assert.rejects(run(data),RangeError);
  }
  assert.equal(state.opened,0);
  assert.equal(state.drawn,0);
});

for(const mode of ['ok','priming'])test('AAC within an eight-second movie: '+mode,async t=>{
  const {state,run}=setup(t,mode);
  assert.equal(await canEncodeAac(),true);
  const bytes=Buffer.from(await (await run(pcm())).arrayBuffer());
  const count=mode==='priming'?376:375;
  assert.equal(state.released,1);
  assert.equal(state.opened,state.closed);
  assert.equal(state.drawn,240);
  assert.equal(state.progress[0],0);
  assert.equal(state.progress.at(-1),1);
  assert.ok(state.progress.every((p,i)=>!i||p>=state.progress[i-1]));
  assert.ok(bytes.includes('soun')&&bytes.includes('vide'));
  const second=name=>bytes.indexOf(name,bytes.indexOf(name)+4)+4;
  const audio=bytes.indexOf('mp4a')+4;
  assert.equal(bytes.readUInt16BE(audio+16),1);
  assert.equal(bytes.readUInt32BE(audio+24),48000*65536);
  assert.equal(bytes.readUInt32BE(second('mdhd')+12),48000);
  assert.equal(bytes.readUInt32BE(second('mdhd')+16),count*1024);
  assert.ok(bytes.includes(Buffer.from([5,2,17,136])));
  assert.equal(bytes.readUInt32BE(second('stts')+8),count);
  assert.equal(bytes.readUInt32BE(second('stts')+12),1024);
  const audioOffset=bytes.readUInt32BE(second('stco')+8);
  const videoOffset=bytes.readUInt32BE(bytes.indexOf('stco')+12);
  assert.equal(bytes[videoOffset],0xaa);
  assert.equal(bytes[videoOffset+239],0xaa);
  for(let i=0;i<count;i++){
    assert.equal(bytes[audioOffset+i*2],0xbb);
    assert.equal(bytes[audioOffset+i*2+1],i%256);
  }
  if(mode==='priming'){
    const edit=bytes.indexOf('elst')+4;
    assert.equal(bytes.readUInt32BE(edit+8),240000);
    assert.equal(bytes.readUInt32BE(edit+12),1024);
  }
});

for(const mode of ['codec','pending','encode','no-config','wrong-channels','gap','short','reordered','empty']){
  test('audio error cleans up with no result: '+mode,async t=>{
    const {state,run}=setup(t,mode);
    const expected=mode==='pending'?{name:'AbortError'}:mode==='codec'?/codec fault/:mode==='encode'?/encoding failed/:undefined;
    await assert.rejects(run(pcm()),expected);
    assert.equal(state.released,1);
    assert.equal(state.opened,state.closed);
    assert.ok(!state.progress.includes(1));
  });
}

for(const mode of ['ok','priming'])test('independent 8 / 16 / 24 second clocks, with and without sound: '+mode,async t=>{
  const {run,state}=setup(t,mode);
  const seconds=[16,8,24,16];
  const data=await Promise.all(seconds.map((duration,i)=>
    run(i===3?undefined:new Float32Array(48000*duration).fill(.25),duration)));
  assert.equal(state.opened,state.closed);
  assert.equal(state.released,3);
  assert.equal(state.drawn,64*30);
  for(const [i,video] of data.entries()){
    const bytes=Buffer.from(await video.arrayBuffer());
    const duration=seconds[i];
    const ticks=duration*30000;
    for(const box of ['mvhd','mdhd'])assert.equal(bytes.readUInt32BE(bytes.indexOf(box)+20),ticks);
    assert.equal(bytes.readUInt32BE(bytes.indexOf('tkhd')+24),ticks);
    assert.equal(bytes.readUInt32BE(bytes.indexOf('stts')+12),duration*30);
    assert.equal(bytes.includes('mp4a'),i!==3);
    if(i===3)continue;
    const second=name=>bytes.indexOf(name,bytes.indexOf(name)+4);
    assert.equal(bytes.readUInt32BE(second('tkhd')+24),ticks);
    assert.equal(bytes.readUInt32BE(second('mdhd')+20),duration*48000+(mode==='priming'?1024:0));
    if(mode==='priming')assert.equal(bytes.readUInt32BE(bytes.indexOf('elst')+12),ticks);
    else assert.ok(!bytes.includes('elst'));
  }
});

test('duration must match a supported whole clip and the PCM before any frame is opened',async t=>{
  const {run,state}=setup(t);
  for(const duration of [0,null,9,-8,Infinity,NaN,'8',25,16.1]){
    await assert.rejects(run(undefined,duration),RangeError);
  }
  await assert.rejects(run(pcm(),16),RangeError);
  await assert.rejects(run(new Float32Array(48000*16),24),RangeError);
  assert.equal(state.opened+state.drawn,0);
});
