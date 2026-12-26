import {songs, names, createGame, pending, points, strike, respond, replay, advance, retry} from './score.mjs'
import {icon, instrument, codes} from './instrument.mjs'
import {paintValley, paintAir} from './landscape.mjs'
import {makeSound} from './sound.mjs'
import {style} from './style.mjs'

const setup=`
  <div class="scores" role="group" aria-label="选曲">
    ${songs.map((song,i)=>`<button type="button" data-song="${i}">${icon(['sun','rain','moon'][i])}${song.title}</button>`).join('')}
  </div>
  <p class="guide"></p>
  <div class="options">
    <div class="modes">
      <div role="group" aria-label="声部">
        <button type="button" data-duo="0">单人</button>
        <button type="button" data-duo="1">双人</button>
      </div>
      <div role="group" aria-label="接奏提示">
        <button type="button" data-memory="0">跟灯</button>
        <button type="button" data-memory="1">记忆</button>
      </div>
    </div>
    <button type="button" class="main" data-start>${icon('play')}开始合奏</button>
  </div>`

const layout=`
  <style>${style}</style>
  <canvas class="land" aria-hidden="true"></canvas><canvas class="air" aria-hidden="true"></canvas>
  <div class="head">
    <button type="button" data-exit aria-label="返回沙盘">${icon('back')}沙盘</button>
    <button type="button" data-pause hidden aria-label="暂停">${icon('pause')}</button>
    <button type="button" data-sound></button>
  </div>
  <p role="alert" class="warning" hidden>声音未开启，可看灯接奏</p>
  <div class="title"><h1>山谷合奏</h1><small></small></div>
  <div class="platform">
    <div class="panel">
      <div class="setup">${setup}</div>
      <div class="playing" hidden>
        <strong></strong>
        <div class="chain" aria-hidden="true"></div>
        <div class="feedback">
          <p role="status" aria-atomic="true"><span></span><span class="spoken"></span></p>
          <button type="button" class="retryLine" data-replay>${icon('replay')}重听</button>
        </div>
      </div>
      <div class="end" hidden>
        <strong></strong>
        <p role="status"></p>
        <div class="actions">
          <button type="button" class="secondary" data-menu>${icon('list')}选曲</button>
          <button type="button" class="secondary" data-full>听全曲</button>
          <button type="button" class="secondary" data-reset>重开</button>
          <button type="button" class="main" data-resume>继续</button>
          <button type="button" class="main" data-retry>重练本句</button>
          <button type="button" class="main" data-again>再来一次</button>
        </div>
      </div>
    </div>
    <div class="rack" role="group" aria-label="左侧竹管，右侧铜铃">
      ${names.map((_,i)=>instrument(i)).join('')}
    </div>
  </div>`

export function openStop(root,{reduced,exit,finish}) {
  const view=document.createElement('div')
  view.className='xt-echo'
  view.innerHTML=layout
  root.append(view)
  const one=q=>view.querySelector(q)
  const all=q=>[...view.querySelectorAll(q)]
  const keyButtons=all('[data-note]')
  const head=one('.title h1'), detail=one('.title small'), chain=one('.chain')
  const events=new AbortController()
  const on=(el,event,handler)=>el.addEventListener(event,handler,{signal:events.signal})
  const sound=makeSound(()=>{
    audio=false
    sound.stop()
    one('.warning').hidden=false
    soundLabel()
  })
  let audio=true, tune=0, duo=false, memory=false, game=null
  let paused=false, recital=false, playingRow=0, cursor=-1, feedback='', wrong=false
  let timer=0, frame=0, clock=0, last=0, width=0, height=0, still=reduced()
  const rings=[],glints=[]
  const land=one('.land').getContext('2d'),air=one('.air').getContext('2d')
  if(!land||!air)view.dataset.art='paper'
  const ready=()=>!document.hidden&&!events.signal.aborted
  const phase=()=>paused?'paused':recital?'recital':game?.phase??'setup'
  const currentRow=()=>game.lines[recital?playingRow:game.row]
  function drawAir(){
    const lit=game ? game.row+Number(game.phase==='bridge'||game.phase==='won') : 0
    paintAir(air,width,height,tune,clock,rings,lit)
  }
  function soundLabel() {
    const button=one('[data-sound]')
    button.setAttribute('aria-pressed',String(audio))
    button.innerHTML=audio?icon('sound')+'声音开':icon('mute')+'声音关'
    if(!game)renderSetup()
  }
  function unlock(){
    if(audio) sound.unlock()
  }

  function measure() {
    if(!land||!air||!ready())return
    width=view.clientWidth
    height=view.clientHeight
    if(!width||!height)return
    const dpr=Math.min(window.devicePixelRatio||1,2,2240/Math.max(width,height))
    for(const c of [land,air]){
      c.canvas.width=Math.round(width*dpr)
      c.canvas.height=Math.round(height*dpr)
      c.setTransform(dpr,0,0,dpr,0,0)
    }
    paintValley(land,width,height,tune)
    rings.length=0
    drawAir()
  }

  function tick(time) {
    frame=0
    if(!air||!ready()||paused||still)return
    if(!last||time-last>=32){
      if(last)clock+=Math.min(80,time-last)
      last=time
      while(rings.length&&clock-rings[0].start>1450)rings.shift()
      drawAir()
    }
    frame=requestAnimationFrame(tick)
  }
  function motion() {
    cancelAnimationFrame(frame)
    still=reduced()
    view.dataset.motion=still||paused?'off':'on'
    last=0
    rings.length=0
    if(!ready()||!air)return
    drawAir()
    if(!still&&!paused)frame=requestAnimationFrame(tick)
  }

  function clearLine() {
    clearTimeout(timer)
    for(const t of glints)clearTimeout(t)
    for(const key of keyButtons)delete key.dataset.sounded
    rings.length=0
    cursor=-1
    wrong=false
    feedback=''
  }
  function flash(k,bad=false) {
    const button=keyButtons[k]
    clearTimeout(glints[k])
    button.dataset.sounded=bad?'wrong':'hit'
    glints[k]=setTimeout(()=>delete button.dataset.sounded,360)
    if(!still&&air){
      const rect=button.getBoundingClientRect(),origin=view.getBoundingClientRect()
      rings.push({start:clock,x:rect.left-origin.left+rect.width/2,y:rect.top-origin.top+rect.height*.45,left:k<2,wrong:bad})
    }
  }

  function renderSetup() {
    for(const [name,setting] of [['song',tune],['duo',+duo],['memory',+memory]]){
      for(const el of all('[data-'+name+']'))el.setAttribute('aria-pressed',String(+el.dataset[name]===setting))
    }
    one('.guide').textContent=duo?'一人敲竹管，一人敲铜铃，句尾合音':memory?'记住字谱，轮到你时凭记忆敲回去':
      audio?'点乐器试音，开局后听完一句再跟灯敲':'看完字谱，轮到你再敲亮起的乐器'
  }

  function tokens(line,answering) {
    if(chain.childElementCount!==line.length)
      chain.innerHTML='<span class="token"></span>'.repeat(line.length)
    line.forEach(({keys},i)=>{
      const el=chain.children[i]
      const done=answering && i<game.index
      const here=i===(answering?game.index:cursor)
      const hidden=answering?memory&&!done&&!(here&&(wrong||game.first!==null)):i>cursor
      el.dataset.step=here?'here':hidden?'hidden':done?'hit':'wait'
      el.dataset.color=hidden?'':keys.length===2?'pair':keys[0]<2?'wood':'metal'
      el.textContent=hidden?'·':keys.map(k=>names[k]).join('')
      const travel=i>0&&(answering?here&&game.previous!==null&&game.first===null:i===cursor+1)
      if(travel)el.style.setProperty('--interval',line[i-1].duration+'ms')
      el.toggleAttribute('data-pace',travel)
    })
  }

  function render() {
    const state=phase()
    const listen=state==='listen'||recital
    const inPlay=listen||state==='answer'||state==='bridge'
    const ending=!inPlay&&state!=='setup'
    view.dataset.phase=state
    view.dataset.tune=tune
    if(still&&air&&ready())drawAir()
    one('.setup').hidden=state!=='setup'
    one('.playing').hidden=!inPlay
    one('.end').hidden=!ending
    one('[data-pause]').hidden=!inPlay
    const canPlay=state==='answer'||state==='setup'
    const next=state==='answer'?pending(game):[]
    const call=listen&&cursor>=0?currentRow()[cursor].keys:[]
    const cue=listen?call:!memory||wrong||game?.first!=null?next:[]
    keyButtons.forEach((button,k)=>{
      button.setAttribute('aria-disabled',String(!canPlay))
      button.tabIndex=canPlay?0:-1
      button.toggleAttribute('data-cue',cue.includes(k))
    })
    head.textContent=game?songs[tune].title:'山谷合奏'
    detail.textContent=!game?'':recital?'合奏回放':`第 ${game.row+1} / 3 句　${points(game)} 分`
    if(!game)return renderSetup()
    if(ending){
      const won=state==='won',miss=state==='miss'
      one('.end strong').textContent=won?'三句合鸣':miss?'这句差一点':'已暂停'
      const rhythm=game.rhythm+game.accents
      one('.end p').textContent=won?(duo||rhythm?`合拍 ${rhythm} / 9${duo?'　齐奏 '+(game.pairs+Number(game.together))+' / 3':''}`:'下次试试跟上原曲节奏，合拍加分'):
        miss?'错了三次，重练保留前面得分':'继续时保留已敲对的音'
      one('[data-reset]').hidden=won
      one('[data-full]').hidden=!won
      one('[data-again]').hidden=!won
      one('[data-retry]').hidden=!miss
      one('[data-resume]').hidden=!paused
      return
    }
    tokens(currentRow(),!listen)
    const feedbackNode=one('.playing')
    feedbackNode.dataset.wrong=wrong
    one('.playing strong').textContent=recital?'两岸合奏':listen?'听回声':state==='bridge'?'这一句接住了':
      game.first!==null?'补上另一声':next.length===2?'竹铃合音':'轮到你了'
    const words=cue.map(k=>names[k]).join('、')
    const hint=wrong?`再敲「${words}」　错 ${game.errors}/3`:game.first!==null?`再敲「${words}」`:
      next.length===2?'两人各敲一声，可先后敲':memory?'凭记忆按顺序敲':still?'按字谱敲，合拍加分':'跟着光点敲，合拍加分'
    one('.feedback p span').textContent=recital?`第 ${playingRow+1} 句　${words}`:
      listen?words?'听「'+words+'」':'先听，再照着敲':
      state==='bridge'?feedback:feedback&&!wrong&&next.length===1&&game.first===null?feedback:hint
    one('.spoken').textContent=state==='answer'&&words&&!wrong?'，请敲'+words:''
    const replayButton=one('[data-replay]')
    replayButton.hidden=state!=='answer'&&!recital
    replayButton.innerHTML=recital?'结束回放':icon('replay')+'重听'
  }

  function hear(row=game.row) {
    clearLine()
    playingRow=row
    const line=game.lines[row]
    render()
    function playNext(){
      if(!ready())return
      cursor++
      if(cursor<line.length){
        const beat=line[cursor]
        if(cursor===0)sound.chord(game.song)
        for(const key of beat.keys){
          sound.note(game.song,key)
          flash(key)
        }
        if(recital&&beat.keys.length===1)sound.note(game.song,[2,3,0,0][beat.keys[0]],true)
        render()
        const wait=cursor+1<line.length||recital?beat.duration:825
        timer=setTimeout(playNext,wait)
      } else if(recital&&row+1<game.lines.length){
        hear(row+1)
      } else {
        if(recital)recital=false
        else respond(game)
        render()
      }
    }
    timer=setTimeout(playNext,row===0||!recital?395:110)
  }

  function start() {
    paused=recital=false
    game=createGame(songs[tune],duo,memory)
    unlock()
    hear()
    motion()
  }
  function endAction() {
    render()
    one('.end .main:not([hidden])').focus({preventScroll:true})
  }

  function hit(k) {
    if(!ready())return
    if(phase()==='setup'){
      unlock()
      sound.note(songs[tune],k)
      flash(k)
      return
    }
    if(phase()!=='answer')return
    const before=points(game)
    const result=strike(game,k,performance.now())
    if(!result)return
    wrong=result==='wrong'
    flash(k,wrong)
    if(!wrong&&game.index===1)sound.chord(game.song)
    sound.note(game.song,k,wrong)
    const credit=result==='together'?'齐奏':result==='timed'?'合拍':'接对了'
    feedback=wrong||result==='half'?'':credit+' +'+(points(game)-before)
    if(game.phase==='miss')return endAction()
    if(game.phase==='won'){
      sound.chord(game.song,true)
      endAction()
      finish(points(game))
      return
    }
    render()
    if(game.phase==='bridge')timer=setTimeout(()=>{
      advance(game)
      hear()
    },950)
  }

  function pause() {
    if(recital){
      clearLine()
      recital=false
      sound.stop()
      endAction()
      return
    }
    if(!['answer','listen','bridge'].includes(phase()))return
    clearLine()
    paused=true
    sound.stop()
    motion()
    endAction()
  }
  function resume() {
    paused=false
    unlock()
    game.previous=game.hitTime=null
    motion()
    if(game.phase==='bridge')advance(game)
    if(game.phase==='listen')hear()
    else render()
  }

  function select(button){
    const data=button.dataset
    if('exit' in data)return exit()
    if(!ready())return
    if('sound' in data){
      one('.warning').hidden=true
      audio=!audio
      if(audio){
        if(!paused)unlock()
        if(phase()==='setup')sound.note(songs[tune],2,true)
      }else sound.stop()
      return soundLabel()
    }
    if('song' in data){
      tune=+data.song
      measure()
      unlock()
      sound.chord(songs[tune])
      sound.note(songs[tune],tune,true)
    }
    if('duo' in data)duo=data.duo==='1'
    if('memory' in data)memory=data.memory==='1'
    if('menu' in data){
      clearLine()
      sound.stop()
      paused=recital=false
      game=null
      motion()
      render()
      one('[data-start]').focus({preventScroll:true})
      return
    }
    if('again' in data||'start' in data||'reset' in data)return start()
    if('pause' in data)return pause()
    if('resume' in data)return resume()
    if('full' in data){
      recital=true
      unlock()
      return hear(0)
    }
    if('replay' in data){
      if(recital)return pause()
      replay(game)
      return hear()
    }
    if('retry' in data){
      retry(game)
      unlock()
      return hear()
    }
    render()
  }

  on(view,'pointerdown',event=>{
    const button=event.target.closest('[data-note]')
    if(!button||event.button!==0)return
    event.preventDefault()
    hit(+button.dataset.note)
  })
  on(view,'click',event=>{
    const button=event.target.closest('button')
    if(!button)return
    if('note' in button.dataset){
      if(!event.detail)hit(+button.dataset.note)
    } else select(button)
  })
  on(window,'keydown',event=>{
    if(event.altKey||event.ctrlKey||event.metaKey||event.repeat||event.isComposing||!ready())return
    const k=codes.indexOf(event.code)
    if(k>=0){
      event.preventDefault()
      hit(k)
    } else if(event.code==='Escape'||(event.code==='KeyP'&&!['setup','miss','won'].includes(phase()))){
      event.preventDefault()
      if(paused)resume()
      else if(['setup','miss','won'].includes(phase()))exit()
      else pause()
    }
  })
  on(document,'visibilitychange',()=>{
    if(document.hidden){pause();sound.stop()}
    else measure()
    motion()
  })
  const resize=new ResizeObserver(measure)
  resize.observe(view)
  const settings=new MutationObserver(motion)
  settings.observe(document.documentElement,{attributes:true,attributeFilter:['data-hub-motion']})
  on(matchMedia('(prefers-reduced-motion: reduce)'),'change',motion)
  soundLabel()
  render()
  motion()
  return ()=>{
    events.abort()
    clearLine()
    cancelAnimationFrame(frame)
    resize.disconnect()
    settings.disconnect()
    sound.stop()
    view.remove()
  }
}
