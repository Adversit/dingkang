import {beaconFor,beaconLevel,dailyLevel,hint,initialBoard,levels,recentDays,rotate,stars,trace,validBoard,whaleLevel,type Level} from './rules';
import {illustrator} from './art';
import type {LanternGame,LanternHost} from './host';

type Round={board:number[];moves:number;ms:number;claimed?:boolean;coral?:boolean};
type Progress={version:1;best:Record<string,number>;active:string;music:boolean;rounds:Record<string,Round>};
type Panel='play'|'pause'|'won'|'map'|'review'|'archive'|'invite';
type Control={x:number;y:number;w:number;h:number;run:()=>void;label:string};
const {sin}=Math;
const ink='#13364b',ivory='#fff4d5',orange='#ffcb71';
const chapters=['拂晓湾','翡翠海','星潮礁'];
const landmarks=[
  [3,'归帆码头'],[12,'海风磨坊'],[27,'渔火小镇'],[45,'云海热气球'],[66,'星光吊桥'],[90,'极光天幕'],
] as const;
const notes=[1,9/8,5/4,3/2,5/3,3/2,5/4,9/8];
const noteDuration=.31;
const seconds=(ms:number)=>Math.floor(ms/1000);
const stopwatch=(ms:number)=>String(Math.floor(seconds(ms)/60)).padStart(2,'0')+' : '+String(seconds(ms)%60).padStart(2,'0');
function localDay(){
  const d=new Date();
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}

export function createGame(host:LanternHost):LanternGame{
  const {ctx:c}=host,{setScale,text,rect,line,disk,poly,star,harbor,island,lighthouse,gradient,flow,guide,burst,tide,whale,pod}=illustrator(c);
  const today=host.day||localDay();
  const daily=dailyLevel(today),archive=recentDays(today);
  const courses=[...levels,daily];
  let shown=true,ended=false,adOpen=false,started=false,saveWarning='',unwritable=false;
  let activeTime=0,last=Date.now(),frame=0,drawn=-1,wonAt=0,lastSave=0;
  let scale=1,ox=0,oy=0,width=host.width,height=host.height;
  let wide=false,sceneHeight=730;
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
  // Challenge rounds have no slot in the v1 save, including a challenge for the active level.
  let away:{level:Level;undo:number[][];music:boolean}|null=null;
  let invitation:Level|null=null,priorPanel:Panel='play',lastInvite:unknown=host.beacon;
  let reviewAt:number|null=null,note=-1,manualIsland=-1,manualAt=-1,exporting:Round|null=null;
  let highlighted:number|null=null,turnIndex=-1,turnAt=-1,help='',helpEnd=0;
  let trial=false,preview:{index:number;board:number[];light:ReturnType<typeof trace>}|null=null;
  let leftWhale=-1,rightWhale=-1,nextWhale=0;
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
    if(unwritable||away)return;
    try{host.write(JSON.stringify(progress));lastSave=activeTime;}
    catch{saveWarning='本机存档不可用，本局临时游玩';unwritable=true;}
  }
  function say(message:string){help=message;helpEnd=activeTime+3.5;host.announce?.(message);}
  function audio(){
    host.silence();
    if(started&&shown&&panel==='play'&&!adOpen&&progress.music)host.sound('harbor');
  }
  function begin(course:Level,restart=false){
    level=course;
    leftWhale=course.cells.findIndex((cell,i)=>cell.whale!==undefined&&i%course.size===1);
    rightWhale=course.cells[leftWhale]?.whale??-1;
    const previous=away?undefined:progress.rounds[level.id];
    round=(!restart&&previous)||{moves:0,ms:0,board:initialBoard(level),coral:previous?.coral};
    if(!away){progress.active=level.id;progress.rounds[level.id]=round;}
    light=trace(level,round.board);
    panel=light.won?'won':'play';wonAt=activeTime;
    setTrial(false);unveiled='';undo.length=0;
    if(leftWhale>=0&&level.id!=='w0000')highlighted=hint(level,round.board);
    audio();
  }
  function challenge(course:Level){
    if(!away){
      if(started)save();
      away={level,undo:undo.slice(),music:progress.music};
    }
    invitation=null;
    begin(course,true);
    host.startChallenge?.(beaconFor(course));
  }
  function jump(){challenge(whaleLevel(nextWhale));}
  function returnHome(){
    if(!away)return;
    const home=away;
    away=null;
    progress.music=home.music;
    begin(home.level);
    undo.push(...home.undo);
    host.endChallenge?.();
  }
  function invite(code:unknown){
    if(ended||adOpen||code===lastInvite)return;
    lastInvite=code;
    const item=beaconLevel(code);
    if(!item){say('题号无效，保留原来的进度');draw();return;}
    if(away&&level.id===item.id)return;
    invitation=item;
    if(panel!=='invite')priorPanel=panel;
    panel='invite';audio();draw();
  }
  function change(index:number){
    if(level.cells[index].whale!==undefined){say('双鲸会接力传光，不用转动它们');return;}
    if(trial&&preview?.index!==index){
      const board=rotate(level,round.board,index);
      if(board===round.board){say('锚定岛和十字岛无需旋转');return;}
      preview={index,board,light:trace(level,board)};help='';
      return;
    }
    const next=rotate(level,round.board,index);
    if(next===round.board){if(level.cells[index]?.mask)say('锚定岛和十字岛无需旋转');return;}
    setTrial(false);
    const wasLit=light.lamps,crossed=light.lit[leftWhale];
    undo.push(round.board);if(undo.length>100)undo.shift();
    round.board=next;round.moves++;light=trace(level,next);
    turnAt=activeTime;turnIndex=index;highlighted=null;help='';
    if(light.won){
      if(!away){
        progress.best[level.id]=Math.max(progress.best[level.id]||0,stars(level,round.moves));
        const nextStage=harborStage();
        if(nextStage>stage)unveiled=landmarks[nextStage-1][1];
        stage=nextStage;
      }
      if(leftWhale>=0)nextWhale=(Number(level.id.slice(1))+1)%10000;
      panel='won';wonAt=activeTime;round.coral=false;host.silence();
      if(progress.music)host.sound('win');
    }else{
      if(light.target&&light.lamps!==light.total)say('灯塔已亮，还要点亮所有菱形灯岛');
      if(progress.music){
        if(!crossed&&light.lit[leftWhale]){
          host.sound('turn',toneAt(leftWhale));
          host.sound('light',toneAt(rightWhale));
        }else host.sound(light.lamps>wasLit?'light':'turn',notes[light.lit.filter(Boolean).length%notes.length]);
      }
    }
    save();
  }
  function toggleSound(){
    progress.music=!progress.music;audio();save();
    if(panel==='review'&&progress.music)startReview();
    else if(progress.music&&panel!=='play'&&!adOpen)host.sound('light');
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
    if(!host.reward||adOpen||away||round.claimed||level===daily||!next)return;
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
  function chapterOf(course:Level){
    if(course.id.startsWith('w'))return 4;
    return course.id.startsWith('daily-')?2:Math.floor(levels.indexOf(course)/10);
  }
  function titleOf(course:Level){
    if(course.id.startsWith('w'))return course.name+' · '+course.id;
    return course.id.startsWith('daily-')?course.id.slice(6):course.id+'  '+course.name;
  }
  function toneAt(index:number){
    if(index===leftWhale)return .75;
    if(index===rightWhale)return 1.5;
    const bend=Math.abs(Math.floor(index/level.size)-level.sourceRow);
    return notes[(light.distance[index]+bend*2)%notes.length];
  }
  function playNote(){
    if(reviewAt===null)return;
    const depth=Math.floor((activeTime-reviewAt)/noteDuration);
    if(depth===note)return;
    if(depth>Math.max(...light.distance)){reviewAt=null;return;}
    note=depth;
    if(progress.music){
      const lamp=level.cells.findIndex((cell,i)=>cell.lamp&&light.distance[i]===depth);
      const island=lamp>=0?lamp:light.distance.indexOf(depth);
      host.sound(lamp>=0||island===rightWhale?'light':'turn',toneAt(island));
    }
  }
  function startReview(){
    host.silence();
    panel='review';reviewAt=activeTime;note=-1;manualIsland=-1;help='';
    playNote();
  }
  function playIsland(index:number){
    // Choosing any illuminated island takes over from the automatic phrase.
    reviewAt=null;
    manualIsland=index;manualAt=activeTime;
    if(progress.music){
      host.sound(level.cells[index].lamp||index===rightWhale?'light':'turn',toneAt(index));
      host.announce?.('弹奏第 '+(light.distance[index]+1)+' 个音');
    }else say('点右上角的声音，就能听见音符');
  }
  async function deliver(action:'share'|'card'){
    if(exporting===round){say('正在准备，请稍候');return;}
    const result=round;
    exporting=round;
    try{
      const beacon=beaconFor(level);
      const message=action==='share'?await host.shareChallenge!(beacon):await host.saveResult!({
        beacon,name:level.name,chapter:chapterOf(level),stage,stars:stars(level,round.moves),
        moves:round.moves,time:stopwatch(round.ms),lamps:light.total,
      });
      if(!ended&&result===round&&panel==='won')say(message);
    }catch{
      if(!ended&&result===round&&panel==='won')say(action==='share'?'分享不可用，请重试':'战绩图片未生成，请重试');
    }finally{
      if(exporting===result)exporting=null;
      if(!ended&&shown&&panel==='won')draw();
    }
  }
  function area(x:number,y:number,w:number,h:number,run:()=>void,label:string){controls.push({x,y,w,h,run,label});}
  function button(x:number,y:number,w:number,h:number,label:string,run:()=>void,primary=false){
    rect(x,y+3,w,h,15,primary?'#a85e40':'#08273c');
    rect(x,y,w,h,15,primary?gradient(y,h,'#fff0a6','#ffbe61'):gradient(y,h,'#345b73','#23445e'));
    line([x+15,y+1,x+w-15,y+1],primary?'#fff8ce':'rgba(200,232,247,.18)',1.3);
    text(label,x+w/2,y+h/2+1,17,primary?ink:ivory,true,'center',w-10);
    const pad=Math.max(0,Math.min(5,(44/scale-h)/2));
    area(x,y-pad,w,h+pad*2,run,label);
  }
  function drawBoard(t:number){
    const size=level.size,unit=312/size,start=wide?429:39,top=wide?21:sceneHeight-470;
    const board=preview?.board??round.board,route=preview?.light??light;
    const row=(i:number)=>Math.floor(i/size),cx=(i:number)=>start+(i%size+.5)*unit;
    const cy=(i:number)=>top+(row(i)+.5)*unit-4*unit/100;
    const tutorial=level.id==='w0000';
    const teaching=(level===levels[0]||tutorial)&&!trial&&panel==='play';
    const first=teaching&&(!round.moves||tutorial);
    const entrance=level.sourceRow*size,goal=level.targetRow*size+size-1;
    const nextStep=!route.lit[entrance]?entrance:route.lamps?goal:4;
    const marker=preview?.index??highlighted??(teaching?nextStep:null);
    const review=panel==='review'&&!host.reducedMotion;
    const depth=review&&reviewAt!==null?(activeTime-reviewAt)/noteDuration:Infinity;
    const reached=(i:number)=>route.lit[i]&&route.distance[i]<=depth;
    if(leftWhale>=0)pod(start+156,top+156,t);
    const src=cy(entrance),dst=cy(goal);
    const turning=(i:number)=>!host.reducedMotion&&activeTime-turnAt<.21&&(turnIndex===i||level.cells[i].pair===turnIndex);
    const target=route.target&&reached(goal);
    line([start-28,src,start+6,src],orange,7);
    disk(start-22,src,15,'#ef984e');disk(start-22,src,12,'#fff0a7');
    poly([start-26,src-7,start-16,src,start-26,src+7],ink);
    line([start+305,dst,start+334,dst],target?orange:'#8ebdcb',6);
    lighthouse(start+332,dst+13,.86,target,t);
    for(let i=0;i<board.length;i++){
      const x=cx(i),y=cy(i)+4*unit/100;
      const cell=level.cells[i],lit=reached(i);
      if(leftWhale>=0&&!cell.mask)continue;
      const rotation=turning(i)?-Math.PI/2*(1-(activeTime-turnAt)/.21)**3:0;
      island(x,y,unit,cell,board[i],lit,marker===i||!!preview&&cell.pair===preview.index,rotation,t);
      if(panel==='review'&&route.lit[i]){
        area(x-unit/2,y-unit/2,unit,unit,()=>playIsland(i),
          '第'+(row(i)+1)+'行第'+(i%size+1)+'列'+(cell.whale!==undefined?'鲸岛':cell.lamp?'灯岛':'岛屿')+'，弹奏第 '+(route.distance[i]+1)+' 个音');
      }
      if(!cell.mask||panel!=='play')continue;
      const extension=first&&marker===i?36:0;
      area(x-unit/2,y-unit/2-extension,unit,unit+extension,()=>change(i),
        '第'+(row(i)+1)+'行第'+(i%size+1)+'列'+(cell.fixed?'固定':'')+(cell.whale!==undefined?'鲸岛':cell.lamp?'灯岛':'岛屿')+
        ['北','东','南','西'].filter((_,k)=>board[i]&(1<<k)).join('')+(lit?'已亮':'未亮')+
        (cell.pair!==undefined?'，贝壳联动':'')+
        (trial&&!cell.fixed?(preview?.index===i?'，再点确认':'，点按试转'):marker===i?'，提示位置':''));
    }
    // Paint once per physical channel, after both cliff faces. Disconnected outlets stay visibly open.
    function connect(a:number,b:number){
      if(turning(a)||turning(b))return;
      if(route.distance[a]>route.distance[b])[a,b]=[b,a];
      const lit=reached(a)&&reached(b);
      const phase=host.reducedMotion?.5:(t*.89+1-(route.distance[a]*.23)%1)%1;
      flow(cx(a),cy(a),cx(b),cy(b),unit,lit,phase);
    }
    for(let i=0;i<board.length;i++){
      if(i%size<size-1&&(board[i]&2)&&(board[i+1]&8))connect(i,i+1);
      if(i+size<board.length&&(board[i]&4)&&(board[i+size]&1))connect(i,i+size);
      if(!host.reducedMotion){
        const age=review?(i===manualIsland?(activeTime-manualAt)*2.1:(depth-route.distance[i])*.56):
          i===turnIndex?(activeTime-turnAt)*1.7:1;
        if(age>=0&&age<1&&(!review||reached(i)))burst(cx(i),cy(i),unit,age);
      }
      if(panel==='review'&&i===manualIsland&&activeTime-manualAt<1){
        const x=cx(i)+unit*.25,y=cy(i)-unit*.25;
        disk(x,y,13,'#0d334b');
        disk(x-3,y+4,4,'#ffdf88');
        line([x,y+4,x,y-6,x+5,y-4],'#ffdf88',2.3);
      }
    }
    if(leftWhale>=0)tide(cx(leftWhale),cy(leftWhale),cx(rightWhale),cy(rightWhale),unit,reached(rightWhale),host.reducedMotion?.5:t*.67%1);
    if(marker!==null)guide(cx(marker),cy(marker),unit,t,first);
  }
  function modal(y:number,h:number){
    rect(-ox/scale-1,-oy/scale-1,width/scale+2,height/scale+2,0,'rgba(4,19,36,.71)');
    const x=wide?14:20,w=wide?752:350;
    if(wide){y=9;h=336;}
    rect(x,y,w,h,28,'#608799');
    rect(x+1,y+1,w-2,h-2,27,gradient(y,h,'#235775','#153951','#102942'));
    controls.length=0;
  }
  function map(){
    modal(60,540);
    const earned=totalStars(),side=wide?390:0;
    text('航海图',195,wide?45:96,25,ivory,true);
    text('星光 '+earned+' / '+levels.length*3,195,wide?77:128,16,orange);
    chapters.forEach((label,i)=>button(39+105*i,wide?101:156,99,44,label,()=>{mapChapter=i;},i===mapChapter));
    for(let j=0;j<10;j++){
      const idx=mapChapter*10+j,item=levels[idx],x=40+(j%5)*63,y=(wide?168:218)+Math.floor(j/5)*80;
      const available=unlocked(idx);
      if(level===item)rect(x-2,y-2,61,73,15,orange);
      rect(x,y,57,69,13,available?'#326780':'#112f45');
      text(item.id,x+28,y+24,19,available?ivory:'#8ba6b4',true);
      if(available){
        for(let k=0;k<3;k++)star(x+14+k*14,y+48,6.7,(progress.best[item.id]||0)>k);
      }else{
        c.beginPath();c.arc(x+28,y+46,5,Math.PI,Math.PI*2);
        c.lineWidth=2.5;c.strokeStyle='#7593a1';c.stroke();
        rect(x+20,y+45,16,12,3,'#7593a1');disk(x+28,y+50,2,'#18394c');
      }
      area(x,y,57,69,()=>{if(available){begin(item);save();}else say('通过前一关即可解锁');},'第 '+item.id+' 关'+(available?'':'未解锁'));
    }
    button(41+side,wide?58:390,308,47,'每日一题 · '+daily.id.slice(-5),()=>{begin(daily);save();},true);
    button(41+side,wide?122:449,149,46,'往期潮汐',()=>{panel='archive';help='';});
    button(200+side,wide?122:449,149,46,'跳潮双鲸',jump);
    button(41+side,wide?186:508,308,46,'回到本局',resume);
    const next=landmarks[stage];
    text(help&&activeTime<helpEnd?help:next?'再得 '+(next[0]-earned)+' 颗星光，解锁'+next[1]:'港口已建成，极光照亮海湾',
      195+side,wide?282:577,16,ivory,false,'center',322);
  }
  function drawArchive(){
    modal(131,368);
    const center=wide?390:195;
    text('往期潮汐',center,wide?50:171,25,ivory,true);
    text('近六天的题目，练习不改变主线进度',center,wide?88:208,16,ivory,false,'center',318);
    archive.forEach((date,i)=>{
      const col=i%(wide?3:2),row=Math.floor(i/(wide?3:2));
      button((wide?156:41)+col*158,(wide?122:242)+row*58,149,46,date.slice(5),()=>challenge(dailyLevel(date)),i===0);
    });
    button(center-154,wide?258:429,308,46,'回到航海图',()=>{panel='map';});
  }
  function drawWin(){
    const score=stars(level,round.moves),lastLevel=level===daily||level===levels[levels.length-1];
    const next=levels[levels.indexOf(level)+1];
    const allowAd=!!host.reward&&!away&&!lastLevel&&!unwritable&&(round.claimed||!progress.rounds[next.id]?.coral);
    const side=wide?390:0;
    const dt=activeTime-wonAt;
    // During the pointer shield, let the final turn and connecting current settle in view.
    c.save();
    if(!host.reducedMotion)c.globalAlpha=Math.max(0,Math.min(1,(dt-.2)/.18));
    modal(101,allowAd?524:488);
    const sy=wide?89:174;
    for(let k=0;k<3;k++){
      const x=128+k*67,y=sy+(k===1?-11:0);
      const growth=host.reducedMotion?1:1+.16*Math.max(0,1-dt/.6)*sin(dt*12);
      if(score>k)disk(x,y,37,'rgba(255,207,108,.09)');
      star(x,y,(k===1?34:25)*growth,score>k);
    }
    const whales=leftWhale>=0;
    if(whales){
      whale(70,sy+8,.92,false,true,host.reducedMotion?0:dt);
      whale(320,sy+8,.92,true,true,host.reducedMotion?0:dt);
    }
    text(whales?'双鲸送光到岸':away?'同题挑战成功':level===daily?'今日航线完成':lastLevel?'三片海域已点亮':'灯塔亮了',195,wide?154:239,27,ivory,true);
    const detail=away?titleOf(level):level.name;
    text(detail+'  ·  '+round.moves+' 步  ·  '+stopwatch(round.ms),195,wide?198:282,17,ivory,false,'center',315);
    text(unveiled?'港口新景 · '+unveiled:score===3?'三颗星光  ·  灯岛全亮':'用 '+level.par+' 步完成可获三星',195,wide?237:320,16,orange);
    button(42+side,wide?64:360,306,48,whales?'下一张海图':away?'回到原局':lastLevel?'查看航海图':'下一关',whales?jump:away?returnHome:advance,true);
    button(42+side,wide?128:425,96,46,'再玩一次',()=>{begin(level,true);save();});
    button(147+side,wide?128:425,96,46,whales?'回到原局':'跳潮双鲸',whales?returnHome:jump);
    button(252+side,wide?128:425,96,46,'选关',()=>{if(away)returnHome();showMap();});
    if(allowAd){
      const adTop=wide?266:493;
      if(round.claimed)text('本局海色奖励已领取',195,adTop+24,17,orange);
      else{
        rect(42,adTop,306,48,15,'#30516a');
        c.fillStyle=ivory;
        if(host.drawAdIcon)host.drawAdIcon(65,adTop+14,20);
        else poly([69,adTop+15,69,adTop+33,84,adTop+24],ivory);
        text('看视频广告 · 下一关换海色',211,adTop+24,16,ivory,true);
        area(42,adTop,306,48,()=>void reward(),'看视频广告，下一关换海色');
      }
    }
    const actions:[string,()=>void][]=[['水路弹奏',startReview]];
    if(host.shareChallenge)actions.push(['分享同题',()=>void deliver('share')]);
    if(host.saveResult)actions.push(['保存战绩',()=>void deliver('card')]);
    const unit=316/actions.length;
    actions.forEach(([label,run],i)=>button(42+side+i*unit,wide?192:allowAd?548:488,unit-10,46,label,run));
    const message=activeTime<helpEnd&&help?help:host.saveResult?'只分享题号，战绩图不含解法':'水路弹奏 · 按亮灯顺序演奏';
    text(message,195+side,wide?282:allowAd?610:561,15,ivory,false,'center',316);
    if(!host.reducedMotion&&dt<1.4)for(let i=0;i<32;i++){
      const age=dt*(.72+(i%7)*.08);
      const x=195+sin(i*91)*age*195,y=sy+18-age*(134+i%13*12)+age*age*174;
      if(y<sy+44)star(x,y,2+i%3,true);
    }
    c.restore();
  }
  function drawPause(){
    modal(90,454);
    const side=wide?390:0;
    text('暂时靠岸',195,wide?84:142,26,ivory,true);
    text('本关用时 '+stopwatch(round.ms)+'  ·  '+round.moves+' 步',195,wide?133:181,16);
    button(42+side,wide?56:212,306,48,'继续航行',resume,true);
    button(42+side,wide?119:276,306,48,away?'回到原局':'选关与每日一题',away?returnHome:showMap);
    button(42+side,wide?182:340,306,48,progress.music?'关闭音乐与音效':'开启音乐与音效',toggleSound);
    if(host.sidebar)button(42+side,wide?245:407,306,46,'去首页侧边栏',()=>{
      void host.sidebar!().then(ok=>{if(!ok)say('当前无法打开侧边栏');}).catch(()=>say('当前无法打开侧边栏'));
    });
    if(!host.sidebar&&host.onExit)button(42+side,wide?245:407,306,46,'退出游戏',host.onExit);
    text(activeTime<helpEnd&&help?help:'点岛转动水道，光从左岸流向右岸',195,wide?199:486,16,ivory,false,'center',316);
    text(leftWhale>=0?'接亮左鲸，光会跃向右鲸':'锚定岛固定，贝壳岛成对旋转',195,wide?232:514,16,ivory);
  }
  function drawInvite(){
    modal(176,303);
    const center=wide?390:195;
    text('收到同题挑战',center,wide?68:231,26,ivory,true);
    text(titleOf(invitation!),center,wide?112:272,18,orange,true);
    text('本局进度会保留',center,wide?145:304,16,ivory);
    button(center-153,wide?184:339,306,48,'开始挑战',()=>challenge(invitation!),true);
    button(center-153,wide?247:402,306,48,'继续本局',()=>{panel=priorPanel;invitation=null;audio();});
  }
  let previousLayout='';
  function draw(){
    c.save();
    c.beginPath();c.rect(0,0,width,height);c.clip();
    c.translate(ox,oy);c.scale(scale,scale);
    controls.length=0;
    const t=host.reducedMotion?0:activeTime;
    const chapter=chapterOf(level),isDay=level.id.startsWith('daily-');
    const offset=wide?0:sceneHeight-730;
    const coastScale=wide?.72:1+offset/240;
    c.save();
    c.translate(195*(1-coastScale),0);c.scale(coastScale,coastScale);
    harbor(t,round.coral?3:chapter,stage,(width/scale/2+2)/coastScale,(sceneHeight+oy/scale+6)/coastScale);
    c.restore();
    if(wide){
      rect(390,-oy/scale-1,391+ox/scale,height/scale+2,0,gradient(0,354,'#1f5570','#0c2846'));
      for(let i=0;i<64;i++){
        const x=392+i*97.3%363+sin(t*.69+i)*6,y=7+i*65%341;
        rect(x,y,5+i%20,1.2,1,'rgba(203,255,245,.14)');
      }
    }
    const review=panel==='review';
    const title=leftWhale>=0?titleOf(level):away?'同题 · '+titleOf(level):isDay?'每日一题 · '+level.id.slice(-5):chapters[chapter]+' · '+titleOf(level);
    const route=preview?.light??light;
    const status=(preview?'试转后 · ':'')+'灯岛 '+route.lamps+' / '+route.total+
      (preview||review?(route.target?'     灯塔已亮':'     灯塔未亮'):'     三星目标 '+level.par+' 步');
    if(panel==='play'||review){
      text(review?'水路弹奏':'潮汐灯港',20,31,22,'#fffbe8',true,'left',102);
      if(!review)button(130,10,96,41,trial?'取消试转':'试转',()=>setTrial(!trial),trial);
      button(review?288:234,10,review?86:68,41,progress.music?'静音':'声音',toggleSound);
      if(!review)button(311,10,63,41,'暂停',()=>{setTrial(false);panel='pause';save();audio();});
      const info=wide?139:193+offset;
      rect(9,info,372,62,17,'rgba(4,28,50,.72)');
      text(title,19,info+19,19,ivory,true,'left',207);
      text(round.moves+' 步  ·  '+stopwatch(round.ms),371,info+19,16,ivory,true,'right',139);
      text(status,195,info+46,15,preview||review?orange:'#d3f4fc');
    }
    drawBoard(t);
    const firstStep=!light.lit[level.sourceRow*level.size]?'入口断开了，点左边的小岛接回光':
      light.lamps?'灯岛亮了，点右边的小岛接通灯塔':'点中间的灯岛，把光送到右岸灯塔';
    const crossing=light.lit[leftWhale]?'双鲸已传光，转亮右岸接通灯塔':'转动左岸的岛，双鲸会把光送到对岸';
    const lesson=trial?(preview?'再点同一座岛确认，或点别处比较':'点岛预览水路，试转不计步'):
      leftWhale>=0?crossing:level===levels[0]?firstStep:level.lesson||'接通左右两岸，点亮所有菱形灯岛';
    const footer=wide?257:634+offset;
    if(review){
      const musicalTip=!progress.music?'打开声音听水路演奏，也可以自己点岛弹':
        host.simpleNotes?'原速节拍 · 点岛敲节奏，菱形灯岛响铃':'点亮起的岛屿，弹一段自己的旋律';
      text(help&&activeTime<helpEnd?help:musicalTip,195,footer-30,16,ivory,true,'center',358);
      button(17,footer,170,48,'再播一次',startReview);
      button(202,footer,171,48,'返回战绩',()=>{host.silence();panel='won';wonAt=activeTime-3;},true);
    }else if(panel==='play'){
      text(help&&activeTime<helpEnd?help:lesson,195,footer-31,16,trial?orange:ivory,true,'center',358);
      button(15,footer,82,50,away?'回原局':'选关',away?returnHome:showMap);
      button(107,footer,82,50,'撤销',back);
      button(199,footer,82,50,'重来',()=>{begin(level,true);save();});
      button(291,footer,84,50,'提示',()=>{
        // Hints also request keyboard focus when the island is already highlighted.
        previousLayout='';
        setTrial(false);highlighted=hint(level,round.board);
        if(highlighted===null)return;
        const next=trace(level,rotate(level,round.board,highlighted));
        if(level.cells[highlighted].pair!==undefined)say('点框里的贝壳，两座岛会一起转');
        else if(next.won)say('点框里的岛，这一步就能点亮全港');
        else if(next.lamps>light.lamps)say('点框里的岛，给下一座灯岛送光');
        else if(next.target&&!light.target)say('点框里的岛，可以先接通右岸灯塔');
        else say('点框里的岛，顺时针转一次');
      },true);
    }
    if(panel==='pause')drawPause();
    else if(panel==='won')drawWin();
    else if(panel==='map')map();
    else if(panel==='archive')drawArchive();
    else if(panel==='invite')drawInvite();
    const warning=saveWarning||progress.music&&host.audioWarning;
    const saved=warning||(away?'同题练习 · 不改变原局进度':'进度保存在本机');
    if(warning||panel==='play'||review)text(saved,195,wide?331:711+offset,14,warning?orange:'#c8deea');
    c.restore();
    if(host.controls){
      const key=width+'x'+height+panel+level.id+controls.map(item=>item.label).join('|');
      if(previousLayout!==key){
        previousLayout=key;
        host.controls(controls.map(({x,y,w,h,label})=>({x:ox+x*scale,y:oy+y*scale,w:w*scale,h:h*scale,label})));
        const heading=panel==='won'?'通关，'+round.moves+' 步，'+stars(level,round.moves)+' 颗星光':
          panel==='play'?status+'。'+(help&&activeTime<helpEnd?help:lesson):
          ({review:'水路弹奏，点亮起的岛屿可以弹琴',pause:'暂时靠岸',map:'航海图',archive:'往期潮汐',invite:'收到同题挑战'}[panel]);
        host.announce?.(title+'。'+heading+(saveWarning?'。'+saveWarning:''));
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
        if(panel==='review')playNote();
        const animated=panel==='play'||panel==='review'||panel==='won'&&activeTime-wonAt<1.5;
        if((!host.reducedMotion&&animated)||drawn!==Math.floor(activeTime)){draw();drawn=Math.floor(activeTime);}
      }
    }
    frame=host.requestFrame(tick);
  }
  function resize(w:number,h:number){
    if(w<=0||h<=0)return;
    width=w;height=h;
    wide=h<555&&w>h*1.28;
    sceneHeight=wide?354:Math.max(630,Math.min(730,h/Math.min(1,w/390)));
    const sceneWidth=wide?780:390;
    scale=Math.min(width/sceneWidth,height/sceneHeight);
    ox=(width-sceneWidth*scale)/2;oy=(height-sceneHeight*scale)/2;
    setScale(scale);draw();
  }
  begin(level);
  if(host.beacon!==undefined){
    const invited=beaconLevel(host.beacon);
    if(invited)challenge(invited);
    else say('题号无效，保留原来的进度');
  }
  function sidebarReward(){
    if(host.fromSidebar&&!away&&!round.coral&&!light.won){
      round.coral=true;save();
      say('侧边栏回访 · 本关已换珊瑚海色');
    }
  }
  sidebarReward();
  resize(width,height);tick();
  return {
    resize,invite,
    playCode(code){
      const course=beaconLevel(code);
      if(!course||ended||adOpen)return false;
      host.endChallenge?.();
      challenge(course);draw();return true;
    },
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
