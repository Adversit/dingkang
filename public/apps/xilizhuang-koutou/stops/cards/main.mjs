import { deal, advance, play, points, suits, continueSeries, totals } from './rules.mjs'
import { flower, tea, fan } from './art.mjs'
import { style } from './style.mjs'

function card({ rank, suit }) {
  return `<span class="paper s${suit}">
    <b>${rank}</b><i></i>${flower(suit)}<strong>${suits[suit]}</strong><b>${rank}</b>
  </span>`
}

function advice(game) {
  const { round, stalls, hands, turn, combo, previous } = game
  if (combo) {
    const last = previous[turn]
    return `${last ? '上张 ' + last.rank : '和下张配'} · ${combo.hint}，再加 4 点`
  }
  const stall = stalls[round]
  const peak = stalls.findIndex(s => s.points === 3)
  if (peak === round) return '这摊值 3 分，适合出大牌'
  if (peak > round) {
    const keep = hands[turn].findLast(card => card.suit === stalls[peak].suit && card.suit !== stall.suit)
    if (keep) return `第 ${peak + 1} 摊值 3 分，可留${suits[keep.suit]}${keep.rank} 抢分`
  }
  return round === 4 ? '最后一摊，亮出底牌' : '上方是五摊的分值，大牌留给高分摊'
}

function table(game) {
  const { scores, pair, round, stalls, hands, played, turn, phase, combo, history } = game
  const names = pair ? ['东家', '西家'] : ['你', '电脑']
  const stall = stalls[round]
  const shown = phase === 'show' || phase === 'done'
  const [x, y] = totals(game)
  const result = shown ? points(game, 0) - points(game, 1) : 0
  const rail = stalls.map(({ suit, points }, i) =>
    `<div class="${i === round ? 'current' : i < round ? 'past' : ''}" aria-label="第${i + 1}摊，${suits[suit]}${points}分">
      ${flower(suit)}${points}分
    </div>`).join('')
  function seat(i) {
    const item = played[i]
    const won = shown && (i ? result <= 0 : result >= 0)
    const bonus = shown ? points(game, i) - item.rank : 0
    return `<div class="seat ${won ? 'won' : ''}">
      <div>${names[i]} <b>${scores[i]}</b> 分</div>
      ${shown ? card(item) : item ? '<span class="back"><i>集</i></span>' : '<span class="slot"></span>'}
      ${won ? '<i class="seal">得分</i>' : ''}
      <span>${shown ? (bonus ? item.rank + ' + ' + bonus + ' = ' : '') + points(game, i) + ' 点' : item ? '已出牌' : '待出牌'}</span>
    </div>`
  }
  let info
  let controls
  if (phase === 'pick') {
    info = `${pair ? names[turn] + '出牌' : '点一张牌'} · 同花加 4 点，点大得分`
    controls = hands[turn].map((item, i) => {
      const total = points(game, turn, item)
      const bonus = total - item.rank
      const linked = bonus > (item.suit === stall.suit ? 4 : 0)
      return `<button data-play="${i}" class="choice ${bonus ? 'bonus' : ''} ${linked ? 'linked' : ''}" data-bonus="${linked ? '连' : ''}+${bonus}"
        style="--tilt:${(i - (hands[turn].length - 1) / 2) * 3}deg;--drop:${Math.abs(i - (hands[turn].length - 1) / 2) ** 2 * 3}px"
        aria-label="${suits[item.suit]}${item.rank}，本摊${total}点">
        ${card(item)}<span>${total}点</span></button>`
    }).join('')
  } else if (phase === 'pass') {
    info = `请把屏幕交给${names[turn]}`
    controls = `<button class="next" data-next>${names[turn]}看牌</button>`
  } else {
    info = (result === 0 ? '同点，各得' : names[result > 0 ? 0 : 1] + '得') + stall.points + '分'
    if (phase === 'done') {
      const final = history.length === 2
      const outcome = x === y ? '两家平局' : names[x > y ? 0 : 1] + (history.length === 1 ? '领先' : '赢了')
      controls = `<div class="result">${outcome}　${x} ∶ ${y}</div>
        <div class="actions">
          <button class="${final ? 'next' : 'again'}" data-new>再来一局</button>
          ${final ? '' : `<button class="next" data-series>${combo ? '赶最后一集' : '连赶三集'} →</button>`}
        </div>`
    } else {
      const next = stalls[round + 1]
      controls = `<div class="preview">${flower(next.suit)}${suits[next.suit]}摊 · ${next.points} 分</div>
        <button class="next" data-next>下一摊 →</button>`
    }
  }
  const tip = phase === 'pick' ? advice(game) : ''
  let hint = combo ? `第 ${history.length + 1} 局 · ${combo.name} · 累计 ${x} ∶ ${y}` : '同点各得分 · 五摊总分高者胜'
  if (phase === 'done') hint = history.length === 2 ? '三局总分 · ' + [...history, scores].map(s => s.join('∶')).join(' / ')
    : combo ? '两局累计 · 最后一局换组合' : '带上这局的分，再打两局组合牌比总分'
  return `<div class="rail">${rail}</div>
    <div class="stage ${shown ? 'reveal' : ''}">
      ${seat(0)}
      <div class="prize">
        <div>第 ${round + 1} / 5 摊</div>
        <div class="sign">${flower(stall.suit)}<b>${suits[stall.suit]}摊</b></div>
        <div>本摊 ${stall.points} 分</div>
      </div>
      ${seat(1)}
    </div>
    <div class="prompt" role="status">${info}${tip ? `<div class="tip">${tip}</div>` : ''}</div>
    <div class="hand ${phase}">${controls}</div>
    <div class="hint">${hint}</div>`
}

export function openStop(root, { reduced, exit, finish }) {
  let game = deal()
  let audio
  const scene = document.createElement('div')
  scene.className = 'xt-cards'
  scene.innerHTML = `<style>${style}</style>
    <div class="props">${fan}${tea}</div>
    <div class="desk">
      <div class="bar">
        <button data-back>‹ 返回</button>
        <h1>口头纸牌</h1>
        <button data-audio aria-pressed="false">音效关</button>
        <button data-mode></button>
      </div>
      <div class="game"></div>
    </div>`
  root.append(scene)
  const board = scene.querySelector('.game')
  const sound = scene.querySelector('[data-audio]')
  const mode = scene.querySelector('[data-mode]')

  function draw(keyboard = false) {
    scene.classList.toggle('still', reduced())
    mode.textContent = game.pair ? '改单人' : '改双人'
    mode.title = game.pair ? '重新发牌，与电脑对局' : '重新发牌，同屏双人轮流出牌'
    board.innerHTML = table(game)
    if (keyboard) board.querySelector('button').focus()
  }

  function chime() {
    if (!audio || document.hidden) return
    const notes = game.phase === 'done' ? [392, 494, 587, 784] : game.phase === 'show'
      ? (points(game, 0) >= points(game, 1) ? [523, 784] : [494, 392]) : [440]
    notes.forEach((frequency, i) => {
      const oscillator = audio.createOscillator()
      const gain = audio.createGain()
      const t = audio.currentTime + i * 0.085
      oscillator.type = 'triangle'
      oscillator.frequency.value = frequency
      gain.gain.setValueAtTime(0.001, t)
      gain.gain.linearRampToValueAtTime(0.1, t + 0.006)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26)
      oscillator.connect(gain).connect(audio.destination)
      oscillator.start(t)
      oscillator.stop(t + 0.27)
    })
  }

  function mute() {
    audio?.close()
    audio = null
    sound.textContent = '音效关'
    sound.setAttribute('aria-pressed', 'false')
  }

  function click(event) {
    const button = event.target.closest('button')
    if (!button || document.hidden) return
    const action = button.dataset
    if ('back' in action) return exit()
    if ('audio' in action) {
      if (audio) return mute()
      try {
        audio = new AudioContext()
        sound.textContent = '音效开'
        sound.setAttribute('aria-pressed', 'true')
        chime()
      } catch {
        mute()
        sound.textContent = '无音效'
        sound.disabled = true
      }
      return
    }
    if ('mode' in action) game = deal(!game.pair)
    else if ('new' in action) game = deal(game.pair)
    else if ('series' in action) game = continueSeries(game)
    else if ('play' in action) play(game, Number(action.play))
    else if ('next' in action) advance(game)
    else return
    draw(event.detail === 0)
    chime()
    if (game.phase === 'done') finish(game.scores[0])
  }

  function visibility() {
    scene.classList.toggle('paused', document.hidden)
    if (document.hidden) audio?.suspend()
    else audio?.resume()
  }

  draw()
  scene.addEventListener('click', click)
  document.addEventListener('visibilitychange', visibility)
  return () => {
    mute()
    scene.removeEventListener('click', click)
    document.removeEventListener('visibilitychange', visibility)
    scene.remove()
  }
}
