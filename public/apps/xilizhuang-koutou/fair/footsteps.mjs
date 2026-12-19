import * as T from 'three';

// Two instanced rows of paint trace the current route across the ground.
// Only the next stretch is drawn. The next leg becomes visible around a bend.
export function footsteps(scene){
  const paint=new T.MeshBasicMaterial({color:0xfff5c6});
  const under=new T.MeshBasicMaterial({color:0x266455});
  const tile=new T.CircleGeometry(1,10);
  const dots=new T.InstancedMesh(tile,paint,30);
  const shadows=new T.InstancedMesh(tile,under,30);
  const end=new T.Mesh(new T.RingGeometry(.27,.343,32),paint);
  const mark=new T.Object3D();
  end.rotation.x=mark.rotation.x=-Math.PI/2;
  dots.frustumCulled=shadows.frustumCulled=false;
  scene.add(dots,shadows,end);
  return function trace(route,time) {
    dots.visible=shadows.visible=end.visible=Boolean(route?.moving);
    if(!route?.moving)return;
    let index=0,offset=.52+(time*.9)%.57;
    let current=route.point;
    for(const next of route.path){
      const dx=next.x-current.x,dz=next.z-current.z,len=Math.hypot(dx,dz);
      while(index<30&&offset<len) {
        const x=current.x+dx*offset/len,z=current.z+dz*offset/len;
        const y=z>3.56&&z<5.72&&Math.abs(x)<1.49?.207:.066;
        mark.position.set(x,y,z);
        mark.scale.setScalar(.121);
        mark.updateMatrix();shadows.setMatrixAt(index,mark.matrix);
        mark.position.y+=.012;
        mark.scale.setScalar(.077);
        mark.updateMatrix();dots.setMatrixAt(index++,mark.matrix);
        offset+=.57;
      }
      if(index===30)break;
      offset-=len;
      current=next;
    }
    dots.count=shadows.count=index;
    dots.instanceMatrix.needsUpdate=shadows.instanceMatrix.needsUpdate=true;
    const {x,z}=route.path.at(-1);
    end.position.set(x,Math.abs(x)<1.49&&z>3.56&&z<5.72?.211:.077,z);
    end.scale.setScalar(1+Math.sin(time*4)*.147);
  };
}
