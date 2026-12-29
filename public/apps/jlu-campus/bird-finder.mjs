import {automaticAim, compose, expose, lights, TICKS} from './birdwatch.mjs'
import {makeScene} from './bird-art.mjs'

// The art is drawn at 240×216. The focus plane and every pointer coordinate
// use 480×432. All crop corners are drawn from the very same box we print.
function frame(c,box,x,y,sharp) {
  const {x:l,y:t,width:w,height:h}=box
  c.fillStyle='#061f2d70'
  c.fillRect(0,0,480,t)
  c.fillRect(0,t+h,480,432-t-h)
  c.fillRect(0,t,l,h)
  c.fillRect(l+w,t,480-l-w,h)
  c.strokeStyle='#fffbeaad'
  c.lineWidth=1.5
  c.strokeRect(l,t,w,h)
  c.beginPath()
  for(const i of [0,1]) for(const j of [0,1]) {
    const u=l+i*w,v=t+j*h
    c.moveTo(u+18*(1-2*i),v)
    c.lineTo(u,v)
    c.lineTo(u,v+18*(1-2*j))
    const a=x+64*(2*i-1),b=y+54*(2*j-1)
    c.moveTo(a+10*(1-2*i),b)
    c.lineTo(a,b)
    c.lineTo(a,b+10*(1-2*j))
  }
  c.lineWidth=6
  c.strokeStyle='#1329348a'
  c.stroke()
  c.lineWidth=3
  c.strokeStyle=sharp ? '#fff599' : '#fffdf8'
  c.stroke()
}

const moment={
  bell:'喜鹊开口了',apple:'麻雀衔到果子了',cloud:'两只燕子同框了',
  wing:'红尾鸲展翅了',blossom:'花瓣落在头顶了',dusk:'两只灰喜鹊同框了',
}

const arrows={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]}
const clip=(n,max)=>Math.round(Math.min(max,Math.max(0,n)))

export function startFinder(panel,spot,{lens,light,still,onReady},onShot) {
  const $=selector=>panel.querySelector(selector)
  const canvas=$('#birdLens')
  const c=canvas.getContext('2d')
  c.imageSmoothingEnabled=false
  const hint=$('#birdGuide')
  const beat=$('#birdBeat')
  const pause=$('#birdMotion')
  const color=$('#birdLight')
  const zoom=$('#birdZoom')
  const controller=new AbortController()
  const {signal}=controller
  let source=makeScene(spot,light)
  let tick=still ? 0 : spot.opening
  let lastTime=0,raf=0,passed=tick*1000/60,announced=!tick
  let focus=null,pointer=null,previousCue=''

  const aim=()=>{
    const {x,y}=focus || automaticAim(spot,tick)
    return {x,y,tick,lens,light}
  }
  const draw=()=>{
    const shot=aim()
    const stars=expose(spot,shot).stars
    const sharp=stars===3
    c.drawImage(source(tick),0,0,480,432)
    frame(c,compose(shot),shot.x,shot.y,sharp)
    const cue=[stars,still].join(':')
    if(cue===previousCue) return
    previousCue=cue
    if(sharp && !announced && !still) {
      announced=true
      onReady()
    }
    beat.textContent=stars===0 ? '移回鸟身' : '★'.repeat(stars)+'☆'.repeat(3-stars)+(still ? ' · 已定格' : '')
    beat.classList.toggle('sharp',sharp)
    $('#birdWish').textContent=sharp ?
      moment[spot.id]+(still ? '，可以拍照' : '，快拍！') :
      stars<2 ? '把取景框对准鸟身' : still ? '想得三星？点继续，'+spot.wish : spot.wish
  }
  const loop=time=>{
    if(document.hidden || still) return
    if(lastTime) passed+=Math.min(100,time-lastTime)
    lastTime=time
    // Six seconds for one pass at most 30 frames/s.
    const next=2*Math.floor(passed*.03)%TICKS
    if(tick!==next) {
      tick=next
      draw()
    }
    raf=requestAnimationFrame(loop)
  }
  const update=()=>{
    color.textContent=lights[light]
    zoom.textContent=lens ? '近景' : '远景'
    pause.textContent=still ? '继续' : '定格'
    pause.setAttribute('aria-pressed',String(still))
    hint.textContent=still ? '画面已定格，点鸟或按快门拍照' : '点鸟抓拍，或按住取景，松开拍照'
    draw()
  }
  const freeze=value=>{
    if(raf) cancelAnimationFrame(raf)
    lastTime=0
    still=value
    update()
    if(!still) raf=requestAnimationFrame(loop)
  }
  const cancel=()=>{
    pointer=null
    focus=null
  }
  const interrupt=()=>{
    cancel()
    freeze(true)
  }
  const shoot=()=>{
    if(signal.aborted || document.hidden || !panel.closest('dialog[open]')) return
    const shot=aim()
    const result=expose(spot,shot)
    if(!result.stars) {
      cancel()
      draw()
      hint.textContent=result.hint
      return
    }
    onShot(shot,result)
  }
  const point=e=>{
    const box=canvas.getBoundingClientRect()
    focus={
      x:clip((e.clientX-box.left)*480/box.width,480),
      y:clip((e.clientY-box.top)*432/box.height,432),
    }
    draw()
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0 || !e.isPrimary || pointer!==null) return
    canvas.focus({preventScroll:true})
    pointer=e.pointerId
    canvas.setPointerCapture(pointer)
    point(e)
  },{signal})
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId===pointer) point(e)
  },{signal})
  canvas.addEventListener('pointerup',e=>{
    if(e.pointerId!==pointer) return
    pointer=null
    const box=canvas.getBoundingClientRect()
    if(e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) {
      cancel()
      draw()
      return
    }
    point(e)
    shoot()
  },{signal})
  for(const event of ['pointercancel','lostpointercapture']) canvas.addEventListener(event,e=>{
    if(pointer!==e.pointerId) return
    cancel()
    draw()
  },{signal})
  canvas.addEventListener('touchstart',e=>e.preventDefault(),{passive:false,signal})
  canvas.addEventListener('contextmenu',e=>e.preventDefault(),{signal})
  panel.addEventListener('keydown',e=>{
    if(e.ctrlKey || e.altKey || e.metaKey) return
    if(e.key==='Enter' || e.key===' ') {
      if(e.target.tagName==='BUTTON') {
        if(e.repeat) e.preventDefault()
        return
      }
      e.preventDefault()
      if(!e.repeat) shoot()
    } else if(arrows[e.key]) {
      e.preventDefault()
      const [dx,dy]=arrows[e.key]
      const {x,y}=aim()
      focus={x:clip(x+dx,480),y:clip(y+dy,432)}
      canvas.focus({preventScroll:true})
      draw()
    }
  },{signal})
  $('#birdShutter').addEventListener('click',()=>{
    cancel()
    shoot()
  },{signal})
  pause.addEventListener('click',()=>freeze(!still),{signal})
  color.addEventListener('click',()=>{
    light=(light+1)%lights.length
    source=makeScene(spot,light)
    update()
  },{signal})
  zoom.addEventListener('click',()=>{
    lens=1-lens
    update()
  },{signal})
  window.addEventListener('blur',interrupt,{signal})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) interrupt()
  },{signal})
  freeze(still)
  canvas.focus({preventScroll:true})
  return ()=>{
    controller.abort()
    cancelAnimationFrame(raf)
  }
}
