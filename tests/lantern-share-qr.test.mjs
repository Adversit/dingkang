import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {build} from 'vite';

function compile(path) {
  const code=readFileSync(new URL(path,import.meta.url),'utf8');
  return ts.transpileModule(code,{compilerOptions:{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,
  }}).outputText;
}

const upstream=compile('../lib/hub/vendor/qrcodegen.ts');
const share=compile('../lib/hub/share-qr.ts');
const production='https://dingkang.vercel.app';
const base='/?space=play&demo=lantern&beacon=c01';

test('the minified offline QR chunk retains its upstream copyright and full MIT terms',async()=>{
  const result=await build({
    configFile:false,publicDir:false,logLevel:'error',
    build:{write:false,minify:true,rollupOptions:{
      input:fileURLToPath(new URL('../lib/hub/share-qr.ts',import.meta.url)),preserveEntrySignatures:'strict',
    }},
  });
  const script=result.output.find(entry=>entry.type==='chunk').code;
  assert.match(script,/Copyright \(c\) Project Nayuki/);
  assert.match(script,/Permission is hereby granted/);
  assert.match(script,/in connection with the Software/);
  assert.doesNotMatch(script,/\bfetch\(|XMLHttpRequest|sendBeacon/);
});

function painter(origin=production) {
  const adapter={},vendor={},tiles=[],links=[];
  runInNewContext(upstream,{exports:vendor});
  const encode=vendor.QrCode.encodeText.bind(vendor.QrCode);
  vendor.QrCode.encodeText=(target,ecc)=>{links.push(target);return encode(target,ecc);};
  runInNewContext(share,{exports:adapter,URL,location:new URL(origin),require:key=>{
    assert.equal(key,'./vendor/qrcodegen');
    return vendor;
  }});
  const ctx={
    canvas:{width:1080,height:1440},
    getTransform:()=>({a:2,b:0,c:0,d:2,e:10,f:14}),
    save(){},restore(){},setTransform(){},
    fillRect(...rect){tiles.push(rect);},
  };
  return {links,tiles,ctx,draw:(path,x=16,y=20,size=120)=>adapter.drawShareQr(ctx,path,x,y,size)};
}

test('QR works only for specific public product URLs and a finite set of fields',()=>{
  const {draw,links}=painter();
  for(const route of [
    '/?app=xilizhuang-koutou','/?space=play&app=xilizhuang-koutou&style=cozy',
    '/?space=play&demo=astra&indigo=1','/?space=play&demo=astra&indigo=65534',
    base,base+'&style=night-harbor','/?space=play&demo=lantern&beacon=c30',
    '/?space=play&demo=lantern&beacon=d20240229',
    ...['lantern','tide','bloom','astra'].map(x=>'/?space=play&demo='+x),
    ...['agent','astra','research','hometown'].map(x=>'/?space=portfolio&view=show&work='+x+'&style=kinetic'),
  ]){
    assert.ok(draw(route),route);
    assert.equal(links.at(-1),production+route);
  }
  assert.ok(draw(new URL(base+'&style=classic',production)));
  for(const origin of ['http://127.0.0.1:5175','http://localhost:5173','http://[::1]:5175']){
    const local=painter(origin);
    assert.ok(local.draw(base));
    assert.equal(local.links[0],origin+base);
    assert.equal(local.draw(production+base),false);
  }
});

test('QR rejects private data, unsupported sites, fake lookalikes, repetitions and invalid dates before painting',()=>{
  const {draw,tiles,links}=painter();
  for(const route of [
    'https://outside.example'+base, 'https://dingkang.vercel.app.other.example'+base,
    'https://demo@dingkang.vercel.app'+base, 'file:///index.html', 'data:,test',
    '/private'+base, base+'#hidden', base+'&email=value',base+'&beacon=c01',base+'&style=night',
    base+'&style=cozy&style=classic',base+'&user=visitor',base+'&%75ser=visitor',base+'&indigo=9',
    '/?app=xilizhuang-koutou&demo=astra','/?space=personal','/?space=portfolio&work=agent',
    '/?space=portfolio&view=show&work=demo','/?space=portfolio&view=show&work=research&name=guest',
    '/?space=play&demo=tide&beacon=c01','/?space=play&demo=astra&lens=not-allowed',
    ...['0','65535','0001','-3','1.25','a'].map(value=>'/?space=play&demo=astra&indigo='+value),
    ...['','c31','c00','d20260229','d20241131','d2024063'].map(value=>'/?space=play&demo=lantern&beacon='+value),
  ])assert.equal(draw(route),false,route);
  assert.deepEqual(links,[]);
  assert.deepEqual(tiles,[]);
  for(const origin of ['file:///index.html','http://dingkang.vercel.app','https://preview.example','https://localhost.example']){
    assert.equal(painter(origin).draw(base),false);
  }
});

test('scaled export aligns dark modules to whole pixels and reserves all four quiet-zone margins',()=>{
  const {draw,tiles,ctx}=painter();
  assert.equal(draw(base,-50,20),false);
  assert.equal(draw(base,20,20,8),false);
  assert.equal(draw(base,820,30),false);
  assert.equal(draw(base,20,Number.NaN),false);
  assert.deepEqual(tiles,[]);
  assert.ok(draw(base));
  const [background,...modules]=tiles;
  assert.deepEqual(background,[42,54,240,240]);
  assert.ok(modules.length>300);
  for(const [x,y,w,h] of modules){
    assert.ok([x,y,w,h].every(Number.isInteger));
    assert.equal(w,h);
    assert.ok(x>=42+w*4&&y>=54+h*4);
    assert.ok(x+w<=282-w*4&&y+h<=294-h*4);
  }
  ctx.getTransform=()=>({a:1,b:1,c:0,d:1,e:0,f:0});
  assert.equal(draw(base),false);
});
