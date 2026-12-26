import {bowls,level,pitch,vertical,arc} from './rules.mjs'
import {glaze} from './art.mjs'

const up=[0,1,0]

// The orthographic camera and the 2D fallback use the same rim projection.
export function createCourt(T,canvas,gl) {
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true})
  renderer.setClearColor(0,0)
  const world=new T.Scene()
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,80)
  camera.position.set(0,level+pitch*24,vertical*24)
  camera.lookAt(0,level,0)
  world.add(new T.HemisphereLight(0xffefcc,0x9488af,1.31))
  function light(color,power,x,y,z){
    const source=new T.DirectionalLight(color,power)
    source.position.set(x,y,z);world.add(source)
  }
  light(0xffd1a0,2.08,-3,5,3)
  light(0xffe572,2.23,-2,3,-4)
  light(0x84cdff,1.49,6,2,-3)
  function phong(color,specular,shininess){
    return new T.MeshPhongMaterial({color,specular,shininess})
  }
  const gold=phong(0xd08a33,0xffedbd,37)
  const rim=phong(0xffce75,0xfff4e2,42)
  const patina=phong(0x703713,0xce7048,19)
  const wood=phong(0x172432,0x997456,21)
  const inner=phong(0x2e1a19,0xc57852,12)
  const shadow=new T.MeshBasicMaterial({color:0x170e1a})
  const flame=new T.MeshBasicMaterial({color:0xffdb78})
  function add(root,geometry,mat,x=0,y=0,z=0){
    const obj=new T.Mesh(geometry,mat)
    obj.position.set(x,y,z)
    root.add(obj)
    return obj
  }
  function round(parent,mat,profile,segments=64){
    return add(parent,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),segments),mat)
  }
  function ring(parent,mat,r,t,y,n=56){
    const piece=add(parent,new T.TorusGeometry(r,t,8,n),mat,0,y)
    piece.rotation.x=-Math.PI/2
    return piece
  }
  function makeBowl(b){
    const root=new T.Group()
    root.position.set(b.x,0,b.z);world.add(root)
    const r=b.r
    // Turned stone plinth, wood top, brass inlay.
    round(root,wood,[[.84,-.14],[.96,.001],[.965,.048],[.935,.085],[.886,.112],[.01,.112]])
    ring(root,gold,.948,.019,.063)
    ring(root,rim,.81,.009,.112)
    ring(root,patina,.759,.014,.114)
    round(root,patina,[[.49,.112],[.51,.132],[.5,.194],[.46,.208],[.442,.241],[.5,.267]])
    ring(root,rim,.5,.021,.169)
    ring(root,gold,.466,.032,.236)
    const enamel=phong(0xffffff,0x705648,45)
    enamel.map=new T.CanvasTexture(glaze(b))
    enamel.map.colorSpace=T.SRGBColorSpace
    enamel.map.anisotropy=4
    const radius=b.id==='lotus'?.79:b.id==='plum'?.74:.707
    const shell=round(root,enamel,[
      [.45,.244],[.54,.29],[.642,.351],[radius-.032,.45],[radius,.57],[radius-.02,.73],
      [radius-.058,.85],[radius-.122,.96],[radius-.19,1.026],
      [r*.91,1.111],[r*.858,1.227],[r*.872,1.393],[r*.928,1.512],[r+.044,1.705],
    ])
    const {position,uv}=shell.geometry.attributes
    for(let i=0;i<position.count;i++){
      uv.setY(i,(position.getY(i)-.244)/1.461)
    }
    ring(root,gold,r*.915,.033,1.119)
    ring(root,rim,r*.87,.011,1.22)
    ring(root,gold,r*.94,.022,1.505)
    round(root,gold,[[r,1.663],[r+.06,1.675],[r+.088,1.741],[r+.064,1.767],[r,1.766]])
    ring(root,rim,r+.035,.026,level)
    round(root,inner,[[r,1.767],[r*.92,1.653],[r*.74,1.337]])
    const hole=add(root,new T.CircleGeometry(r*.866,52),shadow,0,1.5)
    hole.rotation.x=-Math.PI/2
    ring(root,rim,radius-.033,.012,.454)
    for(const side of [-1,1]){
      // Matching gilt loop handles and free brass pendants.
      const loop=add(root,new T.TorusGeometry(.17,.04,9,28),gold,side*(r*.91+.125),1.313)
      loop.scale.y=1.25
      const hook=add(root,new T.TorusGeometry(.111,.021,8,24),rim,side*(r*.91+.251),1.143)
      hook.rotation.y=side*.54
      add(root,new T.SphereGeometry(.063,16,10),rim,side*(r*.91+.267),1.239)
    }
    return {hole,enamel,base:b}
  }
  const items=bowls.map(makeBowl)

  // Local +Y points from the arrow head towards the feathered tail.
  function arrow(){
    const joint=new T.Group()
    const red=phong(0xb52219,0xffb484,19)
    round(joint,rim,[[0,0],[.049,.11],[.019,.136]],10)
    round(joint,phong(0xffbb56,0xd3823c,13),[[.023,.108],[.022,1.552]],12)
    round(joint,red,[[.026,.15],[.032,.19],[.029,.28],[.024,.317]],12)
    round(joint,red,[[.026,1.41],[.026,1.52],[.015,1.57],[0,1.57]],12)
    const fin=new T.Shape()
    fin.moveTo(.022,1.02)
    fin.lineTo(.119,1.21)
    fin.lineTo(.118,1.48)
    fin.lineTo(.022,1.402)
    fin.closePath()
    red.side=T.DoubleSide
    const vane=new T.ShapeGeometry(fin)
    for(let i=0;i<3;i++){
      const feather=add(joint,vane,red)
      feather.rotation.y=i*Math.PI*2/3
    }
    world.add(joint)
    return joint
  }
  const shaft=arrow()
  const axis=new T.Vector3(...up)
  const dir=new T.Vector3()
  let lastFrame=null
  function resize(view){
    const {w,h,unit,cx,cy}=view
    Object.assign(camera,{left:-cx/unit,right:(w-cx)/unit,top:cy/unit,bottom:(cy-h)/unit})
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(2,window.devicePixelRatio,Math.sqrt(2200000/(w*h))))
    renderer.setSize(w,h,false)
    lastFrame=null
  }
  function draw(game,after){
    const flight=game.flight
    const stamp=game.turn+':'+Number(!!after)
    if(!flight&&!after&&lastFrame===stamp)return
    lastFrame=flight?null:stamp
    for(const {hole,base,enamel} of items){
      const lit=game.lit.has(base.id)
      hole.material=lit?flame:shadow
      enamel.emissive.setHex(lit?0x351806:0)
    }
    shaft.visible=!!flight||!!after?.hit
    if(shaft.visible){
      const t=flight?flight.time/flight.duration:1,plan=(flight||after).plan
      const p=arc(plan,t)
      const prev=arc(plan,t-.005)
      dir.set(prev.x-p.x,prev.y-p.y,prev.z-p.z).normalize()
      if(!flight){
        const settle=Math.min(1,after.age/.16)
        const body=bowls.find(b=>b.id===after.hit)
        dir.lerp(axis,settle*.95).normalize()
        p.y-=settle*.873
        p.x+=(body.x-p.x)*settle
        p.z+=(body.z-p.z)*settle
      }
      shaft.position.set(p.x,p.y,p.z)
      shaft.quaternion.setFromUnitVectors(axis,dir)
      shaft.rotateY(t*3)
      if(after?.age>.37)shaft.scale.setScalar(Math.max(0,(.55-after.age)/.18))
      else shaft.scale.setScalar(1)
    }
    renderer.render(world,camera)
  }
  function dispose(){
    const geometry=new Set(),materials=new Set([shadow,flame])
    world.traverse(item=>{
      if(item.geometry)geometry.add(item.geometry)
      if(item.material)materials.add(item.material)
    })
    for(const g of geometry)g.dispose()
    for(const m of materials){m.map?.dispose();m.dispose()}
    renderer.dispose()
    renderer.forceContextLoss()
  }
  return {resize,draw,dispose}
}
