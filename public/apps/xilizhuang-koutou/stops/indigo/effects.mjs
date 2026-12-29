const tau = Math.PI * 2

// Scraps of indigo, cotton flecks and gold dust disperse on release, then settle.
export function scatter(grains, point, count, ink, trail = false) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * tau
    const speed = (trail ? 45 : 120) + Math.random() * (trail ? 80 : 395)
    const r = trail ? 0 : 24 + Math.random()*74
    grains.push({
      x:point.x + Math.cos(a)*r, y:point.y + Math.sin(a)*r,
      dx:Math.cos(a)*speed, dy:Math.sin(a)*speed - 86,
      size:2 + Math.random() * (trail ? 5 : 10),
      life:1, fade:1.1 + Math.random()*1.6,
      color: [ink, '#80d7ff', '#fff7d9', '#ffcc61', '#203e9a'][i%5],
    })
  }
  if (grains.length > 380) grains.splice(0,grains.length - 380)
}

export function settleGrains(grains, dt) {
  const drag = Math.exp(-2.5 * dt)
  for (let i = grains.length-1; i >= 0; --i) {
    const p = grains[i]
    p.life -= p.fade*dt
    if (p.life <= 0) { grains.splice(i,1); continue }
    if ('tx' in p) {
      const t = 1-Math.exp(-13*dt)
      p.x += (p.tx - p.x)*t
      p.y += (p.ty - p.y)*t
      continue
    }
    p.dy = p.dy*drag + 390*dt
    p.dx *= drag
    p.x += p.dx*dt
    p.y += p.dy*dt
  }
}

// A short wooden click, then a pentatonic water drop at each successful impression.
export function soundBox(button, icon) {
  let ctx
  let on = false
  const playing = new Set()
  function mark() {
    button.setAttribute('aria-pressed', String(on))
    button.innerHTML = on ? icon('sound')+'音效开' : icon('mute')+'音效关'
  }
  function unavailable() {
    button.disabled = true
    button.setAttribute('aria-pressed','false')
    button.innerHTML = icon('mute')+'无音效'
    close()
  }
  function play(notes) {
    if (!on || document.hidden) return
    if (ctx.state === 'suspended') {
      const active = ctx
      active.resume().catch(() => { if (active === ctx) unavailable() })
    }
    notes.forEach((hz,i) => {
      const start = ctx.currentTime + i*.094
      for (const [ratio,volume,decay] of [[1,.14,.46],[2.74,.028,.071]]) {
        const tone = ctx.createOscillator()
        const amp = ctx.createGain()
        tone.frequency.setValueAtTime(hz*ratio*1.11,start)
        tone.frequency.exponentialRampToValueAtTime(hz*ratio,start+.043)
        amp.gain.setValueAtTime(.0001,start)
        amp.gain.exponentialRampToValueAtTime(volume,start+.008)
        amp.gain.exponentialRampToValueAtTime(.0001,start+decay)
        tone.connect(amp).connect(ctx.destination)
        playing.add(tone)
        tone.onended = () => playing.delete(tone)
        tone.start(start)
        tone.stop(start+decay+.01)
      }
    })
  }
  function silence() {
    for (const tone of playing) {
      tone.disconnect()
      tone.stop()
    }
    playing.clear()
    if (on && ctx.state === 'running') void ctx.suspend()
  }
  function close() {
    on = false
    silence()
    if (ctx && ctx.state !== 'closed') void ctx.close()
    ctx = null
  }
  function toggle() {
    if (on) close()
    else {
      try { ctx = new AudioContext() }
      catch { unavailable(); return }
      on = true
      play([392,587])
    }
    mark()
  }
  if (!window.AudioContext) unavailable()
  return {toggle, play, close, silence}
}
