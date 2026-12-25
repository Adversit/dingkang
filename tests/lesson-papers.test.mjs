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
