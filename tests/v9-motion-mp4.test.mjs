import assert from 'node:assert/strict';
import test from 'node:test';
import {canEncodeMp4, encodeMp4} from '../components/motion-studio/mp4.ts';

// No browser dependencies here. These samples model WebCodecs callbacks, not decodable H.264.
function browser(t,mode='ok'){
  const old={document:globalThis.document,VideoFrame:globalThis.VideoFrame,VideoEncoder:globalThis.VideoEncoder};
  t.after(()=>{for(const [key,value] of Object.entries(old)){
    if(value===undefined)delete globalThis[key];else globalThis[key]=value;
  }});
  const state={opened:0,closed:0,released:0,draws:[],progress:[],durations:[],timestamps:[]};
  const ctx={dirty:false,reset(){this.dirty=false;}};
  const canvas={width:0,height:0,getContext:()=>mode==='context'?null:ctx};
  ctx.canvas=canvas;
  globalThis.document={createElement:()=>canvas};
  globalThis.VideoFrame=class {
    constructor(source,init){
      assert.equal(source,canvas);
      state.opened++;
      state.timestamps.push(init.timestamp);
      state.durations.push(init.duration);
      this.timestamp=init.timestamp;
    }
    close(){state.closed++;}
  };
  const description=Uint8Array.of(77,1,66,192,31,255,225,0,4,103,66,192,31,1,0,1,104,88).subarray(1,17);
  globalThis.VideoEncoder=class {
    static async isConfigSupported(config){
      if(mode==='probe')throw new TypeError('unsupported');
      return {supported:mode!=='unsupported',config};
    }
    constructor(callbacks){this.callbacks=callbacks;this.state='unconfigured';}
    configure(config){
      state.config=config;
      this.state='configured';
      if(mode==='configure')throw new Error('configure failed');
    }
    encode(frame,{keyFrame}){
      const i=state.opened-1;
      if(mode==='encode')throw new Error('encode failed');
      if(mode==='missing'&&i===18)return;
      const chunk={
        type:mode!=='delta'&&(keyFrame||i===13)?'key':'delta',
        timestamp:mode==='reordered'&&i===11?0:frame.timestamp,
        byteLength:mode==='empty'?0:5+i%4,
        copyTo(dest){dest.fill(i,0,this.byteLength);},
      };
      const decoderConfig={
        description:mode==='changed'&&i===30?description.map((x,j)=>j===3?42:x):description,
        colorSpace:{primaries:'bt709',matrix:'bt709',transfer:'iec61966-2-1',fullRange:false},
      };
      this.callbacks.output(chunk,keyFrame&&mode!=='absent'?{decoderConfig}:undefined);
    }
    async flush(){
      if(mode==='pending')return new Promise((_,reject)=>{this.cancel=reject;state.waiting=true;});
      if(mode==='error'){
        this.close();
        this.callbacks.error(new DOMException('codec failed','EncodingError'));
        throw new Error('flush rejected');
      }
    }
    close(){
      assert.notEqual(this.state,'closed');
      state.released++;
      this.state='closed';
      this.cancel?.(new DOMException('closed','AbortError'));
    }
  };
  const controller=new AbortController();
  const run=(width=1280,height=720)=>encodeMp4(width,height,(context,seconds)=>{
    assert.equal(context.dirty,false);
    context.dirty=true;
    state.draws.push(seconds);
    if(mode==='draw')throw new Error('draw failed');
    if(mode==='abort-draw')controller.abort();
  },controller.signal,ratio=>{
    state.progress.push(ratio);
    if(mode==='progress'&&ratio>0)throw new Error('progress failed');
  });
  return {state,run,controller,description};
}

function boxes(data,begin=0,end=data.byteLength){
  const entries={};
  for(let pos=begin;pos<end;){
    const size=data.readUInt32BE(pos);
    const name=data.toString('ascii',pos+4,pos+8);
    assert.ok(size>=8&&pos+size<=end,name);
    assert.ok(!entries[name],'duplicate '+name);
    entries[name]=data.subarray(pos+8,pos+size);
    pos+=size;
  }
  return entries;
}

test('probe rejects unavailable encoders and unsupported dimensions',async t=>{
  assert.equal(await canEncodeMp4(1280,720),false);
  browser(t);
  assert.equal(await canEncodeMp4(1280,720),true);
  assert.equal(await canEncodeMp4(720,1280),true);
  assert.equal(await canEncodeMp4(1920,1080),false);
  assert.equal(await canEncodeMp4(720,720),false);
  assert.equal(await canEncodeMp4(NaN,1280),false);
});

for(const [w,h] of [[1280,720],[720,1280]])test('single fast-start AVC track '+w+'x'+h+', 240 samples, 8 s',async t=>{
  const {state,run,description}=browser(t);
  const blob=await run(w,h);
  assert.equal(blob.type,'video/mp4');
  assert.equal(state.config.width,w);
  assert.equal(state.config.height,h);
  assert.equal(state.config.framerate,30);
  assert.equal(state.config.avc.format,'avc');
  assert.equal(state.config.latencyMode,'quality');
  assert.equal(state.opened,240);
  assert.equal(state.closed,240);
  assert.equal(state.released,1);
  assert.equal(state.progress[0],0);
  assert.equal(state.progress.at(-1),1);
  assert.ok(state.progress.some(r=>r>0&&r<1));
  assert.ok(state.progress.every((r,i)=>!i||r>=state.progress[i-1]));
  assert.equal(state.durations.reduce((s,n)=>s+n,0),8_000_000);
  const root=boxes(Buffer.from(await blob.arrayBuffer()));
  assert.deepEqual(Object.keys(root),['ftyp','moov','mdat']);
  const {mvhd,trak}=boxes(root.moov);
  assert.equal(mvhd.readUInt32BE(16)/mvhd.readUInt32BE(12),8);
  const {tkhd,mdia}=boxes(trak);
  assert.equal(tkhd.readUInt32BE(76),w*65536);
  assert.equal(tkhd.readUInt32BE(80),h*65536);
  const {mdhd,hdlr,minf}=boxes(mdia);
  assert.equal(hdlr.toString('ascii',8,12),'vide');
  assert.equal(mdhd.readUInt32BE(16)/mdhd.readUInt32BE(12),8);
  const {stsd,stts,stss,stsc,stsz,stco}=boxes(boxes(minf).stbl);
  const {avc1}=boxes(stsd,8);
  assert.equal(avc1.readUInt16BE(24),w);
  assert.equal(avc1.readUInt16BE(26),h);
  const {avcC,colr}=boxes(avc1,78);
  assert.deepEqual(avcC,Buffer.from(description));
  assert.equal(colr.toString('hex'),'6e636c780001000d000100');
  assert.equal(stts.readUInt32BE(4),1);
  assert.equal(stts.readUInt32BE(8),240);
  assert.equal(mdhd.readUInt32BE(12)/stts.readUInt32BE(12),30);
  const keys=Array.from({length:stss.readUInt32BE(4)},(_,i)=>stss.readUInt32BE(8+i*4));
  assert.ok(keys.includes(1)&&keys.includes(14)&&keys.includes(31));
  assert.equal(stsc.readUInt32BE(12),240);
  assert.equal(stsz.readUInt32BE(8),240);
  assert.equal(stco.readUInt32BE(8),blob.size-root.mdat.byteLength);
  let offset=0;
  for(let i=0;i<240;i++){
    assert.equal(state.draws[i],i/30);
    assert.equal(state.timestamps[i],Math.round(i*1e6/30));
    const size=stsz.readUInt32BE(12+4*i);
    assert.equal(size,5+i%4);
    assert.deepEqual(root.mdat.subarray(offset,offset+size),Buffer.alloc(size,i));
    offset+=size;
  }
  assert.equal(offset,root.mdat.length);
});

for(const mode of ['unsupported','probe'])test(mode+' does not attempt an export',async t=>{
  const {run,state}=browser(t,mode);
  assert.equal(await canEncodeMp4(1280,720),false);
  await assert.rejects(run(),{name:'NotSupportedError'});
  assert.equal(state.opened,0);
});

for(const mode of ['before','abort-draw','pending'])test('cancellation: '+mode,async t=>{
  const {state,run,controller}=browser(t,mode);
  if(mode==='before')controller.abort();
  const pending=run();
  if(mode==='pending'){
    await new Promise(resolve=>setImmediate(resolve));
    assert.ok(state.waiting);
    controller.abort();
  }
  await assert.rejects(pending,{name:'AbortError'});
  assert.equal(state.released,mode==='before'?0:1);
  assert.equal(state.closed,state.opened);
  assert.ok(!state.progress.includes(1));
});

for(const mode of ['context','configure','draw','progress','encode','error','absent','changed','missing','reordered','delta','empty']){
  test('no invalid download and releases resources: '+mode,async t=>{
    const {state,run}=browser(t,mode);
    const expected=['configure','draw','progress','encode','error'].includes(mode)
      ? new RegExp((mode==='error'?'codec':mode)+' failed') : undefined;
    await assert.rejects(run(),expected);
    assert.equal(state.released,mode==='context'?0:1);
    assert.equal(state.closed,state.opened);
    assert.ok(!state.progress.includes(1));
  });
}
