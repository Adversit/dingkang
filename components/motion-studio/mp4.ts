const FPS = 30;
const TIMESCALE = 30_000;
type Seconds = 8 | 16 | 24;
const timestamp = (i:number) => Math.round(i * 1_000_000 / FPS);

function config(width:number, height:number):VideoEncoderConfig {
  return {
    codec:'avc1.42E01F', avc:{format:'avc'}, width, height,
    framerate:FPS, bitrate:8_000_000, latencyMode:'quality',
  };
}

export async function canEncodeMp4(width:number, height:number):Promise<boolean> {
  if (!((width===1280 && height===720) || (width===720 && height===1280))) return false;
  if (typeof document==='undefined' || typeof VideoEncoder==='undefined' || typeof VideoFrame==='undefined') return false;
  try {
    return (await VideoEncoder.isConfigSupported(config(width,height))).supported===true;
  } catch {
    // An unavailable codec can also cause the browser to reject the capability query.
    return false;
  }
}

const AUDIO_RATE = 48_000;
const AAC_FRAME = 1024;
const aacConfig = {
  codec:'mp4a.40.2', numberOfChannels:1, sampleRate:AUDIO_RATE,
  bitrate:128_000, aac:{format:'aac'},
};

export async function canEncodeAac():Promise<boolean> {
  if (typeof AudioEncoder==='undefined' || typeof AudioData==='undefined') return false;
  try {
    return (await AudioEncoder.isConfigSupported(aacConfig)).supported===true;
  } catch {
    return false;
  }
}

// All integers in this ISO BMFF file are big-endian. Only the small index is nested.
function u32(...values:number[]) {
  const data = new Uint8Array(values.length*4);
  const view = new DataView(data.buffer);
  values.forEach((value,i)=>view.setUint32(i*4,value));
  return data;
}

function u16(...values:number[]) {
  const data = new Uint8Array(values.length*2);
  const view = new DataView(data.buffer);
  values.forEach((value,i)=>view.setUint16(i*2,value));
  return data;
}

const text = (value:string) => new TextEncoder().encode(value);
const zeros = (size:number) => new Uint8Array(size);

function box(name:string, ...parts:Uint8Array[]) {
  const size = parts.reduce((n,part)=>n+part.byteLength,8);
  const data = new Uint8Array(size);
  data.set(u32(size));
  data.set(text(name),4);
  let offset = 8;
  for (const part of parts) {
    data.set(part,offset);
    offset+=part.byteLength;
  }
  return data;
}

function full(name:string, flags:number, ...parts:Uint8Array[]) {
  return box(name,u32(flags),...parts); // version 0 and 24-bit flags
}

// Preserve the encoder's H.273 identifiers and range, including sRGB transfer on canvas input.
function colorBox(color?:VideoColorSpaceInit) {
  if (!color?.primaries || !color.transfer || !color.matrix || color.fullRange==null) return zeros(0);
  const primary = {bt709:1,bt470bg:5,smpte170m:6,bt2020:9,smpte432:12}[color.primaries];
  const transfer = {bt709:1,smpte170m:6,linear:8,'iec61966-2-1':13,pq:16,hlg:18}[color.transfer];
  const matrix = {rgb:0,bt709:1,bt470bg:5,smpte170m:6,'bt2020-ncl':9}[color.matrix];
  return box('colr',text('nclx'),u16(primary,transfer,matrix),Uint8Array.of(color.fullRange?128:0));
}

type Sample = {chunk:EncodedVideoChunk; decoder?:VideoDecoderConfig};

function configBytes(source:AllowSharedBufferSource) {
  return ArrayBuffer.isView(source)
    ? new Uint8Array(source.buffer,source.byteOffset,source.byteLength)
    : new Uint8Array(source);
}

function sameConfig(a:Uint8Array,b:Uint8Array) {
  return a.length===b.length && a.every((value,i)=>value===b[i]);
}

type AudioTrack = {chunks:EncodedAudioChunk[]; description:Uint8Array; trim:number};

async function encodeAac(pcm:Float32Array, signal:AbortSignal):Promise<AudioTrack> {
  const supported = await canEncodeAac();
  signal.throwIfAborted();
  if (!supported) throw new DOMException('浏览器不支持 AAC 配乐编码。','NotSupportedError');

  const chunks:EncodedAudioChunk[] = [];
  let description:Uint8Array|undefined;
  let failure:Error|undefined;
  const encoder = new AudioEncoder({
    output(chunk,meta) {
      const decoder = meta?.decoderConfig;
      if (decoder) {
        const next = decoder.description && configBytes(decoder.description);
        // AAC-LC, 48 kHz, mono and 1024 samples per frame (AudioSpecificConfig).
        if (!next || next[0]!==0x11 || (next[1]&0xfc)!==0x88 ||
            (description && !sameConfig(description,next))) {
          failure=new Error('AAC 配乐的解码配置异常。');
        } else description=next;
      }
      chunks.push(chunk);
    },
    error(error){ failure=error; },
  });
  const close = ()=>{ if (encoder.state!=='closed') encoder.close(); };
  signal.addEventListener('abort',close,{once:true});
  try {
    encoder.configure(aacConfig);
    // Each eight seconds uses 375 complete AAC-LC frames. Flush once to avoid padding.
    for (let i=0;i<pcm.length;i+=AAC_FRAME) {
      signal.throwIfAborted();
      const frame = new AudioData({
        format:'f32-planar', sampleRate:AUDIO_RATE, numberOfChannels:1,
        numberOfFrames:AAC_FRAME, timestamp:Math.round(i*1_000_000/AUDIO_RATE),
        data:pcm.slice(i,i+AAC_FRAME),
      });
      try {
        encoder.encode(frame);
      } finally {
        frame.close();
      }
    }
    await encoder.flush();
    signal.throwIfAborted();
    if (failure) throw failure;
    if (!description || !chunks.length) throw new Error('缺少 AAC 配乐或其解码配置。');

    // Compare in PCM units: each packet spans a non-integral number of microseconds.
    const position = (chunk:EncodedAudioChunk)=>Math.round(chunk.timestamp*AUDIO_RATE/1_000_000);
    const trim = -position(chunks[0]);
    if (trim<0 || chunks.length*AAC_FRAME<pcm.length+trim ||
        chunks.some((chunk,i)=>!chunk.byteLength || position(chunk)+trim!==i*AAC_FRAME)) {
      throw new Error('AAC 配乐缺帧或时间顺序异常。');
    }
    return {chunks,description,trim};
  } catch (error) {
    signal.throwIfAborted();
    throw failure??error;
  } finally {
    signal.removeEventListener('abort',close);
    close();
  }
}

// The short MPEG-4 Systems descriptors below use one byte for their payload length.
function descriptor(tag:number, ...bytes:number[]) {
  if (bytes.length>=128) throw new Error('AAC 配乐的解码配置过长。');
  return Uint8Array.of(tag,bytes.length,...bytes);
}

function audioEntry(description:Uint8Array, maxPacket:number) {
  const specific = descriptor(5,...description);
  const decoder = descriptor(4,0x40,0x15,0,...u16(maxPacket),
    ...u32(aacConfig.bitrate,aacConfig.bitrate),...specific);
  const es = descriptor(3,...u16(2),0,...decoder,...descriptor(6,2));
  return box('mp4a',zeros(6),u16(1),zeros(8),u16(1,16,0,0),u32(AUDIO_RATE*65536),full('esds',0,es));
}

function sampleTable(entry:Uint8Array, sizes:number[], step:number, offset:number, keys?:number[]) {
  const stsd = full('stsd',0,u32(1),entry);
  const stts = full('stts',0,u32(1,sizes.length,step));
  const stss = keys ? full('stss',0,u32(keys.length,...keys)) : zeros(0);
  const stsc = full('stsc',0,u32(1,1,sizes.length,1));
  const stsz = full('stsz',0,u32(0,sizes.length,...sizes));
  const stco = full('stco',0,u32(1,offset));
  return box('stbl',stsd,stts,stss,stsc,stsz,stco);
}

function mux(width:number, height:number, samples:Sample[], seconds:Seconds, audio?:AudioTrack):Blob {
  const duration = TIMESCALE * seconds;
  const decoder = samples[0]?.decoder;
  if (samples.length!==seconds*FPS || samples[0].chunk.type!=='key' || !decoder?.description) {
    throw new Error('视频帧不完整或缺少 H.264 解码配置。');
  }
  const record = configBytes(decoder.description);
  if (record.length<7 || record[0]!==1) throw new Error('无法读取 H.264 解码配置。');

  const keys:number[] = [];
  const sizes:number[] = [];
  let byteCount = 0;
  for (const [i,sample] of samples.entries()) {
    const {chunk} = sample;
    // Constrained Baseline has no B-frames. Never reorder dependent samples to hide a gap.
    if (!chunk.byteLength || chunk.timestamp!==timestamp(i)) throw new Error('视频帧缺失或顺序异常。');
    if (i && sample.decoder?.description) {
      const next = configBytes(sample.decoder.description);
      if (!sameConfig(next,record)) {
        throw new Error('导出过程中 H.264 解码配置发生变化。');
      }
    }
    if (chunk.type==='key') keys.push(i+1);
    sizes.push(chunk.byteLength);
    byteCount+=chunk.byteLength;
  }

  const ftyp = box('ftyp',text('isom'),u32(512),text('isomiso2avc1mp41'));
  const identity = u32(0x10000,0,0,0,0x10000,0,0,0,0x40000000);
  const clock = u32(0,0,TIMESCALE,duration);
  const mvhd = full('mvhd',0,clock,u32(0x10000),u16(0x100),zeros(10),identity,zeros(24),u32(audio?3:2));
  const tkhd = full('tkhd',3,u32(0,0,1,0,duration),zeros(16),identity,u32(width*65536,height*65536));
  const mdhd = full('mdhd',0,clock,u16(0x55c4,0)); // language "und"
  const hdlr = full('hdlr',0,u32(0),text('vide'),zeros(12),text('VideoHandler\0'));
  const vmhd = full('vmhd',1,zeros(8));
  const dinf = box('dinf',full('dref',0,u32(1),full('url ',1)));
  const avc1 = box('avc1',zeros(6),u16(1),zeros(16),u16(width,height),
    u32(72*65536,72*65536,0),u16(1),zeros(32),u16(24,0xffff),
    box('avcC',record),colorBox(decoder.colorSpace));
  const audioSizes = audio?.chunks.map(chunk=>chunk.byteLength) ?? [];
  const audioBytes = audioSizes.reduce((sum,n)=>sum+n,0);
  const mp4a = audio && audioEntry(audio.description,Math.max(...audioSizes));

  // One contiguous chunk per track. Put the small soundtrack first, right after the index.
  function movie(offset:number) {
    const stbl = sampleTable(avc1,sizes,TIMESCALE/FPS,offset+audioBytes,keys);
    const minf = box('minf',vmhd,dinf,stbl);
    const video = box('trak',tkhd,box('mdia',mdhd,hdlr,minf));
    if (!audio || !mp4a) return box('moov',mvhd,video);

    const length = audioSizes.length*AAC_FRAME;
    const soundHeader = full('tkhd',3,u32(0,0,2,0,duration),zeros(12),u16(0x100,0),identity,zeros(8));
    const soundClock = full('mdhd',0,u32(0,0,AUDIO_RATE,length),u16(0x55c4,0));
    const handler = full('hdlr',0,u32(0),text('soun'),zeros(12),text('SoundHandler\0'));
    const soundTable = sampleTable(mp4a,audioSizes,AAC_FRAME,offset);
    const soundInfo = box('minf',full('smhd',0,u32(0)),dinf,soundTable);
    // Some encoders emit priming packets before zero. Keep them for decoding but edit them out of playback.
    const edit = length===seconds*AUDIO_RATE ? zeros(0)
      : box('edts',full('elst',0,u32(1,duration,audio.trim,0x10000)));
    const sound = box('trak',soundHeader,edit,box('mdia',soundClock,handler,soundInfo));
    return box('moov',mvhd,video,sound);
  }
  const moov = movie(ftyp.length+movie(0).length+8);
  const payload = new Uint8Array(byteCount+audioBytes);
  let offset = 0;
  for (const chunk of audio?.chunks??[]) {
    chunk.copyTo(payload.subarray(offset,offset+chunk.byteLength));
    offset+=chunk.byteLength;
  }
  for (const {chunk} of samples) {
    chunk.copyTo(payload.subarray(offset,offset+chunk.byteLength));
    offset+=chunk.byteLength;
  }
  return new Blob([ftyp,moov,u32(payload.byteLength+8),text('mdat'),payload],{type:'video/mp4'});
}

export async function encodeMp4(
  width:number, height:number,
  draw:(ctx:CanvasRenderingContext2D,seconds:number)=>void,
  signal:AbortSignal, progress:(ratio:number)=>void, pcm?:Float32Array, seconds:Seconds=8,
):Promise<Blob> {
  signal.throwIfAborted();
  if (seconds!==8 && seconds!==16 && seconds!==24) throw new RangeError('视频时长可选 8、16 或 24 秒。');
  const frames = seconds * FPS;
  if (pcm!==undefined && (!(pcm instanceof Float32Array) || pcm.length!==seconds*AUDIO_RATE || !pcm.every(Number.isFinite))) {
    throw new RangeError(`配乐须为完整的 ${seconds} 秒、48 kHz 单声道 PCM。`);
  }
  const supported = await canEncodeMp4(width,height);
  signal.throwIfAborted();
  if (!supported) throw new DOMException('浏览器不支持此画幅的 H.264 编码。','NotSupportedError');

  progress(0);
  signal.throwIfAborted();
  const audio = pcm===undefined ? undefined : await encodeAac(pcm,signal);
  const audioShare = audio ? .05 : 0;
  if (audio) progress(audioShare);
  signal.throwIfAborted();

  const canvas = document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  const ctx = canvas.getContext('2d',{alpha:false});
  if (!ctx) throw new Error('无法创建视频画布。');

  const samples:Sample[] = [];
  let failure:DOMException|undefined;
  const encoder = new VideoEncoder({
    output(chunk,meta){ samples.push({chunk,decoder:meta?.decoderConfig}); },
    error(error){ failure=error; },
  });
  const close = ()=>{ if (encoder.state!=='closed') encoder.close(); };
  signal.addEventListener('abort',close,{once:true});
  try {
    encoder.configure(config(width,height));
    for (let i=0;i<frames;i++) {
      signal.throwIfAborted();
      if (ctx.reset) ctx.reset();
      else canvas.width=width;
      draw(ctx,i/FPS);
      signal.throwIfAborted();

      const start = timestamp(i);
      const frame = new VideoFrame(canvas,{timestamp:start,duration:timestamp(i+1)-start});
      try {
        encoder.encode(frame,{keyFrame:i%FPS===0});
      } finally {
        frame.close();
      }

      // Bound queued raw frames and let the browser dispatch cancellation between batches.
      if ((i+1)%6===0) {
        await encoder.flush();
        signal.throwIfAborted();
        if (failure) throw failure;
        if (i+1<frames) progress(audioShare+(1-audioShare)*(i+1)/frames);
      }
    }
    const blob = mux(width,height,samples,seconds,audio);
    progress(1);
    signal.throwIfAborted();
    return blob;
  } catch (error) {
    signal.throwIfAborted();
    throw failure??error;
  } finally {
    signal.removeEventListener('abort',close);
    close();
    canvas.width=canvas.height=0;
  }
}
