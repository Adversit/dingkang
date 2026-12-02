import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as T from 'three';
import {createSpatialArt} from '../lib/hub/spatial-art.ts';

const production = fs.readFileSync(new URL('../lib/hub/spatial-renderer.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(production, {
  compilerOptions: {module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022},
}).outputText;

class Surface extends EventTarget {
  dataset = {}; children = []; clientWidth = 600; clientHeight = 180;
  setAttribute() {}
  getBoundingClientRect() { return {left:0,top:0,width:this.clientWidth,height:this.clientHeight}; }
  appendChild(child) { child.parentElement=this; this.children.push(child); }
  remove() { this.parentElement.children = this.parentElement.children.filter(item=>item!==this); }
}
function harness(theme, {mobile=false, fail=false}={}) {
  const window = new Surface(), document = new Surface(), reduced = new Surface(), coarse = new Surface();
  Object.assign(window, {innerWidth: mobile ? 390 : 1440, devicePixelRatio: 3, matchMedia: query=>query.includes('coarse') ? coarse : reduced});
  const host = new Surface(), outer = new Surface(), region = new Surface();
  region.appendChild(outer); outer.appendChild(host); host.dataset.renderer='fallback';
  const frames = new Map(), observers = [];
  let next = 0, renderer;
  class Observer {
    constructor(callback){ this.callback=callback; observers.push(this); }
    observe() {} disconnect(){ this.disconnected=true; }
  }
  class Renderer {
    domElement=new Surface(); frames=0;
    constructor(){ if(fail)throw Error('WebGL unavailable'); renderer=this; }
    setPixelRatio(value){ this.dpr=value; } setSize() {} setClearColor() {}
    render(art){ this.art=art; this.frames++; }
    dispose(){ this.disposed=true; } forceContextLoss(){ this.lost=true; }
  }
  const context = vm.createContext({
    window, document, ResizeObserver:Observer, IntersectionObserver:Observer,
    requestAnimationFrame:callback=>{frames.set(++next,callback);return next;},
    cancelAnimationFrame:id=>frames.delete(id),
  });
  const target = {exports:{}};
  vm.compileFunction(compiled, ['require','module','exports'], {parsingContext:context})(
    name=>{assert.equal(name,'./spatial-art');return {createSpatialArt};}, target,target.exports,
  );
  const install=()=>target.exports.installSpatialRenderer({...T, WebGLRenderer:Renderer}, host, theme, true);
  const step=(now)=>{const callbacks=[...frames.values()];frames.clear();for(const fn of callbacks)fn(now);};
  return {install, step, host, document, reduced, coarse, window, frames, observers, get renderer(){return renderer;}};
}

for (const theme of ['classic','night-harbor','kinetic']) {
  test(`${theme} pauses and restores its real scene graph, then releases each shared resource once`, () => {
    const h=harness(theme), controller=h.install(), renderer=h.renderer, resources=new Map();
    assert.equal(renderer.dpr,1.5);assert.equal(h.frames.size,1);assert.equal(h.host.dataset.renderer,'webgl');
    renderer.art.traverse(object=>{
      for(const resource of [object.geometry,object.material].filter(Boolean)){
        if(resources.has(resource))continue;
        resources.set(resource,0);resource.addEventListener('dispose',()=>resources.set(resource,resources.get(resource)+1));
      }
    });
    assert.ok(resources.size>=4);
    if(theme==='night-harbor'){
      assert.equal(renderer.art.children.length,2);
      assert.equal(renderer.art.children[1].geometry.drawRange.count,160);
    }else if(theme==='classic')assert.equal(renderer.art.children.filter(x=>x.isMesh).length,4);
    else assert.ok(renderer.art.getObjectByProperty('type','DirectionalLight'));
    h.step(60); h.step(100);
    controller.setMotion(false);const draws=renderer.frames;
    assert.equal(h.frames.size,0);h.step(140);assert.equal(renderer.frames,draws);
    controller.setMotion(true);h.reduced.matches=true;h.reduced.dispatchEvent(new Event('change'));assert.equal(h.frames.size,0);
    h.reduced.matches=false;h.reduced.dispatchEvent(new Event('change'));
    h.document.hidden=true;h.document.dispatchEvent(new Event('visibilitychange'));assert.equal(h.frames.size,0);
    h.observers[1].callback([{isIntersecting:false}]);
    h.document.hidden=false;h.document.dispatchEvent(new Event('visibilitychange'));assert.equal(h.frames.size,0);
    h.observers[1].callback([{isIntersecting:true}]);assert.equal(h.frames.size,1);
    const lost=new Event('webglcontextlost',{cancelable:true});
    renderer.domElement.dispatchEvent(lost);
    assert.ok(lost.defaultPrevented);assert.equal(h.frames.size,0);assert.equal(h.host.dataset.renderer,'fallback');
    h.coarse.matches=true;h.coarse.dispatchEvent(new Event('change'));
    renderer.domElement.dispatchEvent(new Event('webglcontextrestored'));
    assert.equal(h.host.dataset.renderer,'webgl');assert.equal(renderer.dpr,1.25);assert.equal(h.frames.size,1);
    if(theme==='night-harbor')assert.equal(renderer.art.children[1].geometry.drawRange.count,80);
    controller.dispose();controller.dispose();
    assert.ok(renderer.disposed&&renderer.lost);assert.equal(h.frames.size,0);assert.equal(h.host.children.length,0);
    assert.ok(h.observers.every(obs=>obs.disconnected));assert.ok([...resources.values()].every(count=>count===1));
  });
}
test('narrow viewport caps DPR and an unavailable context leaves the static host usable',()=>{
  const h=harness('classic',{mobile:true});const scene=h.install();
  assert.equal(h.renderer.dpr,1.25);scene.dispose();
  const unsupported=harness('night-harbor',{fail:true});assert.throws(unsupported.install,/WebGL unavailable/);
  assert.equal(unsupported.host.dataset.renderer,'fallback');assert.equal(unsupported.host.children.length,0);
  assert.equal(unsupported.frames.size,0);
});
