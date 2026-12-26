import {bowls,begin,launch,shot,advance,aimAt,project,frame,pitch,wind,clamp} from './rules.mjs'
import {night,festival} from './night.mjs'
import {drawFlat,paint} from './art.mjs'
import {courtMusic} from './sound.mjs'
import {createCourt} from './scene.mjs'
import {markup,icon} from './view.mjs'
import {style} from './style.mjs'

export function openStop(root,{reduced,exit,finish}){
  const ui=document.createElement('div')
  ui.className='xt-touhu'
  ui.tabIndex=-1
  ui.innerHTML='<style>'+style+'</style>'+markup
  root.append(ui)
  const find=css=>ui.querySelector(css)
  const action=name=>find('[data-action='+name+']')
  const events=new AbortController()
  const on=(el,key,fn)=>el.addEventListener(key,fn,{signal:events.signal})
  const field=find('.th-field'),targets=[...field.querySelectorAll('button')]
  const help=find('dialog'),end=find('.th-result')
  const status=find('output')
  const stage=find('.th-model'),guide=find('.th-guide')
  const sky=find('.th-lake').getContext('2d',{alpha:false})
  const paper=find('.th-paint').getContext('2d')
  const brush=guide.getContext('2d')
  const controls=[...targets,action('cast'),action('east'),action('west')]
  const say=message=>{if(status.textContent!==message)status.textContent=message}
  const rises=new Map()
  let view,court,music,failed=false,audible=false
  let game=begin(1),aim=bowls[1],aiming=false,plan=shot(game,aim),after=null
  let drag=null,clock=0,animation=0,last=0,round=0
  const paused=()=>document.hidden||help.open||events.signal.aborted

  function steer(){
    const b=bowls.find(target=>target.id===plan.hit)
    if(aiming)return b?'对准'+b.name+'壶，'+(drag?'松手投矢':'可以投矢'):'落点偏了，往壶口移'
    if(game.turn===0)return game.players===1?'点壶口，五矢点亮三灯':'一号先投，每人四矢'
    if(game.players===2)return (game.player?'二号':'一号')+'投矢，按住拖到金环亮起'
    return Math.abs(wind(game))>.7?'往'+(wind(game)<0?'右':'左')+'拖一点，金环亮起再松手':'按住拖动，金环亮起就松手'
  }

  function state(){
    ui.dataset.players=String(game.players)
    ui.dataset.phase=game.result?'done':game.flight?'flight':'ready'
    ui.dataset.turn=String(game.turn)
    action('solo').setAttribute('aria-pressed',String(game.players===1))
    action('duo').setAttribute('aria-pressed',String(game.players===2))
    for(const mode of ['solo','duo'])action(mode).disabled=!!game.flight
    for(const c of controls)c.disabled=!!game.flight||!!game.result
    find('.th-lit strong').textContent=game.lit.size+' / 3'
    find('.th-left strong').textContent='余 '+(game.limit-game.turn-(game.flight?1:0))+' 矢'
    const scores=find('.th-score')
    scores.replaceChildren()
    for(let i=0;i<game.players;i++){
      const item=document.createElement('b')
      item.textContent=(game.players===2?(i?'二号 ':'一号 '):'')+game.scores[i]+' 分'
      if(game.players===2&&i===game.player&&!game.result)item.toggleAttribute('data-up',true)
      scores.append(item)
    }
    const gust=wind(game)
    find('.th-wind').hidden=!!game.result||gust===0
    find('.th-wind').toggleAttribute('data-west',gust<0)
    find('.th-wind span').textContent=gust===0?'无风':(Math.abs(gust)>.7?'强风':'微风')+(gust>0?'向右 →':'向左 ←')
    targets.forEach((button,i)=>{
      const b=bowls[i],lit=game.lit.has(b.id)
      button.toggleAttribute('data-lit',lit)
      button.setAttribute('aria-label','投向'+b.name+'壶，'+b.points+'分'+(lit?'，已点亮':''))
    })
    if(!court&&view)drawPaper()
  }

  function result(){
    const [a,b]=game.scores
    const lines={win:'三灯齐明',retry:'还差 '+(3-game.lit.size)+' 盏',first:'一号获胜',second:'二号获胜',draw:'平局'}
    end.querySelector('h2').textContent=lines[game.result]
    find('.th-points').textContent=game.players===1?game.turn+' 支矢 · '+a+' 分':'一号 '+a+' 分 · 二号 '+b+' 分'
    const bonus=game.lit.size===3
    find('.th-prize').textContent=bonus?'纪念卡已添花灯':'三只壶各中一次就能添灯'
    action('return').textContent=bonus?'看纪念卡':'返回沙盘'
    end.hidden=false
    find('.th-play').hidden=true
    action('again').focus({preventScroll:true})
  }
  function nextTarget(){
    aim=game.players===1?[bowls[1],bowls[0],bowls[2]].find(b=>!game.lit.has(b.id))||bowls[1]:bowls[1]
    plan=shot(game,aim)
    aiming=false
  }
  function settle(fall){
    const target=bowls.find(b=>b.id===fall.hit)
    if(fall.fresh)rises.set(fall.hit,clock)
    if(game.result&&game.lit.size===3)finish(Math.max(...game.scores))
    if(audible)music.land(target,game.result&&game.lit.size===3)
    after={...fall,age:0}
    nextTarget()
    state()
    const points=target?target.name+'壶 +'+fall.points+' 分':'落水了'
    say(points+(fall.fresh?'，点亮一盏灯':target?'，这盏已经亮了':'，试着按住瞄准'))
  }

  function drawPaper(){
    paper.clearRect(0,0,view.w,view.h)
    drawFlat(paper,view,game)
  }
  function draw(){
    if(!view||paused())return
    const still=reduced()
    court?.draw(game,still?null:after)
    paint(brush,view,game,{plan,aiming,after,flat:!court,clock,reduced:still})
    festival(brush,view,rises,clock,still)
  }
  function tick(now){
    animation=0
    if(paused())return
    const dt=last?Math.min(.09,(now-last)/1000):0
    if(!reduced()&&!game.flight&&!after&&last&&dt<.041){
      queue()
      return
    }
    last=now;clock+=dt
    if(game.flight){
      const settled=advance(game,reduced()?1.5:dt)
      if(settled)settle(settled)
    }else if(after){
      after.age+=dt
      if(after.age>=.72||reduced()){
        after=null
        if(game.result)result()
        else if(!aiming)say(steer())
      }
    }
    draw();queue()
  }
  function queue(){
    if(!animation&&view&&!paused()&&((!reduced()&&(end.hidden||[...rises.values()].some(t=>clock-t<3.2)))||game.flight||after))animation=requestAnimationFrame(tick)
  }
  function stop(){
    cancelAnimationFrame(animation);animation=last=0
  }
  function cancel(){
    if(!drag)return
    const prior=drag
    drag=null
    if(field.hasPointerCapture(prior.id))field.releasePointerCapture(prior.id)
    aim=prior.aim;plan=shot(game,aim);aiming=prior.aiming
    say(steer());draw()
  }
  function synchronize(){
    cancel()
    if(paused()){
      stop()
      if(audible)music.pause()
    }else{
      if(audible)music.play()
      draw();queue()
    }
  }
  function resize(){
    const w=ui.clientWidth,h=ui.clientHeight
    if(!w||!h)return
    cancel()
    view=frame(w,h)
    const ratio=Math.min(2,window.devicePixelRatio,Math.sqrt(2200000/(w*h)))
    for(const ctx of [sky,paper,brush]){
      ctx.canvas.width=Math.round(w*ratio)
      ctx.canvas.height=Math.round(h*ratio)
      ctx.setTransform(ratio,0,0,ratio,0,0)
    }
    night(sky,view)
    if(court)court.resize(view)
    else drawPaper()
    for(let i=0;i<bowls.length;i++){
      const b=bowls[i],p=project(view,b)
      const radius=(b.r+.13)*view.unit
      const style=targets[i].style
      style.left=p.x+'px';style.top=p.y+'px'
      style.width=2*radius+'px';style.height=2*radius*pitch+'px'
      style.setProperty('--rise',(radius*pitch+6)+'px')
    }
    draw();queue()
  }
  function flat(){
    if(events.signal.aborted||failed)return
    failed=true
    court?.dispose();court=null
    stage.hidden=true
    ui.dataset.renderer='flat'
    find('.th-flat').hidden=false
    if(view)drawPaper()
    draw();queue()
  }
  function restart(players){
    cancel();round++
    game=begin(players,round%2?-1:1)
    rises.clear()
    after=null;nextTarget()
    end.hidden=true
    find('.th-play').hidden=false
    state();say(steer());draw();queue()
    ui.focus({preventScroll:true})
  }
  function move(x,z){
    if(game.result||game.flight)return
    aim={x:clamp(x,-3.62,3.62),z:clamp(z,-3.98,3.65)}
    plan=shot(game,aim);aiming=true
    say(steer());draw()
  }
  function toss(){
    if(paused()||drag||!launch(game,plan))return
    after=null;aiming=false
    if(audible)music.release()
    state();say('竹矢飞出')
    ui.focus({preventScroll:true})
    draw();queue()
  }

  function pointerAim(e){
    const r=field.getBoundingClientRect()
    const {x,z}=aimAt(view,e.clientX-r.left,e.clientY-r.top)
    move(x,z)
  }
  // A drag can start a native fling that consumes the next tap on the result.
  field.addEventListener('touchstart',e=>{
    if(e.cancelable)e.preventDefault()
  },{passive:false,signal:events.signal})
  on(field,'pointerdown',e=>{
    if(!view||drag||game.flight||game.result||!e.isPrimary||e.button!==0)return
    e.preventDefault()
    drag={id:e.pointerId,aim,aiming,x:e.clientX,y:e.clientY}
    field.setPointerCapture(e.pointerId)
    const target=bowls.find(b=>b.id===e.target.closest('button')?.dataset.bowl)
    if(target)move(target.x,target.z)
    else pointerAim(e)
  })
  on(field,'pointermove',e=>{
    if(drag?.id===e.pointerId&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>4)pointerAim(e)
  })
  on(field,'pointerup',e=>{
    if(drag?.id!==e.pointerId)return
    const rect=field.getBoundingClientRect()
    if(e.clientX<rect.left||e.clientY<rect.top||e.clientX>rect.right||e.clientY>rect.bottom)return cancel()
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>4)pointerAim(e)
    drag=null
    toss()
  })
  for(const type of ['pointercancel','lostpointercapture'])on(field,type,e=>{
    if(drag?.id===e.pointerId)cancel()
  })
  on(window,'blur',cancel)
  on(ui,'keydown',e=>{
    if(e.isComposing||e.metaKey||e.ctrlKey||e.altKey||help.open)return
    if(e.key==='Escape'){
      e.preventDefault()
      if(drag)cancel()
      else exit()
      return
    }
    if(drag||game.result||game.flight)return
    const steps={ArrowLeft:[-.132,0],ArrowRight:[.132,0],ArrowUp:[0,-.21],ArrowDown:[0,.21]}
    if(Object.hasOwn(steps,e.key)){
      e.preventDefault()
      const [dx,dz]=steps[e.key]
      move(aim.x+dx,aim.z+dz)
    }else if(['1','2','3'].includes(e.key)){
      const target=bowls.find(b=>b.points===Number(e.key))
      move(target.x,target.z)
    }else if(!e.target.closest('button')&&(e.code==='Space'||e.key==='Enter')){
      e.preventDefault()
      if(!e.repeat)toss()
    }
  })
  on(help,'close',synchronize)
  on(ui,'click',e=>{
    const button=e.target.closest('button')
    if(!button)return
    if(button.dataset.bowl){
      if(e.detail===0){
        const b=bowls.find(b=>b.id===button.dataset.bowl)
        move(b.x,b.z);toss()
      }
      return
    }
    const key=button.dataset.action
    if(key==='exit')return exit()
    if(key==='return')return exit(game.lit.size===3?'card':undefined)
    if(key==='help'){
      help.showModal();synchronize()
    }else if(key==='close'||key==='understood')help.close()
    else if(key==='sound'){
      try{
        if(!music)music=courtMusic()
        if(audible)music.pause()
        else music.play()
        audible=!audible
        button.innerHTML=icon(audible?'sound':'muted')+(audible?'声音开':'声音关')
        button.setAttribute('aria-pressed',String(audible))
      }catch{
        say('无法打开声音，请检查浏览器设置')
      }
    }else if(key==='again'||key==='restart')restart(game.players)
    else if(key==='solo'||key==='duo'){
      const players=key==='solo'?1:2
      if(game.players!==players)restart(players)
    }else if(key==='cast')toss()
    else if(key==='east'||key==='west'){
      move(aim.x+(key==='west'?-.18:.18),aim.z)
      ui.focus({preventScroll:true})
    }
  })
  if(!sky||!paper||!brush){
    find('.th-info').hidden=field.hidden=find('.th-buttons').hidden=find('.th-options').hidden=true
    action('sound').hidden=true
    say('此设备无法绘制水院，请返回沙盘。')
    return ()=>{events.abort();ui.remove()}
  }
  const observer=new ResizeObserver(resize)
  on(document,'visibilitychange',synchronize)
  on(stage,'webglcontextlost',flat)
  state();say(steer());resize();observer.observe(ui)
  ui.focus({preventScroll:true})
  import('three').then(T=>{
    if(events.signal.aborted||failed)return
    const gl=stage.getContext('webgl2',{alpha:true,antialias:true})
    if(!gl)return flat()
    court=createCourt(T,stage,gl)
    ui.dataset.renderer='three'
    if(view){
      court.resize(view)
      paper.clearRect(0,0,view.w,view.h)
      draw()
    }
  }).catch(flat)
  return ()=>{
    events.abort()
    observer.disconnect()
    stop()
    court?.dispose()
    music?.dispose()
    ui.remove()
  }
}
