import { act, advance, duel, combo, score } from './battle.mjs'
import { createView } from './view.mjs'

const skin = `
.xt-guardian{position:absolute;inset:0;isolation:isolate;overflow:hidden;font:16px/1.4 system-ui,sans-serif;color:#ffefcf;background:radial-gradient(circle at 26% 23%,#fffcd7 0 6vmin,#ffcb73 6.2vmin,transparent 24vmin),linear-gradient(#75334c,#fc9056 19%,#ffda91 36%,#a04f47 62%,#201619)}
.xt-guardian.g-frost{background:radial-gradient(circle at 74% 23%,#f4fbff 0 6vmin,#7ad4ff 6.2vmin,transparent 23vmin),linear-gradient(#17102e,#2d4394 20%,#9779d4 35%,#82c8fb 48%,#202244 68%)}
.xt-guardian.g-frost .g-bars span{background:#9ddaff}
.xt-guardian.g-frost footer button[data-key=strike]:enabled{background:linear-gradient(#effdff,#74c4ff);color:#122652}
.xt-guardian.g-frost footer button[data-key=dodge].g-heal:enabled{background:linear-gradient(#c3ffdd,#64deb9);color:#10392c}
.xt-guardian footer button[data-key=form]{font-size:17px;letter-spacing:.04em;background:linear-gradient(#e1f5ff,#82caff);color:#172445}
.xt-guardian *{box-sizing:border-box}
.xt-guardian canvas,.xt-guardian:after{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.xt-guardian:after{content:"";background:linear-gradient(#140f19e6,transparent 21%,#110e1400 73%,#110e14eb),radial-gradient(ellipse,transparent 52%,#250e184f);z-index:1}
.xt-guardian button{font:600 16px/1.25 system-ui,sans-serif;color:inherit;min-height:44px;cursor:pointer;border:1px solid #ffd59370;background:#140f19b8;border-radius:8px;padding:0 14px;touch-action:manipulation}
.xt-guardian button:focus-visible{outline:3px solid white}
.xt-guardian header,.xt-guardian footer{position:absolute;z-index:2;left:50%;transform:translateX(-50%);width:min(940px,94%);display:flex;align-items:center;gap:12px}
.xt-guardian header{top:max(16px,env(safe-area-inset-top))}
.xt-guardian .g-bars{flex:1;display:flex;gap:24px}
.xt-guardian .g-bars div{flex:1;text-shadow:0 1px 3px black;font-weight:700}
.xt-guardian .g-bars div+div{text-align:right}
.xt-guardian .g-bars i{display:block;margin-top:6px;height:12px;border:1px solid #ffda99;background:#261929;transform:skew(-16deg);padding:2px}
.xt-guardian .g-bars span{display:block;background:#ff6c3b;height:100%}
.xt-guardian .g-bars div+div span{background:#5de9d1;margin-left:auto}
.xt-guardian footer{bottom:max(20px,env(safe-area-inset-bottom));width:min(460px,94%);flex-wrap:wrap;justify-content:center}
.xt-guardian footer button{flex:1;font-size:20px;min-height:60px;letter-spacing:.13em;border:1px solid #fbd68e;background:linear-gradient(#ffdf91,#e69845);color:#331a12;box-shadow:inset 0 0 0 4px #39252133,0 3px 18px #160e18a6}
.xt-guardian footer button:disabled{background:#1c1a24de;border-color:#fff1cb54;color:#c5b6a5;cursor:default}
.xt-guardian footer button[data-key=strike]:enabled{background:linear-gradient(#c0fff5,#60d6bc);border-color:#dcfffa;color:#0e3835}
.xt-guardian footer button:active:enabled{transform:translateY(2px)}
.xt-guardian kbd{font:14px system-ui;letter-spacing:0;margin-left:12px;border:1px solid currentColor;border-radius:4px;padding:1px 6px}
.xt-guardian output{display:block;width:100%;text-align:center;font:bold 21px/1.5 serif;letter-spacing:.06em;color:#fff3d4;text-shadow:0 2px 6px #110d15,0 0 12px #160911}
.xt-guardian .g-time{display:block;width:75%;height:4px;margin:7px auto;background:#3f3131}
.xt-guardian .g-time b{display:block;height:100%;background:#ffbd71;transform-origin:left}
.xt-guardian [hidden]{display:none}
@media(max-width:630px){
.xt-guardian header{flex-wrap:wrap;justify-content:space-between}
.xt-guardian .g-bars{order:3;flex-basis:100%;gap:16px}
.xt-guardian kbd{display:none}
.xt-guardian output{font-size:18px}
}
@media(max-height:560px){
.xt-guardian header{top:6px;flex-wrap:nowrap;gap:8px}
.xt-guardian .g-bars{order:0;gap:12px}
.xt-guardian button{padding:0 8px;white-space:nowrap}
.xt-guardian footer{bottom:6px;gap:6px;width:96%;flex-wrap:nowrap}
.xt-guardian footer button{min-height:46px;min-width:22%}
.xt-guardian output{width:52%;font-size:16px;order:1}
.xt-guardian [data-key=strike]{order:2}
.xt-guardian kbd{display:none}
}`

function cue(ctx,b){
  const {phase}=b
  const thunder=b.move==='bolt'
  const notes = {
    ready:thunder ? [330,494,740] : [392,587], warn:thunder ? [92,330,740] : [135,93], roll:[540,820], open:[784,1175],
    block:[82,123,660,1320], heal:[392,494,587,988],
    hit:[165,660,990], hurt:[95,65], miss:[294,220], won:[392,494,587,784], lost:[196,147,98]
  }
  notes[phase].forEach((hz,i)=>{
    const at=ctx.currentTime+i*(phase==='won' ? .15 : .075)
    const voice=ctx.createOscillator(), volume=ctx.createGain()
    voice.type=hz<200 ? 'triangle' : 'sine'
    voice.frequency.setValueAtTime(hz,at)
    if(hz<200 || phase==='roll') voice.frequency.exponentialRampToValueAtTime(hz*.42,at+.24)
    volume.gain.setValueAtTime(0,at)
    volume.gain.linearRampToValueAtTime(hz<200 ? .26 : .083,at+.012)
    volume.gain.exponentialRampToValueAtTime(.0001,at+.48)
    voice.connect(volume).connect(ctx.destination)
    voice.start(at)
    voice.stop(at+.5)
  })
}

export function openStop(root,{ reduced,exit,finish }){
  const ui=document.createElement('div')
  ui.className='xt-guardian'
  ui.innerHTML=`<style>${skin}</style>
    <canvas aria-label="石兽守关"></canvas>
    <header>
      <button data-key="exit">‹ 返回</button>
      <div class="g-bars"><div><b>石兽</b> <strong></strong><i><span></span></i></div><div>剑客 <strong></strong><i><span></span></i></div></div>
      <button data-key="sound" aria-pressed="false">音效关</button>
    </header>
    <footer>
      <output aria-live="polite"><span>正在进入山关…</span><i class="g-time"><b></b></i></output>
      <button disabled data-key="dodge">闪避<kbd>A</kbd></button>
      <button disabled data-key="strike">反击<kbd>D</kbd></button>
      <button hidden data-key="again">再来一局</button>
      <button hidden data-key="form">挑战霜雷</button>
    </footer>`
  root.append(ui)
  const find=selector=>ui.querySelector(selector)
  const btn=key=>find('[data-key="'+key+'"]')
  const caption=find('output span'), timer=find('.g-time b')
  const [enemy,hp]=ui.querySelectorAll('strong')
  const [red,green]=ui.querySelectorAll('.g-bars span')
  const canvas=find('canvas')
  const events=new AbortController()
  const opts={signal:events.signal}
  let b=duel(), view, audio, frame, last, t=0, failed=false
  function update(){
    const {phase,beast,hero,frost,charged,move}=b
    const ended=phase==='won'||phase==='lost'
    const weak=phase==='open'
    const bolt=move==='bolt'
    const armor=frost ? 6 : 4
    const canHeal=charged && hero<3
    const danger=move==='sweep' ? '双爪横扫' : '重拳将落'
    ui.classList.toggle('g-frost',frost)
    find('.g-bars b').textContent=frost ? '霜雷' : '石兽'
    caption.textContent={
      ready:frost ? '蓝雷袭来，点格挡蓄雷' : '重拳将落，点闪避',
      warn:bolt ? '蓝雷袭来，快格挡' : combo(b) ? '红招先闪避，再挡蓝雷' : danger+'，快闪避',
      roll:combo(b) ? '准备格挡！' : '避开了！',
      block:'格挡成功，雷能已满',
      open:canHeal ? '回血一格，或雷斩破两甲' : charged ? '雷斩可破两层甲' : '玉芯露出，点反击',
      hit:frost ? beast===3 ? '冰甲碎裂，霜雷震怒' : '击碎冰甲！' : beast===2 ? '岩甲碎裂，石兽震怒' : '击碎岩甲！',
      heal:'恢复一格生命',
      hurt:bolt ? '蓝雷要用格挡' : frost ? '红招要用闪避' : beast>2 ? '中招了，留意红圈' : '中招了，留意红弧',
      miss:'错过反击，再等一招',won:(frost ? '霜雷已破' : '山关已破')+' · '+score(b)+' 分',lost:'守关失利'
    }[phase]
    enemy.textContent=beast+'/'+armor
    hp.textContent=hero+'/3'
    red.style.width=beast/armor*100+'%'
    green.style.width=hero/3*100+'%'
    timer.style.background=weak ? '#74ffde' : bolt ? '#79d8ff' : '#ffac60'
    timer.parentElement.style.visibility=phase==='warn'||weak ? 'visible' : 'hidden'
    const defend=frost && (phase==='ready'||phase==='warn')
    btn('dodge').firstChild.data=weak && charged ? '回血' : '闪避'
    btn('dodge').classList.toggle('g-heal',weak && charged)
    btn('strike').firstChild.data=defend ? '格挡' : weak && charged ? '雷斩' : '反击'
    btn('dodge').disabled=!(phase==='warn'||(phase==='ready'&&!frost)||(weak&&canHeal))
    btn('strike').disabled=!weak&&!defend
    btn('dodge').hidden=btn('strike').hidden=ended
    btn('again').hidden=!ended
    btn('form').hidden=!ended||(!frost && phase!=='won')
    btn('form').textContent=frost ? '回到首关' : '挑战霜雷'
    if(audio) cue(audio,b)
    if(phase==='won') finish(score(b))
  }
  function input(action){
    if(action==='exit') return exit()
    if(!view || failed || document.hidden) return
    if(action==='sound'){
      if(audio){
        audio.close()
        audio=null
      }else{
        audio=new AudioContext()
        audio.resume()
        cue(audio,b)
      }
      btn('sound').textContent=audio ? '音效开' : '音效关'
      btn('sound').setAttribute('aria-pressed',String(!!audio))
      return
    }
    const before=b.phase
    if(action==='again') b=duel(b.frost)
    else if(action==='form') b=duel(!b.frost)
    else if(b.frost && action==='strike' && (before==='ready'||before==='warn')) act(b,'guard')
    else if(action==='dodge' && before==='open') act(b,'heal')
    else act(b,action)
    if(b.phase!==before) update()
  }
  ui.addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(button) input(button.dataset.key)
  },opts)
  window.addEventListener('keydown',e=>{
    const key={KeyA:'dodge',KeyD:'strike',Escape:'exit'}[e.code]
    if(!key||e.repeat||e.ctrlKey||e.metaKey||e.altKey) return
    e.preventDefault()
    input(key)
  },opts)
  function tick(now){
    const dt=last===undefined ? 0 : Math.min((now-last)/1000,.1)
    last=now
    t+=dt
    const before=b.phase
    advance(b,dt)
    if(before!==b.phase) update()
    if(events.signal.aborted) return
    if(b.duration) timer.style.transform='scaleX('+(1-b.elapsed/b.duration)+')'
    view.draw(b,t,reduced())
    frame=requestAnimationFrame(tick)
  }
  function visibility(){
    cancelAnimationFrame(frame)
    last=undefined
    if(document.hidden) audio?.suspend()
    else if(view&&!failed){
      audio?.resume()
      frame=requestAnimationFrame(tick)
    }
  }
  function fail(){
    if(events.signal.aborted) return
    failed=true
    cancelAnimationFrame(frame)
    caption.textContent='三维场景不可用，请返回地图'
    for(const key of ['strike','dodge','again','form','sound']) btn(key).disabled=true
  }
  btn('sound').disabled=true
  canvas.addEventListener('webglcontextlost',fail,opts)
  document.addEventListener('visibilitychange',visibility,opts)
  import('three').then(T=>{
    if(events.signal.aborted) return
    view=createView(T,canvas)
    btn('sound').disabled=!window.AudioContext
    update()
    visibility()
  }).catch(fail)
  return ()=>{
    events.abort()
    cancelAnimationFrame(frame)
    audio?.close()
    view?.dispose()
    ui.remove()
  }
}
