import {albumKey, bestShot, expose, inReach, nextSpot, parseAlbum, routes, scoreSheet, separation, serializeAlbum, spots} from './birdwatch.mjs'
import {birdPortrait, worldBird} from './bird-art.mjs'
import {picture, postcard, contactSheet} from './bird-print.mjs'
import {startFinder} from './bird-finder.mjs'

const $=id=>document.getElementById(id)
const school=campus=>campus==='south' ? '前卫南区' : '前卫北区'
const label=spot=>spot.place+' · '+spot.bird
const stars=n=>'★'.repeat(n)+'☆'.repeat(3-n)

function node(tag,text,cls) {
  const el=document.createElement(tag)
  if(cls) el.className=cls
  if(text) el.textContent=text
  return el
}

function button(text,id,run,cls) {
  const el=node('button',text,cls)
  el.type='button'
  el.id=id
  el.addEventListener('click',run)
  return el
}

function localBook() {
  try { return parseAlbum(localStorage.getItem(albumKey)) }
  catch { return {shots:{},readOnly:true} }
}

export function createBirdCamera(engine,{score,showNotice,chooseCampus,reduceMotion,releaseStick,stopNavigation,dismissNotice}) {
  const dialog=$('birdCamera')
  const body=$('birdPanel')
  const tools=$('birdTools')
  const message=$('birdMessage')
  const action=$('photoAction')
  const album=$('photoBook')
  const watcher=$('watchBird')
  const sprite=watcher.querySelector('canvas')
  let previousTick=-1
  const book=localBook()
  let campus=null,spot=null,focus=null,previous='',inside=false,cleanup=null,revision=0
  const downloads=new Set()

  function readOtherTabs() {
    if(book.readOnly)return
    const device=localBook()
    if(device.readOnly)book.readOnly=true
    for(const target of spots) {
      if(device.shots[target.id])bestShot(book,target,device.shots[target.id])
    }
  }

  function refresh(p) {
    if(!campus) return
    if(focus && !inReach(focus,campus,p)) {
      dialog.close()
      clear()
      showNotice('位置已变化，回到取景点再拍。')
    }
    if(inside===!!p.interior && inside) return
    inside=!!p.interior
    action.hidden=inside
    $('touchInteract').hidden=!inside
    const route=routes[campus]
    const count=route.filter(s=>book.shots[s.id]).length
    const nav=engine.getNavigationState()
    const guided=route.find(s=>nav.target?.name===label(s))
    const nearby=route.find(s=>inReach(s,campus,p))
    const aim=guided || (nearby && !book.shots[nearby.id] ? nearby : nextSpot(book,campus)) || nearby || route[0]
    const reach=inReach(aim,campus,p)
    const walking=!reach && guided && nav.status!=='idle'
    const m=Math.ceil(separation(aim,p))
    const key=[aim.id,reach,walking,count,inside,reach ? 0 : m].join(':')
    if(previous===key) return
    previous=key
    if(spot!==aim) {
      spot=aim
      previousTick=-1
      watcher.setAttribute('aria-label','举起相机拍'+spot.bird)
      $('photoPortrait').replaceChildren(birdPortrait(spot))
    }
    const heading=reach ? '拍'+spot.bird : walking ? '停下' : guided ? '继续走' : '去拍'+spot.bird
    $('photoName').textContent=heading
    $('photoPlace').textContent=reach ? spot.place : '相距 '+m+' 米'
    action.title=heading+' · '+label(spot)
    watcher.hidden=!reach
    action.classList.toggle('ready',reach)
    action.disabled=false
    $('photoCount').textContent=count+'/3'
    album.setAttribute('aria-label','观鸟相册，'+school(campus)+'已拍'+count+'种，共3种')
  }
  function load(value) {
    if(dialog.open) dialog.close()
    clear()
    campus=value
    previous=''
    inside=false
    refresh(engine.getPosition())
  }
  function clear() {
    revision++
    focus=null
    cleanup?.()
    cleanup=null
    body.replaceChildren()
    tools.replaceChildren()
    message.textContent=''
  }
  function page(mode,title) {
    clear()
    releaseStick()
    dismissNotice()
    dialog.dataset.page=mode
    $('birdTitle').textContent=title
    $('birdStorage').textContent=book.readOnly ? '相册暂存此页，退出前请保存照片。' : ''
    if(!dialog.open) dialog.showModal()
    dialog.scrollTop=0
  }
  function leave() {
    clear()
    if(dialog.open) dialog.close()
    refresh(engine.getPosition())
  }
  function enter(target,shot) {
    if(target.campus!==campus) {
      leave()
      chooseCampus()
      return
    }
    const p=engine.getPosition()
    if(p.interior) {
      message.textContent='请先走到出口，回到校园再拍照。'
      return
    }
    if(inReach(target,campus,p)) {
      if(engine.getMarker()?.name===label(target)) engine.cancelNavigation({clearMarker:true})
      finder(target,shot)
      return
    }
    leave()
    const [x,y]=target.point
    dismissNotice()
    engine.setTarget({x,y,name:label(target)})
    refresh(p)
  }
  function finder(target,shot) {
    page('finder',label(target))
    focus=target
    body.append($('birdForm').content.cloneNode(true))
    const settings={
      light:shot?.light ?? (target.id==='cloud' ? 1 : target.id==='dusk' ? 2 : 0),
      lens:shot?.lens ?? 0,
      still:reduceMotion(),
      onReady:()=>score.chime(target.notes.slice(0,2)),
    }
    cleanup=startFinder(body,target,settings,(result,grade)=>{
      if(!inReach(target,campus,engine.getPosition())) {
        leave()
        showNotice('走近'+target.place+'再拍。')
        return
      }
      readOtherTabs()
      const selected=bestShot(book,target,result)
      if(selected && !book.readOnly) {
        try { localStorage.setItem(albumKey,serializeAlbum(book)) }
        catch { book.readOnly=true }
      }
      score.chime(target.notes.slice(0,grade.stars+1))
      previous=''
      refresh(engine.getPosition())
      detail(target,result,selected ? 'new' : 'lower')
    })
  }

  function save(trigger,name,canvas) {
    const version=revision
    trigger.disabled=true
    const failed=()=>{
      if(revision!==version || !dialog.open) return
      trigger.disabled=false
      message.textContent='图片生成失败，请再试一次。'
    }
    try {
      canvas.toBlob(blob=>{
        if(!blob) return failed()
        if(revision!==version || !dialog.open) return
        const url=URL.createObjectURL(blob)
        downloads.add(url)
        const a=node('a')
        a.href=url
        a.download=name+'.png'
        dialog.append(a)
        a.click()
        a.remove()
        trigger.disabled=false
        message.textContent='已生成 PNG，可在浏览器下载中查看。'
        setTimeout(()=>{
          if(downloads.delete(url)) URL.revokeObjectURL(url)
        },45000)
      },'image/png')
    } catch { failed() }
  }
  function detail(target,shot,mode='best') {
    const grade=expose(target,shot)
    const saved=mode==='best'
    page('detail',saved ? '最佳照片' : '拍到了！')
    const card=postcard(target,shot)
    card.setAttribute('aria-label',target.title+'，'+label(target)+'，'+grade.stars+'星')
    card.className='photo-print'
    body.append(card)
    const text=mode==='lower' ? '上一次星更多，相册保留原照。' :
      grade.stars<3 ? '想得三星？'+grade.hint+'。' : '三星 · '+target.title
    body.append(node('p',text,'photo-grade'))
    const here=engine.getPosition()
    const next=!saved && !here.interior && nextSpot(book,campus)
    const other=campus!==target.campus
    const close=button('继续逛','birdWalk',leave)
    const primary=next ? button('下一站 · '+next.bird,'birdNext',()=>enter(next)) :
      saved ? button('回到相册','birdAlbum',gallery) : button('三站集齐 · 看相册','birdAlbum',gallery)
    primary.classList.add('photo-primary')
    const retry=button(other ? '切换校区' : inReach(target,campus,here) ? '重拍' : '去重拍',
      'birdRetry',()=>enter(target,shot))
    if(here.interior && !other) retry.disabled=true
    const download=button('保存照片','birdDownload',e=>save(e.currentTarget,target.title,card))
    tools.append(primary,retry,download,next ? button('相册','birdAlbum',gallery) : close)
    primary.focus({preventScroll:true})
  }
  function gallery() {
    readOtherTabs()
    page('album','观鸟相册')
    const schools=[campus,campus==='south' ? 'north' : 'south']
    for(const which of schools) {
      const route=routes[which]
      const saved=route.filter(target=>book.shots[target.id])
      const heading=node('div',null,'photo-school')
      const rows=node('div',null,'photo-list')
      const labelText=school(which)+'  '+saved.length+'/3'
      const total=scoreSheet(which,book.shots)
      heading.append(node('h3',labelText+(saved.length===3 ? ' · '+total+'★' : '')))
      if(saved.length===3) heading.append(button('保存三联照','sheet-'+which,e=>{
        save(e.currentTarget,school(which)+' · 飞羽三记',contactSheet(which,book.shots))
      }))
      else if(which!==campus) heading.append(button('切换校区','photoSwitch',()=>{
        leave()
        chooseCampus()
      }))
      for(const target of route) {
        const shot=book.shots[target.id]
        const open=button(null,'photo-'+target.id,()=>shot ? detail(target,shot) : enter(target),'photo-slot')
        const title=shot ? stars(expose(target,shot).stars) : which!==campus ? '待发现' : '去拍'
        open.classList.toggle('captured',!!shot)
        const image=node('span',null,'photo-image')
        image.append(shot ? picture(target,shot) : birdPortrait(target))
        open.append(image,node('strong',target.bird),node('span',target.place),node('span',title,'photo-rank'))
        rows.append(open)
      }
      body.append(heading,rows)
    }
    if(!book.readOnly) message.textContent=nextSpot(book,campus) ?
      '本机保存最高星，拍齐三种鸟可保存三联照。' : '本机相册，每种鸟保留最高星的新照片。'
    const done=button('继续逛','birdWalk',leave,'photo-primary')
    tools.append(done)
    done.focus({preventScroll:true})
  }
  watcher.addEventListener('click',()=>enter(spot,book.shots[spot.id]))
  action.addEventListener('click',()=>{
    const nav=engine.getNavigationState()
    const p=engine.getPosition()
    if(nav.target?.name===label(spot) && nav.status!=='idle' && !inReach(spot,campus,p)) {
      stopNavigation()
      refresh(p)
    } else enter(spot,book.shots[spot.id])
  })
  album.addEventListener('click',gallery)
  $('birdClose').addEventListener('click',leave)
  dialog.addEventListener('close',()=>{ if(!dialog.open) clear() })
  return {
    load,refresh,
    watchpoint:()=>watcher.hidden ? null : spot.point,
    drawBird([x,y],time) {
      const tick=Math.floor(time/80)*5%360
      watcher.style.transform='translate('+Math.round(x+34)+'px,'+Math.round(y-46)+'px)'
      if(previousTick!==tick) {
        previousTick=tick
        worldBird(sprite,spot,tick)
      }
    },
    isOpen:()=>dialog.open,
    destroy:()=>{
      clear()
      for(const url of downloads) URL.revokeObjectURL(url)
      downloads.clear()
    },
  }
}
