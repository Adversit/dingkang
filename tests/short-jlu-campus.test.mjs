import test from 'node:test';
import assert from 'node:assert/strict';
import campus from '../lib/short-games/jlu-campus.ts';

function start(mirror=false,reverse=false,reducedMotion=false) {
  const choices = [mirror ? .9 : .1,reverse ? .9 : .1];
  const notes=[];
  const host = {
    random() {assert.ok(choices.length); return choices.shift();},
    reducedMotion,
    chime(...phrase) {notes.push(phrase);},
  };
  return {round:campus.create(host),notes};
}

function tap(round,i) {
  const x=48+66*(i%5),y=114+66*Math.floor(i/5);
  round.pointer('down',x,y);
  round.pointer('up',x,y);
  round.tick(.2);
}

const firstLeg=[21,16,11,12];
const routes=[
  [[11,6,1,0],[13,14,9,4]],
  [[11,10,5,0],[13,8,3,4]],
];

test('四种街区和书单组合都能通过单指或方向键用 16 步送完',()=>{
  for (const [mirror,legs] of routes.entries()) {
    for (const reverse of [0,1]) {
      const outward=legs[reverse];
      const journey=[...firstLeg,...outward,...outward.slice(0,3).reverse(),12,...legs[1-reverse]];
      for (const keyboard of [false,true]) {
        const {round,notes}=start(mirror,reverse,keyboard);
        let last=22;
        for (const [index,i] of journey.entries()) {
          if (keyboard) round.key({'-1':'ArrowLeft',1:'ArrowRight','-5':'ArrowUp',5:'ArrowDown'}[i-last]);
          else tap(round,i);
          last=i;
          if (index===3) assert.match(round.status,/日新楼已签收/);
          if (index===7) assert.ok(round.status.includes((reverse?'教学楼':'图书馆')+'已签收'));
          if (index<15) assert.equal(round.result,undefined);
        }
        assert.equal(round.result.won,true);
        assert.equal(round.score,340);
        assert.equal(notes.length,16);
        assert.match(round.status,/已送 3\/3 · 余 4 步/);
      }
    }
  }
});

test('第 20 步送达优先判胜，终局输入与推进无效',()=>{
  const {round,notes}=start();
  for (const i of [21,22,21,22,...firstLeg,11,6,1,0,1,6,11,12,13,14,9,4]) tap(round,i);
  assert.equal(round.result.won,true);
  assert.equal(round.score,300);
  const status=round.status;
  tap(round,9);
  round.key('ArrowLeft');
  round.tick(20);
  assert.equal(round.status,status);
  assert.equal(notes.length,20);
});

test('错站不交书，步数用完失败，新局从三本书开始',()=>{
  const {round}=start();
  for (const i of [21,16,11,6,1,0]) tap(round,i);
  assert.match(round.status,/请按书单送达/);
  assert.equal(round.score,0);
  for (let i=0;i<7;i++) {tap(round,1);tap(round,0);}
  assert.equal(round.result.won,false);
  assert.match(round.result.text,/还差 3 本/);
  const fresh=start().round;
  assert.equal(fresh.result,undefined);
  assert.match(fresh.status,/已送 0\/3 · 余 20 步 · 送往日新楼/);
});

test('斜向、跨格、取消、边界和路障都不会扣步或重复计分',()=>{
  const {round,notes}=start();
  round.pointer('down',-18,378);
  for (const type of ['move','cancel','up']) round.pointer(type,114,378);
  round.key('Tab');
  round.key('ArrowDown');
  tap(round,16);
  tap(round,12);
  tap(round,17);
  assert.match(round.status,/余 20 步 · 路障/);
  assert.equal(notes.length,1);
  round.key('ArrowRight');
  round.key('ArrowRight');
  round.key('ArrowRight');
  assert.match(round.status,/余 18 步/);
});

test('箭头中心和靠近骑手的边角都能触发对应方向，一次点按只走一格',()=>{
  for (const distance of [20,32,44]) {
    const {round}=start();
    for (const [x,y] of [[180-distance,387],[123,378-distance],[123,312+distance],[114+distance,387]]) {
      round.pointer('down',x,y);
    }
    round.key('ArrowUp');
    assert.match(round.status,/余 16 步 · 路障/);
  }
});

test('首帧和重复绘制不会取随机数、改变进度或发音',()=>{
  const {round,notes}=start();
  const labels=[];
  const ctx={save(){},restore(){},fillRect(){},rotate(){},scale(){},translate(){},
    fillText(text){labels.push(text);}};
  const before=round.status;
  round.draw(ctx);
  round.draw(ctx);
  assert.ok(labels.includes('送往日新楼'));
  assert.equal(round.status,before);
  assert.equal(notes.length,0);
  assert.equal(campus.melody.length,16);
});
