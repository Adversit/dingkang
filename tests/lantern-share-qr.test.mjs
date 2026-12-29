import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {build} from 'vite';
import * as aperture from '../lib/aperture/recipe.ts';
import * as instrument from '../lib/astra/instrument.ts';
import * as meetingCard from '../lib/hub/meeting-card.ts';
import * as theme from '../lib/hub/theme.ts';
import * as publications from '../lib/hub/public-works.ts';
import {portfolioPath,works} from '../lib/hub/portfolio.ts';

function compile(path) {
  const code=readFileSync(new URL(path,import.meta.url),'utf8');
  return ts.transpileModule(code,{compilerOptions:{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,
  }}).outputText;
}

const upstream=compile('../lib/hub/vendor/qrcodegen.ts');
const recipe={};
runInNewContext(compile('../lib/porcelain/recipe.ts'),{exports:recipe,URLSearchParams,require:key=>{
  assert.equal(key,'../astra/instrument');
  return instrument;
}});
const musicBox={};
runInNewContext(compile('../lib/astra/music-box-link.ts'),{exports:musicBox,URLSearchParams,require:key=>{
  assert.equal(key,'./instrument');
  return instrument;
}});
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
  // Observe the actual bytes, including their order when several segments share a symbol.
  const encode=vendor.QrCode.encodeSegments.bind(vendor.QrCode);
  vendor.QrCode.encodeSegments=(segments,...args)=>{
    links.push(segments.map(segment=>{
      assert.equal(segment.mode,vendor.Mode.BYTE);
      const bytes=Buffer.alloc(segment.numChars);
      segment.getData().forEach((bit,i)=>{bytes[i>>3]|=bit<<(7-i%8);});
      return bytes.toString('utf8');
    }).join(''));
    return encode(segments,...args);
  };
  runInNewContext(share,{exports:adapter,URL,location:new URL(origin),require:key=>{
    if(key==='../aperture/recipe')return aperture;
    if(key==='../porcelain/recipe')return recipe;
    if(key==='../astra/music-box-link')return musicBox;
    if(key==='./theme')return theme;
    if(key==='./meeting-card')return meetingCard;
    if(key==='./public-works')return publications;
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

test('a reading card can encode exactly one published first chapter without page or identity fields',()=>{
  for(const origin of [production,'http://127.0.0.1:49421']){
    const {draw,links}=painter(origin);
    for(const book of publications.sampleBooks){
      assert.equal(draw(book.href),true,book.name);
      assert.equal(links.at(-1),origin+'/apps/novel-studio/shelf.html?book='+book.id);
    }
    const path='/apps/novel-studio/shelf.html';
    const book=path+'?book=whale';
    const wrong=[path,path+'?book=mine',path+'?book=%77hale',path+'?book=Whale',
      path+'?book=whale&book=snow',book+'#',book+'#first',book+'&owner=1',book+'&style=classic',
      'https://outside.example'+book,origin.replace('://','://name@')+book];
    const blocked=painter(origin);
    for(const href of wrong)assert.equal(blocked.draw(href),false,href);
    assert.deepEqual(blocked.links,[]);
    assert.deepEqual(blocked.tiles,[]);
    assert.equal(painter('https://preview.example').draw(book),false);
  }
});

test('QR works only for specific public product URLs and a finite set of fields',()=>{
  const {draw,links}=painter();
  for(const route of [
    '/?app=xilizhuang-koutou','/?space=play&app=xilizhuang-koutou&style=cozy',
    ...['route','village','town','lake','ride','sandbox','flight','kite','pool','cards','ridge','guardian','indigo','echo','ferry','touhu'].map(place=>'/?app=xilizhuang-koutou&map='+place),
    '/?space=play&style=night-harbor&app=xilizhuang-koutou&map=lake',
    '/?space=play&demo=astra&indigo=1','/?space=play&demo=astra&indigo=65534',
    '/?space=play&demo=porcelain&lens=1.0.57.43.92.02354213&shape=pear&glaze=snow',
    base,base+'&style=night-harbor','/?space=play&demo=lantern&beacon=c30',
    '/?space=play&demo=lantern&beacon=d20240229',
    '/?space=play&demo=lantern&beacon=w0000','/?space=play&demo=lantern&beacon=w9999&style=kinetic',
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
    ...['','village&map=town','town&lat=38.6','Lake','%2Fpath','town%20','constructor','__proto__']
      .map(map=>'/?app=xilizhuang-koutou&map='+map),
    '/?space=play&demo=astra&map=town','/?space=portfolio&view=show&work=hometown&map=lake',
    '/?space=portfolio&view=show&work=demo','/?space=portfolio&view=show&work=research&name=guest',
    '/?space=play&demo=tide&beacon=c01','/?space=play&demo=astra&lens=not-allowed',
    ...['w','w000','w00000','w-001','w1e99','w0001%20','W1234','w0001&beacon=w0000']
      .map(code=>'/?space=play&demo=lantern&beacon='+code),
    ...['lens=1.1.100.10.138.66666668','lens=1.0.57.43.92.02354213&glaze=private','shape=pear&title=sample',
      'lens=1.0.57.43.92.02354213&shape=pear&glaze=snow&style=classic','shape=pear&glaze=snow&beacon=c01',
      'lens=1.0.57.43.92.02354213&shape=pear&glaze=snow&indigo=12','glaze=snow&shape=pear',
      'shape=pear&shape=bowl','shape=pear&lens=1.0.57.43.92.02354213&glaze=snow&draft=d'].map(v=>'/?space=play&demo=porcelain&'+v),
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

test('portfolio QR has the original address and whole dark cells and margins at both source and display sizes',()=>{
  for(const origin of [production,'http://127.0.0.1:49331','http://localhost:49331']){
    const {draw,tiles,links,ctx}=painter(origin);
    ctx.getTransform=()=>({a:1,b:0,c:0,d:1,e:0,f:0});
    ctx.canvas={width:360,height:360};
    for(const item of works)for(const {id} of theme.hubThemes){
      const path=portfolioPath(id,item.id);
      tiles.length=0;
      assert.ok(draw(path,0,0,360));
      assert.equal(links.at(-1),origin+path);
      const [background,...modules]=tiles;
      assert.deepEqual(background,[0,0,360,360]);
      const step=modules[0][2];
      assert.ok(step>=6);
      for(const [x,y,w,h] of modules){
        assert.ok([x,y,w,h].every(n=>Number.isInteger(n/3)),path);
        assert.ok(w===step&&h===step);
        assert.ok(Math.min(x,y,360-x-w,360-y-h)>=4*step);
      }
    }
  }
});

test('non-portfolio symbols retain all original cells at their export sizes',()=>{
  const vendor={};
  runInNewContext(upstream,{exports:vendor});
  const lens=instrument.encodeLens(instrument.presets[0]);
  for(const [path,size,ecc] of [
    [base,288,vendor.Ecc.MEDIUM],
    ['/?space=play&demo=lantern&beacon=w0000&style=night-harbor',288,vendor.Ecc.MEDIUM],
    ['/?space=play&demo=music-box&lens='+lens,444,vendor.Ecc.MEDIUM],
    ['/?space=play&demo=porcelain&lens='+lens+'&shape=plum&glaze=midnight',352,vendor.Ecc.QUARTILE],
    ['/?app=xilizhuang-koutou&map=ride',360,vendor.Ecc.MEDIUM],
  ]){
    const {draw,tiles,ctx}=painter();
    ctx.getTransform=()=>({a:1,b:0,c:0,d:1,e:0,f:0});
    assert.ok(draw(path,0,0,size));
    const qr=vendor.QrCode.encodeText(production+path,ecc);
    const step=Math.floor(size/(qr.size+8));
    const border=Math.floor((size-qr.size*step)/2);
    const expected=[[0,0,size,size]];
    for(let y=0;y<qr.size;y++)for(let x=0;x<qr.size;x++){
      if(qr.getModule(x,y))expected.push([border+x*step,border+y*step,step,step]);
    }
    assert.deepEqual(tiles,expected,path);
  }
});

test('Porcelain shares only the public eight-note recipe for all glazes and shapes',()=>{
  const {draw,links}=painter();
  const initial=instrument.presets[0];
  for(const shape of recipe.shapes)for(const glaze of recipe.glazes)for(const lens of instrument.presets){
    const item=recipe.tune({shape,glaze,lens},2,7);
    const path=recipe.porcelainPath({...item,visitor:'not-shared',photo:'private.png'});
    assert.equal(path,'/?space=play&demo=porcelain&lens='+instrument.encodeLens(item.lens)+'&shape='+shape+'&glaze='+glaze);
    const {recipe:read,issue}=recipe.readRecipe(new URL(path,production).searchParams);
    assert.equal(issue,false);
    assert.equal(recipe.porcelainPath(read),path);
    assert.equal(draw(path),true);
    assert.equal(links.at(-1),production+path);
    assert.equal(read.lens.notes[2],7);
    assert.equal(recipe.tune(item,2,7),item);
    assert.equal(recipe.nextTune({shape,glaze,lens}).lens,instrument.presets[(instrument.presets.indexOf(lens)+1)%3]);
  }
  assert.equal(instrument.encodeLens(initial),'1.0.57.43.92.02354213');
});

test('Porcelain malformed or duplicated fields yield the announced default and never a QR',()=>{
  const {draw,links}=painter();
  for(const query of ['shape=pear&shape=pear','glaze=jade&glaze=snow','shape=__proto__','glaze=blue',
      'lens=1.2.0.0.145.12233445','lens=1.3.22.32.69.81345678','lens=&lens=','lens=1.0.98.57.93.1357']){
    const {recipe:restored,issue}=recipe.readRecipe(new URLSearchParams(query));
    assert.equal(issue,true,query);
    assert.equal(restored.lens,instrument.presets[0]);
    assert.equal(restored.shape,'plum');
    assert.equal(restored.glaze,'midnight');
    assert.equal(draw('/?space=play&demo=porcelain&'+query),false);
  }
  assert.equal(links.length,0);
});

test('a paper roll shares just its one canonical public lens and no player state',()=>{
  const {draw,links,tiles}=painter();
  const prefix='/?space=play&demo=music-box';
  for (const lens of [...instrument.presets,{...instrument.presets[0],notes:Array(8).fill(0)}]) {
    const path=prefix+'&lens='+instrument.encodeLens(lens);
    assert.equal(draw(path),true);
    assert.equal(links.at(-1),production+path);
    assert.equal(painter('http://localhost:49300').draw(path),true);
  }
  const code=instrument.encodeLens(instrument.presets[0]);
  const before=tiles.length;
  for(const path of [
    prefix,prefix+'&lens=',prefix+'&lens=1.0.57.43.92.00000008',
    '/?demo=music-box&space=play&lens='+code,
    ...['&style=cozy','&via=show','&indigo=1','&shape=bowl','&lens='+code,'&image=private','&user=test','#hidden']
      .map(end=>prefix+'&lens='+code+end),
  ]) assert.equal(draw(path),false,path);
  assert.equal(tiles.length,before);
});

test('only reviewed meet fragments with exact times can appear on invitation images',()=>{
  const {draw,links,tiles}=painter();
  const href='/meet#1-20261231-60-00900-01400-11015';
  assert.equal(draw(href),true);
  assert.deepEqual(links,[production+href]);
  const used=tiles.length;
  for(const path of ['/meet','/meet#1-20260230-60-00900','/meet#1-20261231-60-00900-00915',
    '/meet#1-20261231-60-00900-61900-71900','/meet#1-20261231-60-00900%0A',
    href+'&id=private',href.replace('/meet','/meet?note=private'),href.replace('/meet','/?space=personal'),
    'https://elsewhere.example'+href,'https://a:b@dingkang.vercel.app'+href]) assert.equal(draw(path),false,path);
  assert.equal(tiles.length,used);
  assert.equal(painter('https://elsewhere.example').draw(href),false);
});

test('a lens placard links to four enumerated settings, never an engraving',()=>{
  const {draw,links,tiles}=painter();
  for (const code of ['1.0.0.0.0','1.3.7.1.5','1.2.3.1.3']) {
    const path='/studio/aperture#lens='+code;
    assert.equal(draw(path),true);
    assert.equal(links.at(-1),production+path);
    assert.equal(painter('http://localhost:49441').draw(path),true);
  }
  const path='/studio/aperture#lens=1.2.6.1.3';
  const used=tiles.length;
  for (const bad of ['/studio/aperture','/studio/aperture#lens=1.0.0.1.6',path+'&text=private',path+'#private',
    path.replace('#','?engrave=private#'),path.replace('#','?#'),path.replace('#','/#'),
    path.replace('1.2.6','1.2.8'),'https://elsewhere.example'+path,'https://a:b@dingkang.vercel.app'+path]) {
    assert.equal(draw(bad),false,bad);
  }
  assert.equal(tiles.length,used);
  assert.equal(painter('https://elsewhere.example').draw(path),false);
});
