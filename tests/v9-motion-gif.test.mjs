import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeGif} from '../components/motion-studio/gif.ts';

function canvasFor(t,read,reset=true){
  const canvas={width:0,height:0};
  const ctx={canvas,resets:0,getImageData(){return {data:read()};}};
  if(reset)ctx.reset=()=>ctx.resets++;
  canvas.getContext=(type,options)=>{
    assert.equal(type,'2d');
    assert.deepEqual(options,{alpha:false,willReadFrequently:true});
    return ctx;
  };
  const original=globalThis.document;
  globalThis.document={createElement(tag){assert.equal(tag,'canvas');return canvas;}};
  t.after(()=>{if(original===undefined)delete globalThis.document;else globalThis.document=original;});
  return ctx;
}

// Independent GIF reader: count every image and its display time, and
// reconstruct the composited pixels with the decoder's own dictionary.
async function parse(blob,verify){
  assert.equal(blob.type,'image/gif');
  const bytes=Buffer.from(await blob.arrayBuffer());
  assert.equal(bytes.toString('ascii',0,6),'GIF89a');
  const width=bytes.readUInt16LE(6),height=bytes.readUInt16LE(8);
  const screen=new Uint32Array(width*height);
  let pos=13;
  function palette(flags){
    const colors=[];
    for(let n=2<<(flags&7);n>0;n--){colors.push(bytes.readUIntBE(pos,3));pos+=3;}
    return colors;
  }
  const global=palette(bytes[10]);
  assert.equal(bytes.toString('ascii',pos+3,pos+14),'NETSCAPE2.0');
  assert.deepEqual([...bytes.subarray(pos+14,pos+19)],[3,1,0,0,0]);
  pos+=19;
  let resets=0;
  for(let frame=0;frame<80;frame++){
    assert.deepEqual([...bytes.subarray(pos,pos+3)],[33,249,4]);
    const flags=bytes[pos+3];
    assert.equal(flags>>2,1);
    assert.equal(bytes.readUInt16LE(pos+4),10);
    const inherit=flags&1?bytes[pos+6]:-1;
    assert.equal(bytes[pos+8],44);
    const [x,y,w,h]=[9,11,13,15].map(k=>bytes.readUInt16LE(pos+k));
    assert.ok(w&&h&&x+w<=width&&y+h<=height);
    const packed=bytes[pos+17];
    pos+=18;
    const colors=packed&128?palette(packed):global;
    const min=bytes[pos++],clear=1<<min;
    assert.ok(min>=2&&min<=8);
    const data=[];
    while(bytes[pos]){
      const length=bytes[pos++];
      data.push(...bytes.subarray(pos,pos+length));
      pos+=length;
    }
    pos++;
    let bits=min+1,cursor=0,previous,dict,count=0;
    for(;;){
      assert.ok(cursor+bits<=data.length*8);
      let code=0;
      for(let n=0;n<bits;n++,cursor++)code|=((data[cursor>>3]>>(cursor&7))&1)<<n;
      if(code===clear){
        dict=Array.from({length:clear+2},(_,i)=>[i]);
        previous=undefined;
        bits=min+1;
        resets++;
        continue;
      }
      if(code===clear+1)break;
      assert.ok(code<=dict.length);
      const entry=dict[code]??[...previous,previous[0]];
      for(const index of entry){
        if(index!==inherit){
          assert.ok(index<colors.length);
          screen[(y+Math.floor(count/w))*width+x+count%w]=colors[index];
        }
        count++;
      }
      if(previous&&dict.length<4096){
        dict.push([...previous,entry[0]]);
        if(dict.length===(1<<bits)&&bits<12)bits++;
      }
      previous=entry;
    }
    assert.equal(count,w*h);
    verify(frame,screen,[x,y,w,h]);
  }
  assert.equal(bytes[pos],59);
  assert.equal(pos+1,bytes.length);
  return resets;
}

test('80 frames, exact flat colors, transparent patches, held title, monotone progress and released canvas',async t=>{
  let number=0;
  const updates=[];
  const ctx=canvasFor(t,()=>{
    const pixels=new Uint8ClampedArray(7*4*4);
    for(let i=0;i<28;i++)pixels.set([17,19,18,255],4*i);
    if(number>=1)for(const i of [8,19])pixels.set([18,19,18,255],4*i);
    if(number>=70)pixels.set([255,231,16,255],4*3);
    return pixels;
  });
  const blob=await encodeGif(7,4,(c,time)=>{
    assert.equal(c,ctx);
    assert.equal(time,(ctx.resets-1)/10);
    number=ctx.resets-1;
  },new AbortController().signal,p=>updates.push(p));
  assert.deepEqual(updates,Array.from({length:81},(_,i)=>i/80));
  assert.equal(ctx.canvas.width+ctx.canvas.height,0);
  await parse(blob,(frame,screen,area)=>{
    if(frame===0)assert.deepEqual(area,[0,0,7,4]);
    else if(frame===1)assert.deepEqual(area,[1,1,5,2]);
    else if(frame===70)assert.deepEqual(area,[3,0,1,1]);
    else assert.deepEqual(area,[0,0,1,1]);
    for(let i=0;i<28;i++)assert.equal(screen[i],i===3&&frame>=70?0xffe710:frame&&[8,19].includes(i)?0x121312:0x111312);
  });
});

test('all 256 palette entries survive dictionary growth, 12-bit clears and sub-block boundaries',async t=>{
  let seed=12345;
  const colors=Uint8Array.from({length:432*243},()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>24;});
  const pixels=new Uint8ClampedArray(colors.length*4);
  colors.forEach((n,i)=>pixels.set([n,255-n,n,255],i*4));
  canvasFor(t,()=>pixels.slice(),false);
  const blob=await encodeGif(432,243,()=>{},new AbortController().signal,()=>{});
  const resets=await parse(blob,(frame,screen)=>{
    if(frame===0||frame===79)colors.forEach((n,i)=>assert.equal(screen[i],n*65536+(255-n)*256+n));
  });
  assert.ok(resets>90);
  assert.ok(blob.size<170000);
});

test('gradient preserves tonal detail and smooth local changes after quantization',async t=>{
  const pixels=new Uint8ClampedArray(256*16*4);
  for(let i=0;i<4096;i++)pixels.set([i%256,i%256,i>>4,255],i*4);
  canvasFor(t,()=>pixels.slice());
  const blob=await encodeGif(256,16,()=>{},new AbortController().signal,()=>{});
  await parse(blob,(frame,screen)=>{
    if(frame)return;
    let total=0;
    for(let i=0;i<screen.length;i++)total+=Math.abs((screen[i]>>16)-pixels[i*4])+Math.abs((screen[i]&255)-pixels[i*4+2]);
    assert.ok(total/(screen.length*2)<6);
    assert.ok(new Set(screen).size>200);
  });
});

test('abort before start, within draw, at progress and between frames releases resources; retry starts fresh',async t=>{
  const pre=AbortSignal.abort();
  await assert.rejects(encodeGif(1,1,()=>assert.fail(),pre,()=>assert.fail()),{name:'AbortError'});
  const ctx=canvasFor(t,()=>new Uint8ClampedArray([1,2,3,255]));
  for(const when of ['draw','progress','timer']){
    const controller=new AbortController();
    let drawn=0;
    const reason=new Error(when);
    await assert.rejects(encodeGif(1,1,()=>{
      drawn++;
      if(when==='draw')controller.abort(reason);
      if(when==='timer')setTimeout(()=>controller.abort(reason),0);
    },controller.signal,p=>{if(p>0&&when==='progress')controller.abort(reason);}),e=>e===reason);
    assert.equal(drawn,1);
    assert.equal(ctx.canvas.width+ctx.canvas.height,0);
  }
  const retried=await encodeGif(1,1,()=>{},new AbortController().signal,()=>{});
  await parse(retried,(_,screen)=>assert.equal(screen[0],0x010203));
});

test('invalid dimensions and unavailable or tainted canvas fail without a partial download',async t=>{
  const run=(w=10,h=16)=>encodeGif(w,h,()=>{},new AbortController().signal,()=>{});
  for(const [w,h] of [[-1,1],[0,1],[433,1],[1,2.5],[1,NaN]])await assert.rejects(run(w,h),RangeError);
  const ctx=canvasFor(t,()=>{throw new DOMException('tainted','SecurityError');});
  await assert.rejects(run(),{name:'SecurityError'});
  assert.equal(ctx.canvas.width,0);
  ctx.canvas.getContext=()=>null;
  await assert.rejects(run(),/画布/);
  assert.equal(ctx.canvas.height,0);
});
