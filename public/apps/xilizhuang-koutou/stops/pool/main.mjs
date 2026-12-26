import { rack, aim, strike, tick, result, STEP, layouts } from './physics.mjs'
import { makeTable } from './table.mjs'

const markup = `
<style>
.xt-pool {height:100%;width:100%;display:grid;grid-template-rows:auto auto minmax(0,1fr) auto auto;overflow:hidden;box-sizing:border-box;color:#fff4d5;font:16px/1.45 "Microsoft YaHei",sans-serif;user-select:none;
 background:radial-gradient(ellipse at 50% 43%,#2547408f,#081c1cbb 70%,#071416fa),repeating-linear-gradient(96deg,#423424 0,#352d22 2px,#372b20 5px,#403328 8px)}
.xt-pool header,.xt-pool footer,.xt-pool aside{display:flex;align-items:center;justify-content:center;gap:10px}
.xt-pool header {padding: max(env(safe-area-inset-top),12px) 3vw 10px;background:#0716138c;border-bottom:1px solid #bc996939}
.xt-pool h2 {color:#f4db9b;margin:0 auto 0 8px;font: bold 25px KaiTi,STKaiti,serif;letter-spacing:3px}
.xt-pool button {font-family:inherit;font-size:16px;font-weight:600;line-height:1.2;background:#19332f;color:#f7efd8;border:1px solid #b2ccae52;box-shadow:none;border-radius:9px;padding:0 16px;min-height:42px;cursor:pointer;white-space:nowrap}
.xt-pool button:hover,.xt-pool button[aria-pressed=true]{border-color:#f1d496;color:#f7dc9d;background:#314538}
.xt-pool button:disabled {opacity:.55}
.xt-pool aside {gap:24px;font-variant-numeric:tabular-nums;min-height:44px;padding:6px 0 0}
.xt-pool strong {color:#ffdb84}
.xt-pool main {min-height:0;position:relative;width:100%;display:block}
.xt-pool canvas {display:block;width:100%;height:100%;touch-action:none;cursor:crosshair;outline-offset:-4px}
.xt-pool article {position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);padding:22px 30px;text-align:center;background:#0b2422f5;box-shadow:0 14px 52px #0008;border:1px solid #d1ab64;border-radius:16px;min-width:200px}
.xt-pool [hidden] {display:none!important}
.xt-pool article {max-height:96%;overflow:auto;box-sizing:border-box;width:min(340px,94%)}
.xt-pool article div{margin-bottom:14px}
.xt-pool article button{margin:4px;padding:0 12px}
.xt-pool select,.xt-pool button[data-help]{font:inherit;color:#e7dbb9;background:#142d2a;border:1px solid #a5c5b945;border-radius:8px;min-height:34px;padding:0 9px;cursor:pointer}
.xt-pool [data-guide]{text-align:left}
.xt-pool [data-guide] p{margin:8px 0;font-size:16px}
.xt-pool [data-guide] button{margin:10px 0 0;width:100%}
.xt-pool h3 {margin:0 0 8px;color:#ffdfa3;font-size:24px}
.xt-pool output {text-align:center;color:#d3e3d6;font-size:16px}
.xt-pool footer {padding:12px 10px max(env(safe-area-inset-bottom),18px);gap:18px}
.xt-pool label {white-space:nowrap;font-variant-numeric:tabular-nums}
.xt-pool input {width:min(30vw,320px);accent-color:#f0c278;cursor:pointer;height:36px;margin:0}
.xt-pool button[data-shoot],.xt-pool button[data-replay] {background:linear-gradient(#ffdfa1,#e6ad58);color:#2c2214;border:1px solid #ffdba2;padding:0 32px;min-height:48px;font-size:18px}
.xt-pool :focus-visible{outline:3px solid #ffd787;outline-offset:2px}
.xt-pool canvas:focus-visible{outline:1px dotted #ffd78770;outline-offset:-3px}
@media(max-width:710px),(max-height:500px){
.xt-pool header,.xt-pool footer{gap:6px;padding:6px 8px}
.xt-pool header{padding-top:max(7px,env(safe-area-inset-top))}
.xt-pool h2{font-size:18px;letter-spacing:0;margin-left:0}
.xt-pool button{font-size:14px;min-height:38px;padding:0 9px}
.xt-pool aside{min-height:32px;padding:3px 0 0;gap:9px}
.xt-pool footer {padding-bottom:max(9px,env(safe-area-inset-bottom))}
.xt-pool input {flex:1;min-width:45px}
.xt-pool button[data-shoot]{padding:0 18px;min-height:42px}
.xt-pool output{font-size:14px}
}
@media(max-width:385px){.xt-pool h2{display:none}.xt-pool header{justify-content:space-between}}
@media(max-height:500px) and (orientation:landscape){
.xt-pool {grid-template-columns:1fr 164px;grid-template-rows:auto 1fr auto auto}
.xt-pool header{grid-column:1/3;padding:2px 10px}
.xt-pool main{grid-row:2/5;grid-column:1}
.xt-pool aside,.xt-pool footer{flex-wrap:wrap;gap:5px}
.xt-pool input{flex-basis:100%}
.xt-pool output{padding:0 8px}
}
</style>
<header>
<button data-exit>‹ 返回</button><h2>村口台球</h2>
<button data-mode>双人局</button><button data-view>俯视</button><button data-audio aria-pressed="false">音效</button><button data-new>重开</button>
</header>
<aside><select aria-label="选择球局" disabled>${layouts.map(({name},i)=>'<option value="'+i+'">'+name+'</option>').join('')}</select>
<strong></strong><span></span><button data-help disabled>玩法</button></aside>
<main><canvas tabindex="0" aria-label="点桌面瞄准，左右微调，上下调力度，空格出杆"></canvas>
<article><h3>正在摆球…</h3><div></div><button data-replay hidden>再来一局</button><button data-next hidden></button></article>
<article data-guide hidden aria-label="玩法说明">
<h3>如何出杆</h3>
<p>点彩球找进袋角度，或在远离白球的地方拖动瞄准。白圈是预计碰撞点，金线是彩球或反弹方向。</p>
<p>近球试 40%，远球试 70%。薄切会分散力量。白球落袋后复位，消耗一杆。</p>
<p>一库局要先碰一次库边再撞球，白球也进袋则重摆。点金环试试。</p>
<p>点球桌后，左右键调方向，按住 Shift 微调，上下键调力，空格出杆。</p>
<button data-close>继续打球</button></article></main>
<output aria-live="polite"></output>
<footer><label>力度 <b>64%</b></label><input type="range" min="12" max="100" value="64" aria-label="力度">
<button data-shoot disabled>出杆</button></footer>`

export function openStop(root, { reduced, exit, finish }) {
  const panel = document.createElement('div')
  panel.className = 'xt-pool'
  panel.innerHTML = markup
  root.append(panel)
  const one = selector => panel.querySelector(selector)
  const canvas = one('canvas'), power = one('input'), shoot = one('[data-shoot]')
  const message = one('output'), overlay = one('article'), replay = one('[data-replay]')
  const audioButton = one('[data-audio]')
  const select = one('select'), next = one('[data-next]'), help = one('[data-help]'), tips = one('[data-guide]')
  const controller = new AbortController()
  const on = (target, type, listener) => target.addEventListener(type, listener, { signal: controller.signal })
  let table, audio, frame, previous, game = rack(), tilted = !reduced(), failed = false
  let cameraFrame, tilt = tilted ? .57 : 0
  let drag = null, elapsed = 0, strokeLeft = 0
  const ready = () => table && !failed && tips.hidden && !game.rolling && !game.over
  const draw = reset => {
    if (table && !document.hidden && !failed) table.draw(game, power.valueAsNumber, reset, strokeLeft > 0 ? 1 - strokeLeft / .115 : 0)
  }
  function resize() {
    if (table && !failed && !document.hidden) { table.resize(tilt); draw() }
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)

  function switchView() {
    cancelAnimationFrame(cameraFrame)
    tilted = !tilted
    view.textContent = tilted ? '俯视' : '斜视'
    const from = tilt, to = tilted ? .57 : 0
    const start = performance.now()
    function move(now) {
      const t = reduced() ? 1 : Math.max(0,Math.min(1, (now-start)/270))
      tilt = from + (to-from)*t*t*(3-2*t)
      resize()
      if (t < 1) cameraFrame = requestAnimationFrame(move)
    }
    move(start)
  }

  function sound(type, speed) {
    if (!audio || audio.state !== 'running' || speed < .4) return
    const [freq, duration] = { cue:[560,.058], ball:[1490,.045], rail:[205,.096], pocket:[130,.24] }[type]
    const now = audio.currentTime
    if (type === 'pocket' && game.gained && !game.scratch) {
      const chime = audio.createOscillator(), envelope = audio.createGain()
      const degree = [0,2,4,7,9,12,14][game.points[0]+game.points[1]-1]
      chime.frequency.value = 392 * 2 ** (degree/12)
      envelope.gain.setValueAtTime(.001,now)
      envelope.gain.linearRampToValueAtTime(.067,now+.04)
      envelope.gain.exponentialRampToValueAtTime(.0001,now+.68)
      chime.connect(envelope).connect(audio.destination)
      chime.start(now)
      chime.stop(now+.7)
    }
    for (const harmonic of [1, 2.36]) {
      const osc = audio.createOscillator(), gain = audio.createGain()
      osc.frequency.setValueAtTime(freq * harmonic, now)
      osc.frequency.exponentialRampToValueAtTime(freq * harmonic * .67, now + duration)
      gain.gain.setValueAtTime(Math.min(.2,.015 + speed * .009) / harmonic, now)
      gain.gain.exponentialRampToValueAtTime(.0001, now + duration)
      osc.connect(gain).connect(audio.destination)
      osc.start(now)
      osc.stop(now + duration)
    }
  }
  on(audioButton, 'click', async () => {
    if (audio) {
      audio.close()
      audio = null
      audioButton.setAttribute('aria-pressed','false')
      return
    }
    try {
      audio = new AudioContext()
      await audio.resume()
      if (!audio) return
      audioButton.setAttribute('aria-pressed','true')
      sound('ball', 8)
    } catch {
      audio?.close()
      audio = null
      audioButton.textContent = '无音效'
      audioButton.disabled = true
    }
  })

  function status(note) {
    const [a,b] = game.points
    one('strong').textContent = game.pair ? '一号 ' + a + ' ∶ ' + b + ' 二号' : '进球 ' + a + ' / ' + (game.balls.length-1)
    one('span').textContent = (game.pair && !game.over ? (game.turn ? '二号' : '一号') + ' · ' : '') + '余 ' + (game.layout.limit - game.shots) + ' 杆'
    select.hidden = game.pair
    help.disabled = game.rolling || game.over
    select.disabled = game.rolling
    shoot.disabled = power.disabled = !ready()
    message.textContent = note
  }

  function restart(pair, level = game.level, mirrored = false) {
    cancelAnimationFrame(frame)
    drag = null
    strokeLeft = 0
    game = rack(pair,level,mirrored)
    tips.hidden = true
    select.value = String(game.level)
    power.value = '64'
    one('b').textContent = '64%'
    overlay.hidden = true
    one('[data-mode]').textContent = pair ? '单人局' : '双人局'
    const hint = ['点彩球辅助瞄准，拖动微调，六杆内清台','八杆收五球，留意白球停位','十杆收七球，先打有空隙的球','点金环瞄准，白球先碰一次库边再进彩球']
    replay.textContent = level === 1 || level === 2 ? '换边再战' : '再来一局'
    status(pair ? '每人三杆，轮流出杆，进球多者胜' : hint[game.level])
    draw(true)
  }

  function animate(now) {
    elapsed += Math.min(.1, (now - previous) / 1000)
    previous = now
    if (strokeLeft > 0) {
      const time = Math.min(elapsed, strokeLeft)
      strokeLeft -= time
      elapsed -= time
      if (!strokeLeft) sound('cue', power.valueAsNumber / 5)
    }
    while (elapsed >= STEP && game.rolling) {
      tick(game, sound)
      elapsed -= STEP
    }
    draw()
    if (game.rolling) { frame = requestAnimationFrame(animate); return }
    const note = [game.gained && '进 ' + game.gained + ' 球', game.scratch && '白球落袋，已复位'].filter(Boolean).join(' · ')
    const prompt = game.layout.bank ? '白球先碰一次库边，试试金环与 70% 力度' : '点彩球辅助瞄准，或拖动调整方向'
    const missed = game.invalidPot && !game.scratch ? '进球前白球需先碰一次库边，已重新摆球' : ''
    status(missed || note || (game.over ? '本局结束' : prompt))
    if (!game.over) return
    const {title,score} = result(game)
    one('h3').textContent = title
    one('article div').textContent = game.shots + ' 杆' + (score ? ' · ' + score + ' 分' : '')
    overlay.hidden = replay.hidden = false
    next.hidden = game.pair || !score || game.level === layouts.length-1
    if (!next.hidden) next.textContent = '下一局 · ' + layouts[game.level+1].name
    replay.focus()
    if (score) finish(score)
  }

  function fire() {
    if (!ready() || !strike(game,power.valueAsNumber)) return
    drag = null
    status('出杆中…')
    strokeLeft = reduced() ? 0 : .115
    if (!strokeLeft) sound('cue',power.valueAsNumber / 5)
    elapsed = 0
    previous = performance.now()
    frame = requestAnimationFrame(animate)
  }

  function setPower() {
    one('b').textContent = power.value + '%'
    draw()
  }
  function target(event) {
    if (!ready() || drag !== event.pointerId) return
    const p = table.point(event.clientX,event.clientY)
    aim(game,p.x,p.y)
    draw()
  }
  on(canvas,'pointerdown',event => {
    if (!ready() || !event.isPrimary || event.button !== 0) return
    drag = event.pointerId
    canvas.setPointerCapture(drag)
    target(event)
  })
  on(canvas,'pointermove',target)
  on(canvas,'lostpointercapture',() => { drag = null })
  on(power,'input',setPower)
  on(shoot,'click',fire)
  on(one('[data-exit]'),'click',exit)
  on(one('[data-mode]'),'click',() => restart(!game.pair))
  on(replay,'click',() => restart(game.pair,game.level,!game.mirrored))
  on(one('[data-new]'),'click',() => restart(game.pair,game.level,game.mirrored))
  const view = one('[data-view]')
  view.textContent = tilted ? '俯视' : '斜视'
  on(view,'click',switchView)
  on(select,'change',() => restart(false, Number(select.value)))
  on(next,'click',() => restart(false,game.level+1))
  function toggleTips() {
    tips.hidden = !tips.hidden
    shoot.disabled = power.disabled = !ready()
    if (tips.hidden) canvas.focus()
    else one('[data-close]').focus()
  }
  on(help,'click',toggleTips)
  on(one('[data-close]'),'click',toggleTips)
  on(panel,'keydown',event => {
    event.stopPropagation()
    if (event.key === 'Escape') { if (tips.hidden) exit(); else toggleTips(); return }
    if (!ready() || event.target === power || event.target === select) return
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      game.angle += (event.key === 'ArrowLeft' ? 1 : -1) * (event.shiftKey ? .002 : .012)
      draw()
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      power.valueAsNumber += event.key === 'ArrowUp' ? 2 : -2
      setPower()
    } else if (event.code === 'Space' && event.target === canvas) fire()
    else return
    event.preventDefault()
  })
  on(document,'visibilitychange',() => {
    if (document.hidden) {
      cancelAnimationFrame(cameraFrame)
      tilt = tilted ? .57 : 0
      cancelAnimationFrame(frame)
      audio?.suspend()
      drag = null
    } else if (!failed) {
      audio?.resume()
      resize()
      previous = performance.now()
      if (game.rolling) frame = requestAnimationFrame(animate)
    }
  })
  function fail() {
    if (controller.signal.aborted) return
    failed = true
    cancelAnimationFrame(cameraFrame)
    tips.hidden = next.hidden = true
    select.disabled = true
    cancelAnimationFrame(frame)
    overlay.hidden = false
    replay.hidden = true
    one('h3').textContent = '球桌无法显示'
    one('article div').textContent = '请返回地图后重试'
    message.textContent = ''
    for (const button of panel.querySelectorAll('button:not([data-exit]),input')) button.disabled = true
  }
  on(canvas,'webglcontextlost',fail)
  one('[data-mode]').disabled = one('[data-new]').disabled = power.disabled = true
  import('three').then(T => {
    if (controller.signal.aborted || failed) return
    table = makeTable(T, canvas)
    table.resize(tilt)
    one('[data-mode]').disabled = one('[data-new]').disabled = false
    restart(false)
    if (document.activeElement === document.body) canvas.focus({preventScroll:true})
  }).catch(error => { console.error(error); fail() })
  return () => {
    controller.abort()
    cancelAnimationFrame(frame)
    cancelAnimationFrame(cameraFrame)
    observer.disconnect()
    audio?.close()
    audio = null
    table?.dispose()
    panel.remove()
  }
}
