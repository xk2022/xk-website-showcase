import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateCatalog, publicDemoLinks } from '../scripts/catalog.mjs';
const read = async path => JSON.parse(await readFile(new URL(path,import.meta.url),'utf8'));
const catalog = await read('../config/catalog.json');
const registry = await read('../config/showcases.json');
const fixture = await read('./fixtures/catalog.synthetic.json');
const sample = [{slug:'fixture-products',listed:true,indexable:false}];
const approved = () => {
  const x = structuredClone(fixture), e=x.entries[0], m=e.milestones[0];
  const shot={path:'/fixture-products/_showcase-preview.jpg',alt:'合成畫面',source:'fixture-products',rights:'synthetic-fixture'};
  Object.assign(e,{status:'approved-demo',publishedDemoRef:'fixture-products',screenshot:shot});
  Object.assign(m,{status:'approved-demo',releaseDate:'2026-11-30',acceptanceSummary:'合成測試',demoRefs:['fixture-products'],sourceReleaseRefs:['fixture-products'],screenshots:[shot]});
  return x;
};
test('production catalog validates against unchanged registry; fixture covers four collections',()=>{
  validateCatalog(catalog,registry);
  assert.equal(new Set(fixture.entries.map(x=>x.collection)).size,4);
  assert.deepEqual(publicDemoLinks(fixture,sample,{fixture:true}),[]);
});
test('only approved public references yield links',()=>{
  assert.deepEqual(publicDemoLinks(approved(),sample,{fixture:true}),[{id:'fixture-products',href:'/fixture-products/',milestones:[{id:'m1',hrefs:['/fixture-products/']}]}]);
});
for (const [name, mutate] of [
  ['duplicate id', x=>x.entries[1].id=x.entries[0].id],
  ['duplicate slug', x=>x.entries[1].slug=x.entries[0].slug],
  ['reserved slug', x=>x.entries[1].slug='products'],
  ['invalid slug', x=>x.entries[1].slug='../private'],
  ['unknown related', x=>x.entries[0].relatedIds=['missing']],
  ['private relation', x=>{x.entries[1].visibility='draft';x.entries[0].relatedIds=[x.entries[1].id]}],
  ['unknown field', x=>x.entries[0].customerEmail='synthetic@example.invalid'],
  ['unknown demo', x=>x.entries[0].publishedDemoRef='missing'],
  ['unapproved link', x=>x.entries[1].publishedDemoRef='fixture-products'],
  ['index escalation', x=>x.entries[0].indexPolicy='index'],
  ['draft link', x=>x.entries[0].visibility='draft'],
  ['duplicate milestone', x=>x.entries[0].milestones.push(structuredClone(x.entries[0].milestones[0]))],
  ['invalid date', x=>x.entries[0].milestones[0].releaseDate='2026-02-30'],
  ['wrong source provenance', x=>x.entries[0].milestones[0].sourceReleaseRefs=['missing']],
  ['foreign screenshot', x=>x.entries[0].screenshot.path='/other/_showcase-preview.jpg'],
  ['unapproved rights', x=>x.entries[0].screenshot.rights='unknown'],
  ['unapproved milestone', x=>x.entries[0].milestones[0].status='planned'],
]) test('reject '+name,()=>{const x=approved();mutate(x);assert.throws(()=>validateCatalog(x,sample,{fixture:true}));});
test('unlisted demo, synthetic rights in production, and proposal indexing rejected',()=>{
  assert.throws(()=>validateCatalog(approved(),[{...sample[0],listed:false}],{fixture:true}));
  assert.throws(()=>validateCatalog(approved(),sample));
  const x=approved();x.entries[0].indexPolicy='index';
  assert.throws(()=>validateCatalog(x,[{...sample[0],indexable:true,status:'proposal'}],{fixture:true}));
});

test('SC-005 covers every legacy registry identity without promoting client drafts',()=>{
 const fixed=new Set(['xk-shop-m1-r1-shop','xk-shop-m1-r1-admin']);
 assert.deepEqual(catalog.entries.filter(e=>e.id!=='xk-shop').map(e=>e.id).sort(),registry.filter(d=>!fixed.has(d.slug)).map(d=>d.slug).sort());
 for(const e of catalog.entries.filter(e=>e.collection==='clients')){assert.equal(e.visibility,'draft');assert.equal(e.indexPolicy,'noindex');assert.equal(e.publishedDemoRef,null);}
});
