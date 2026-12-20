import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {analyzeContact} from 'gyeotnun-engine';
const cjs = createRequire(import.meta.url)('gyeotnun-engine');
const read = name=>readFileSync(new URL('../benchmark/'+name,import.meta.url),'utf8');
for (const name of ['pairs','hold','confirm','release']) {
 test(name+' fixture integrity, module parity and source indices',()=>{
  const bytes=read(name+'.json');
  assert.equal(createHash('sha256').update(bytes).digest('hex'),read(name+'.sha256').trim().split(/\s/)[0]);
  for(const x of JSON.parse(bytes)){
    const a=analyzeContact(x.text);
    assert.deepEqual(a,cjs.analyzeContact(x.text));
    for (const e of a.events) for(const span of [e.target.span,e.source?.span,e.verb,e.operator].filter(Boolean)){
      assert(Number.isInteger(span.start)&&Number.isInteger(span.end));
      assert(span.start>=0&&span.end<=x.text.length&&span.start<span.end,x.id);
    }
  }
 });
}
