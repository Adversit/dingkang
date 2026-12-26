import {advance,aimAt,cast,clamp,crossing,reach,trace} from './rules.mjs'
import {style} from './style.mjs'
import {riverSound} from './sound.mjs'
import {createView} from './view.mjs'

export function openStop(root,{reduced,exit,finish}) {
  const ui=document.createElement('div')
  ui.className='xt-ferry'
  ui.innerHTML=`<style>${style}</style>
    <canvas aria-hidden="true"></canvas><canvas aria-hidden="true"></canvas>
    <canvas class="fr-river" tabindex="0" aria-label="划船送枣，拖动瞄准。方向键调方向和桨力，空格划桨或收桨。" aria-describedby="fr-tip"></canvas>
    <div class="fr-pier" hidden>码头</div>
    <div class="fr-top">
      <button data-action="exit">‹ 返回</button>
      <b>枣舟过河</b>
      <button data-action="sound" aria-pressed="false">音效关</button>
    </div>
    <div class="fr-base">
      <output id="fr-tip">正在解缆…</output>
      <div class="fr-panel" hidden>
        <label class="fr-power" hidden>桨力<input type="range" min="15" max="100" step="1" value="100"><span>100%</span></label>
        <div class="fr-stats"><b></b><span></span></div>
        <button data-action="team" aria-pressed="false">双人</button>
        <button data-action="row">划一桨</button>
      </div>
      <div class="fr-finish" role="status" hidden>
        <b></b><span></span>
        <button data-action="again">再试一次</button>
        <button data-action="next">下一渡</button>
      </div>
    </div>`
  root.append(ui)
  const one=s=>ui.querySelector(s)
  const action=key=>one('[data-action="'+key+'"]')
  const canvas=one('.fr-river'),tip=one('output'),panel=one('.fr-panel'),result=one('.fr-finish')
  const power=one('input')
  const events=new AbortController()
  const on=(el,name,listener)=>el.addEventListener(name,listener,{signal:events.signal})
  let game=crossing(),aim={angle:0,power:reach},path,team=false,pointer=null
  let view,audio,frame=0,last=0,clock=0,failed=false,burst,priorAim
  const ready=()=>view&&!failed&&!document.hidden&&game.phaseName==='ready'
  const quiet=()=>reduced()||window.matchMedia('(prefers-reduced-motion: reduce)').matches
  function hint(message,danger=false) {
    tip.textContent=message
    tip.dataset.danger=String(danger)
  }
  function refresh() {
    const moving=game.phaseName==='moving'
    const won=game.phaseName==='won'
    const ended=won||game.phaseName==='lost'
    ui.dataset.phase=game.phaseName
    ui.dataset.level=String(game.index+1)
    one('.fr-pier').hidden=ended
    tip.hidden=ended
    panel.hidden=ended
    result.hidden=!ended
    if(ended) {
      one('.fr-finish b').textContent=game.message+(won?' · '+game.score+' 分':'')
      one('.fr-finish span').textContent=won?
        '送达 '+game.cargo+' 篮 · 用了 '+game.used+' 桨'+(game.lit?' · 摘灯换流':''):
        game.cargo?'拾金灯能补一桨，留意水流反向。':'遇到红叉就换方向，划到一半也能收桨。'
      action('again').textContent=won?'重划本渡':'再试一次'
      action('next').hidden=!won
      action('next').textContent=game.index===2?'新航程':'下一渡'
      return
    }
    one('.fr-stats b').textContent=['一','二','三'][game.index]+' · '+game.name
    one('.fr-stats span').textContent=game.cargo+' 篮枣 · 余 '+game.strokes+' 桨'
    one('.fr-power').hidden=!team
    power.value=Math.round(aim.power/reach*100)
    power.disabled=moving
    one('.fr-power span').textContent=power.value+'%'
    action('team').disabled=moving
    action('team').setAttribute('aria-pressed',String(team))
    action('row').textContent=moving?'收桨':'划一桨'
    if(game.message)hint(game.message,game.message.startsWith('碰'))
    else if(moving)hint('点「收桨」能提前停船')
    else if(team&&!game.used)hint('一人拖水面掌舵，一人调桨力出桨')
    else if(game.used===0&&game.index===0)hint('拖动水面瞄准，松手划向码头')
    else if(path.at(-1).hit)hint('红叉会撞船，拖动水面换方向',true)
    else if(team)hint('一人拖动转向，一人控桨')
    else hint(game.lit?'沿亮线划船，靠近码头即可上岸':'拖动瞄准，松手划桨 · 金灯补一桨')
  }
  function queue() {
    if(view&&!failed&&!events.signal.aborted&&!document.hidden&&!frame)frame=requestAnimationFrame(tick)
  }
  function tick(now) {
    frame=0
    if(document.hidden)return
    const still=quiet()
    const moving=game.phaseName==='moving'
    const elapsed=last?now-last:0
    if(last&&elapsed<(moving?16:58)&&!still){queue();return}
    last=now
    const dt=Math.min(.12,elapsed/1000)
    clock+=dt
    if(moving)progress(dt)
    if(burst&&(still||clock-burst.time>=1.2))burst=null
    view.draw(game,game.phaseName==='ready'?path:null,still?0:clock,aim.angle,burst)
    if(game.phaseName==='moving'||burst||(!still&&game.phaseName==='ready'))queue()
  }
  function preview() {
    path=trace(game,aim)
    game.message=''
    refresh()
    queue()
  }
  function progress(dt,brake=false) {
    const before=game.lit,cargo=game.cargo
    advance(game,dt,brake)
    if(game.phaseName==='moving'&&before===game.lit)return
    if(before!==game.lit||game.cargo<cargo||game.phaseName==='won') {
      burst={time:clock,kind:game.cargo<cargo?'hit':game.phaseName==='won'?'won':'light',...game.boat}
    }
    if(game.phaseName==='won'||game.phaseName==='lost'){
      audio?.cue(game.phaseName)
      refresh()
      if(game.phaseName==='won')finish(game.score)
      return
    }
    if(before!==game.lit)audio?.cue('light')
    else if(game.cargo<cargo)audio?.cue('hit')
    else if(brake)audio?.cue('brake')
    if(game.phaseName==='ready')path=trace(game,aim)
    refresh()
  }
  function cancel(restore=true) {
    if(pointer===null)return
    const id=pointer
    pointer=null
    if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)
    if(restore&&priorAim) {
      aim={angle:priorAim.angle,power:team?aim.power:priorAim.power}
      path=trace(game,aim)
      if(ready()) {
        hint('已取消，重新瞄准')
        queue()
      }
    }
  }
  function row() {
    if(!view||failed||document.hidden)return
    cancel(false)
    if(game.phaseName==='moving'){
      progress(0,true)
      queue()
    } else if(ready()){
      cast(game,path)
      last=performance.now()
      audio?.cue('row',(game.used-1+game.index*2)%8)
      refresh()
      queue()
    }
  }
  function start(next) {
    const final=next&&game.index===2
    game=crossing(next?(game.index+1)%3:game.index,game.voyage+Number(final))
    aim={angle:0,power:reach}
    last=0
    burst=null
    preview()
    canvas.focus({preventScroll:true})
  }
  function target(e) {
    const {x,y}=view.point(e)
    const next=aimAt(game.boat,x,y)
    if(team)next.power=aim.power
    aim=next
    preview()
    const end=path.at(-1)
    if(end.hit)hint('会碰到'+end.hit+'，请换方向',true)
    else if(end.arrival)hint(team?'航线正好，点「划一桨」':'对准码头了，松手靠岸')
    else if(!team)hint('松手划桨 · 拖回船上取消')
  }
  on(canvas,'pointerdown',e=>{
    if(!ready()||pointer!==null||e.button!==0)return
    e.preventDefault()
    priorAim={...aim}
    pointer=e.pointerId
    canvas.setPointerCapture(pointer)
    canvas.focus({preventScroll:true})
    target(e)
  })
  on(canvas,'pointermove',e=>{if(pointer===e.pointerId&&ready())target(e)})
  on(canvas,'pointerup',e=>{
    if(pointer!==e.pointerId)return
    if(!ready())return cancel()
    const point=view.point(e),r=canvas.getBoundingClientRect()
    if(Math.hypot(point.x-game.boat.x,point.y-game.boat.y)<.55||e.clientY>r.bottom||e.clientY<r.top||e.clientX<r.left||e.clientX>r.right) {
      cancel()
      return
    }
    pointer=null
    target(e)
    if(team)refresh()
    else row()
  })
  for(const type of ['pointercancel','lostpointercapture'])on(canvas,type,e=>{
    if(e.pointerId===pointer)cancel()
  })
  on(power,'input',()=>{
    if(!ready())return
    aim.power=Number(power.value)*reach/100
    preview()
  })
  on(action('team'),'click',()=>{
    if(!ready())return
    cancel()
    team=!team
    view.size(team)
    preview()
  })
  on(action('row'),'click',row)
  on(action('again'),'click',()=>start(false))
  on(action('next'),'click',()=>start(true))
  on(action('exit'),'click',()=>exit())
  on(action('sound'),'click',()=>{
    if(audio){audio.dispose();audio=null}
    else {
      if(!window.AudioContext){hint('设备暂不支持音效');return}
      audio=riverSound(window.AudioContext)
      audio.cue('on')
    }
    action('sound').textContent=audio?'音效开':'音效关'
    action('sound').setAttribute('aria-pressed',String(!!audio))
  })
  on(window,'keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented)return
    if(e.key==='Escape'){e.preventDefault();exit();return}
    if(e.code==='Space'||e.code==='Enter'){
      if(e.target instanceof HTMLButtonElement&&e.target!==action('row'))return
      e.preventDefault()
      if(!e.repeat)row()
      return
    }
    if(!ready()||e.target===power&&e.key.startsWith('Arrow'))return
    const turn={ArrowLeft:-1,ArrowRight:1,KeyA:-1,KeyD:1}[e.code]
    const force={ArrowUp:1,ArrowDown:-1,KeyW:1,KeyS:-1}[e.code]
    if(!turn&&!force)return
    e.preventDefault()
    if(e.target instanceof HTMLButtonElement)canvas.focus({preventScroll:true})
    if(turn)aim.angle+=turn*Math.PI/24
    if(force)aim.power=clamp(aim.power+force*.32,.94,reach)
    preview()
  })
  function stop(){
    cancel()
    cancelAnimationFrame(frame)
    frame=last=0
  }
  on(document,'visibilitychange',()=>{
    if(document.hidden){stop();audio?.pause()}
    else {audio?.resume();queue()}
  })
  const observer=new ResizeObserver(()=>{
    if(!view||failed)return
    cancel()
    view.size(team)
    queue()
  })
  observer.observe(ui)
  function fail() {
    if(events.signal.aborted)return
    failed=true
    stop()
    audio?.dispose()
    audio=null
    panel.hidden=result.hidden=one('.fr-pier').hidden=true
    tip.hidden=false
    action('sound').disabled=true
    ui.dataset.phase='error'
    hint('画面未能打开，请返回后重试。',true)
  }
  on(canvas,'webglcontextlost',fail)
  import('three').then(T=>{
    if(events.signal.aborted||failed)return
    view=createView(T,ui)
    path=trace(game,aim)
    if(!document.hidden)view.draw(game,path,0,aim.angle,null)
    refresh()
    queue()
  }).catch(fail)
  return ()=>{
    if(events.signal.aborted)return
    events.abort()
    observer.disconnect()
    cancel(false)
    stop()
    audio?.dispose()
    view?.dispose()
    ui.remove()
  }
}
