import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {test} from 'node:test';

const approved=JSON.parse(readFileSync(new URL('../scripts/showcase/sheets.json',import.meta.url),'utf8'));
const dir=new URL('../public/assets/lessons/',import.meta.url);

test('the public course shelf contains just the two pairs of reviewed printable pages',()=>{
  const entries=readdirSync(dir,{recursive:true,withFileTypes:true}).filter(item=>item.isFile());
  assert.equal(entries.length,4);
  const hashes=new Set();
  for(const lesson of ['field','score']){
    for(const audience of ['student','teacher']){
      const file=readFileSync(new URL(lesson+'/'+audience+'.pdf',dir));
      assert.equal(file.subarray(0,5).toString(),'%PDF-');
      const digest=createHash('sha256').update(file).digest('hex');
      assert.equal(digest,approved[lesson+'-class/'+audience+'.pdf']);
      hashes.add(digest);
    }
  }
  assert.equal(hashes.size,4);
});

test('the production CDN keeps teacher and student sheets distinct across both lessons',()=>{
  const config=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'));
  for(const [lesson,title] of [['field','行唐读图课'],['score','八拍里的星光']]){
    for(const [role,who] of [['student','学生页'],['teacher','教师页']]){
      const source='/assets/lessons/'+lesson+'/'+role+'.pdf';
      const matches=config.headers.filter(item=>item.source===source);
      assert.equal(matches.length,1,source);
      const values=matches[0].headers.filter(h=>h.key.toLowerCase()==='content-disposition');
      assert.equal(values.length,1,source);
      const [mode,fallback,localized]=values[0].value.split('; ');
      assert.equal(mode,'attachment');
      assert.equal(fallback,'filename="'+lesson+'-'+role+'.pdf"');
      assert.equal(decodeURIComponent(localized),"filename*=UTF-8''"+title+'-'+who+'.pdf');
    }
  }
});
