import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateStageReleases, latestStage, verifyPromotionEvidence } from '../scripts/stage-releases.mjs';
import { validateSites,validateExport,origin } from '../scripts/static-export.mjs';
import { renderCatalog } from '../scripts/catalog-pages.mjs';
const sourceShop='a'.repeat(40),sourceAdmin='b'.repeat(40),hubSha='c'.repeat(40);
const record=(milestone,revision=1)=>({product:'xk-shop',milestone,revision,dataset:'synthetic-kit-1',pairEvidence:{repository:'xk2022/xk-app-little-me',runId:10,shaShop:sourceShop,shaAdmin:sourceAdmin},roles:['shop','admin'].map((role,i)=>{const slug='xk-shop-'+milestone+'-r'+revision+'-'+role;return {role,slug,repository:role==='shop'?'xk2022/xk-shop-little-me':'xk2022/xk-app-little-me',sourceSha:i?sourceAdmin:sourceShop,sha256:(i?'d':'e').repeat(64),sourceRunId:20+i,artifactUrl:'https://github.com/xk2022/xk-website-showcase/releases/download/'+slug+'/'+slug+'-static.zip',reviewed:true,limitations:['合成資料、無正式後端']} }),status:'candidate',approval:null});
const ledger=()=>({schemaVersion:1,releases:[record('m1'),record('m2')],latest:null});
const registry=l=>l.releases.flatMap(r=>r.roles.map(v=>({slug:v.slug,repository:v.repository,ref:v.sourceSha,listed:false,indexable:false,framework:v.role==='shop'?'next':'interactive',staticArtifact:{sha256:v.sha256,sourceSha:v.sourceSha,url:v.artifactUrl}})));
const approve=r=>{r.status='approved';r.approval={hubSha,runId:99,reviewed:true}};
test('two stages and dual roles retain immutable identity; explicit latest and rollback',()=>{
 const a=ledger(),b=structuredClone(a);approve(b.releases[0]);approve(b.releases[1]);b.latest='m2-r1';
 validateSites(registry(a));validateStageReleases(a,registry(a));validateStageReleases(b,registry(b),{previous:a});
 assert.equal(latestStage(b).milestone,'m2');
 const rollback=structuredClone(b);rollback.latest='m1-r1';validateStageReleases(rollback,registry(rollback),{previous:b});assert.equal(latestStage(rollback).milestone,'m1');
 const archived=structuredClone(rollback);archived.releases[1].status='archived';validateStageReleases(archived,registry(archived),{previous:rollback});assert.equal(registry(archived).length,4);
});
for(const [label,mutate] of [
 ['duplicate version',l=>l.releases.push(structuredClone(l.releases[0]))],
 ['wrong digest',l=>l.releases[0].roles[0].sha256='bad'],
 ['unreviewed materials',l=>l.releases[0].roles[0].reviewed=false],
 ['incorrect role repo',l=>l.releases[0].roles[1].repository='xk2022/xk-app-little-me-inventory'],
 ['wrong pair SHA',l=>l.releases[0].pairEvidence.shaShop='f'.repeat(40)],
 ['candidate latest',l=>l.latest='m1-r1'],
 ['missing role',l=>l.releases[0].roles.pop()],
 ['unauthorized approval',l=>{approve(l.releases[0]);l.releases[0].approval.reviewed=false}],
])test('reject '+label,()=>{const l=ledger();mutate(l);assert.throws(()=>validateStageReleases(l,registry(l)));});
test('reject silent overwrite, deletion, unmatched registry, and direct promotion',()=>{
 const l=ledger(),edited=structuredClone(l);edited.releases[0].roles[0].sha256='f'.repeat(64);
 assert.throws(()=>validateStageReleases(edited,registry(edited),{previous:l}),/historical/);
 const removed=structuredClone(l);removed.releases.shift();assert.throws(()=>validateStageReleases(removed,registry(removed),{previous:l}),/historical/);
 const reg=registry(l);reg[0].staticArtifact.sha256='f'.repeat(64);assert.throws(()=>validateStageReleases(l,reg),/registry mismatch/);
 const p=structuredClone(l);approve(p.releases[0]);assert.throws(()=>validateStageReleases(p,registry(p),{previous:{schemaVersion:1,releases:[],latest:null}}),/first deploy/);
});
test('promotion requires prior successful exact main deployment and live role verification',async()=>{
 const a=ledger(),b=structuredClone(a);approve(b.releases[0]);b.latest='m1-r1';
 const request=async url=>url.includes('/attempts/')?{jobs:[{name:'verify-stage',conclusion:'success',steps:[{name:'Verify published stage role assets and browser flow',conclusion:'success'}]}]}:url.includes('/contents/')?{content:Buffer.from(JSON.stringify(a)).toString('base64')}:{head_sha:hubSha,head_branch:'main',path:'.github/workflows/deploy.yml',event:'push',status:'completed',conclusion:'success',run_attempt:1};
 await verifyPromotionEvidence(b,a,request);
 await assert.rejects(()=>verifyPromotionEvidence(b,a,async url=>url.includes('/attempts/')?{jobs:[]}:request(url)),/missing live/);
 await assert.rejects(()=>verifyPromotionEvidence(b,a,async url=>url.includes('/contents/')?{content:Buffer.from(JSON.stringify({releases:[]})).toString('base64')}:request(url)),/exact candidate/);
 await assert.rejects(()=>verifyPromotionEvidence(b,a,async()=>({head_sha:hubSha,conclusion:'failure'})),/successful main/);
});
test('two stages / two roles validate isolated static base paths and offline CSP',async()=>{
 const l=ledger(),dir=await mkdtemp(join(tmpdir(),'stage-fixtures-'));
 try{
  for(const s of registry(l)){
   const root=join(dir,s.slug),assets=s.framework==='next'?'_next/static':'assets';
   await mkdir(join(root,assets),{recursive:true});
   await writeFile(join(root,assets,'app.js'),'');await writeFile(join(root,assets,'style.css'),'');
   const html='<html><head><meta name="robots" content="noindex,nofollow"><meta http-equiv="Content-Security-Policy" content="default-src \'self\'; connect-src \'none\'; form-action \'none\'; object-src \'none\'; base-uri \'none\'"><link rel="canonical" href="'+origin+'/'+s.slug+'/"><link rel="stylesheet" href="/'+s.slug+'/'+assets+'/style.css"><script type="module" src="/'+s.slug+'/'+assets+'/app.js"></script></head><body><h1>合成展示</h1></body></html>';
   await writeFile(join(root,'index.html'),html);await validateExport(root,s);
   await writeFile(join(root,'index.html'),html.replace("connect-src 'none'","connect-src *"));await assert.rejects(()=>validateExport(root,s),/CSP/);
   await writeFile(join(root,'index.html'),html.replace('src="/'+s.slug,'src="/other'));await assert.rejects(()=>validateExport(root,s));
  }
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('render only approved versions and explicit latest; no candidate links',async()=>{
 const catalog=JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../config/catalog.json',import.meta.url),'utf8'));
 const l=ledger();approve(l.releases[0]);l.latest='m1-r1';
 const existing=JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../config/showcases.json',import.meta.url),'utf8'));
 const stages=registry(l);const pages=renderCatalog(catalog,[...existing.filter(d=>!d.slug.startsWith('xk-shop-m1-r1-')), ...stages],[],{stageLedger:l});
 assert.doesNotMatch(pages.get('products/xk-shop/m1/index.html'),/href="\/xk-shop-m1-r1-shop\//);
 assert.doesNotMatch(pages.get('products/xk-shop/m2/index.html'),/href="\/xk-shop-m2-r1-shop\//);
 assert.doesNotMatch(pages.get('products/xk-shop/latest/index.html'),/href="\/xk-shop-m1-r1-admin\//);
 for (const {slug} of l.releases[0].roles) {
  for (const html of pages.values()) assert(!html.includes('/'+slug+'/'));
  assert(!pages.has(slug+'/index.html'));
  assert(!pages.has('demo-return/'+slug+'/index.html'));
 }
});
