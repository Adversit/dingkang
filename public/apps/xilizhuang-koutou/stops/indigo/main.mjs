import {
  newCloth, guide, nearest, turn, move, distance, score, hitTarget, pitch, stepsToFit,
  grip, follow, cancel, release,
} from './rules.mjs'
import { dyes, motif, printShop } from './art.mjs'
import { icon, markup } from './view.mjs'
import { scatter, settleGrains, soundBox } from './effects.mjs'
import { inside, draftBorder, appliedBorder, sample, addStroke, maxStrokes, motifNames } from './loom.mjs'
import { paintWallpaper } from './wallpaper.mjs'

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
    const back = find('.ind-error button')
    listen(back,'click',exit)
    back.focus({preventScroll:true})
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
  const counts = [...scene.querySelectorAll('[data-repeats]')]
  const wall = find('.ind-wall')
  const wallCanvas = wall.querySelector('canvas')
  const wallMessage = wall.querySelector('p')
  const grains = []
  let game = newCloth()
  let dye = dyes[0]
  let drag = null
  let editor = null
  let frame = 0
  let last = 0
  let offset = 0
  let impression = null
  let link
  let revokeTimer
  let version = 0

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
    shop.draw(game,grains,(game.piece?.turn ?? 0)*quarter+offset,drag?.moved,impression,editor,dye)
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
    if (!p) return '一划落印 '+game.sweeps+' 次，失手 '+game.misses+' 次，提示 '+game.hints+' 次。'
    const slot = nearest(game)
    const name = names[p.kind]
    const head = p.kind === 'fish' ? '鱼嘴' : '燕喙'
    if (result === 'miss') return '落印偏了，扣 20 分。点浅蓝'+name+'影再试。'
    if (distance(p,slot) < 1) {
      const n = stepsToFit(p,slot)
      if (!n) return '已对准，按回车落印。'
      const direction = n<0 ? '左转' : '右转'
      return '向'+side[slot.turn]+'划落印，或点「'+direction+'」'+'一两三四'[Math.abs(n)-1]+'次。'
    }
    if (game.guiding) {
      const where = slot.id ? side[slot.x===500 ? (slot.y>500 ? 1 : 3) : (slot.x>500 ? 0 : 2)]+'侧' : '正中'
      return '点'+where+'的浅蓝花影'+(slot.id ? '，让'+head+'朝'+side[slot.turn]+'。' : '，或把团花拖到花影中央。')
    }
    if (p.kind === 'flower') return '把金色团花拖到正中，或点浅蓝花影。'
    return '从浅蓝'+(p.kind === 'fish' ? '鱼影' : '燕影')+'顺金箭头划，或点花影再转。'
  }

  function suggest() {
    const slot = nearest(game)
    const n = slot && distance(game.piece,slot) < 1 ? stepsToFit(game.piece,slot) : 0
    action('left').classList.toggle('ind-main',n<0)
    action('right').classList.toggle('ind-main',n>0)
  }

  function update({refresh = false, reprint = true} = {}) {
    resetOutput()
    const p = game.piece
    const first = p?.kind === 'flower'
    const done = !p
    const placed = game.placed.size
    space.toggleAttribute('data-done',done)
    space.toggleAttribute('data-editor',!!editor)
    board.dataset.step = String(placed + (done ? 0 : 1))
    board.dataset.kind = p?.kind ?? 'done'
    board.tabIndex = done && !editor ? -1 : 0
    const keys = editor ? '方向键移笔　空格起落笔　回车点花' :
      first ? '方向键移动　空格换花　回车落印' : '方向键移动　空格旋转　回车落印'
    board.setAttribute('aria-label',editor ? '镜像花边，'+keys : done ? '完成的蓝印花布' : '蓝染花布，'+keys)
    find('h2').textContent = editor ? '画花边' :
      done ? ['莲华双鲤','菊影双鲤','海棠双鲤'][game.blossom] : names[p.kind]
    find('.ind-count').textContent = done ? score(game)+' 分' : (placed+1)+' / 5'
    action('flower').hidden = !first
    action('left').hidden = action('right').hidden = first || done
    action('hint').hidden = done
    action('save').hidden = action('again').hidden = !done || !!editor
    action('gift').hidden = !done || !!editor || !canGift
    find('.ind-tools').hidden = !done || !!editor
    for (const key of ['undo','cancel','apply','preset']) action(key).hidden = !editor
    find('.ind-swatches').hidden = !!editor
    find('.ind-counts').hidden = !editor
    find('.ind-keys').hidden = done && !editor
    find('.ind-keys').textContent = keys
    find('.ind-strip').hidden = done
    if (editor) return refreshDraft()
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
    suggest()
    action('hint').querySelector('small').hidden = game.guiding
    if (reprint) shop.prepare(game,dye,refresh)
    queue()
  }

  function refreshDraft() {
    const {lines,repeats,preset} = editor.draft
    find('.ind-count').textContent = lines.length+' / '+maxStrokes+' 笔'
    action('undo').disabled = !lines.length
    const empty = !lines.length && !preset
    action('apply').disabled = empty && !game.border
    action('apply').querySelector('span').textContent = empty && game.border ? '去花边' : '用花边'
    action('preset').querySelector('span').textContent = motifNames[preset]
    action('preset').setAttribute('aria-label','换底纹，当前'+motifNames[preset])
    for (const button of counts) button.setAttribute('aria-pressed',String(Number(button.dataset.repeats)===repeats))
    if (lines.length===maxStrokes) status.textContent = '已画满 '+maxStrokes+' 笔。撤一笔可继续画。'
    else if (empty && game.border) status.textContent = '点「去花边」恢复素边，或重新画。'
    else if (empty) status.textContent = '在虚线内画一笔，左右成双。点「空白」可换底纹。'
    else status.textContent = '点一下添花，划一笔成线。'
    queue()
  }

  function beginMark(at,id) {
    if (editor.mark || editor.draft.lines.length===maxStrokes) return
    if (!inside(at)) {
      status.textContent = '从中间的虚线框里开始画。'
      return
    }
    const points = []
    sample(points,at)
    editor.mark = {id,points}
    if (id != null) {
      editor.cursor = null
      board.setPointerCapture(id)
    }
    queue()
  }

  function endMark() {
    if (addStroke(editor.draft,editor.mark.points)) {
      const n = editor.draft.lines.length
      sound.play([[392,440,494,587,659,784][(n-1)%6]])
    }
    editor.mark = null
    refreshDraft()
  }

  function leaveEditor(apply) {
    if (apply) {
      game.border = appliedBorder(editor.draft)
      sound.play([392,523,659,784])
    }
    editor = null
    update({reprint:apply})
    if (apply) status.textContent = game.border ? '花边已印好，可预览壁纸或保存图片。' : '已恢复原花布。'
    action('edit').focus({preventScroll:true})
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
      suggest()
      queue()
    }
  }

  function rotate(step) {
    if (!game.piece) return
    if (game.piece.kind === 'flower') {
      game.blossom = (game.blossom+1)%3
      sound.play([392])
      update({refresh:true})
      return
    }
    const previous = game.piece
    offset = (offset - step*quarter*pitch(game.piece.kind)) % (quarter*4)
    const result = turn(game,step)
    respond(result,previous)
  }

  function stamp(gesture) {
    const previous = game.piece
    respond(release(game,gesture),previous)
  }

  function point(e) {
    const bounds = board.getBoundingClientRect()
    return {x:(e.clientX-bounds.x)*1000/bounds.width, y:(e.clientY-bounds.y)*1000/bounds.height}
  }
  function cancelDrag() {
    if (editor?.mark) {
      const {id} = editor.mark
      editor.mark = null
      if (id != null && board.hasPointerCapture(id)) board.releasePointerCapture(id)
      refreshDraft()
      return
    }
    if (!drag) return
    cancel(game,drag)
    offset = 0
    status.textContent = drag.message
    const id = drag.id
    drag = null
    if (board.hasPointerCapture(id)) board.releasePointerCapture(id)
    queue()
  }
  // This canvas handles gestures with pointer events. Consume the native touch here
  // so a fast final swipe cannot suppress the next tap on the toolbar.
  board.addEventListener('touchstart',e=>e.preventDefault(),{passive:false,signal:events.signal})
  listen(board,'pointerdown',e => {
    if (drag || e.button !== 0 || !e.isPrimary) return
    if (editor) return beginMark(point(e),e.pointerId)
    if (!game.piece) return
    board.focus({preventScroll:true})
    drag = {...grip(game,point(e)), id:e.pointerId, message:status.textContent}
    board.setPointerCapture(e.pointerId)
  })
  function track(e) {
    const at = point(e)
    const angle = game.piece.turn
    follow(game,drag,at)
    if (!drag.moved) return
    const change = angle !== game.piece.turn
    if (change) {
      const delta = offset+(angle-game.piece.turn)*quarter
      offset = Math.atan2(Math.sin(delta),Math.cos(delta))
    }
    const slot = nearest(game)
    const close = distance(game.piece,slot) <= slot.tolerance
    if (drag.close !== close || change) {
      drag.close = close
      const matched = !stepsToFit(game.piece,slot)
      status.textContent = close ? (matched ? '已对准，松手落印。' : '继续向'+side[slot.turn]+'划，或松手后旋转。') : instruction()
      if (close) sound.play(matched ? [659] : [330])
    }
    if (!reduced()) scatter(grains, at, 4, dye.dark, true)
    queue()
  }
  listen(board,'pointermove',e => {
    if (e.pointerId === editor?.mark?.id) {
      sample(editor.mark.points,point(e))
      queue()
    }
    if (e.pointerId === drag?.id) track(e)
  })
  listen(board,'pointerup',e => {
    if (e.pointerId === editor?.mark?.id) {
      sample(editor.mark.points,point(e))
      return endMark()
    }
    if (e.pointerId !== drag?.id) return
    track(e)
    const gesture = drag
    drag = null
    if (!gesture.moved) {
      const at = point(e)
      const aim = hitTarget(game,at)
      if (aim ? distance(game.piece,aim)<1 : distance(at,game.piece)<130) {
        rotate(aim ? Math.sign(stepsToFit(game.piece,aim)) || 1 : 1)
        return
      }
      move(game,aim?.x ?? at.x,aim?.y ?? at.y)
    }
    stamp(gesture)
  })
  listen(window,'blur',() => {
    cancelDrag()
    sound.silence()
  })
  for (const type of ['lostpointercapture','pointercancel']) listen(board,type,e => {
    if (drag?.id === e.pointerId || editor?.mark?.id === e.pointerId) cancelDrag()
  })

  function revoke() {
    clearTimeout(revokeTimer)
    if (link) URL.revokeObjectURL(link)
    link = null
  }
  function resetOutput() {
    version++
    action('download').disabled = action('gift').disabled = action('save').disabled = false
  }
  function previewWall() {
    if (!paintWallpaper(wallCanvas,shop.cloth,dye)) {
      status.textContent = '暂时无法绘制壁纸，可以先保存花布。'
      return
    }
    resetOutput()
    wallMessage.textContent = '手机壁纸 · 1440 × 2560'
    wall.showModal()
  }
  listen(wall,'close',() => {
    if (!wall.open) {
      resetOutput()
      wallCanvas.width = 0
    }
  })
  function useCloth(key) {
    if (game.piece || action(key).disabled || (key==='gift' && !canGift)) return
    const portrait = key === 'download'
    const surface = portrait ? wallCanvas : shop.cloth
    const text = portrait ? wallMessage : status
    const name = '蓝印对花-'+find('h2').textContent+'-'+dye.name+(portrait ? '-壁纸' : '')+'.png'
    const pending = version
    action('download').disabled = action('gift').disabled = action('save').disabled = true
    surface.toBlob(blob => {
      if (events.signal.aborted || pending !== version || wall.open !== portrait) return
      resetOutput()
      if (!blob) {
        text.textContent = '未能生成图片，请重试。'
        return
      }
      if (key==='gift') {
        if (blob.size>8*1024*1024) {
          status.textContent = '图片超过 8 MB，请先保存到本机。'
          return
        }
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
      text.textContent = portrait ? '已生成 1440 × 2560 的壁纸。' : '已生成 1600 × 1600 的花布图片。'
    },'image/png')
  }

  listen(scene,'click',e => {
    const button = e.target.closest('button')
    if (!button) return
    const key = button.dataset.action
    if (key === 'exit') return exit()
    if (key === 'sound') return sound.toggle()
    if (key === 'wall') return previewWall()
    if (key === 'close') return wall.close()
    if (key === 'download') return useCloth(key)
    if (editor?.mark && key === 'apply') endMark()
    cancelDrag()
    if (editor) {
      if (key === 'cancel' || key === 'apply') return leaveEditor(key==='apply')
      const draft = editor.draft
      if (key === 'undo') draft.lines.pop()
      if (key === 'preset') draft.preset = (draft.preset+1)%motifNames.length
      if (button.hasAttribute('data-repeats')) draft.repeats = Number(button.dataset.repeats)
      refreshDraft()
      sound.play([494])
    } else if (key === 'edit') {
      editor = { draft:draftBorder(game.border), cursor:null, mark:null }
      impression = null
      grains.length = 0
      update()
      board.focus({preventScroll:true})
    } else if (button.hasAttribute('data-dye')) {
      dye = dyes[Number(button.dataset.dye)]
      sound.play([349,523])
      update({refresh:true})
    } else if (key === 'again') {
      revoke()
      const next = (game.blossom+1)%3
      game = newCloth(game.round+1)
      game.blossom = next
      impression = null
      grains.length = 0
      update({refresh:true})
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
  function drawKeys(e) {
    if (editor.mark?.id != null || e.target !== board) return
    if (e.key === 'Backspace') {
      e.preventDefault()
      if (editor.mark) cancelDrag()
      else action('undo').click()
      return
    }
    if (!Object.hasOwn(steps,e.key) && e.key!==' ' && e.key!=='Enter') return
    e.preventDefault()
    editor.cursor ??= {x:500,y:500}
    const cursor = editor.cursor
    if (Object.hasOwn(steps,e.key)) {
      const [x,y] = steps[e.key]
      cursor.x = Math.max(220,Math.min(780,cursor.x+x))
      cursor.y = Math.max(220,Math.min(780,cursor.y+y))
      if (editor.mark) sample(editor.mark.points,cursor)
      queue()
    } else if (!e.repeat) {
      if (editor.mark) endMark()
      else {
        beginMark(cursor,null)
        if (e.key==='Enter' && editor.mark) endMark()
      }
    }
  }
  listen(scene,'keydown',e => {
    if (e.isComposing || e.metaKey || e.altKey || e.ctrlKey || wall.open) return
    if (e.key === 'Escape') {
      e.preventDefault()
      if (drag || editor?.mark) cancelDrag()
      else if (editor) leaveEditor(false)
      else exit()
      return
    }
    if (editor) return drawKeys(e)
    if (!game.piece || drag) return
    if (Object.hasOwn(steps,e.key)) {
      e.preventDefault()
      board.focus({preventScroll:true})
      const [x,y] = steps[e.key]
      move(game,game.piece.x+x,game.piece.y+y)
      suggest()
      const goal = nearest(game)
      if (distance(goal,game.piece)<=goal.tolerance) status.textContent = '已进入花影。按回车落印，方向不对可继续转。'
      else status.textContent = instruction()
      queue()
    } else if ((e.target === board || e.target === scene) && (e.key===' ' || e.key==='Enter')) {
      e.preventDefault()
      if (e.repeat) return
      if (e.key===' ') rotate(e.shiftKey ? -1 : 1)
      else stamp()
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
  update({refresh:true})
  scene.focus({preventScroll:true})
  return () => {
    events.abort()
    cancelDrag()
    cancelAnimationFrame(frame)
    sound.close()
    if (wall.open) wall.close()
    wallCanvas.width = 0
    revoke()
    shop.dispose()
    scene.remove()
  }
}
