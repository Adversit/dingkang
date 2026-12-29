import {getInteriorLayout,interiorExitAt} from './interior-layout.js';
import {createEngine} from './engine.js';
import {createBirdCamera} from './bird-camera.mjs';
import {CampusNetwork} from './network.js';

const $=id=>document.getElementById(id);
const colors=['#d96669','#6c8ec8','#5f9c86','#b589bd','#d79a52','#568a9a','#b66b91','#6e7d48'];
const PREF_KEY='jlu-campus-preferences-v1';
const fallback={nickname:'校园旅人'+Math.floor(100+Math.random()*900),avatar:0,zoom:1,speed:1,timeOfDay:'auto',weather:'auto',reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,campus:'south',sound:false};
let preferences={...fallback};try{preferences={...fallback,...JSON.parse(localStorage.getItem(PREF_KEY)||'{}')};}catch{}
if(!['south','north'].includes(preferences.campus))preferences.campus='south';preferences.avatar=Math.max(0,Math.min(7,Number(preferences.avatar)||0));
let mapData=null,buildings=[],selectedBuilding=null,lastTeleport=0,noticeTimer,drawTimer,mapZoom=1,mapCenter=null,reportId=null,profileAvatar=preferences.avatar,weatherNow=null,nameOverlayPromise=null,verifiedNames=new Map();
import { createScore } from '../game-score.mjs';
const score=createScore('campus');
let initialReady=false,switching=false,weatherFetchInFlight=false,lastMessageSignature='',lastPlayerSignature='',olderExhausted=false,connectionStatus={state:'connecting',text:'正在连接校园广场…',mode:'offline'};
function showInputHint(touch) {
  const glyph = $('inputHint');
  const key = $('keyHint');
  const source = touch ? './assets/feedback/touch.png' : './assets/feedback/key-e.png';
  if (glyph.getAttribute('src') === source) return;
  key.textContent = touch ? '点按' : 'E';
  key.hidden = false;
  glyph.hidden = true;
  glyph.onload = () => { glyph.hidden = false; key.hidden = true; };
  glyph.src = source;
}
showInputHint(matchMedia('(pointer: coarse)').matches);
window.addEventListener('pointerdown', event => showInputHint(event.pointerType === 'touch'), {passive: true});
window.addEventListener('keydown', () => showInputHint(false));
let photography;
const engine=createEngine($('campus'),{
  onPosition:p=>{network.setPosition(p);photography?.refresh(p);updateWalkDistance(p);if(p.interior)guideExit(p);},
  inViewfinder:()=>photography?.isOpen(),
  watchpoint:()=>photography?.watchpoint(),
  drawBird:(point,time)=>photography.drawBird(point,time),
  onNearby:b=>{const usable=b&&(b.npc||b.kind||/日新楼|中心图书馆/.test(b.name||''));$('nearby').hidden=!usable;if(usable)$('nearbyName').textContent=b.name+(b.entryLabel?' · '+b.entryLabel:'');$('interactLabel').textContent=b?.npc?'交谈':b?.kind?'查看':'进入';},
  onLocation:text=>{
    const location=typeof text==='string'?text:text?.name||mapData?.meta.name;
    $('location').textContent=location===mapData?.meta.name?'校园步道':location?.split(' · ')[0];
    $('location').title=location;
  },
  onInteract:info=>{if(info?.interior){$('nearby').hidden=true;$('location').textContent=(info.building?.name||'建筑')+' · 室内';}else if(info?.building&&!/日新楼|中心图书馆/.test(info.building.name||'')){selectBuilding(info.building);openMap();}},
  onNotice:showNotice,
  onNavigation:renderNavigation,
  onStats:stats=>{if(stats.zoom)preferences.zoom=stats.zoom;}
});
const network=new CampusNetwork({
  onBeforeRoomChange:async room=>{if(room?.campus&&room.campus!==preferences.campus)await loadCampus(room.campus);olderExhausted=false;lastMessageSignature='';},
  onStatus:s=>{
    connectionStatus=s;
    $('messageInput').disabled=s.state!=='online';
    $('sendMessage').disabled=s.state!=='online';
    renderConnectionQuality();
  },
  onSession:session=>{preferences.nickname=session.nickname||preferences.nickname;preferences.avatar=session.appearance?.avatar??preferences.avatar;applyPreferences();},
  onReconcile:p=>{if(initialReady)engine.reconcile(p);},
  onSnapshot:updateSnapshot,
  onMessagesReset:()=>{olderExhausted=false;lastMessageSignature='';},
  onError:message=>showNotice(message)
});

function renderConnectionQuality() {
  const {state,text}=connectionStatus;
  const live=state==='online'&&!!network.room&&network.mode!=='offline';
  const delay=network.syncRttMs;
  const slow=live&&Number.isFinite(delay)&&delay>=1200;
  const pending=state==='connecting'||state==='reconnecting';
  const status=live?(slow?'同步慢':'已联机'):pending?'连接中':state==='error'?'联机重试':'单人';
  let detail=text;
  if(live&&Number.isFinite(delay)) {
    const mode=network.mode==='websocket'?'WebSocket 同步':'HTTP 共享状态同步';
    detail=mode+' · 最近同步往返 '+delay+' ms'+(slow?' · 当前网络较慢':'');
  }else if(!live&&!pending&&state!=='error')detail='当前独自漫游 · 未加入联机房间';
  $('connectionDot').className='connection-dot '+(live?(slow?'slow':'online'):pending?'':'offline');
  $('connectionText').textContent=status;
  $('connectionButton').title=detail;
  $('transportMode').textContent=detail;
}
function savePreferences(){try{localStorage.setItem(PREF_KEY,JSON.stringify(preferences));}catch{}}
function dismissNotice(){clearTimeout(noticeTimer);$('notice').hidden=true;}
function showNotice(message){if(!message)return;$('notice').textContent=String(message);$('notice').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').hidden=true,4800);}
function node(tag,text,className){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el;}
function closeDialogs(){document.querySelectorAll('dialog[open]').forEach(d=>d.close());}
function openDialog(id){closeDialogs();releaseStick();$(id).showModal();}
function busy(button,promise){button.disabled=true;return Promise.resolve(promise).catch(e=>showNotice(e.message)).finally(()=>button.disabled=false);}
function applyPreferences(){engine.setOptions({...preferences,name:preferences.nickname,weather:preferences.weather==='auto'?(weatherNow?.kind||'clear'):preferences.weather});savePreferences();updateWeatherLabel();}
function updateWeatherLabel(){const kind=preferences.weather==='auto'?(weatherNow?.kind||'clear'):preferences.weather;const names={clear:'晴',rain:'雨',snow:'雪'};$('weatherLabel').textContent=preferences.weather==='auto'?(weatherNow?`${Math.round(weatherNow.temperature)}° · ${names[kind]||'晴'}`:'天气离线'):`${names[kind]} · 模拟`;$('weatherLabel').title=preferences.weather==='auto'?(weatherNow?'Open-Meteo 长春实况，约每十分钟更新':'实况天气暂不可用，显示晴天环境'):'个人模拟天气';}
async function fetchWeather(){if(weatherFetchInFlight)return;weatherFetchInFlight=true;try{const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude=43.820&longitude=125.272&current=temperature_2m,weather_code,wind_speed_10m,is_day&timezone=Asia%2FShanghai',{signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('weather');const {current:c}=await r.json();if(!c||!Number.isFinite(c.temperature_2m))throw Error('weather');const code=c.weather_code;weatherNow={temperature:c.temperature_2m,kind:[71,73,75,77,85,86].includes(code)?'snow':code>=51?'rain':'clear',at:Date.now()};}catch{weatherNow=null;}finally{weatherFetchInFlight=false;applyPreferences();}}
async function loadNameOverlay(){if(!nameOverlayPromise)nameOverlayPromise=fetch('./data/official-name-overlay.json').then(r=>r.ok?r.json():{entries:[]}).catch(()=>({entries:[]}));return nameOverlayPromise;}
function normalizeSearch(value){return String(value||'').toLowerCase().replace(/\s+/g,'');}
async function loadCampus(campus){
  $('loading').hidden=false;$('reload').hidden=true;$('loadingText').textContent=campus==='south'?'读取前卫南区真实地理数据…':'读取前卫北区真实地理数据…';
  try{const [response,overlay]=await Promise.all([fetch(`./data/qianwei-${campus}.json`),loadNameOverlay()]);if(!response.ok)throw Error('校园地图暂时无法加载，请重试。');mapData=await response.json();preferences.campus=campus;buildings=mapData.buildings||[];const buildingIds=new Set(buildings.map(b=>b.id));verifiedNames=new Map((overlay.entries||[]).filter(entry=>entry.campusId==='qianwei-'+campus&&buildingIds.has(entry.osmId)&&entry.geometryChanged===false&&['official-name-fact-verified','existing-osm-name-officially-corroborated'].includes(entry.status)).map(entry=>[entry.osmId,entry]));selectedBuilding=null;mapZoom=1;mapCenter=null;engine.load(mapData);buildings=engine.getMapFeatures();applyPreferences();photography.load(campus);initialReady=true;$('campusSwitch').textContent=(campus==='south'?'前卫南区':'前卫北区')+'⌄';$('mapSubtitle').textContent=campus==='south'?'前卫南区 · 中心校区':'前卫北区 · 公开数据中部分楼名缺失';$('buildingSearch').value='';$('selectedBuilding').hidden=true;renderBuildingList();$('loading').hidden=true;drawMaps();}
  catch(e){$('loadingText').textContent=e.message;$('reload').hidden=false;throw e;}
}
async function connectCampus(){try{await network.connect(preferences.campus,preferences);await refreshRooms();}catch(e){connectionStatus={state:'error',text:e.message};renderConnectionQuality();}}
async function switchCampus(campus){if(switching)return;closeDialogs();if(campus===preferences.campus)return;switching=true;try{await network.leave().catch(e=>showNotice(e.message));await loadCampus(campus);await connectCampus();}catch(e){showNotice(e.message);}finally{switching=false;}}
function updateSnapshot(snapshot){
  const matchingRoom=snapshot.room?.id===network.room?.id&&snapshot.room?.campus===preferences.campus;const players=matchingRoom?(snapshot.players||[]):[];engine.setRemotePlayers(players.filter(p=>p.id!==snapshot.selfId).map(p=>({...p,name:p.nickname,avatar:p.appearance?.avatar||0})),matchingRoom?{roomId:snapshot.room.id,campus:snapshot.room.campus}:null);
  $('roomTitle').textContent=snapshot.room?.title||'独自漫游';$('playerCount').textContent=players.length+' 人';$('chatCount').textContent=snapshot.room?'· '+players.length+' 人':'';$('leaveRoom').hidden=!snapshot.room;$('currentRoom').hidden=!snapshot.room;
  if(snapshot.room){$('currentRoom').replaceChildren(node('strong',snapshot.room.title),node('span','房间码 '+snapshot.room.code+' · '+players.length+'/'+snapshot.room.maxPlayers+' 人'));}
  const playerSignature=players.map(p=>[p.id,p.nickname,p.appearance?.avatar].join(':')).join('|');if(playerSignature!==lastPlayerSignature){lastPlayerSignature=playerSignature;$('playerList').replaceChildren(...players.map(p=>{const pill=node('div',undefined,'player-pill');const icon=node('i');icon.style.background=colors[p.appearance?.avatar||0];pill.append(icon,node('span',p.nickname+(p.id===snapshot.selfId?'（你）':'')));return pill;}));}
  renderConnectionQuality();
  renderMessages(snapshot.messages||[]); // Maps sample the latest state on their own bounded timer.
}
function renderMessages(messages){const signature=(network.room?'online:'+network.room.id+':'+network.scope:'offline')+'|'+messages.map(m=>m.id+':'+m.deleted+':'+m.text).join('|');if(signature===lastMessageSignature&&$('messages').children.length)return;lastMessageSignature=signature;$('olderMessages').hidden=messages.length<50||olderExhausted;const list=$('messages'),atBottom=list.scrollTop+list.clientHeight>=list.scrollHeight-45;list.replaceChildren();if(!messages.length){list.append(node('p',network.room?(network.scope==='plaza'?'已连接校园广场。还没有消息，打个招呼吧。':'已加入房间。还没有消息，打个招呼吧。'):'加入房间后，可以与校园里的伙伴聊天。','empty-chat'));return;}for(const m of messages){const item=node('div',undefined,'message'+(m.playerId===network.session?.id?' mine':'')+(m.deleted?' deleted':''));if(m.deleted){item.append(node('span','一条消息已撤回'));list.append(item);continue;}item.append(node('strong',m.nickname+'：'),node('span',m.text));const raw=typeof m.createdAt==='number'?(m.createdAt<1e12?m.createdAt*1000:m.createdAt):m.createdAt;const d=new Date(raw);if(Number.isFinite(+d))item.append(node('time',d.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Shanghai'})));const actions=node('span',undefined,'message-actions');if(m.playerId===network.session?.id){const button=node('button','撤回');button.type='button';button.addEventListener('click',()=>busy(button,network.deleteMessage(m.id)));actions.append(button);}else{const button=node('button','举报');button.type='button';button.addEventListener('click',()=>{reportId=m.id;$('reportMessage').textContent=m.nickname+'：'+m.text;$('reportReason').value='';openDialog('reportDialog');});actions.append(button);}item.append(actions);list.append(item);}if(atBottom)list.scrollTop=list.scrollHeight;}
async function refreshRooms(){try{if(!network.session)await network.initialize(preferences);const rooms=await network.listRooms(preferences.campus);$('roomList').replaceChildren();if(!rooms.length)$('roomList').append(node('p','还没有房间，新开一组，邀请朋友过来。','field-note'));for(const room of rooms){const item=node('div',undefined,'room-item'),description=node('div');description.append(node('strong',room.title),node('small',`${room.players}/${room.maxPlayers} 人 · ${room.code}`));const joined=network.room?.id===room.id,button=node('button',joined?'所在房间':room.players>=room.maxPlayers?'已满':'加入');button.disabled=joined||room.players>=room.maxPlayers;button.addEventListener('click',()=>busy(button,joinRoom(room.id)));item.append(description,button);$('roomList').append(item);}}catch(e){$('roomList').replaceChildren(node('p',e.message,'field-note'));}}
async function joinRoom(id){const data=await network.join(id);showNotice('已加入 '+data.room.title);await refreshRooms();}
function category(building){if(building.kind)return({water:'水域',square:'广场',gate:'校门',park:'园林',sports:'运动场',poi:'校园设施'})[building.kind]||'校园地点';const t=building.tags||{},n=building.name||'';return /日新楼/.test(n)?'生活服务':/图书馆/.test(n)?'图书馆':/餐厅|食堂/.test(n)?'食堂':/公寓|宿舍/.test(n)||t.building==='dormitory'?'宿舍':/体育|球|运动/.test(n)?'体育场馆':/教学|逸夫/.test(n)?'教学楼':/鼎新|行政|东荣/.test(n)?'综合楼':'校园建筑';}
function buildingName(b){return verifiedNames.get(b.id)?.displayName||b.name||mapData.landmarks?.find(p=>p.id===b.id)?.name||('未命名建筑 · '+b.id.split('/').pop());}
function nearbyWalks(list){
 const here=engine.getPosition();
 if(here.interior)return;
 const choices=[];
 for(const building of buildings){
  if(building.accessible===false || !building.name && !verifiedNames.has(building.id))continue;
  const point=engine.getDestination(building);
  if(!point)continue;
  const metres=Math.round(Math.hypot(point.x-here.x,point.y-here.y));
  if(metres>15)choices.push({building,metres});
 }
 choices.sort((a,b)=>a.metres-b.metres);
 const names=new Set();
 for(const {building,metres} of choices){
  const name=buildingName(building);
  if(names.has(name))continue;
  names.add(name);
  const walk=node('button',undefined,'nearby-walk');
  walk.append(node('span','步行到'+name),node('small','直线 '+metres+' 米'));
  walk.addEventListener('click',()=>{
   closeDialogs();
   engine.setTarget({...building,name});
   score.chime([72,79]);
  });
  list.append(walk);
  if(names.size===2)break;
 }
}
function renderBuildingList(){const query=normalizeSearch($('buildingSearch').value);const filtered=buildings.filter(b=>normalizeSearch([buildingName(b),b.name,b.tags?.['alt_name'],...(verifiedNames.get(b.id)?.aliases||[])].join(' ')).includes(query)).sort((a,b)=>(!!b.name-!!a.name)||buildingName(a).localeCompare(buildingName(b),'zh'));$('buildingList').replaceChildren();if(!query&&!selectedBuilding)nearbyWalks($('buildingList'));if(!filtered.length){$('buildingList').append(node('p','没有找到对应地点，请尝试楼名、湖泊或校门名称。','field-note'));return;}for(const b of filtered){const button=node('button',undefined,b.id===selectedBuilding?.id?'selected':'');button.append(node('span',buildingName(b)),node('small',category(b)));button.addEventListener('click',()=>selectBuilding(b));$('buildingList').append(button);}}
function selectBuilding(b){
  if(!b)return;selectedBuilding=b;const panel=$('selectedBuilding');panel.hidden=false;panel.replaceChildren();
  const p=engine.getPosition(),dest=engine.getDestination(b),distance=dest?Math.round(Math.hypot(p.x-dest.x,p.y-dest.y)):null;
  const accessible=b.accessible!==false&&dest!==null;
  panel.append(node('h2',buildingName(b)),node('p',category(b)+(distance!==null?' · 距安全到达点约 '+distance+' 米（直线）':'')),node('p',b.accessNote||'入口位置为公开数据或安全到达点。'));
  const naming=verifiedNames.get(b.id);
  if(naming?.aliases?.length){panel.append(node('p',(naming.status==='official-name-fact-verified'?'曾用名：':'别名：')+naming.aliases.join('、')));const evidence=naming.evidence?.[0];if(evidence?.url&&/^https:\/\//.test(evidence.url)){const source=node('a','查看校方名称出处','name-source');source.href=evidence.url;source.target='_blank';source.rel='noopener';panel.append(source);}}
  const actions=node('div',undefined,'building-actions'),mark=node('button','标记','secondary');
  mark.addEventListener('click',()=>{if(!engine.setMarker({...b,name:buildingName(b)})){showNotice('这个地点暂时没有可核实的位置。');return;}showNotice('已标记 '+buildingName(b));drawMaps();});
  const teleport=node('button','传送','primary');teleport.disabled=!accessible;teleport.title=accessible?'传送到安全到达点':b.accessNote||'暂无公开可达的入口';teleport.addEventListener('click',()=>busy(teleport,teleportTo(b)));
  const walk=node('button','步行前往','secondary wide');walk.disabled=!accessible;walk.title=accessible?'规划步行路线':b.accessNote||'暂无公开可达的入口';walk.addEventListener('click',()=>{if(!accessible)return;closeDialogs();engine.setTarget({...b,name:buildingName(b)});});
  actions.append(mark,teleport,walk);panel.append(actions);renderBuildingList();drawMaps();
}
async function teleportTo(b){if(b.accessible===false||!engine.getDestination(b))throw Error(b.accessNote||'这个地点没有公开可达的入口。');if(Date.now()-lastTeleport<5000)throw Error('传送休息一下，5 秒后再试。');if(network.room)await network.teleport(b.id);else{const p=engine.teleport(b);if(!p)throw Error('这里暂时没有可到达的入口。');}lastTeleport=Date.now();engine.cancelNavigation({clearMarker:true});closeDialogs();showNotice('已到达 '+buildingName(b)+' 附近');}
function fitMapCanvas(canvas){const r=canvas.getBoundingClientRect();if(r.width<1||r.height<1)return;const ratio=Math.min(2,devicePixelRatio||1),w=Math.round(r.width*ratio),h=Math.round(r.height*ratio);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}}
function drawMaps(){if(!initialReady||document.hidden)return;fitMapCanvas($('miniMap'));engine.drawMap($('miniMap'),{full:false});if($('mapDialog').open){fitMapCanvas($('bigMap'));engine.drawMap($('bigMap'),{full:true,selectedId:selectedBuilding?.id,zoom:mapZoom,center:mapCenter});}}
function guideExit(p) {
  const layout=getInteriorLayout(p.interior);
  const x=p.interiorX,y=p.interiorY;
  const exit=interiorExitAt(layout,x,y);
  let distance=Infinity,hint='找出口';
  if(exit)hint='离开';
  else for(const gate of layout.exits) {
    const dx=gate.x+gate.w/2-x,dy=gate.y+gate.h/2-y;
    const metres=Math.hypot(dx,dy);
    if(metres<distance&&metres<6) {
      distance=metres;
      const arrow=Math.abs(dx)>Math.abs(dy)?(dx>0?'→':'←'):(dy>0?'↓':'↑');
      hint=arrow+' 出口';
    }
  }
  const button=$('touchInteract');
  button.classList.toggle('ready',!!exit);
  if(button.textContent!==hint)button.textContent=hint;
}
let targetPoint=null;
function updateWalkDistance(p) {
  if(!targetPoint)return;
  const metres=Math.ceil(Math.hypot(targetPoint.x-p.x,targetPoint.y-p.y));
  const text=p.interior?'室外':metres+'米';
  if($('navigationDistance').textContent!==text)$('navigationDistance').textContent=text;
}
function renderNavigation(state){
  const target=state.target,active=state.status!=='idle';
  targetPoint=target;
  if(target)updateWalkDistance(engine.getPosition());
  $('navigationPanel').hidden=!target;$('mapNavigation').hidden=!target;
  $('world').classList.toggle('has-navigation',!!target);
  const label=(state.status==='planning'?'正在规划：':state.status==='walking'?'步行前往：':'已标记：')+(target?.name||'地图位置');
  $('navigationTarget').textContent=(active?'去':'')+(target?.name||'地图位置');$('mapNavigationTarget').textContent=label;
  $('stopNavigation').hidden=!active;$('mapStopNavigation').hidden=!active;
  if(initialReady)drawMaps();
}
function stopNavigation(){engine.cancelNavigation();showNotice('已停止自动步行，保留目的地标记。');}
function clearNavigation(){engine.cancelNavigation({clearMarker:true});showNotice('已清除标记并停止自动步行。');}
for(const id of ['stopNavigation','mapStopNavigation'])$(id).addEventListener('click',stopNavigation);
for(const id of ['clearMarker','mapClearMarker'])$(id).addEventListener('click',clearNavigation);
function openMap(){openDialog('mapDialog');renderBuildingList();$('buildingList').scrollTop=0;requestAnimationFrame(drawMaps);}
function openSettings(){profileAvatar=preferences.avatar;$('nickname').value=preferences.nickname;$('zoom').value=preferences.zoom;$('zoomValue').value=Number($('zoom').value).toFixed(2)+'×';$('speed').value=String(preferences.speed);$('timeOfDay').value=preferences.timeOfDay;$('weather').value=preferences.weather;$('reducedMotion').checked=preferences.reducedMotion;renderAvatars();openDialog('settingsDialog');}
function renderAvatars(){$('avatars').replaceChildren(...colors.map((color,i)=>{const button=node('button',undefined,'avatar-choice');button.type='button';button.setAttribute('aria-label','形象 '+(i+1));button.setAttribute('aria-pressed',String(profileAvatar===i));const pic=node('span',undefined,'pixel-avatar');pic.style.setProperty('--shirt',color);button.append(pic);button.addEventListener('click',()=>{profileAvatar=i;renderAvatars();});return button;}));}
async function toggleSound(){
 try{
  await score.setEnabled(!score.enabled);
  $('soundButton').setAttribute('aria-pressed',String(score.enabled));
  $('soundButton').title=score.enabled?'关闭校园音乐与环境音':'打开校园音乐与环境音';
  $('soundText').textContent=score.enabled?'声音开':'声音关';
  score.chime([72,76,79]);
 }catch(error){showNotice(error.message)}
}

document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>b.closest('dialog').close()));document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}}));
for(const id of ['mapButton','miniMapButton'])$(id).addEventListener('click',openMap);$('settingsButton').addEventListener('click',openSettings);$('campusSwitch').addEventListener('click',()=>openDialog('campusDialog'));document.querySelectorAll('[data-campus]').forEach(b=>b.addEventListener('click',()=>switchCampus(b.dataset.campus)));
for(const id of ['connectionButton','peopleButton'])$(id).addEventListener('click',()=>{openDialog('roomsDialog');renderConnectionQuality();refreshRooms();});$('refreshRooms').addEventListener('click',()=>busy($('refreshRooms'),refreshRooms()));$('leaveRoom').addEventListener('click',()=>busy($('leaveRoom'),network.leave().then(refreshRooms)));
$('joinForm').addEventListener('submit',e=>{e.preventDefault();const code=$('roomCode').value.trim();if(!code)return;busy(e.submitter,joinRoom(code));});$('createRoomForm').addEventListener('submit',e=>{e.preventDefault();busy(e.submitter,network.create($('newRoomTitle').value.trim()||'一起逛校园',preferences.campus).then(()=>{$('newRoomTitle').value='';showNotice('新房间已创建，可以把房间码发给朋友。');return refreshRooms();}));});
$('settingsForm').addEventListener('submit',e=>{e.preventDefault();const nickname=$('nickname').value.trim();if(!nickname)return;const next={...preferences,nickname,avatar:profileAvatar,zoom:Number($('zoom').value),speed:Number($('speed').value),timeOfDay:$('timeOfDay').value,weather:$('weather').value,reducedMotion:$('reducedMotion').checked};busy(e.submitter,(async()=>{if(network.session)await network.updateProfile(next);preferences=next;applyPreferences();$('settingsDialog').close();showNotice('漫游设置已保存。');})());});$('zoom').addEventListener('input',()=>{$('zoomValue').value=Number($('zoom').value).toFixed(2)+'×';});
$('buildingSearch').addEventListener('input',renderBuildingList);$('chatToggle').addEventListener('click',()=>showChat($('chat').hidden));$('chatClose').addEventListener('click',()=>showChat(false));$('chatForm').addEventListener('submit',e=>{e.preventDefault();const text=$('messageInput').value.trim();if(!text)return;busy($('sendMessage'),network.sendMessage(text).then(()=>{$('messageInput').value='';$('messages').scrollTop=$('messages').scrollHeight;}));});$('chatScope').addEventListener('change',()=>{olderExhausted=false;lastMessageSignature='';network.setScope($('chatScope').value).catch(e=>showNotice(e.message));});
$('olderMessages').addEventListener('click',()=>busy($('olderMessages'),(async()=>{const list=$('messages'),height=list.scrollHeight;const data=await network.loadOlderMessages();olderExhausted=!data?.hasMore;$('olderMessages').hidden=olderExhausted;list.scrollTop=Math.max(0,list.scrollHeight-height);})()));
$('reportForm').addEventListener('submit',e=>{e.preventDefault();busy(e.submitter,network.reportMessage(reportId,$('reportReason').value.trim()).then(()=>{$('reportDialog').close();showNotice('举报已记录。');}));});$('soundButton').addEventListener('click',()=>toggleSound().catch(e=>showNotice(e.message)));for(const id of ['interactButton','touchInteract'])$(id).addEventListener('click',()=>engine.interact());$('reload').addEventListener('click',()=>location.reload());
window.addEventListener('keydown',e=>{if(photography?.isOpen())return;if(e.key==='Escape'&&!$('chat').hidden&&!document.querySelector('dialog[open]'))showChat(false);if(['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;if(e.key.toLowerCase()==='m'){e.preventDefault();if($('mapDialog').open)$('mapDialog').close();else openMap();}if(!document.querySelector('dialog[open]')&&(e.key==='+'||e.key==='='||e.key==='-')){preferences.zoom=Math.max(.4,Math.min(2,preferences.zoom+(e.key==='-'?-.1:.1)));applyPreferences();}});
$('mapZoomIn').addEventListener('click',()=>{mapZoom=Math.min(6,mapZoom*1.3);drawMaps();});$('mapZoomOut').addEventListener('click',()=>{mapZoom=Math.max(1,mapZoom/1.3);drawMaps();});$('mapCenter').addEventListener('click',()=>{mapCenter=engine.getPosition();mapZoom=Math.max(2,mapZoom);drawMaps();});$('mapReset').addEventListener('click',()=>{mapCenter=null;mapZoom=1;drawMaps();});
let mapDrag=null;
const bigMap=$('bigMap');
bigMap.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  mapDrag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};
  bigMap.setPointerCapture(e.pointerId);
});
bigMap.addEventListener('pointermove',e=>{
  if(e.pointerId!==mapDrag?.id)return;
  if(Math.hypot(e.clientX-mapDrag.x,e.clientY-mapDrag.y)>5)mapDrag.moved=true;
  if(mapDrag.moved) {
    const a=engine.mapToWorld(bigMap,mapDrag.lastX,mapDrag.lastY);
    const b=engine.mapToWorld(bigMap,e.clientX,e.clientY);
    if(a&&b) {
      const rect=bigMap.getBoundingClientRect();
      const middle=mapCenter||engine.mapToWorld(bigMap,rect.left+rect.width/2,rect.top+rect.height/2);
      mapCenter={x:middle.x+a.x-b.x,y:middle.y+a.y-b.y};
      drawMaps();
    }
  }
  mapDrag.lastX=e.clientX;
  mapDrag.lastY=e.clientY;
});
bigMap.addEventListener('pointerup',e=>{
  if(e.pointerId!==mapDrag?.id)return;
  if(!mapDrag.moved)selectBuilding(engine.pickMap(bigMap,e.clientX,e.clientY));
  mapDrag=null;
});
for(const name of ['pointercancel','lostpointercapture'])bigMap.addEventListener(name,e=>{
  if(e.pointerId===mapDrag?.id)mapDrag=null;
});
$('bigMap').addEventListener('wheel',e=>{e.preventDefault();mapZoom=Math.max(1,Math.min(6,mapZoom*(e.deltaY<0?1.15:1/1.15)));drawMaps();},{passive:false});
let joystickPointer=null;
const joystick=$('joystick');
const stick=$('joystickStick');
function moveStick(e) {
  const rect=joystick.getBoundingClientRect();
  const dx=e.clientX-rect.left-rect.width/2;
  const dy=e.clientY-rect.top-rect.height/2;
  const radius=rect.width*.33;
  const distance=Math.hypot(dx,dy);
  const scale=distance<4 ? 0 : Math.min(1,radius/distance);
  stick.style.transform='translate('+dx*scale+'px,'+dy*scale+'px)';
  engine.setJoystick(dx*scale/radius,dy*scale/radius);
}
function releaseStick() {
  joystickPointer=null;
  stick.style.transform='';
  engine.setJoystick(0,0);
}
joystick.addEventListener('pointerdown',e=>{
  if(joystickPointer!==null||e.button!==0||!e.isPrimary)return;
  joystickPointer=e.pointerId;
  joystick.setPointerCapture(e.pointerId);
  moveStick(e);
});
joystick.addEventListener('pointermove',e=>{if(e.pointerId===joystickPointer)moveStick(e);});
for(const event of ['pointerup','pointercancel','lostpointercapture']) {
  joystick.addEventListener(event,e=>{if(e.pointerId===joystickPointer)releaseStick();});
}
window.addEventListener('blur',()=>{releaseStick();score.pause(true);});
window.addEventListener('focus',()=>score.pause(false));
document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseStick();});
window.addEventListener('resize',drawMaps);document.addEventListener('visibilitychange',()=>{if(!document.hidden){drawMaps();if(network.room)network.resume().catch(e=>showNotice(e.message));}});window.addEventListener('pagehide',e=>{if(e.persisted){network.stopTransport();}else{photography.destroy();network.destroy();engine.destroy();clearInterval(drawTimer);}});window.addEventListener('pageshow',e=>{if(e.persisted&&network.room){network.resume().catch(error=>showNotice(error.message));drawMaps();}});
function updateClock(){$('clock').textContent=new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Shanghai'});}updateClock();setInterval(updateClock,15000);drawTimer=setInterval(drawMaps,250);setInterval(fetchWeather,600000);
photography=createBirdCamera(engine,{
  score,showNotice,releaseStick,stopNavigation,dismissNotice,
  chooseCampus:()=>openDialog('campusDialog'),
  reduceMotion:()=>preferences.reducedMotion,
});
function showChat(open) {
  $('chat').hidden=!open;
  $('chatToggle').setAttribute('aria-expanded',String(open));
  if(open)$('messages').scrollTop=$('messages').scrollHeight;
  else $('chatToggle').focus({preventScroll:true});
}
loadCampus(preferences.campus).then(()=>{connectCampus();fetchWeather();}).catch(()=>{});
