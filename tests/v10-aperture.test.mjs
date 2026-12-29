import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {Euler,Vector3} from 'three';
import ts from 'typescript';
import * as recipe from '../lib/aperture/recipe.ts';

const poses={};
const source=readFileSync(new URL('../lib/aperture/pose.ts',import.meta.url),'utf8');
runInNewContext(ts.transpileModule(source,{compilerOptions:{
  target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,
}}).outputText,{exports:poses,require(key){assert.equal(key,'./recipe');return recipe;}});

const {
  aperturePath, readAperture, sample, engrave,
  stops, finishes, parts, hole, blur, positions, tour, atStop,
}=recipe;

test('round-trips the 384 public exhibits and never carries a signature or camera angle', () => {
  const links = new Set();
  for (let finish = 0; finish < finishes.length; finish++) {
    for (let stop = 0; stop < stops.length; stop++) {
      for (const focus of [0, 1]) {
        for (let part = 0; part <= parts.length; part++) {
          const data = {finish, stop, focus, part};
          const path = aperturePath({...data, engraving:'藏品', pitch:1.2});
          assert.equal(path, '/studio/aperture#lens=1.' + [finish,stop,focus,part].join('.'));
          assert.deepEqual(readAperture(path.slice(path.indexOf('#'))), data);
          links.add(path);
        }
      }
    }
  }
  assert.equal(links.size, 384);
});

test('rejects alternate versions, invalid states, encoding tricks and all appended text', () => {
  for (const hash of ['', '#', 'lens=1.0.0.0.0', '#lens=1.0.0.0.0\n', '#LENS=1.0.0.0.0',
    ...['0.0.0.0.0', '1.4.0.0.0', '1.0.8.1.0', '1.0.0.2.3', '1.0.0.0.6', '1.0.0.00.0', '1.0.1.0',
      '1.0.1.0.0.1', '1.-1.0.0.0', '1.%30.0.0.0', '1.0.0.0.0#note', '1.0.0.0.0&lens=1.0.0.0.0',
      '1.0.0.0.0&name=x', '1.0.0.0.0?name=x', '1.0.0.0.0%00'].map(code=>'#lens='+code)]) {
    assert.equal(readAperture(hash), null, hash);
  }
});

test('engraving stays a bounded single line without direction overrides', () => {
  assert.equal(engrave('  \n \u202e  '),'');
  assert.equal(engrave('  迟日 \n A \t B   '),'迟日 A B');
  assert.equal(engrave('光\u202e影\ufeff'), '光影');
  assert.equal(engrave('123456789🎐额外'), '123456789🎐');
  assert.equal(engrave('e\u0301'), 'é');
});

test('opening and blur both narrow across the range, and the subject in focus stays sharp', () => {
  assert.deepEqual(stops, [1.4, 2, 2.8, 4, 5.6, 8, 11, 16]);
  assert.equal(hole(0), 1);
  assert.equal(hole(7), 1.4/16);
  for (let i=0; i<stops.length; i++) {
    for (const focus of [0,1]) {
      assert.equal(blur(i,focus,focus),0);
      assert.ok(blur(i,focus,1-focus)>0);
      if (i) {
        assert.ok(hole(i-1) > hole(i));
        assert.ok(blur(i-1,focus,1-focus) > blur(i,focus,1-focus));
      }
    }
  }
});

test('assembly separates in a front-to-back wave without reversing a gap', () => {
  const gaps = t => {
    const z = positions(t);
    assert.equal(z.length,5);
    return z.slice(0,4).map((item,i)=>item-z[i+1]);
  };
  const closed = gaps(0), open = gaps(1);
  const middle = gaps(.45);
  assert.ok(middle[0]>closed[0] && middle[3]===closed[3]);
  for(let i=0;i<4;i++) assert.ok(open[i]-closed[i]>1);
  let last=closed;
  for (let step=1;step<=100;step++) {
    const current = gaps(step*.01);
    assert.ok(current.every((g,i) => g+1e-8 >= last[i]));
    last=current;
  }
  assert.deepEqual(positions(-1),positions(0));
  assert.deepEqual(positions(2),positions(1));
});

test('the shop loop visits each assembly, switches subject and aperture, preserves finish and ends whole', () => {
  const draft = {...sample, stop:4, part:3, finish:2, focus:1};
  const loop = tour.map((_,i)=>atStop(draft,i));
  assert.equal(loop[0].part,0);
  assert.equal(loop.at(-1).part,0);
  assert.deepEqual([...new Set(loop.map(item=>item.part))],[0,1,2,3,4,5]);
  assert.equal(new Set(loop.map(item=>item.focus)).size,2);
  assert.ok(loop.every(item=>item.finish===draft.finish));
  assert.ok(loop.some(item=>item.stop===0) && loop.some(item=>item.stop===7));
  assert.deepEqual(draft,{finish:2,stop:4,part:3,focus:1});
});

test('framing contains all five cylinders from edge-on to face-on at desktop, compact and print sizes', () => {
  const {projection,shot}=poses;
  let views=0;
  for(const [w,h] of [[1440,690],[309,143],[1660,878],[1920,1600]]) {
    for(const part of [0,1,2,3,4,5]) {
      const view=shot({...sample,part},'');
      assert.equal(view.part,part);
      assert.equal(view.open,part?1:0);
      for(const yaw of [view.yaw,-Math.PI,-Math.PI/2,-.02,0,1.3,4.1]) {
        for(const pitch of [view.pitch,-1.25,0,1.25]) {
          const board=projection({...view,yaw,pitch},w,h);
          const rotation=new Euler(pitch,yaw,view.roll,'ZXY');
          assert.equal(board.mark,part?board.groups[part-1]:null);
          for(const {x,y,r,d,z,lift} of board.groups) {
            const point=(a,b,c)=>{
              const v=new Vector3(a,b+lift,c+z).applyEuler(rotation);
              return [.5+(v.x+board.x)/board.scale/w,.5-(v.y+board.y)/board.scale/h];
            };
            const center=point(0,0,0);
            assert.ok(Math.hypot(x-center[0],y-center[1])<1e-8);
            for(let step=0;step<32;step++) {
              const theta=step*Math.PI/16;
              for(const depth of [-d,d]) {
                const uv=point(r*Math.cos(theta),r*Math.sin(theta),depth);
                assert.ok(uv.every(n=>n>.03 && n<.97));
              }
            }
          }
          views++;
        }
      }
    }
  }
  assert.equal(views,672);
});

test('the iris keeps its axial position during a partial split and the projection is continuous',()=>{
  let previous;
  for(let n=0;n<=200;n++) {
    const view=poses.shot({...sample,part:3},'');
    const frame=poses.projection({...view,open:n/200},334,198);
    const [front,,middle,,end]=frame.groups;
    assert.equal(middle.z,-.21);
    assert.equal(frame.mark,middle);
    assert.ok(middle.x>front.x && middle.x<end.x);
    if(previous) {
      assert.ok(Math.hypot(middle.x-previous.x,middle.y-previous.y)<.01);
    }
    previous=middle;
  }
});
