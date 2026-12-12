import {dailyLevel,hint,initialBoard,levels,rotate,stars,trace,validBoard,type Level} from './rules';
import {illustrator} from './art';
import type {LanternGame,LanternHost} from './host';

type Round={board:number[];moves:number;ms:number;claimed?:boolean;coral?:boolean};
type Progress={version:1;best:Record<string,number>;active:string;music:boolean;rounds:Record<string,Round>};
type Panel='play'|'pause'|'won'|'map';
type Control={x:number;y:number;w:number;h:number;run:()=>void;label:string};
const {sin}=Math;
const ink='#13364b',ivory='#fff4d5',orange='#ffcb71';
const chapters=['拂晓湾','翡翠海','星潮礁'];
const landmarks=[
  [3,'归帆码头'],[12,'海风磨坊'],[27,'渔火小镇'],[45,'云海热气球'],[66,'星光吊桥'],[90,'极光天幕'],
] as const;
const seconds=(ms:number)=>Math.floor(ms/1000);
const stopwatch=(ms:number)=>String(Math.floor(seconds(ms)/60)).padStart(2,'0')+' : '+String(seconds(ms)%60).padStart(2,'0');
function localDay(){
  const d=new Date();
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}

export function createGame(host:LanternHost):LanternGame{
  const {ctx:c}=host,{text,rect,line,disk,poly,star,harbor,island,lighthouse,gradient}=illustrator(c);
  const daily=dailyLevel(host.day||localDay());
  const courses=[...levels,daily];
  let shown=true,ended=false,adOpen=false,started=false,saveWarning='',unwritable=false;
  let activeTime=0,last=Date.now(),frame=0,drawn=-1,wonAt=0,lastSave=0;
  let scale=1,ox=0,oy=0,width=host.width,height=host.height;
  const progress:Progress={version:1,best:{},active:levels[0].id,music:false,rounds:{}};
  try{
    const raw=host.read();
    if(raw){
      const saved=JSON.parse(raw);
      if(saved?.version!==1||typeof saved.active!=='string'||typeof saved.music!=='boolean'||
        !saved.best||typeof saved.best!=='object'||Array.isArray(saved.best)||
        !saved.rounds||typeof saved.rounds!=='object'||Array.isArray(saved.rounds))throw Error();
      for(const course of courses){
        const score=saved.best[course.id],round=saved.rounds[course.id];
        if(score!==undefined){
          if(!Number.isInteger(score)||score<1||score>3)throw Error();
          progress.best[course.id]=score;
        }
        if(round&&validBoard(course,round.board)&&Number.isSafeInteger(round.moves)&&round.moves>=0&&Number.isFinite(round.ms)&&round.ms>=0)
          progress.rounds[course.id]={board:round.board,moves:round.moves,ms:round.ms,claimed:round.claimed===true,coral:round.coral===true};
        else if(round!==undefined)throw Error();
      }
      progress.music=saved.music===true;
      progress.active=saved.active;
    }
  }catch{unwritable=true;saveWarning='存档读取失败，本局临时游玩';}
  const unlocked=(index:number)=>index===0||!!progress.best[levels[index-1]?.id];
  let level=courses.find((l,i)=>l.id===progress.active&&(l===daily||unlocked(i)))||levels[0];
  let round:Round,light:ReturnType<typeof trace>,panel:Panel='play',mapChapter=0;
  let highlighted:number|null=null,turnIndex=-1,turnAt=-1,help='',helpEnd=0;
  let trial=false,preview:{index:number;board:number[];light:ReturnType<typeof trace>}|null=null;
  const totalStars=()=>levels.reduce((sum,item)=>sum+(progress.best[item.id]||0),0);
  function harborStage(){
    const earned=totalStars();
    return landmarks.filter(([goal])=>goal<=earned).length;
  }
  let stage=harborStage(),unveiled='';
  function setTrial(enabled:boolean){
    trial=enabled;preview=null;highlighted=null;turnIndex=-1;help='';
  }
  const undo: number[][]=[];
  const controls:Control[]=[];
  function save(){
    if(unwritable)return;
    try{host.write(JSON.stringify(progress));lastSave=activeTime;}
    catch{saveWarning='本机存档不可用，本局临时游玩';unwritable=true;}
  }
  function say(message:string){help=message;helpEnd=activeTime+3.5;}
  function audio(){
    host.silence();
    if(started&&shown&&panel==='play'&&!adOpen&&progress.music)host.sound('harbor');
  }
  function begin(course:Level,restart=false){
    level=course;progress.active=level.id;
    const previous=progress.rounds[level.id];
    round=(!restart&&previous)||{moves:0,ms:0,board:initialBoard(level),coral:previous?.coral};
    progress.rounds[level.id]=round;
    light=trace(level,round.board);
    panel=light.won?'won':'play';wonAt=activeTime;
    setTrial(false);unveiled='';undo.length=0;
    audio();
  }
  function change(index:number){
    if(trial&&preview?.index!==index){
      const board=rotate(level,round.board,index);
      if(board===round.board){say('锚定岛和十字岛无需旋转');return;}
      preview={index,board,light:trace(level,board)};help='';
      return;
    }
    const next=rotate(level,round.board,index);
    if(next===round.board){if(level.cells[index]?.mask)say('锚定岛和十字岛无需旋转');return;}
    setTrial(false);
    const wasLit=light.lamps;
    undo.push(round.board);if(undo.length>100)undo.shift();
    round.board=next;round.moves++;light=trace(level,next);
    turnAt=activeTime;turnIndex=index;highlighted=null;help='';
    if(light.won){
      progress.best[level.id]=Math.max(progress.best[level.id]||0,stars(level,round.moves));
      const nextStage=harborStage();
      if(nextStage>stage)unveiled=landmarks[nextStage-1][1];
      stage=nextStage;
      panel='won';wonAt=activeTime;round.coral=false;host.silence();
      if(progress.music)host.sound('win');
    }else{
      if(light.target&&light.lamps!==light.total)say('灯塔已亮，还要点亮所有菱形灯岛');
      if(progress.music)host.sound(light.lamps>wasLit?'light':'turn');
    }
    save();
  }
  function toggleSound(){
    progress.music=!progress.music;audio();save();
    if(progress.music&&panel!=='play'&&!adOpen)host.sound('light');
  }
  function back(){
    if(trial){setTrial(false);return;}
    const previous=undo.pop();
    if(!previous){say('还没有可撤销的操作');return;}
    round.board=previous;round.moves--;turnIndex=-1;highlighted=null;
    light=trace(level,previous);help='';save();
  }
  function showMap(){
    setTrial(false);
    mapChapter=Math.max(0,Math.floor(levels.indexOf(level)/10));
    panel='map';help='';audio();
  }
  function resume(){panel=light.won?'won':'play';help='';audio();}
  function advance(){
    const next=levels[levels.indexOf(level)+1];
    if(level===daily||!next){showMap();return;}
    begin(next);save();
  }
  async function reward(){
    const next=levels[levels.indexOf(level)+1];
    if(!host.reward||adOpen||round.claimed||level===daily||!next)return;
    adOpen=true;audio();
    try{
      const granted=await host.reward();
      if(ended)return;
      if(granted){
        round.claimed=true;
        const future=progress.rounds[next.id]??{board:initialBoard(next),moves:0,ms:0};
        progress.rounds[next.id]={...future,coral:true};
        save();say('已获得下一关的珊瑚海色');
      }
      else say('未完整观看，未领取海色');
    }catch{say('广告暂不可用，可直接进入下一关');}
    finally{adOpen=false;last=Date.now();}
  }
  function area(x:number,y:number,w:number,h:number,run:()=>void,label:string){controls.push({x,y,w,h,run,label});}
  function button(x:number,y:number,w:number,h:number,label:string,run:()=>void,primary=false){
    rect(x,y+3,w,h,15,primary?'#a85e40':'#08273c');
    rect(x,y,w,h,15,primary?gradient(y,h,'#fff0a6','#ffbe61'):gradient(y,h,'#345b73','#23445e'));
    text(label,x+w/2,y+h/2+1,17,primary?ink:ivory,true,'center',w-10);
    area(x,y,w,h,run,label);
  }
  function drawBoard(t:number){
    const size=level.size,unit=312/size,start=39,top=260;
    const board=preview?.board??round.board,route=preview?.light??light;
    const src=top+(level.sourceRow+.5)*unit-4,dst=top+(level.targetRow+.5)*unit-4;
    const marker=preview?.index??highlighted??(level===levels[0]&&!round.moves?4:null);
    line([11,src,45,src],orange,7);
    disk(17,src,15,'#ef984e');disk(17,src,12,'#fff0a7');
    poly([13,src-7,23,src,13,src+7],ink);
    line([344,dst,373,dst],route.target?orange:'#8ebdcb',6);
    lighthouse(371,dst+13,.86,route.target,t);
    for(let i=0;i<board.length;i++){
      const x=start+(i%size+.5)*unit,y=top+(Math.floor(i/size)+.5)*unit;
      const cell=level.cells[i],lit=route.lit[i];
      const spinning=!host.reducedMotion&&turnIndex>=0&&(turnIndex===i||cell.pair===turnIndex);
      const rotation=spinning?-Math.PI/2*Math.max(0,1-(activeTime-turnAt)/.21)**3:0;
      island(x,y,unit,cell,board[i],lit,marker===i||!!preview&&cell.pair===preview.index,rotation,t);
      if(cell.mask)area(x-unit/2,y-unit/2,unit,unit,()=>change(i),
        '第'+(Math.floor(i/size)+1)+'行第'+(i%size+1)+'列'+(cell.fixed?'固定':'')+(cell.lamp?'灯岛':'岛屿')+
        ['北','东','南','西'].filter((_,k)=>board[i]&(1<<k)).join('')+(lit?'已亮':'未亮')+
        (trial&&!cell.fixed?(preview?.index===i?'，再点确认':'，点按试转'):''));
    }
    if(marker!==null){
      const mx=start+(marker%size+.5)*unit,my=top+(Math.floor(marker/size)+.5)*unit;
      const y=my-unit*.40+3*sin(t*5);
      poly([mx-10,y-12,mx+10,y-12,mx,y],'#ffffdd');
    }
  }
  function modal(y:number,h:number){
    rect(-500,-400,1400,1600,0,'rgba(5,21,42,.68)');
    rect(20,y,350,h,28,'#467183');
    rect(21,y+1,348,h-2,27,gradient(y,h,'#1c4862','#102b46'));
    controls.length=0;
  }
  function map(){
    modal(94,536);
    text('航海图',195,131,26,ivory,true);
    const earned=totalStars();
    text('星光 '+earned+' / '+levels.length*3,195,164,16,orange);
    chapters.forEach((label,i)=>button(39+105*i,194,99,44,label,()=>{mapChapter=i;},i===mapChapter));
    for(let j=0;j<10;j++){
      const idx=mapChapter*10+j,item=levels[idx],x=40+(j%5)*63,y=264+Math.floor(j/5)*80;
      const available=unlocked(idx);
      rect(x,y,57,69,13,available?'#326780':'#183849');
      text(item.id,x+28,y+24,19,available?ivory:'#8ba6b4',true);
      for(let k=0;k<3;k++)star(x+14+k*14,y+48,6.7,(progress.best[item.id]||0)>k);
      area(x,y,57,69,()=>{if(available){begin(item);save();}else say('通过前一关即可解锁');},'第 '+item.id+' 关'+(available?'':'未解锁'));
    }
    button(41,438,308,47,'每日一题 · '+daily.id.slice(-5),()=>{begin(daily);save();},true);
    button(41,500,308,46,'回到本局',resume);
    const next=landmarks[stage];
    text(help&&activeTime<helpEnd?help:next?'再得 '+(next[0]-earned)+' 颗星光，解锁'+next[1]:'港口已建成，极光照亮海湾',195,587,16,ivory);
  }
  function drawWin(){
    const score=stars(level,round.moves),lastLevel=level===daily||level===levels[levels.length-1];
    const next=levels[levels.indexOf(level)+1];
    const allowAd=!!host.reward&&!lastLevel&&!unwritable&&(round.claimed||!progress.rounds[next.id]?.coral);
    modal(125,allowAd?481:416);
    for(let k=0;k<3;k++)star(132+k*63,186+(k===1?-10:0),k===1?31:24,score>k);
    text(level===daily?'今日航线完成':lastLevel?'三片海域已点亮':'灯塔亮了',195,253,27,ivory,true);
    text(level.name+'  ·  '+round.moves+' 步  ·  '+stopwatch(round.ms),195,297,17,ivory);
    text(unveiled?'港口新景 · '+unveiled:score===3?'获得三颗星光':'用 '+level.par+' 步完成可获三星',195,330,16,orange);
    button(42,360,306,48,lastLevel?'查看航海图':'下一关',advance,true);
    button(42,425,146,46,'再玩一次',()=>{begin(level,true);save();});
    button(201,425,147,46,'选关',showMap);
    if(allowAd){
      if(round.claimed)text('本局海色奖励已领取',195,514,17,orange);
      else{
        rect(42,493,306,48,15,'#30516a');
        c.fillStyle=ivory;
        if(host.drawAdIcon)host.drawAdIcon(65,507,20);
        else poly([69,508,69,526,84,517],ivory);
        text('看视频广告 · 下一关换海色',211,517,16,ivory,true);
        area(42,493,306,48,()=>void reward(),'看视频广告，下一关换海色');
      }
      if(activeTime<helpEnd)text(help,195,570,15,ivory);
    }
    if(!host.reducedMotion){
      const dt=activeTime-wonAt;
      if(dt<2.6)for(let i=0;i<45;i++){
        const age=dt*(.72+(i%7)*.08);
        const x=195+sin(i*91)*age*205,y=216-age*(151+i%12*15)+age*age*218;
        star(x,y,3+i%4,true);
      }
    }
  }
  let previousLayout='';
  function draw(){
    c.save();
    c.beginPath();c.rect(0,0,width,height);c.clip();
    c.translate(ox,oy);c.scale(scale,scale);
    controls.length=0;
    const t=host.reducedMotion?0:activeTime;
    const chapter=level===daily?2:Math.floor(levels.indexOf(level)/10);
    harbor(t,round.coral?3:chapter,stage);
    text('潮汐灯港',20,30,22,'#fffbe8',true,'left');
    button(130,10,96,40,trial?'取消试转':'试转',()=>setTrial(!trial),trial);
    button(234,10,68,40,progress.music?'静音':'声音',toggleSound);
    button(311,10,63,40,'暂停',()=>{setTrial(false);panel='pause';save();audio();});
    rect(9,193,372,62,17,'rgba(5,28,56,.59)');
    text(level===daily?'每日一题':chapters[chapter]+' · '+level.id+'  '+level.name,17,211,20,ivory,true,'left',205);
    text(round.moves+' 步  ·  '+stopwatch(round.ms),373,211,16,ivory,true,'right');
    const route=preview?.light??light;
    text((preview?'试转后 · ':'')+'灯岛 '+route.lamps+' / '+route.total+
      (preview?(route.target?'     灯塔已亮':'     灯塔未亮'):'     三星目标 '+level.par+' 步'),195,239,15,preview?orange:'#dcf7fd');
    drawBoard(t);
    const lesson=trial?(preview?'再点同一座岛确认，或点别处比较':'点岛预览水路，试转不计步'):level.lesson||'接通左右两岸，点亮所有菱形灯岛';
    text(help&&activeTime<helpEnd?help:lesson,195,602,16,trial?orange:ivory,true,'center',362);
    button(15,634,82,50,'选关',showMap);
    button(107,634,82,50,'撤销',back);
    button(199,634,82,50,'重来',()=>{begin(level,true);save();});
    button(291,634,84,50,'提示',()=>{setTrial(false);highlighted=hint(level,round.board);say('点亮框中的岛屿，旋转一次');},true);
    if(panel==='pause'){
      modal(114,505);
      text('暂时靠岸',195,164,26,ivory,true);
      text('本关用时 '+stopwatch(round.ms)+'  ·  '+round.moves+' 步',195,203,16);
      button(42,236,306,48,'继续航行',resume,true);
      button(42,300,306,48,'选关与每日一题',showMap);
      button(42,364,306,48,progress.music?'关闭音乐与音效':'开启音乐与音效',toggleSound);
      if(host.sidebar)button(42,428,306,46,'去首页侧边栏',()=>{
        void host.sidebar!().then(ok=>{if(!ok)say('当前无法打开侧边栏');}).catch(()=>say('当前无法打开侧边栏'));
      });
      if(!host.sidebar&&host.onExit)button(42,428,306,46,'退出游戏',host.onExit);
      text(activeTime<helpEnd?help:'点岛转动水道，光从左岸流向右岸',195,530,16,ivory);
      text('锚定岛固定，带贝壳的两岛同步旋转',195,561,16,ivory);
    }else if(panel==='won')drawWin();
    else if(panel==='map')map();
    text(saveWarning||'进度保存在本机',195,711,14,saveWarning?orange:'#b6d6df');
    c.restore();
    if(host.controls){
      const key=width+'x'+height+panel+level.id+controls.map(item=>item.label).join('|');
      if(previousLayout!==key){
        previousLayout=key;
        host.controls(controls.map(({x,y,w,h,label})=>({x:ox+x*scale,y:oy+y*scale,w:w*scale,h:h*scale,label})));
      }
    }
  }
  function tick(){
    if(!shown||ended)return;
    const now=Date.now(),elapsed=Math.max(0,now-last);
    if(elapsed>=32){
      last=now;
      if(!adOpen){
        activeTime+=elapsed/1000;
        if(started&&panel==='play'){
          round.ms+=elapsed;
          if(activeTime-lastSave>=10)save();
        }
        if((!host.reducedMotion&&(panel==='play'||panel==='won'&&activeTime-wonAt<2.7))||drawn!==Math.floor(activeTime)){draw();drawn=Math.floor(activeTime);}
      }
    }
    frame=host.requestFrame(tick);
  }
  function resize(w:number,h:number){
    width=w;height=h;scale=Math.min(width/390,height/730);
    ox=(width-390*scale)/2;oy=(height-730*scale)/2;draw();
  }
  begin(level);
  function sidebarReward(){
    if(host.fromSidebar&&!round.coral&&!light.won){
      round.coral=true;save();
      say('侧边栏回访 · 本关已换珊瑚海色');
    }
  }
  sidebarReward();
  resize(width,height);tick();
  return {
    resize,
    tap(x,y,input){
      if(!shown||ended||adOpen)return;
      // A second tap on the final island may land on a new button. Keyboard activation targets it explicitly.
      if(input!=='keyboard'&&panel==='won'&&activeTime-wonAt<.38)return;
      x=(x-ox)/scale;y=(y-oy)/scale;
      const control=controls.find(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h);
      if(!control)return;
      if(!started){
        started=true;last=Date.now();lastSave=activeTime;
        if(control.run!==toggleSound&&progress.music)audio();
      }
      control.run();if(!ended)draw();
    },
    visible(value){
      if(ended)return;
      if(value)sidebarReward();
      if(shown===value)return;
      shown=value;host.cancelFrame(frame);
      if(shown){last=Date.now();tick();}else if(started)save();
      audio();
    },
    dispose(){ended=true;host.cancelFrame(frame);host.silence();if(started)save();},
  };
}
