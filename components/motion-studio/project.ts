export type Scene = 'paper' | 'harbor' | 'orbit' | 'showcase' | 'gift';
export type Clip = {
  template: Scene;
  title: string;
  signature: string;
  accent: string;
  seed: number;
  portrait: boolean;
  image?: string;
};
export type Painter = (ctx: CanvasRenderingContext2D, seconds: number, data: Clip) => void;

export const samples: Record<Scene, Clip> = {
  paper: {template:'paper',title:'纸上太行',signature:'行唐 · 太行东麓',accent:'#bf4326',seed:23,portrait:false},
  harbor: {template:'harbor',title:'一封信入港',signature:'北岸',accent:'#ffc16b',seed:54,portrait:false},
  orbit: {template:'orbit',title:'点亮新作',signature:'丁康工作室',accent:'#47c7ea',seed:17,portrait:false},
  showcase: {template:'showcase',title:'浮光展台',signature:'丁康工作室',accent:'#ffc16b',seed:31,portrait:false},
  gift: {template:'gift',title:'山礼开盒',signature:'行唐 · 太行东麓',accent:'#bf4326',seed:62,portrait:false},
};

export const palettes = [
  ['朱砂','#bf4326'],['琥珀','#ffc16b'],['湖蓝','#47c7ea'],['薄荷','#77e0ab'],['丁香','#c0a0ff'],
] as const;

export const scenes = {
  gift:{
    lead:'为一份太行枣礼设计可拆分的天地盖。用纸面的细纹、金边的反光、红枣和衬纸的接触阴影表现尺度与触感。镜头先看盒面，再揭晓内容，最后停留在能直接作海报的角度。',
    beats:['从金边和纸面纹理向外退，完整读出正面图样。','上盖直升，越过内托后移到后方，转向镜头。第 5 秒落稳，铜铃与光带扫过烫印。','镜头平缓停下，封面和内盒同时可见，给片名和落款留出干净空间。'],
    references:[],
  },
  showcase:{
    lead:'用一件立体展品讲清楚作品的轮廓和细节。把有厚度的边框、柔光和转台分开布置，镜头从近到远，光随视角移动。',
    beats:['贴近金属边缘，斜光扫过螺纹，第一声拨弦带动镜头。','镜头后撤，展品从侧面转到正面。第 5 秒响起铜铃，灯环在展品周围合拢。','展台停稳，作品正面清晰可读。片名与落款从暗处显现，全程保留作品原本的长宽比。'],
    references:[],
  },
  paper:{
    lead:'用厚度、折痕和投影表现纸。让每次抬升都从同一条折线开始，观众能看懂平面如何变成立体。',
    beats:['书页展开，留下纸纤维与金色切边。','太行山逐层升起来，村舍和石桥错时立起，日光从山后透出。','枣树结出果实，镜头安定后露出片名、落款与印章。'],
    references:[['Pradeep Kapoor · A River of Light','https://developers.openai.com/showcase/a-river-of-light']],
  },
  orbit:{
    lead:'让折射、边缘光和投影随部件一起移动，构成一段可以替换品牌字样的新品发布开场。',
    beats:['黑色摄影棚里，细光扫亮第一块玻璃的边缘。','从数个角度旋入部件，依次拼合，在第 5 秒亮起核心。','摄影机稳定下来，玻璃色散渐弱，片名和落款依次出现。'],
    references:[],
  },
  harbor:{
    lead:'先定接触那一帧。信封的角抵住木桩时再点亮灯，水中的倒影同步被涟漪切开。',
    beats:['从低处看向灯塔，折角信封滑入水面，纸边压出波纹。','沿弧线漂近码头，约第 5 秒触桩点灯。灯影在水面分段晃动。','停住信封和镜头，在深色水面下方写出片名和落款。'],
    references:[['Theo Browne · Slopwater','https://developers.openai.com/showcase/slopwater'],
      ['なゆえんじん · 单页动画原帖','https://x.com/nayuengin/status/2131482349670166902'],
      ['JackChen-me · 社区整理','https://github.com/JackChen-me/awesome-gpt-6.3-astra-blender/blob/main/prompts/single-html-cinematic-code-animation.md']],
  },
} as const;

export function recipe(clip: Clip) {
  const scene=scenes[clip.template],preset=samples[clip.template];
  const dimensions=clip.portrait?'720 × 1280 竖屏':'1280 × 720 横屏';
  return [
    '制作一段 8 秒的原创片头，'+dimensions+'，用代码绘制，放在浏览器里播放。',
    '片名「'+(clip.title.trim()||preset.title)+'」，落款「'+(clip.signature.trim()||preset.signature)+'」。点缀色 '+clip.accent+'，随机种子 '+clip.seed+'。',
    scene.lead,
    ...(clip.template==='showcase'?[clip.image?'使用我单独提供的作品图片，保留原图完整边界，图片不包含在提示词中。':'展品是一枚原创铜制星盘，深绿色珐琅、细刻度和抛光指针。']:[]),
    ...(clip.template==='gift'?[clip.image?'把我单独提供的图片按原比例完整印在礼盒上盖。图片留在本机，不放入提示词。':'绘制带远山、枝叶和红枣的原创纸面纹样。','导出米制 GLB，贴图内嵌，开盖轨迹与短片相同。']:[]),
    '0–2 秒　'+scene.beats[0],
    '2–6 秒　'+scene.beats[1],
    '6–8 秒　'+scene.beats[2],
    '用原创配乐对应关键动作。全长 8 秒，48 kHz，片尾自然收束。',
    '以秒数驱动画面，暂停后拖回同一时间能复原构图。画面在第 8 秒停住，可以换文字、改画幅和保存成片。',
    '请回看开头、第 5 秒前后和最后一帧。检查物体的遮挡、光影响应、标题留白和手机可读性。修正后重看导出文件。',
  ].join('\n');
}

export function stamp(clip:Clip){
  const {template,title,signature,accent,seed,portrait,image}=clip;
  return JSON.stringify({version:image?2:1,type:'dingkang-film',
    clip:{template,title,signature,accent,seed,portrait,image}},null,2);
}

function isScene(value:unknown):value is Scene{
  return typeof value==='string'&&Object.hasOwn(samples,value);
}

export const draftLimit=6*1024*1024;

export function studioEntry(search:string):Scene{
  const names=new URLSearchParams(search).getAll('film');
  return names.length===1&&isScene(names[0])?names[0]:'paper';
}

export function studioPath(scene:Scene){
  return '/?space=play'+(scene==='paper'?'':'&film='+scene)+'#motion-studio';
}

// The editor writes static, sRGB canvas output. Preserve compressed pixels on
// reopen and discard metadata (including text, EXIF, and animation chunks).
export function studioImage(value:unknown){
  const prefix='data:image/png;base64,';
  if(typeof value!=='string'||value.length>draftLimit||!value.startsWith(prefix))return;
  const body=value.slice(prefix.length);
  if(!body.startsWith('iVBORw0KGgoAAAANSUhEUg')||body.length%4||!/^[0-9a-zA-Z+/]+={0,2}$/.test(body))return;
  const bin=atob(body);
  const uint=(offset:number)=>bin.charCodeAt(offset)*16777216+bin.charCodeAt(offset+1)*65536+
    bin.charCodeAt(offset+2)*256+bin.charCodeAt(offset+3);
  if(bin.length<57||uint(8)!==13||uint(16)<1||uint(16)>960||uint(20)<1||uint(20)>960)return;
  const chunks=[bin.slice(0,33)];
  let pixels=false;
  for(let start=33;start+12<=bin.length;){
    const end=start+12+uint(start);
    if(end>bin.length)return;
    const tag=bin.slice(start+4,start+8);
    if(tag==='IEND'){
      if(!pixels||end!==bin.length||end-start!==12)return;
      chunks.push(bin.slice(start));
      return prefix+btoa(chunks.join(''));
    }
    if(tag==='IDAT')pixels=true;
    if(tag==='IDAT'||tag==='PLTE'||tag==='tRNS')chunks.push(bin.slice(start,end));
    else if(!/^[a-z][a-zA-Z]{3}$/.test(tag))return;
    start=end;
  }
}

export function readClip(text:string):Clip {
  if(text.length>draftLimit)throw Error('请打开 6 MB 以内的工坊草稿。');
  let input;
  try{input=JSON.parse(text);}catch{throw Error('请打开「动态工坊」导出的草稿文件。');}
  if((input?.version!==1&&input?.version!==2)||input.type!=='dingkang-film'||!input.clip)throw Error('这份草稿的格式或版本不匹配。');
  const {template,title,signature,accent,seed,portrait}=input.clip;
  if(!isScene(template)||typeof title!=='string'||[...title].length>12||
    typeof signature!=='string'||[...signature].length>10||/[\r\n]/.test(title+signature)||
    typeof accent!=='string'||!palettes.some(([,color])=>color===accent)||
    !Number.isInteger(seed)||seed<0||seed>65535||typeof portrait!=='boolean'){
    throw Error('草稿内容不完整，请检查文件。');
  }
  const clip={template,title,signature,accent,seed,portrait};
  if(input.version===1&&input.clip.image===undefined)return clip;
  const image=input.version===2&&(template==='showcase'||template==='gift')?studioImage(input.clip.image):undefined;
  if(!image){
    throw Error('草稿中的图片无效，请打开工坊导出的原始文件。');
  }
  return {...clip,image};
}

export const safeName=(clip:Clip)=>(clip.title.trim().replace(/[<>:"/\\|?*]/g,'_')||samples[clip.template].title)
  + (clip.portrait?'-竖版':'-横版');
