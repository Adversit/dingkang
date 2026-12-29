/** The four finite settings are the complete public recipe. Names live on this page only. */
export type Recipe = {finish:number; stop:number; focus:number; part:number};
export const sample:Recipe = {finish:0,stop:0,focus:0,part:0};
export const stops = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16];
export const finishes = [
  {name:'钛银', shell:'#c5c1b4', ink:'#201f19'},
  {name:'墨黑', shell:'#303236', ink:'#f8ebcf'},
  {name:'松绿', shell:'#276058', ink:'#fff2ce'},
  {name:'酒红', shell:'#883636', ink:'#ffecdc'},
];
export const parts = [
  {name:'前镜组', text:'斜看镜面，镀膜会映出不同颜色。镜筒内的黑色细槽用来减少杂散光。'},
  {name:'对焦环', text:'手指捏住细密的滚花，转动时带动镜组调焦。点样片里的小船或远塔试试。'},
  {name:'光圈叶片', text:'拨动光圈，九片叶片一起收拢。数字越大，开口越小，画面中清晰的范围越大。'},
  {name:'后镜组', text:'光穿过光圈，再由后面的透镜引向感光面。试着转到背面，看看后镜的位置。'},
  {name:'卡口', text:'卡爪把镜头锁在机身上。金色触点让机身和镜头交换信息。'},
];
export const subjects = ['近处小船','远处灯塔'];

export function aperturePath({finish,stop,focus,part}:Recipe) {
  return '/studio/aperture#lens=1.'+[finish,stop,focus,part].join('.');
}

export function readAperture(fragment:string):Recipe|null {
  if (!/^#lens=1\.[0-3]\.[0-7]\.[01]\.[0-5]$/.test(fragment)) return null;
  const [,finish,stop,focus,part] = fragment.split('.').map(Number);
  return {finish,stop,focus,part};
}

export function engrave(input:string) {
  const text = input.normalize('NFC').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g,'')
    .replace(/\s+/g,' ').replace(/\p{Cc}/gu,'').trim();
  return Array.from(text).slice(0,10).join('');
}

// The aperture is relative to the maximum pupil diameter. Blur is illustrative, at 800px wide.
export function hole(stop:number) { return stops[0]/stops[stop]; }
export function blur(stop:number, focus:number, plane:number) {
  return plane === focus ? 0 : 14*hole(stop);
}

export function smooth(t:number) {
  const p = Math.min(1,Math.max(0,t));
  return p*p*(3-2*p);
}

/** The iris stays fixed. Each new gap opens behind the preceding one. */
export function positions(open:number) {
  const gap = (i:number) => 1.62*smooth((open-i*.19)/.43);
  return [.95+gap(0)+gap(1),.335+gap(1),-.21,-.67-gap(2),-1.11-gap(2)-gap(3)];
}

export type Pose = 'product' | 'front' | 'rear' | 'inside';
type Cue = {view:Pose; stop:number; focus:number; part:number; ms:number; title:string};

export const tour:Cue[] = [
  {view:'product',stop:0,focus:0,part:0,ms:3100,title:'一枚 50 mm 定焦镜头'},
  {view:'front',stop:0,focus:0,part:0,ms:3000,title:'光圈全开，远处的灯化成光斑'},
  {view:'front',stop:7,focus:0,part:0,ms:3100,title:'收小光圈，灯塔渐渐清晰'},
  {view:'inside',stop:3,focus:0,part:1,ms:3900,title:'从前镜看进去'},
  {view:'inside',stop:0,focus:1,part:2,ms:3400,title:'焦点移到远处的灯塔'},
  {view:'inside',stop:6,focus:1,part:3,ms:3300,title:'九片叶片同时收拢'},
  {view:'inside',stop:2,focus:1,part:4,ms:2900,title:'光线穿过后镜组'},
  {view:'inside',stop:2,focus:1,part:5,ms:2900,title:'卡口连接机身'},
  {view:'rear',stop:0,focus:0,part:0,ms:3700,title:'沿原路收回每一组零件'},
];

export function atStop({finish}:Recipe,index:number):Recipe {
  const {stop,focus,part} = tour[index];
  return {finish,stop,focus,part};
}
