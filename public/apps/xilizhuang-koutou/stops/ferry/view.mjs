import {atelier,boat,oar,lightBoat,riverbank,pavilion} from './models.mjs'
import {landscape,water} from './water.mjs'
import {shore,steps} from './rules.mjs'

export function layout(width,height,team=false) {
  const short=height<505
  const top=short?96:Math.max(149,height*.246)
  const bottom=short?(team?131:103):Math.max(team?217:164,height*.226)
  const span=Math.max(100,height-top-bottom)
  // Recover the water plane from the two screen anchors. The same inverse
  // projection keeps a finger and a point on the river coincident on resize.
  const focal=1.52*height,k=.63,c=Math.sqrt(1-k*k)
  const plane=y=>(height/2-y)/(focal*k-(height/2-y)*c)
  const near=plane(top+span),far=plane(top)
  const scale=Math.min(width/9.72,span/(.54*shore))
  const distance=focal/(scale*(1+c*near))
  const center=distance*near,stretch=distance*(far-near)/shore
  const at=y=>focal/(distance+(center+stretch*y)*c)
  return {width,height,scale,k,c,center,distance,stretch,at,
    fov:Math.atan(height/(2*focal))*360/Math.PI,
    px:(x,y)=>width/2+x*at(y),py:y=>height/2-(center+y*stretch)*k*at(y),
    world(x,y) {
      const s=(distance*plane(y)-center)/stretch
      return {x:(x-width/2)/at(s),y:s}
    }}
}

export function createView(T,root) {
  const [sky,foam,canvas]=root.querySelectorAll('canvas')
  const backdrop=sky.getContext('2d'),waterline=foam.getContext('2d')
  if(!backdrop||!waterline)throw Error('Canvas unavailable')
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(36,1,.1,240)
  const key=new T.DirectionalLight(0xffe0af,2.27)
  key.position.set(-7,10,-4)
  scene.add(key,new T.HemisphereLight(0xfff9eb,0x9cb5cf,1.86))
  const batch=atelier(T)
  const dockModel=pavilion(batch)
  dockModel.scale.set(.93,.83,.72)
  scene.add(dockModel)
  const ships=[0,1,2,3].map(c=>boat(batch,c))
  const skiff=new T.Group(), paddle=oar(batch), light=lightBoat(batch)
  skiff.add(...ships,paddle)
  scene.add(skiff,light)
  const dock=root.querySelector('.fr-pier')
  let scenery,board,p,crew
  function size(team=false) {
    const w=root.clientWidth,h=root.clientHeight
    if(!w||!h||(p?.width===w&&p.height===h&&team===crew))return
    crew=team
    p=layout(w,h,team)
    const dpr=Math.min(devicePixelRatio,1.8,Math.sqrt(1460000/(w*h)))
    for(const surface of [sky,foam]){
      surface.width=Math.round(w*dpr)
      surface.height=Math.round(h*dpr)
      surface.getContext('2d').setTransform(dpr,0,0,dpr,0,0)
    }
    renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)
    camera.aspect=w/h;camera.fov=p.fov
    camera.position.set(0,p.distance*p.k,p.center+p.distance*p.c)
    camera.lookAt(0,0,p.center)
    scene.fog=new T.Fog(0xffe6be,p.distance*1.12,p.distance*1.65)
    camera.updateProjectionMatrix()
    if(board)decorate()
  }
  function decorate(){
    landscape(backdrop,p,board.index)
    scenery.scale.z=p.stretch
    dockModel.position.set(board.pier.x,0,-board.pier.y*p.stretch-.18)
    dock.style.left=p.px(board.pier.x,board.pier.y)+'px'
    dock.style.top=(p.py(board.pier.y)-p.at(board.pier.y)*.32)+'px'
  }
  function draw(game,path,t,angle,burst) {
    if(!p)return
    if(board!==game) {
      if(scenery) {
        scene.remove(scenery)
        scenery.geometry.dispose()
      }
      board=game
      scenery=riverbank(batch,game)
      scene.add(scenery)
      decorate()
    }
    const moving=game.phaseName==='moving'
    ships.forEach((s,i)=>s.visible=i===game.cargo)
    skiff.position.set(game.boat.x,.024*Math.sin(t*2.14),-game.boat.y*p.stretch)
    angle=Math.atan2(Math.sin(angle),Math.cos(angle)*p.stretch)
    skiff.rotation.set(.018*Math.sin(t*2.27),-angle,.024*Math.sin(t*2.1),'YXZ')
    paddle.rotation.y=moving?Math.cos((game.stroke.cursor/steps)*Math.PI*4)*.81:.24
    paddle.rotation.z=moving?Math.sin((game.stroke.cursor/steps)*Math.PI*4)*.16+.025:.1
    light.visible=!game.lit
    light.position.set(game.lamp.x,.064+.063*Math.sin(t*2.71),-game.lamp.y*p.stretch)
    light.rotation.y=.2*t
    water(waterline,p,game,t,path,angle,burst)
    renderer.render(scene,camera)
  }
  size()
  return {draw,size,
    point(event){
      const r=canvas.getBoundingClientRect()
      return p.world(event.clientX-r.left,event.clientY-r.top)
    },
    dispose(){
      scene.traverse(n=>n.geometry?.dispose())
      light.material.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    }}
}
