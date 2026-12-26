// GIF89a. A retained frame plus transparent patches keeps stationary details intact.
type Pixels = Uint8ClampedArray;
type Rect = {left:number; top:number; right:number; bottom:number; transparent:boolean};

function changes(pixels:Pixels, previous:Pixels, width:number, height:number):Rect {
  let left=width,top=height,right=0,bottom=0,changed=0;
  for(let y=0,i=0;y<height;y++){
    for(let x=0;x<width;x++,i+=4){
      if(pixels[i]===previous[i] && pixels[i+1]===previous[i+1] &&
         pixels[i+2]===previous[i+2] && previous[i+3]){
        pixels[i+3]=0;
        continue;
      }
      previous[i]=pixels[i];
      previous[i+1]=pixels[i+1];
      previous[i+2]=pixels[i+2];
      previous[i+3]=255;
      changed++;
      if(x<left)left=x;
      if(x>=right)right=x+1;
      if(y<top)top=y;
      bottom=y+1;
    }
  }
  if(!changed)return {left:0,top:0,right:1,bottom:1,transparent:true};
  return {left,top,right,bottom,transparent:changed<(right-left)*(bottom-top)};
}

// Keep exact RGB for flat artwork. When it overflows, split a 6-bit/channel
// histogram along its largest weighted variance. Palette entries use the
// original 8-bit sums so close shades in dark gradients retain their hue.
function bin(p:Pixels,i:number){
  return (p[i]>>2)<<12 | (p[i+1]>>2)<<6 | p[i+2]>>2;
}

function quantizer(capacity:number){
  const counts=new Uint32Array(1<<18);
  const channels=[new Uint32Array(counts.length),new Uint32Array(counts.length),new Uint32Array(counts.length)];
  const bins=new Uint32Array(capacity);
  const lookup=new Uint8Array(counts.length);
  const indices=new Uint8Array(capacity);
  const table=new Uint8Array(768);

  function box(start:number,end:number){
    let count=0,r=0,g=0,b=0,rr=0,gg=0,bb=0;
    for(let i=start;i<end;i++){
      const k=bins[i],n=counts[k],red=channels[0][k],green=channels[1][k],blue=channels[2][k];
      count+=n;
      r+=red;g+=green;b+=blue;
      rr+=red*red/n;gg+=green*green/n;bb+=blue*blue/n;
    }
    const mean=[r/count,g/count,b/count];
    const variance=[(rr-r*mean[0])*3,(gg-g*mean[1])*4,(bb-b*mean[2])*2];
    const error=end-start>1?Math.max(...variance):0;
    return {start,end,mean,error,axis:variance.indexOf(error)};
  }

  return function index(p:Pixels,width:number,rect:Rect){
    const offset=rect.transparent?1:0;
    table.fill(0);
    const colors=new Map<number,number>();
    let unique=0,size=0;
    for(let y=rect.top;y<rect.bottom;y++){
      for(let x=rect.left,i=(y*width+x)*4;x<rect.right;x++,i+=4){
        if(!p[i+3]){indices[size++]=0;continue;}
        if(colors.size+offset<=256){
          const rgb=p[i]*65536+p[i+1]*256+p[i+2];
          let code=colors.get(rgb);
          if(code===undefined){
            code=colors.size+offset;
            colors.set(rgb,code);
            if(code<256){
              table[code*3]=p[i];table[code*3+1]=p[i+1];table[code*3+2]=p[i+2];
            }
          }
          indices[size]=code;
        }
        const k=bin(p,i);
        if(!counts[k]++){
          bins[unique++]=k;
          channels[0][k]=channels[1][k]=channels[2][k]=0;
        }
        channels[0][k]+=p[i];channels[1][k]+=p[i+1];channels[2][k]+=p[i+2];
        size++;
      }
    }
    let used=colors.size+offset;
    if(used>256){
      const boxes=[box(0,unique)];
      while(boxes.length+offset<256){
        let best=0;
        for(let j=1;j<boxes.length;j++)if(boxes[j].error>boxes[best].error)best=j;
        const {start,end,error,axis,mean}=boxes[best];
        if(!error)break;
        let mid=start;
        for(let j=start;j<end;j++){
          const k=bins[j];
          if(channels[axis][k]<mean[axis]*counts[k]){
            bins[j]=bins[mid];
            bins[mid++]=k;
          }
        }
        boxes[best]=box(start,mid);
        boxes.push(box(mid,end));
      }
      used=boxes.length+offset;
      boxes.forEach(({start,end,mean},j)=>{
        const code=j+offset;
        for(let c=0;c<3;c++)table[code*3+c]=Math.round(mean[c]);
        for(let i=start;i<end;i++)lookup[bins[i]]=code;
      });
      let j=0;
      for(let y=rect.top;y<rect.bottom;y++){
        for(let i=(y*width+rect.left)*4;i<(y*width+rect.right)*4;i+=4){
          indices[j++]=p[i+3]?lookup[bin(p,i)]:0;
        }
      }
    }
    for(let i=0;i<unique;i++)counts[bins[i]]=0;
    return {indices,size,table,bits:Math.max(1,Math.ceil(Math.log2(used)))};
  };
}

// Prefix-code + byte dictionary. Linear probing bounds storage independently
// of the frame size. After 4096 codes, reset both encoder and decoder.
function compressor(){
  const keys=new Int32Array(8192),codes=new Uint16Array(keys.length);
  return function compress(out:Uint8Array,pos:number,input:Uint8Array,size:number,bits:number){
    const minimum=Math.max(2,bits),clear=1<<minimum;
    let next=clear+2,width=minimum+1,buffer=0,pending=0;
    out[pos++]=minimum;
    let block=pos++;
    function emit(code:number){
      buffer|=code<<pending;
      pending+=width;
      while(pending>=8){
        if(pos-block===256){
          out[block]=255;
          block=pos++;
        }
        out[pos++]=buffer&255;
        buffer>>>=8;
        pending-=8;
      }
    }
    keys.fill(-1);
    emit(clear);
    let prefix=input[0];
    for(let i=1;i<size;i++){
      const value=input[i],key=prefix*256+value;
      let slot=Math.imul(key,0x9e3779b1)>>>19;
      while(keys[slot]!==-1&&keys[slot]!==key)slot=(slot+1)&8191;
      if(keys[slot]===key){prefix=codes[slot];continue;}
      emit(prefix);
      // The decoder learns one dictionary entry later than the encoder.
      if(next===4096){
        emit(clear);
        keys.fill(-1);
        next=clear+2;
        width=minimum+1;
      }else{
        if(next===(1<<width))width++;
        keys[slot]=key;
        codes[slot]=next++;
      }
      prefix=value;
    }
    emit(prefix);
    if(next===(1<<width)&&width<12)width++;
    emit(clear+1);
    if(pending){
      if(pos-block===256){out[block]=255;block=pos++;}
      out[pos++]=buffer;
    }
    out[block]=pos-block-1;
    out[pos++]=0;
    return pos;
  };
}

export async function encodeGif(
  width:number,height:number,draw:(ctx:CanvasRenderingContext2D,seconds:number)=>void,
  signal:AbortSignal,progress:(ratio:number)=>void,
):Promise<Blob>{
  signal.throwIfAborted();
  if(!Number.isInteger(width)||!Number.isInteger(height)||Math.min(width,height)<1||Math.max(width,height)>432)
    throw new RangeError('动图宽高应为 1 至 432 的整数');
  const canvas=document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  try{
    const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
    if(!ctx)throw new Error('浏览器无法创建动图画布');
    const previous=new Uint8ClampedArray(width*height*4);
    const index=quantizer(width*height),compress=compressor();
    // A maximum of 12 bits per pixel plus dictionary clears, sub-blocks and headers.
    const out=new Uint8Array(width*height*2+1024);
    const chunks:Blob[]=[];
    const ascii=new TextEncoder();
    progress(0);
    for(let frame=0;frame<80;frame++){
      if(frame)await new Promise<void>(resolve=>setTimeout(resolve,0));
      signal.throwIfAborted();
      if(typeof ctx.reset==='function')ctx.reset();
      else canvas.width=width;
      draw(ctx,frame/10);
      signal.throwIfAborted();
      const pixels=ctx.getImageData(0,0,width,height).data;
      const rect=changes(pixels,previous,width,height);
      const {indices,size,table,bits}=index(pixels,width,rect);
      let pos=0;
      function bytes(...values:number[]){out.set(values,pos);pos+=values.length;}
      function word(n:number){bytes(n&255,n>>8);}
      function palette(){const length=3<<bits;out.set(table.subarray(0,length),pos);pos+=length;}
      if(!frame){
        bytes(...ascii.encode('GIF89a'));
        word(width);word(height);
        bytes(0xf0|(bits-1),0,0);
        palette();
        bytes(0x21,0xff,11,...ascii.encode('NETSCAPE2.0'),3,1,0,0,0);
      }
      bytes(0x21,0xf9,4,rect.transparent?5:4,10,0,0,0,0x2c);
      word(rect.left);word(rect.top);
      word(rect.right-rect.left);word(rect.bottom-rect.top);
      bytes(frame?0x80|(bits-1):0);
      if(frame)palette();
      pos=compress(out,pos,indices,size,bits);
      if(frame===79)out[pos++]=0x3b;
      // Snapshot the used bytes before reusing out. The final Blob can
      // reference these immutable parts without retaining 80 JS buffers.
      chunks.push(new Blob([out.subarray(0,pos)]));
      progress((frame+1)/80);
      signal.throwIfAborted();
    }
    return new Blob(chunks,{type:'image/gif'});
  }finally{
    canvas.width=canvas.height=0;
  }
}
