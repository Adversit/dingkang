import {compose, expose, routes, lights, scoreSheet} from './birdwatch.mjs'
import {makeScene} from './bird-art.mjs'

const paper='#fff4dc'
const green='#1d443e'
const stamp='#b7482c'
const fonts='"PingFang SC","Microsoft Yahei",sans-serif'
const serif='"Songti SC","STSong","SimSun",serif'

function canvasOf(width,height) {
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  return canvas
}

// The pixel art canvas is 1/2 the size of the logical viewfinder.
// Only the artwork is sampled here. The main game canvas is never a source.
function paint(c,spot,shot,x,y,width) {
  const source=makeScene(spot,shot.light)(shot.tick)
  const box=compose(shot)
  c.imageSmoothingEnabled=false
  c.drawImage(source,box.x/2,box.y/2,box.width/2,box.height/2,x,y,width,width*.75)
}

export function picture(spot,shot,width=360) {
  const canvas=canvasOf(width,width*.75)
  paint(canvas.getContext('2d'),spot,shot,0,0,width)
  return canvas
}

function paperStock(c,width,height) {
  c.fillStyle=paper
  c.fillRect(0,0,width,height)
  c.fillStyle='#eadfc8'
  for(let y=0;y<height;y+=24) {
    for(let x=0;x<width;x+=24) {
      c.fillRect(x+(3*y%17),y+(5*x%13),2,2)
    }
  }
  c.strokeStyle=green
  c.lineWidth=5
  c.strokeRect(30,30,width-60,height-60)
  c.lineWidth=2
  c.strokeRect(42,42,width-84,height-84)
  for(const x of [36,width-36]) {
    for(const y of [36,height-36]) {
      c.fillStyle=green
      c.fillRect(x-11,y-11,22,22)
      c.fillStyle=paper
      c.fillRect(x-6,y-6,12,12)
    }
  }
}

function stars(c,n,x,y,d) {
  for(let j=0;j<3;j++) {
    c.fillStyle=j<n ? stamp : '#cabfa9'
    c.beginPath()
    for(let i=0;i<10;i++) {
      const a=i*Math.PI/5
      const r=i%2 ? d*.49 : d
      c.lineTo(x+j*d*2.5+r*Math.sin(a),y-r*Math.cos(a))
    }
    c.closePath()
    c.fill()
  }
}

function seal(c,spot,x,y) {
  c.save()
  c.translate(x,y)
  c.rotate(-.075)
  c.strokeStyle=c.fillStyle=stamp
  c.lineWidth=6
  c.strokeRect(-81,-81,162,162)
  c.lineWidth=2
  c.strokeRect(-72,-72,144,144)
  c.font='bold 58px '+serif
  c.textAlign='center'
  c.textBaseline='middle'
  c.fillText('吉大',0,-30)
  c.fillText(spot.campus==='south' ? '南区' : '北区',0,32)
  c.restore()
}

function insetPhoto(c,spot,shot,x,y,w) {
  c.fillStyle=green
  c.fillRect(x-5,y-5,w+10,w*.75+10)
  paint(c,spot,shot,x,y,w)
}

export function postcard(spot,shot) {
  const canvas=canvasOf(1600,1440)
  const c=canvas.getContext('2d')
  paperStock(c,1600,1440)
  insetPhoto(c,spot,shot,80,80,1440)
  c.fillStyle=green
  c.font='bold 84px '+serif
  c.fillText(spot.title,78,1285)
  c.font='bold 54px '+fonts
  c.fillText(spot.bird+'  ·  '+spot.place+'  ·  '+lights[shot.light],86,1365)
  stars(c,expose(spot,shot).stars,1115,1276,27)
  seal(c,spot,1423,1280)
  return canvas
}

// Three user-selected exposures make one vertical strip after a walk.
export function contactSheet(campus,shots) {
  const canvas=canvasOf(1280,3280)
  const c=canvas.getContext('2d')
  paperStock(c,1280,3280)
  c.fillStyle=green
  c.font='bold 78px '+serif
  c.fillText(campus==='south' ? '吉大南区 · 飞羽三记' : '吉大北区 · 飞羽三记',72,153)
  c.fillStyle=stamp
  c.font='bold 54px '+fonts
  const total=scoreSheet(campus,shots)
  c.fillText(total===9 ? '满星' : total+' / 9',1048,150)
  c.fillStyle=green
  for(const [i,spot] of routes[campus].entries()) {
    const top=207+i*1008
    const shot=shots[spot.id]
    insetPhoto(c,spot,shot,72,top,1136)
    c.font='bold 51px '+fonts
    c.fillText(spot.place+'  ·  '+spot.bird+'  ·  '+lights[shot.light],72,top+942)
    stars(c,expose(spot,shot).stars,1043,top+919,26)
  }
  return canvas
}
