import { newCloth, guide, nearest, turn, move, settle, distance, score, targets, pitch, stepsToFit } from './rules.mjs'
import { dyes, motif, printShop } from './art.mjs'
import { icon, markup } from './view.mjs'
import { scatter, settleGrains, soundBox } from './effects.mjs'

const quarter = Math.PI / 2
const names = { flower:'团花', fish:'游鲤', bird:'飞燕' }
const side = ['右', '下', '左', '上']

export function openStop(root,{reduced,exit,finish}) {
  const scene = document.createElement('div')
  scene.className = 'xt-indigo'
  scene.innerHTML = markup
  root.append(scene)

  const find = q => scene.querySelector(q)
  const action = key => find('[data-action="'+key+'"]')
  const board = find('[data-board]')
  const events = new AbortController()
  const listen = (el,type,fn) => el.addEventListener(type,fn,{signal:events.signal})
  if (!board.getContext('2d')) {
    find('.ind-space').remove()
    scene.insertAdjacentHTML('beforeend','<div class="ind-error"><p role="alert">此浏览器无法绘制蓝印花布。</p><button>返回沙盘</button></div>')
    listen(find('button'),'click',exit)
    return () => {events.abort(); scene.remove()}
  }
  scene.tabIndex = -1
  const canGift = window.frameElement?.dataset.tripFilm==='true'
  const shop = printShop(board)
  const sound = soundBox(action('sound'),icon)
  const space = find('.ind-space')
  const status = find('.ind-instruction')
  const medals = [...scene.querySelectorAll('.ind-strip i')]
  const swatches = [...scene.querySelectorAll('[data-dye]')]
  const grains = []
  let game = newCloth()
  let dye = dyes[0]
  let drag = null
  let frame = 0
  let last = 0
  let offset = 0
  let impression = null
  let link
  let revokeTimer

  function paint(now) {
    frame = 0
    if (document.hidden || events.signal.aborted) return
    if (reduced()) {
      grains.length = 0
      impression = null
      offset = 0
    }
    const dt = Math.max(0,Math.min(.08,(now - last)/1000))
    last = now
    if (grains.length) settleGrains(grains,dt)
    if (impression) {
      impression.life -= dt*1.9
      if (impression.life<=0) impression = null
    }
    offset *= Math.exp(-17*dt)
    if (Math.abs(offset)<.01) offset = 0
    shop.draw(game,grains,(game.piece?.turn ?? 0)*quarter+offset,drag?.moved,impression)
    if (offset || grains.length || impression) frame = requestAnimationFrame(paint)
  }
  function queue() {
    if (!frame && !document.hidden) {
      last = performance.now()
      frame = requestAnimationFrame(paint)
    }
  }

  function instruction(result) {
    const p = game.piece
    if (!p) return '五枚花版已合印。失手 '+game.misses+' 次，提示 '+game.hints+' 次。可换色后保存。'
    const slot = nearest(game)
    const name = names[p.kind]
    const head = p.kind === 'fish' ? '鱼嘴' : '燕喙'
    if (result === 'miss') return '落印偏了，扣 20 分。拖到浅蓝'+name+'影上，或直接点花影。'
    if (distance(p,slot) < 1) {
      const n = stepsToFit(p,slot)
      if (!n) return '已对准，按回车落印。'
      const direction = n<0 ? '左转' : '右转'
      return '位置已对准。'+head+'要朝'+side[slot.turn]+'，'+direction+'一两三四'[Math.abs(n)-1]+'次落印。'
    }
    if (game.guiding) {
      const where = slot.id ? side[slot.x===500 ? (slot.y>500 ? 1 : 3) : (slot.x>500 ? 0 : 2)]+'侧' : '正中'
      return '点'+where+'的浅蓝花影'+(slot.id ? '，让'+head+'朝'+side[slot.turn]+'。' : '，或把团花拖到花影中央。')
    }
    if (p.kind === 'flower') return '把金色团花拖到正中，或点浅蓝花影。'
    return p.kind === 'fish' ? '点浅蓝鱼影或拖入游鲤。每次转 90°，对齐鱼嘴。' : '把飞燕移入浅蓝燕影。每次细转 45°，对齐燕喙和尾羽。'
  }

  function update(refresh = false) {
    const p = game.piece
    const first = p?.kind === 'flower'
    const done = !p
    const placed = game.placed.size
    space.toggleAttribute('data-done',done)
    board.dataset.step = String(placed + (done ? 0 : 1))
    board.dataset.kind = p?.kind ?? 'done'
    board.tabIndex = done ? -1 : 0
    const keys = first ? '方向键移动　空格换花　回车落印' : '方向键移动　空格旋转　回车落印'
    board.setAttribute('aria-label',done ? '完成的蓝印花布' : '蓝染花布，'+keys)
    find('h2').textContent = done ? ['莲华双鲤','菊影双鲤','海棠双鲤'][game.blossom] : names[p.kind]
    find('.ind-count').textContent = done ? score(game)+' 分' : (placed+1)+' / 5'
    action('flower').hidden = !first
    action('left').hidden = action('right').hidden = first || done
    action('hint').hidden = done
    action('save').hidden = action('again').hidden = !done
    action('gift').hidden = !done || !canGift
    find('.ind-keys').hidden = done
    find('.ind-keys').textContent = keys
    find('.ind-strip').hidden = done
    for (const [i,medal] of medals.entries()) {
      const full = i < placed
      medal.toggleAttribute('data-full',full)
      medal.toggleAttribute('data-now',i===placed)
      const c = medal.querySelector('canvas').getContext('2d')
      c.setTransform(.345,0,0,.345,60,60)
      c.clearRect(-174,-174,348,348)
      c.lineCap = c.lineJoin = 'round'
      motif(c,game.slots[i].kind,full ? '#fff8df' : i===placed ? '#a54421' : dye.ink,full ? dye.ink : '#fff8df',game.blossom)
    }
    scene.style.setProperty('--cloth',dye.ink)
    swatches.forEach((button,i) => button.setAttribute('aria-pressed',String(dye===dyes[i])))
    status.textContent = instruction()
    action('hint').querySelector('small').hidden = game.guiding
    shop.prepare(game,dye,refresh)
    queue()
  }

  function respond(result, previous) {
    if (result === 'print' || result === 'done') {
      offset = 0
      const done = result === 'done'
      if (!reduced()) {
        scatter(grains,previous,145,dye.dark)
        if (done) for (const slot of game.slots) scatter(grains,slot,45,dye.dark)
        impression = { ...previous,life:1 }
        shop.transfer(previous,dye,grains)
      }
      sound.play(done ? [392,494,587,784,988] : [220,[330,392,494,587][game.placed.size-1]])
      update()
      if (done) {
        action('save').focus({preventScroll:true})
        finish(score(game))
      }
    } else {
      sound.play(result === 'miss' ? [147] : [294])
      status.textContent = instruction(result)
      queue()
    }
  }

  function rotate(step) {
    if (!game.piece) return
    if (game.piece.kind === 'flower') {
      game.blossom = (game.blossom+1)%3
      sound.play([392])
      update(true)
      return
    }
    const previous = game.piece
    offset = (offset - step*quarter*pitch(game.piece.kind)) % (quarter*4)
    const result = turn(game,step)
    respond(result,previous)
  }

  function release() {
    const previous = game.piece
    respond(settle(game),previous)
  }

  function point(e) {
    const bounds = board.getBoundingClientRect()
    return {x:(e.clientX-bounds.x)*1000/bounds.width, y:(e.clientY-bounds.y)*1000/bounds.height}
  }
  function cancelDrag() {
    if (!drag) return
    move(game,drag.x,drag.y)
    status.textContent = drag.message
    const id = drag.id
    drag = null
    if (board.hasPointerCapture(id)) board.releasePointerCapture(id)
    queue()
  }
  listen(board,'pointerdown',e => {
    if (!game.piece || drag || e.button !== 0 || !e.isPrimary) return
    board.focus({preventScroll:true})
    const start = point(e)
    drag = {id:e.pointerId, start, x:game.piece.x, y:game.piece.y, moved:false, message:status.textContent}
    board.setPointerCapture(e.pointerId)
  })
  function follow(e) {
    const at = point(e)
    if (!drag.moved && distance(at,drag.start)<12) return
    drag.moved = true
    // Grabbing the motif preserves the grip point. A swipe from elsewhere picks up its centre.
    const grip = distance(drag.start,drag) < 160
    move(game,at.x + (grip ? drag.x - drag.start.x : 0), at.y + (grip ? drag.y - drag.start.y : 0))
    const slot = nearest(game)
    const close = distance(game.piece,slot) <= slot.tolerance
    if (drag.close !== close) {
      drag.close = close
      status.textContent = close ? (stepsToFit(game.piece,slot) ? '松手可以吸住花影，再转动花版。' : '已对准，松手落印。') : instruction()
    }
    if (!reduced()) scatter(grains, at, 4, dye.dark, true)
    queue()
  }
  listen(board,'pointermove',e => {
    if (e.pointerId === drag?.id) follow(e)
  })
  listen(board,'pointerup',e => {
    if (e.pointerId !== drag?.id) return
    follow(e)
    const {moved} = drag
    drag = null
    if (!moved) {
      const at = point(e)
      const aim = targets(game).find(t => distance(t,at)<=150)
      if (distance(at,game.piece)<130 && (!aim || distance(game.piece,aim)<1)) {
        rotate(1)
        return
      }
      move(game,aim?.x ?? at.x,aim?.y ?? at.y)
    }
    release()
  })
  for (const type of ['lostpointercapture','pointercancel']) listen(board,type,e => {
    if (drag?.id === e.pointerId) cancelDrag()
  })

  function revoke() {
    clearTimeout(revokeTimer)
    if (link) URL.revokeObjectURL(link)
    link = null
  }
  function useCloth(key) {
    if (game.piece || action(key).disabled || (key==='gift' && !canGift)) return
    const name = '蓝印对花-'+find('h2').textContent+'-'+dye.name+'.png'
    const current = game
    const color = dye
    action('gift').disabled = action('save').disabled = true
    shop.cloth.toBlob(blob => {
      if (events.signal.aborted || game !== current) return
      action('gift').disabled = action('save').disabled = false
      if (color !== dye) return
      if (!blob) {
        status.textContent = '未能生成图片，请重试。'
        return
      }
      if (key==='gift') {
        action('gift').focus({preventScroll:true})
        window.parent.postMessage({type:'hub:trip-film',kind:'cloth',image:blob},location.origin)
        return
      }
      revoke()
      const a = document.createElement('a')
      link = URL.createObjectURL(blob)
      a.href = link
      a.download = name
      a.click()
      revokeTimer = setTimeout(revoke, 30000)
      status.textContent = '已生成 1600 × 1600 的花布图片。可换色后再保存。'
    },'image/png')
  }

  listen(scene,'click',e => {
    const button = e.target.closest('button')
    if (!button) return
    const key = button.dataset.action
    if (key === 'exit') return exit()
    if (key === 'sound') return sound.toggle()
    cancelDrag()
    if (button.hasAttribute('data-dye')) {
      dye = dyes[Number(button.dataset.dye)]
      sound.play([349,523])
      update(true)
    } else if (key === 'again') {
      revoke()
      const next = (game.blossom+1)%3
      game = newCloth(game.round+1)
      game.blossom = next
      impression = null
      grains.length = 0
      action('gift').disabled = action('save').disabled = false
      update(true)
      board.focus({preventScroll:true})
    } else if (key === 'save' || key === 'gift') {
      useCloth(key)
    } else if (key === 'hint') {
      guide(game)
      action('hint').querySelector('small').hidden = true
      status.textContent = instruction()
      queue()
    } else if (key === 'left' || key === 'right' || key === 'flower') {
      rotate(key==='left' ? -1 : 1)
    }
  })

  const steps = { ArrowUp:[0,-34], ArrowDown:[0,34], ArrowLeft:[-34,0], ArrowRight:[34,0] }
  listen(scene,'keydown',e => {
    if (e.isComposing || e.metaKey || e.altKey || e.ctrlKey) return
    if (e.key === 'Escape') {
      e.preventDefault()
      if (drag) cancelDrag()
      else exit()
      return
    }
    if (!game.piece || drag) return
    if (Object.hasOwn(steps,e.key)) {
      e.preventDefault()
      board.focus({preventScroll:true})
      const [x,y] = steps[e.key]
      move(game,game.piece.x+x,game.piece.y+y)
      const goal = nearest(game)
      if (distance(goal,game.piece)<=goal.tolerance) status.textContent = '已进入花影。按回车落印，方向不对可继续转。'
      else status.textContent = instruction()
      queue()
    } else if ((e.target === board || e.target === scene) && (e.key===' ' || e.key==='Enter')) {
      e.preventDefault()
      if (e.repeat) return
      if (e.key===' ') rotate(e.shiftKey ? -1 : 1)
      else release()
    }
  })
  listen(document,'visibilitychange',() => {
    if (document.hidden) {
      cancelDrag()
      cancelAnimationFrame(frame)
      frame = 0
      grains.length = 0
      offset = 0
      impression = null
      sound.silence()
    } else queue()
  })
  update(true)
  scene.focus({preventScroll:true})
  return () => {
    events.abort()
    cancelDrag()
    cancelAnimationFrame(frame)
    sound.close()
    revoke()
    shop.dispose()
    scene.remove()
  }
}
