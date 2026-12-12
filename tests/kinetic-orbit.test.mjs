import test from 'node:test';
import assert from 'node:assert/strict';
import {OrbitSpin} from '../components/hub-scenes/kinetic-spin.ts';

function swipe(width, fraction, release=155) {
  const spin=new OrbitSpin();
  spin.start(1,0,100);
  spin.move(1,fraction*width,150,width);
  spin.end(1,release);
  return spin;
}

test('drag distance is relative to the width and a new grab stops the spin',()=>{
  const small=swipe(320,.25), large=swipe(720,.25);
  assert.equal(small.angle,large.angle);
  assert.ok(small.angle>0);
  const angle=small.angle;
  small.start(2,50,200);
  small.advance(.1);
  assert.equal(small.angle,angle);
  small.move(2,10,230,320);
  assert.ok(small.angle<angle);
});

test('release coasts in the drag direction with the same damping at 30 and 60 Hz',()=>{
  for(const sign of [-1,1]){
    const a=swipe(360,sign*.1), b=swipe(360,sign*.1);
    const start=a.angle;
    for(let i=0;i<30;i++)a.advance(1/30);
    for(let i=0;i<60;i++)b.advance(1/60);
    assert.ok((a.angle-start)*sign>0);
    assert.ok(Math.abs(a.angle-b.angle)<1e-10);
    assert.ok(Math.abs(a.speed)<.2);
  }
});

test('holding still before release, cancelling and tapping leave no inertia',()=>{
  const held=swipe(360,.3,500), canceled=swipe(360,-.3), tap=swipe(360,0);
  canceled.cancel();
  for(const spin of [held,canceled,tap]){
    const angle=spin.angle;
    spin.advance(.5);
    assert.equal(spin.angle,angle);
    assert.equal(spin.speed,0);
  }
});

test('other pointers cannot steer or end a drag, and simultaneous samples stay bounded',()=>{
  const spin=new OrbitSpin();
  spin.start(1,0,100);
  spin.move(2,60,100,320);
  spin.end(2,100);
  assert.equal(spin.angle,0);
  spin.move(1,400,100,320);
  assert.ok(spin.angle>0);
  assert.ok(spin.speed>0&&spin.speed<=6);
  spin.cancel();
  spin.move(1,0,105,320);
  assert.ok(spin.angle>0);
});
