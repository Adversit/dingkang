export function createView(T, canvas) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(41, 1, .1, 100)
  scene.fog = new T.FogExp2(0xffb177, .028)
  scene.add(new T.HemisphereLight(0xffedd8, 0x9aa6cf, 1.55))
  const sun = new T.DirectionalLight(0xffc072, 3.3)
  sun.position.set(-5, 6, -3)
  scene.add(sun)
  const fill = new T.DirectionalLight(0xfff2e0, 1.15)
  fill.position.set(-3, 5, 4)
  scene.add(fill)
  const { PI, sin, cos } = Math
  const box = new T.BoxGeometry()
  const rock = new T.DodecahedronGeometry(1)
  const gem = new T.OctahedronGeometry(1)
  const spike = new T.ConeGeometry(1, 1, 6)
  const drum = new T.CylinderGeometry(1, 1, 1, 40)
  const ring = new T.TorusGeometry(1, .032, 5, 64)
  const stone = new T.MeshStandardMaterial({ flatShading: true, roughness: .86 })
  const bright = new T.MeshBasicMaterial()
  const dark = 0x162932, slate = 0x35505a, edge = 0x60777a, brass = 0xc47b30
  const gold = 0xffbc54, ivory = 0xffe3ad, fire = 0xff5224, jade = 0x59ffec
  function group(parent, x=0, y=0, z=0) {
    const g = new T.Group()
    parent.add(g)
    g.position.set(x,y,z)
    return g
  }
  // Batch rigid parts in local space, leaving the joints free to animate.
  const batches = new Map()
  function part(parent, geo, color, x,y,z, w,h,d, roll=0, pitch=0, yaw=0, lit=false) {
    const key = [parent.id, geo.id, lit].join('/')
    if (!batches.has(key)) batches.set(key, { parent, geo, lit, parts: [] })
    const rotation = new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll))
    batches.get(key).parts.push([new T.Matrix4().compose(new T.Vector3(x,y,z),rotation,new T.Vector3(w,h,d)), new T.Color(color)])
  }
  let seed = 712
  function rand() {
    seed = seed*16807 % 2147483647
    return seed/2147483647
  }
  const hills = group(scene)
  function pine(x,y,z,s) {
    part(hills,box,0x42282c,x,y+s*.45,z,.08*s,s,.09*s,.16)
    for (let i=0;i<4;i++) {
      part(hills,rock,0x203338,x+s*(i%2-.5)*.38,y+s*(.4+.21*i),z,s*(.54-.07*i),s*.16,s*.48,.12)
    }
  }
  for (let layer=0;layer<3;layer++) {
    for (let i=-11;i<=11;i++) {
      const x = i*(2.7+layer*1.9)+rand()*1.6
      const z = -9-layer*14-rand()*4
      const top = Math.min(1,Math.abs(x)/(-z*.46))*(3.7+layer*1.6)+rand()*(1.4+layer*1.6)-1.8
      const r = 1.6+layer*1.3+rand()
      for (let j=0;j<6;j++) {
        part(hills,box,[0x593944,0x835047,0x482e39][j%3],x,top-1.65-j*3,z,r*(1.5+rand()*.4),3.45,r*1.6,.04-rand()*.08,.04,rand()*.45)
      }
      for (let j=0;j<4;j++) {
        part(hills,rock,0x383538,x+rand()*r-r*.5,top,z+rand(),r*.58,.35,r*.8)
      }
      pine(x,top,z,.54+rand()*.55)
    }
  }
  for (const s of [-1,1]) {
    for (let i=0;i<4;i++) {
      const x=s*(3.3+i*1.75), z=-3.5+i*1.35
      part(hills,rock,slate,x,-1.65,z,1.75,2.2,2)
      part(hills,rock,slate,x+s*1.22,-1.53,z-.84,1.7,2.22,1.7)
      pine(x+s*1.2,.24,z-.84,1.18+rand()*.91)
      part(hills,box,0x501c19,x,-.24,z+.3,.085,6.98,.085)
      part(hills,spike,brass,x,3.45,z+.3,.14,.54,.14)
      part(hills,box,0xb72718,x+s*.35,2.17,z+.3,.7,1.9,.05,-s*.09)
      part(hills,box,gold,x+s*.35,2.42,z+.35,.29,.29,.05,.785)
      for (let j=0;j<3;j++) part(hills,spike,0xb72718,x+s*(.21+j*.2),1.08,z+.3,.135,.54,.04,PI)
    }
  }
  const stage = group(scene)
  part(stage,drum,0x313537,0,-.32,1,6.6,.6,6.6)
  for (let i=0;i<48;i++) {
    const a=i*PI/24
    const tile = i%3===0 ? 0x65524b : 0x504849
    part(stage,box,tile,5.35*sin(a),-.07,1+5.35*cos(a),.674,.16,2.45,0,0,a)
    part(stage,box,brass,4.07*sin(a),.016,1+4.07*cos(a),i%4 ? .048 : .14,.02,i%4 ? .28 : .6,0,0,a)
    if (i%4===0) part(stage,box,gold,4.62*sin(a),.04,1+4.62*cos(a),.25,.02,.25,0,0,a+PI/4)
  }
  for (const r of [1.65,1.83,3.56,3.68,4.88,6.14]) part(stage,ring,brass,0,.024,1,r,r,.36,0,PI/2)
  for (const s of [-1,1]) {
    for (let j=0;j<3;j++) {
      const x=s*(4.4-j*.65), z=1.6+j*1.65
      part(stage,box,dark,x,.45,z,.66,.9,.66)
      part(stage,box,brass,x,.95,z,.74,.12,.74)
      part(stage,drum,fire,x,1.28,z,.28,.55,.28,0,0,0,true)
      part(stage,drum,ivory,x,1.28,z,.29,.34,.29,0,0,0,true)
      part(stage,spike,dark,x,1.8,z,.65,.55,.65)
    }
  }
  part(stage,drum,0x161823,0,.036,-.74,2.35,.01,1.28)
  const beast = group(scene,0,0,-1)
  const body = group(beast)
  const head = group(body,0,3.66,.55)
  const arms = []
  const core = group(body,0,1.94,1.06)
  part(body,rock,dark,0,1.99,0,1.74,1.91,1.2)
  for (const s of [-1,1]) {
    part(beast,rock,dark,s*.98,.72,0,.72,.93,.87)
    for (let i=0;i<3;i++) {
      part(beast,rock,slate,s*(.66+i*.32),.29,.67,.29,.34,.55)
      part(body,rock,i===0 ? edge : slate,s*(.66+i*.12),1.25+i*.45,.66,.77,.37,.49,s*.38)
      part(body,box,brass,s*(.66+i*.12),1.16+i*.45,1.06,.89,.064,.09,s*.38)
    }
    const arm = group(body,s*1.74,2.78,0)
    arms.push(arm)
    part(arm,rock,slate,0,0,0,.94,1,.92)
    part(arm,rock,dark,s*.25,-.83,.32,.63,1.18,.72,0,-.37)
    for(let i=0;i<3;i++) {
      part(arm,gem,i===0 ? brass : edge,s*(.31+i*.21),.74-i*.32,-.21,.38,.85,.44,-s*(.39+i*.26))
    }
    part(arm,rock,slate,s*.29,-1.64,.84,.83,.97,.94)
    for (let i=0;i<3;i++) part(arm,drum,i===1 ? dark : brass,s*.29,-1.03-i*.15,.61,.76,.13,.76,0,-.42)
    for (let i=0;i<4;i++) {
      const x=s*(i*.33-.23)
      part(arm,rock,edge,x,-1.96,1.4,.245,.51,.41)
      part(arm,spike,ivory,x,-2.24,1.59,.179,.55,.2,PI,-.62)
    }
    // Crown of layered shale, branching horns and gold cheek ridges.
    for(let i=0;i<6;i++) {
      const a=.3+i*.45
      part(head,gem,i%2 ? slate : edge,s*1.15*sin(a),1.2*cos(a),-.26,.49,1.08,.55,-s*a)
      part(head,gem,i%2 ? brass : dark,s*.99*sin(a),1.04*cos(a),.12,.42,.89,.44,-s*a)
    }
    part(head,rock,brass,s*.93,.82,0,.43,.49,.41)
    part(head,spike,gold,s*1.29,1.26,0,.4,1.46,.37,-s*.59)
    part(head,spike,ivory,s*1.56,1.88,-.05,.205,1.12,.2,s*.17,-.15)
    part(head,spike,gold,s*1.86,1.61,0,.174,.89,.16,-s*1.04)
    part(head,rock,dark,s*.46,.01,.73,.7,.54,.42,s*.24)
    part(head,gem,fire,s*.51,.025,1.099,.46,.2,.12,s*.36,0,0,true)
    part(head,gem,ivory,s*.51,.04,1.17,.32,.091,.08,s*.36,0,0,true)
    part(head,gem,brass,s*.56,.37,1.01,.27,.88,.31,-s*1.12)
    part(head,gem,gold,s*.58,.32,1.27,.115,.79,.1,-s*1.12)
    part(head,gem,edge,s*.83,-.34,.75,.3,.73,.32,s*.69)
    part(head,spike,ivory,s*.51,-.78,1.22,.145,.67,.16,PI-s*.16)
    part(head,spike,gold,s*.77,-.79,.89,.135,.71,.18,-s*.41)
  }
  part(head,rock,slate,0,.12,0,1.2,1.16,1)
  part(head,gem,brass,0,.67,.92,.39,.87,.34)
  part(head,gem,jade,0,.69,1.21,.14,.37,.1,0,0,0,true)
  part(head,rock,dark,0,-.72,.75,.83,.54,.58)
  part(head,rock,edge,0,-.99,.74,.73,.34,.6)
  part(head,rock,slate,0,-.36,1.06,.75,.38,.46)
  part(head,rock,dark,0,-.36,1.47,.39,.22,.16)
  for (const s of [-1,1]) part(head,gem,0x080b11,s*.175,-.35,1.599,.1,.055,.05,s*.43)
  part(core,box,brass,0,0,0,.86,.86,.18,PI/4)
  part(core,box,dark,0,0,.11,.72,.72,.13,PI/4)
  part(core,gem,jade,0,0,.21,.29,.43,.16,0,0,0,true)

  const player = group(scene,0,.05,3.35)
  const hero = group(player)
  part(player,drum,0x191724,0,0,0,.51,.01,.31)
  for(const s of [-1,1]){
    part(hero,box,0x142134,s*.17,.28,0,.18,.54,.2,s*.26)
    part(hero,box,dark,s*.22,.095,0,.21,.17,.33)
    part(hero,rock,0x213358,s*.26,.86,0,.14,.34,.18,s*.56)
    part(hero,rock,brass,s*.25,1,0,.16,.14,.19)
  }
  part(hero,spike,0x212d42,0,.83,0,.44,.92,.36)
  part(hero,rock,0x263c56,0,.88,0,.33,.43,.23)
  part(hero,drum,brass,0,.74,0,.29,.08,.23)
  part(hero,rock,0x201c24,0,1.28,0,.26,.29,.245)
  part(hero,drum,fire,0,1.12,0,.32,.145,.27)
  part(hero,spike,0xd48a37,0,1.5,0,.54,.35,.49)
  part(hero,drum,0x61291b,0,1.35,0,.54,.035,.49)
  const scarf = group(hero,-.16,1.11,.15)
  part(scarf,box,0xde2718,-.37,.04,.1,.82,.17,.055,-.2)
  part(scarf,gem,fire,-.98,.04,.1,.55,.13,.06,.21)
  const sword = group(hero,.4,.63,0)
  part(sword,box,brass,0,0,0,.1,.55,.1)
  part(sword,box,gold,0,.23,0,.35,.083,.11)
  part(sword,gem,0xebffff,0,.95,0,.09,1,.08,0,0,0,true)
  part(sword,box,jade,0,.88,.02,.038,1.3,.06,0,0,0,true)
  const mark = group(scene,0,.08,3.35)
  for (const radius of [.77,.91]) part(mark,ring,fire,0,0,0,radius,radius,1,0,PI/2,0,true)
  for (let i=0;i<8;i++) {
    const a=i*PI/4
    part(mark,gem,ivory,1.07*sin(a),0,1.07*cos(a),.08,.025,.17,0,0,a,true)
  }
  const arc = group(scene,0,.57,3.13)
  for(let i=-12;i<=12;i++){
    const a=i*.094
    part(arc,box,fire,2.9*sin(a),0,2.9*(cos(a)-1),.28,.046,.082,0,0,a,true)
    if(i%3===0) part(arc,gem,ivory,2.9*sin(a),0,2.9*(cos(a)-1),.065,.085,.22,0,0,a,true)
  }
  const flash = group(scene,0,2,.98)
  part(flash,gem,0xfffcdc,0,0,0,.09,3.7,.1,-1.02,0,0,true)
  part(flash,gem,jade,0,0,0,.052,2.3,.1,1.1,0,0,true)
  const sparks = group(scene)
  for (let i=0;i<36;i++) {
    const a=i*2.4
    part(sparks,gem,i%2 ? gold : ivory,1.6*sin(a),rand()*1.4,1.6*cos(a),.05,.25*rand(),.045,-sin(a),0,0,true)
  }
  const embers = group(scene)
  for (let i=0;i<120;i++) part(embers,gem,gold,rand()*17-8.5,rand()*9-1,rand()*10-6,.018,.039,.018,rand(),0,0,true)
  // The second form grows a fan of ice crystals and a rotating lunar seal.
  const ice=0x77dfff, snow=0xeaffff, violet=0xa394ff
  const crest=group(head)
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const a=.28+i*.31
      const x=s*1.67*sin(a), y=1.72*cos(a)
      part(crest,gem,0x4299dd,x,y,-.28,.29,.94,.36,-s*a)
      part(crest,gem,i%2 ? snow : ice,x,y,.05,.071,.79,.09,-s*a,0,0,true)
    }
    part(crest,gem,ice,s*.51,.023,1.177,.46,.19,.09,s*.36,0,0,true)
    part(crest,gem,snow,s*.51,.04,1.23,.31,.08,.07,s*.36,0,0,true)
  }
  const seal=group(beast,0,3.51,-1.26)
  for(const r of [2.91,3.11]) part(seal,ring,ice,0,0,0,r,r,.28,0,0,0,true)
  for(let i=0;i<48;i++){
    const a=i*PI/24
    part(seal,gem,i%4 ? ice : snow,3.01*sin(a),3.01*cos(a),0,i%4 ? .044 : .11,i%4 ? .1 : .34,.06,-a,0,0,true)
  }
  const orb=group(scene,0,2.01,.83)
  for(let i=0;i<3;i++) part(orb,ring,i===1 ? violet : ice,0,0,0,.73,.73,.8,i*PI/3,.87,0,true)
  part(orb,gem,snow,0,0,0,.34,.54,.35,0,0,0,true)
  const shield=group(player,0,.94,-.46)
  for(let i=0;i<6;i++){
    const a=i*PI/3
    part(shield,box,ice,.95*sin(a),.95*cos(a),0,1.1,.065,.045,-a,0,0,true)
    part(shield,gem,snow,1.09*sin(a+PI/6),1.09*cos(a+PI/6),0,.08,.19,.1,-a-PI/6,0,0,true)
  }
  const beam=group(scene,0,2,.89)
  for(let i=0;i<8;i++){
    part(beam,box,i%2 ? ice : snow,0,-.11*i,.26*i,.052,.12,.38,(i%2 ? 1 : -1)*.62,.4,i%2 ? -.64 : .64,true)
  }
  const bloom=group(player,0,.66,0)
  for(let i=0;i<16;i++){
    const a=i*PI/8
    part(bloom,gem,i%2 ? jade : snow,.7*sin(a),i%3*.26,.7*cos(a),.063,.26,.074,-sin(a),0,0,true)
  }
  const flakes=group(scene)
  for(let i=0;i<180;i++){
    part(flakes,gem,i%3 ? snow : ice,rand()*16-8,rand()*14-3,rand()*9-6,.037,.064,.027,rand()*PI,0,0,true)
  }
  for(const {parent,geo,lit,parts} of batches.values()){
    const mesh = new T.InstancedMesh(geo,lit ? bright : stone,parts.length)
    parts.forEach(([matrix,color],i) => {
      mesh.setMatrixAt(i,matrix)
      mesh.setColorAt(i,color)
    })
    parent.add(mesh)
  }
  batches.clear()
  const glow = new T.PointLight(jade,0,5)
  glow.position.set(0,2,1.55)
  scene.add(glow)
  let width,height
  function draw(b,t,reduced) {
    if(width!==canvas.clientWidth || height!==canvas.clientHeight){
      width=canvas.clientWidth
      height=canvas.clientHeight
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
      renderer.setSize(width,height,false)
      camera.aspect=width/height
      camera.fov=2*Math.atan(Math.max(height<560 ? .427 : .385,.204/camera.aspect))*180/PI
      camera.updateProjectionMatrix()
    }
    const {phase,turn,elapsed,duration} = b
    const p=duration ? elapsed/duration : 0
    const warning=phase==='warn'||phase==='ready'
    const dodge=phase==='roll', opening=phase==='open', hit=phase==='hit'
    const hurt=phase==='hurt', won=phase==='won', lost=phase==='lost'
    const s=turn%2 ? -1 : 1
    const sweep=b.move==='sweep', bolt=b.move==='bolt', block=phase==='block'
    const wave=reduced ? 0 : sin(t*2)
    const impact=hit||hurt ? 1-p : 0
    const tension=warning ? phase==='ready' ? .5 : p : 0
    const shake=reduced ? 0 : impact*.093*sin(p*39)
    camera.position.set(shake,4.55+shake,14-(reduced ? 0 : impact*.85))
    camera.lookAt(0,2.22,0)
    if(scene.userData.frost!==b.frost){
      scene.userData.frost=b.frost
      crest.visible=seal.visible=b.frost
      scene.fog.color.set(b.frost ? 0x758ddf : 0xffb177)
      sun.color.set(b.frost ? 0x86caff : 0xffc072)
      fill.color.set(b.frost ? 0xbbdeff : 0xfff2e0)
    }
    seal.rotation.z=reduced ? 0 : t*.12
    flakes.visible=b.frost&&!reduced
    flakes.position.y=1.5*sin(t*.62)
    flakes.rotation.y=t*.04
    orb.visible=bolt&&warning
    orb.rotation.z=reduced ? 0 : t*2.3
    orb.scale.setScalar(.7+.64*tension)
    shield.visible=block
    shield.scale.setScalar(reduced ? 1 : .8+.4*sin(p*PI))
    beam.visible=bolt&&(block||hurt)
    bloom.visible=phase==='heal'
    bloom.rotation.y=reduced ? 0 : p*PI
    bloom.position.y=.3+p
    embers.visible=!reduced&&!b.frost
    embers.position.y=wave*.27
    embers.rotation.y=reduced ? 0 : t*.045
    beast.position.y=won ? -.76 : 0
    body.position.y=wave*.049-(opening ? .23 : 0)
    body.rotation.x=won ? .64 : hit ? -.29*sin(PI*p) : opening ? .035 : -.09*tension
    head.rotation.z=.04*wave+impact*.12
    head.rotation.x=opening ? -.08 : .13-.24*tension
    for(let i=0;i<2;i++){
      const dir=i ? 1 : -1
      const raised=!bolt && (dir===s || sweep)
      const arm=arms[i]
      arm.rotation.x=raised ? warning ? -.87-tension*.95 : dodge ? -1.8+1.23*Math.min(1,p*2) : -.57 : -.09
      arm.rotation.z=raised && sweep ? dir*(tension*.68-(opening||hurt ? .34 : 0)) : 0
      const slam=raised ? (opening ? .55 : hurt ? 1 : dodge ? Math.min(1,p*2) : 0) : 0
      arm.position.z=slam*2.16
      arm.position.x=dir*(1.74-(opening ? .13 : slam*(sweep ? 1.09 : 1.31)))
      arm.position.y=2.78-slam*.39
    }
    core.scale.setScalar(opening ? 1.25 : .87)
    core.position.z=opening ? 1.48 : 1.06
    glow.color.set(hurt ? fire : bolt&&!opening ? ice : jade)
    glow.intensity=opening ? 6+wave : block ? 18 : warning&&bolt ? 5+5*tension : impact*12
    arc.visible=sweep && (warning||dodge||hurt)
    arc.position.z=warning ? 2.68+tension*.52 : 3.32
    mark.visible=warning && !sweep && !bolt
    mark.scale.setScalar(1.34-.46*tension+wave*.04)
    const evade=bolt ? 0 : dodge ? Math.min(1,p*1.5) : opening ? 1 : hit||phase==='miss' ? Math.max(0,1-p*2) : 0
    player.position.y=.05+(dodge && sweep && !reduced ? sin(PI*p)*1.21 : 0)
    player.position.x=-s*evade*(sweep ? .42 : 1.14)
    player.position.z=3.35-(hit&&!reduced ? 2.22*sin(p*PI) : 0)
    hero.rotation.z=lost ? PI/2 : hurt ? -.78*impact : dodge && !sweep && !reduced ? s*sin(PI*p)*.91 : -.08*s*evade
    sword.rotation.z=block ? 1.15 : hit ? 1.2-3.2*p : -.98+wave*.05
    scarf.rotation.z=wave*.143
    flash.visible=hit && p<.68
    flash.scale.setScalar(1-p*.68)
    sparks.visible=!reduced && (dodge||hit||hurt||block)
    sparks.position.set(0,hit ? 1.55 : 0,hit ? 1 : 3.35)
    sparks.scale.setScalar(.25+p*1.42)
    renderer.render(scene,camera)
  }
  return { draw, dispose(){
    scene.traverse(obj=>{if(obj.isInstancedMesh) obj.dispose()})
    for (const item of [box,rock,gem,spike,drum,ring,stone,bright]) item.dispose()
    renderer.dispose()
  }}
}
