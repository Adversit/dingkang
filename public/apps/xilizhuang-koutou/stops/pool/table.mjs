import { X, Y, R, pockets, guide, bankMark } from './physics.mjs'
import { surface, walnut, cloth, ballPaint, shade } from './materials.mjs'

export function makeTable(T, canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 100)
  const table = new T.Group()
  scene.add(table)
  scene.add(new T.HemisphereLight(0xfff9e4, 0x90bfd1, 1.36))
  for (const [x, y, z, color, intensity] of [[-6, 5, 10, 0xffefd9, 1.85], [5, 2, 7, 0xcfeeff, 1.04]]) {
    const lamp = new T.DirectionalLight(color, intensity)
    lamp.position.set(x, y, z)
    scene.add(lamp)
  }

  function mesh(parent, geometry, material, x, y, z) {
    const object = new T.Mesh(geometry, material)
    object.position.set(x, y, z)
    parent.add(object)
    return object
  }
  const paint = (color, shininess = 14, map = null, specular = 0x222222) =>
    new T.MeshPhongMaterial({ color, shininess, map, specular })
  const plane = (w, h, mat, x, y, z) => mesh(table, new T.PlaneGeometry(w, h), mat, x, y, z)
  const brass = paint(0xbf8745, 30, null, 0x815a26)
  const ebony = paint(0x211710)
  const dark = paint(0x451d10)
  const cushion = paint(0x11638c, 12)
  const walnutTop = paint(0xffffff, 58, surface(T, 1024, 128, walnut))
  const shadow = new T.MeshBasicMaterial({ map: surface(T, 128, 128, shade), transparent: true, depthWrite: false })
  const disc = (x, y, z, r, mat) => mesh(table, new T.CircleGeometry(r, 48), mat, x, y, z)
  const ring = (x, y, z, r, thickness, mat) => mesh(table, new T.TorusGeometry(r, thickness, 10, 48), mat, x, y, z)

  // Rounded solid apron and brass stringing.
  function slab(w, h, radius, z, depth, material) {
    const path = new T.Shape()
    path.moveTo(-w + radius, -h)
    path.lineTo(w - radius, -h)
    path.quadraticCurveTo(w, -h, w, -h + radius)
    path.lineTo(w, h - radius)
    path.quadraticCurveTo(w, h, w - radius, h)
    path.lineTo(-w + radius, h)
    path.quadraticCurveTo(-w, h, -w, h - radius)
    path.lineTo(-w, -h + radius)
    path.quadraticCurveTo(-w, -h, -w + radius, -h)
    mesh(table, new T.ExtrudeGeometry(path, { depth, bevelSegments: 3, bevelSize: .035, bevelThickness: .035 }), material, 0, 0, z)
  }
  plane(32, 18, shadow, .1, -.22, -1.4)
  slab(11.22, 6.22, 1.05, -1.06, .85, ebony)
  slab(11.27, 6.27, 1.05, -.82, .035, brass)
  slab(11.34, 6.34, 1.05, -.65, .54, dark)
  plane(20.05, 10.05, new T.MeshBasicMaterial({ map: surface(T, 2048, 1024, cloth) }), 0, 0, 0)
  // Each local rail points along +x with the playing surface below it.
  for (const [x, y, a] of [[-5,5,0],[5,5,0],[5,-5,Math.PI],[-5,-5,Math.PI],[-10,0,Math.PI/2],[10,0,-Math.PI/2]]) {
    const rail = new T.Group()
    table.add(rail)
    rail.position.set(x, y, 0)
    rail.rotation.z = a
    const lip = new T.Shape()
    lip.moveTo(-4.31, 0)
    lip.lineTo(4.31, 0)
    lip.lineTo(4.62, .47)
    lip.lineTo(-4.62, .47)
    mesh(rail, new T.ExtrudeGeometry(lip, {depth: .35, bevelSize: .055, bevelThickness: .05, bevelSegments: 5}), cushion, 0, .04, -.05)
    mesh(rail, new T.BoxGeometry(9.14, .84, .48), dark, 0, .91, .12)
    mesh(rail, new T.PlaneGeometry(9.14, .84), walnutTop, 0, .91, .365)
    mesh(rail, new T.BoxGeometry(9.15, .06, .1), brass, 0, 1.315, .295)
  }
  const well = new T.MeshBasicMaterial({map:surface(T,256,256,(c,w,h) => {
    const g = c.createRadialGradient(128,111,42,128,128,129)
    g.addColorStop(0,'#040305')
    g.addColorStop(.65,'#170d0b')
    g.addColorStop(.85,'#321f16')
    g.addColorStop(1,'#090404')
    c.fillStyle = g
    c.fillRect(0,0,w,h)
    c.strokeStyle = '#937059'
    c.lineWidth = 2
    c.setLineDash([7,6])
    c.beginPath()
    c.arc(128,128,119,0,Math.PI*2)
    c.stroke()
  })})
  for (const {x,y} of pockets) {
    const px = x * 1.018, py = y * 1.048
    const cap = mesh(table, new T.CylinderGeometry(1, 1, .25, 48), ebony, px, py, .24)
    cap.rotation.x = Math.PI/2
    disc(px, py, .367, .997, brass)
    disc(px, py, .369, .945, ebony)
    ring(px, py, .38, .9, .018, brass)
    ring(px, py, .365, .742, .05, dark)
    disc(px, py, .384, .71, well)
    for (const dir of [-1,1]) disc(px + dir * .54, py + Math.sign(y) * .62, .386, .043, brass)
  }

  const balls = ['#fff9e7','#ffb312','#ec2921','#5924ab','#049358','#ff611b','#15299e','#881944'].map((color, i) => {
    const body = mesh(table, new T.SphereGeometry(R, 48, 32), paint(0xffffff, 145, surface(T, 1024, 512, ballPaint(i, color)), 0x999999), 0, 0, R)
    const contact = plane(1.38, 1.27, shadow, 0, 0, .01)
    return { body, contact }
  })

  const stick = new T.Group()
  table.add(stick)
  for (const [from,to,r1,r2,color] of [
    [0,.085,.057,.057,0x35658e],[.085,.28,.06,.062,0xfffdeb],[.28,3.4,.062,.095,0xedbc76],
    [3.4,3.5,.096,.1,0x311810],[3.5,3.65,.1,.1,0xfdeec6],[3.65,5.4,.1,.12,0x582310],
    [5.4,5.48,.12,.12,0xc19246],[5.48,8,.12,.145,0x1b1311]
  ]) {
    const part = mesh(stick, new T.CylinderGeometry(r1,r2,to-from,20), paint(color,40), -(from+to)/2, 0, 0)
    part.rotation.z = -Math.PI/2
  }
  const marks = new T.Group()
  table.add(marks)
  const ivory = new T.MeshBasicMaterial({color:0xffffee, transparent:true, opacity:.85})
  const ghost = mesh(marks, new T.RingGeometry(R-.035,R,48), ivory, 0,0,.035)
  const reticle = mesh(marks, new T.CircleGeometry(.048,16), ivory, 0,0,.04)
  const gold = new T.MeshBasicMaterial({color:0xffdc79})
  const bankRing = mesh(marks, new T.RingGeometry(.28,.36,40), gold, bankMark.x,bankMark.y,.048)
  const bankDot = mesh(marks, new T.CircleGeometry(.09,16), gold, bankMark.x,bankMark.y,.05)
  const dashed = new T.Line(new T.BufferGeometry(), new T.LineDashedMaterial({color:0xffffef, dashSize:.14, gapSize:.11}))
  const trajectory = mesh(marks, new T.PlaneGeometry(1,.045), gold, 0,0,.03)
  marks.add(dashed)
  const axis = new T.Vector3()
  let portrait = false
  function resize(tilt) {
    const {clientWidth:w, clientHeight:h} = canvas
    if (!w || !h) return
    portrait = h > w
    table.rotation.z = portrait ? Math.PI / 2 : 0
    const scale = Math.min(w / (portrait ? 13.75 : 24), h / ((portrait ? 24 : 13.75) * Math.cos(tilt) + Math.sin(tilt)))
    const ratio = Math.min(window.devicePixelRatio, 2)
    if (canvas.width !== Math.floor(w*ratio) || canvas.height !== Math.floor(h*ratio) || renderer.getPixelRatio() !== ratio) {
      renderer.setPixelRatio(ratio)
      renderer.setSize(w,h,false)
    }
    camera.position.set(0,-36*Math.sin(tilt),36*Math.cos(tilt))
    camera.lookAt(0,0,0)
    camera.left = -w / (2 * scale)
    camera.right = -camera.left
    camera.top = h / (2 * scale)
    camera.bottom = -camera.top
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    table.updateMatrixWorld()
  }

  function point(x,y) {
    const rect = canvas.getBoundingClientRect()
    const ray = new T.Raycaster()
    ray.setFromCamera({x:2*(x-rect.left)/rect.width-1, y:1-2*(y-rect.top)/rect.height},camera)
    return table.worldToLocal(ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,0,1),-R), new T.Vector3()))
  }

  function draw(game, power, reset = false, stroke = 0) {
    balls.forEach(({body, contact}, i) => {
      const b = game.balls[i]
      if (!b) { body.visible = contact.visible = false; return }
      const dx = b.x - body.position.x, dy = b.y - body.position.y
      if (reset || (i === 0 && game.scratch && !game.rolling)) body.rotation.set(0,0,portrait ? -Math.PI/2 : 0)
      else if (dx || dy) body.rotateOnWorldAxis(axis.set(-dy,dx,0).normalize(), Math.hypot(dx,dy)/R)
      body.visible = contact.visible = !b.sunk
      body.position.set(b.x,b.y,R)
      contact.position.set(b.x+.044,b.y-.07,.01)
    })
    marks.visible = !game.rolling && !game.over
    stick.visible = marks.visible || stroke > 0
    if (stick.visible) {
      const cue = game.balls[0]
      const {end,start,next} = guide(game)
      bankRing.visible = bankDot.visible = Boolean(game.layout.bank)
      ghost.position.set(end.x,end.y,.035)
      reticle.position.set(end.x,end.y,.04)
      dashed.geometry.setFromPoints([new T.Vector3(cue.x,cue.y,.03),new T.Vector3(end.x,end.y,.03)])
      dashed.computeLineDistances()
      trajectory.position.set((start.x+next.x)/2,(start.y+next.y)/2,.03)
      trajectory.rotation.z = Math.atan2(next.y-start.y,next.x-start.x)
      trajectory.scale.x = Math.hypot(next.x-start.x,next.y-start.y)
      const gap = R + (.08 + power * .005) * (1 - stroke * stroke)
      stick.position.set(cue.x-gap*Math.cos(game.angle),cue.y-gap*Math.sin(game.angle),R+.085)
      stick.rotation.set(0,.09,game.angle,'ZYX')
    }
    renderer.render(scene,camera)
  }

  function dispose() {
    const resources = new Set()
    scene.traverse(object => {
      if (object.geometry) resources.add(object.geometry)
      if (object.material) {
        resources.add(object.material)
        if (object.material.map) resources.add(object.material.map)
      }
    })
    for (const resource of resources) resource.dispose()
    renderer.dispose()
  }
  return { resize, point, draw, dispose }
}
