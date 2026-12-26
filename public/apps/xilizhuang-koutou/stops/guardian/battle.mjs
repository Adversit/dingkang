export function duel(frost = false) {
  return {
    frost, beast: frost ? 6 : 4, hero: 3, turn: 0, phase: 'ready',
    move: frost ? 'bolt' : 'punch', charged: false, elapsed: 0, duration: 0
  }
}

export function combo(b) {
  return b.frost && b.beast <= 3 && b.move !== 'bolt'
}

export function score(b) {
  return (b.frost ? 800 : 400) + 100 * b.hero
}

function enter(b, phase, duration = 0) {
  Object.assign(b, { phase, elapsed: 0, duration })
}

export function act(b, action) {
  if (b.phase === 'ready' || b.phase === 'warn') {
    if (action === 'guard' && b.move === 'bolt') {
      b.charged = true
      enter(b, 'block', .68)
    } else if (action === 'dodge' && b.move !== 'bolt') {
      enter(b, 'roll', .45)
    } else if (b.frost && b.phase === 'warn' && ['dodge','guard'].includes(action)) {
      wound(b)
    }
  } else if (b.phase === 'open') {
    if (action === 'strike') {
      b.beast = Math.max(0, b.beast - (b.charged ? 2 : 1))
      b.charged = false
      enter(b, 'hit', .84)
    } else if (action === 'heal' && b.charged && b.hero < 3) {
      b.hero++
      b.charged = false
      enter(b, 'heal', 1)
    }
  }
}

function wound(b) {
  b.hero--
  enter(b, 'hurt', .95)
}

export function advance(b, dt) {
  if (!b.duration) return
  b.elapsed += dt
  if (b.elapsed < b.duration) return
  switch (b.phase) {
    case 'roll':
      if (combo(b)) {
        b.move = 'bolt'
        return enter(b, 'warn', 2.3)
      }
      return enter(b, 'open', b.beast > 2 ? 2.5 : 2)
    case 'block': return enter(b, 'open', b.hero < 3 ? 4 : 2.8)
    case 'warn': return wound(b)
    case 'open': return enter(b, 'miss', .8)
    case 'heal':
    case 'hurt':
    case 'hit':
    case 'miss':
      if (!b.hero) return enter(b, 'lost')
      if (!b.beast) return enter(b, 'won')
      b.turn++
      if (b.frost) {
        b.move = b.beast > 3 && b.turn % 2 === 0 ? 'bolt' : b.turn % 2 ? 'punch' : 'sweep'
        return enter(b, 'warn', 2.6)
      }
      b.move = b.beast > 2 ? 'punch' : 'sweep'
      enter(b, 'warn', b.beast > 2 ? 2.4 : 1.8)
  }
}
