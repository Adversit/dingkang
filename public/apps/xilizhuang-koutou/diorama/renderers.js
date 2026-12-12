(() => {
  'use strict';
  const model=window.VillageDiorama,clamp=model.clamp;
  const sub=(a,b)=>a.map((n,i)=>n-b[i]);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const norm=a=>{const len=Math.hypot(...a)||1;return a.map(n=>n/len);};
  const rgb=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16));
  const lerp=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t);
  const hex=a=>'#'+a.map(n=>Math.round(clamp(n,0,255)).toString(16).padStart(2,'0')).join('');
  function daylight(hour) {
    const p=(hour-6)/12,a=p*Math.PI, high=Math.sin(a);
    return {pos:[-Math.cos(a)*9,3.5+high*12,-4+high*4.6],
      sun:hex(lerp(p<.5?[255,179,113]:[253,154,103],[255,246,210],high)),
      sky:hex(lerp(p<.5?[231,217,204]:[209,190,203],[255,245,214],high)),
      earth:hex(lerp([138,104,112],[170,150,115],high)),high};
  }
  function cameraBasis(s,w,h){
    const e=s.elevation, a=s.angle;
    const eye=[Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)];
    const right=norm(cross([0,1,0],eye)),up=norm(cross(eye,right));
    const span=Math.max(13.8,8.45*w/h)/s.zoom;
    return {eye,right,up,span,target:s.target};
  }
  async function makeThree(canvas) {
    const T=await import('../../yourwar-battle-forge/assets/vendor/three.module.js');
    const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.75));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-8,8,5,-5,.1,100);
    const sky=new T.HemisphereLight(0xffedca,0xaf9277,1.55),sun=new T.DirectionalLight(0xffe8bd,2.2);
    sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
    Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.1,far:46});
    sun.shadow.bias=-.00022;sun.shadow.normalBias=.018;
    const fill=new T.DirectionalLight(0xcbd8ef,1.13);fill.position.set(4,5,8);scene.add(sky,sun,fill);
    const floor=new T.Mesh(new T.PlaneGeometry(90,90),new T.ShadowMaterial({opacity:.13}));
    floor.rotation.x=-Math.PI/2;floor.position.y=-.773;floor.receiveShadow=true;scene.add(floor);
    const sheet=document.createElement('canvas');sheet.width=sheet.height=256;
    const paper=sheet.getContext('2d');paper.fillStyle='#fbf9f5';paper.fillRect(0,0,256,256);
    let seed=163;const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
    for(let i=0;i<800;i++){
      const x=random()*256,y=random()*256,r=3+random()*16;
      paper.fillStyle=i%2?'rgba(151,133,120,.045)':'rgba(255,252,238,.13)';
      for(const dx of [-256,0,256])for(const dy of [-256,0,256]){
        paper.beginPath();paper.ellipse(x+dx,y+dy,r,r*.63,.3,0,Math.PI*2);paper.fill();
      }
    }
    for(let i=0;i<13000;i++){paper.fillStyle=i%3?'rgba(88,78,75,.065)':'rgba(255,255,249,.30)';paper.fillRect(random()*256,random()*256,.5+random()*1.1,1);}
    const texture=new T.CanvasTexture(sheet);texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.colorSpace=T.SRGBColorSpace;
    const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map:texture});
    const tree=new Map(),colors=new Map();
    for(const g of model.groups){
      const obj=new T.Group();tree.set(g,obj);(tree.get(g.parent)||scene).add(obj);
      for(const casts of [true,false]){
        const coords=[],tints=[],uv=[];
        for(const f of g.faces){
          if(f.casts!==casts)continue;
          if(!colors.has(f.color))colors.set(f.color,new T.Color(f.color));
          const color=colors.get(f.color);
          const n=cross(sub(f.pts[1],f.pts[0]),sub(f.pts[2],f.pts[0])).map(Math.abs);
          const axes=n[1]>n[0]&&n[1]>n[2]?[0,2]:n[2]>n[0]?[0,1]:[2,1];
          for(let i=1;i<f.pts.length-1;i++)for(const v of [f.pts[0],f.pts[i],f.pts[i+1]]){
            coords.push(...v);tints.push(color.r,color.g,color.b);uv.push(v[axes[0]]*.59,v[axes[1]]*.59);
          }
        }
        if(!coords.length)continue;
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));geo.setAttribute('color',new T.Float32BufferAttribute(tints,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
        const mesh=new T.Mesh(geo,material);mesh.castShadow=casts;mesh.receiveShadow=true;obj.add(mesh);
      }
    }
    let width=0,height=0;
    return {name:'WebGL',draw(s){
      const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
      if(w!==width||h!==height){renderer.setSize(w,h,false);width=w;height=h;}
      for(const [g,obj] of tree){obj.position.set(g.x,g.y,g.z);obj.scale.y=g.sy??1;obj.rotation.set(g.rx,g.ry,g.rz,'YXZ');obj.visible=g.visible!==false;}
      const {eye,span,target}=cameraBasis(s,w,h);
      camera.left=-span/2;camera.right=span/2;camera.top=span*h/w/2;camera.bottom=-camera.top;
      camera.position.set(...target.map((n,i)=>n+eye[i]*22));camera.lookAt(...target);camera.updateProjectionMatrix();
      const l=daylight(s.hour);sun.position.set(...l.pos);sun.color.set(l.sun);sky.color.set(l.sky);sky.groundColor.set(l.earth);
      sun.intensity=1.65+l.high*.67;sky.intensity=1.65+l.high*.60;
      renderer.render(scene,camera);
    }};
  }

  function transformed(g,p){
    let [x,y,z]=p,c=Math.cos(g.rz),s=Math.sin(g.rz);
    y*=g.sy??1;
    [x,y]=[x*c-y*s,x*s+y*c];
    c=Math.cos(g.rx);s=Math.sin(g.rx);[y,z]=[y*c-z*s,y*s+z*c];
    c=Math.cos(g.ry);s=Math.sin(g.ry);[x,z]=[x*c+z*s,-x*s+z*c];
    const v=[x+g.x,y+g.y,z+g.z];return g.parent?transformed(g.parent,v):v;
  }
  function makePaper(canvas){
    const ctx=canvas.getContext('2d',{alpha:true});
    const pigments=new Map();
    for(const g of model.groups)for(const f of g.faces)if(!pigments.has(f.color))pigments.set(f.color,rgb(f.color));
    let depth,shadow,image,pixels;
    return {name:'纸面投影',draw(s){
      const cssW=canvas.clientWidth,cssH=canvas.clientHeight;if(!cssW||!cssH)return;
      const ratio=Math.min(1,1100/Math.max(cssW,cssH)),w=Math.round(cssW*ratio),h=Math.round(cssH*ratio);
      if(!image||w!==canvas.width||h!==canvas.height){
        canvas.width=w;canvas.height=h;image=ctx.createImageData(w,h);pixels=new Uint32Array(image.data.buffer);
        depth=new Float32Array(w*h);shadow=new Uint8Array(w*h);
      }
      depth.fill(-Infinity);shadow.fill(0);pixels.fill(0);
      const {eye,right,up,span,target}=cameraBasis(s,w,h),scale=w/span;
      const project=v=>{const r=sub(v,target);return [w/2+dot(r,right)*scale,h/2-dot(r,up)*scale,dot(r,eye)];};
      const sky=daylight(s.hour),light=norm(sky.pos),sun=rgb(sky.sun);
      function triangle(a,b,c,color,mask=false){
        const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1],det=ux*vy-uy*vx;
        if(Math.abs(det)<.0001)return;
        const l=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),r=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],c[0])));
        const top=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),bottom=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],c[1])));
        const d1=b[2]-a[2],d2=c[2]-a[2],su=vy/det,sv=-uy/det;
        for(let y=top;y<=bottom;y++){
          const ry=y+.5-a[1],rx=l+.5-a[0];
          let u=(rx*vy-ry*vx)/det,v=(ry*ux-rx*uy)/det;
          for(let x=l;x<=r;x++,u+=su,v+=sv){
            if(u<0||v<0||u+v>1)continue;
            const idx=y*w+x,z=a[2]+u*d1+v*d2;
            if(mask){if(depth[idx]>-Infinity&&z>=depth[idx]-.01)shadow[idx]=1;}
            else if(z>=depth[idx]){depth[idx]=z;pixels[idx]=color;}
          }
        }
      }
      function fillFace(pts,color,mask){for(let i=1;i<pts.length-1;i++)triangle(pts[0],pts[i],pts[i+1],color,mask);}
      const visible=[],shadows=[];
      for(const g of model.groups){
        if(g.visible===false)continue;
        for(const f of g.faces){
          const world=f.pts.map(p=>transformed(g,p)),n=norm(cross(sub(world[1],world[0]),sub(world[2],world[0])));
          if(f.casts&&dot(n,light)>.04)shadows.push(world.map(([x,y,z])=>project([x-y*light[0]/light[1],.03,z-y*light[2]/light[1]])));
          if(dot(n,eye)<-.002)continue;
          const diffuse=Math.max(0,dot(n,light)), front=Math.max(0,dot(n,[.37,.48,.73]));
          const lit=pigments.get(f.color).map((v,i)=>Math.round(clamp(v*(.67+.14*n[1]+.28*diffuse+.14*front)*(1+(sun[i]/255-1)*.40),0,255)));
          const row=[world.map(project),(255<<24)|(lit[2]<<16)|(lit[1]<<8)|lit[0]];
          if(g===model.groups[0])fillFace(...row,false);else visible.push(row);
        }
      }
      for(const poly of shadows)fillFace(poly,0,true);
      for(let i=0;i<shadow.length;i++)if(shadow[i]){
        const off=i*4;image.data[off]*=.76;image.data[off+1]*=.77;image.data[off+2]*=.81;
      }
      for(const row of visible)fillFace(...row,false);
      ctx.putImageData(image,0,0);
    }};
  }
  window.DioramaRenderers={makeThree,makePaper,daylight};
})();
