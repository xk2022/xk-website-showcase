import { readFile, writeFile, mkdir, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import { prepareSnapshots, validatePublicationRun } from './preserve-published-snapshots.mjs';
import { materializeStaticArtifact } from './static-artifact.mjs';
import { validateExport } from './static-export.mjs';
const fixed={repository:'xk2022/xk-website-showcase',runId:46363277110,runAttempt:1,hubSha:'cb617fb706f692ec03ff97da4517aa830e742add',artifactId:15350414794,artifactSha256:'cd938513fbf4741343208a068fa5826b48948fa70a77dcf38c69dd1a2e47e71f'};
const registry=JSON.parse(await readFile(new URL('../config/showcases.json',import.meta.url),'utf8'));
const roles=[{role:'shop',old:'little-me-shop',slug:'xk-shop-m1-r1-shop',sourceSha:'94d8e925b4ece72e21fe6185f424916da2f2c257',repository:'xk2022/xk-shop-little-me',sourceRunId:46341011929},{role:'admin',old:'little-me-owner-demo',slug:'xk-shop-m1-r1-admin',sourceSha:'00b33e7ffd36cc366495635488e5f0efd3d4db49',repository:'xk2022/xk-app-little-me',sourceRunId:46347269506}];
const output=resolve(process.argv[2]||'.release/m1-stage');
await mkdir(output,{recursive:true});
const hash=b=>createHash('sha256').update(b).digest('hex');
// Input is the checksum-pinned, already-public complete Hub artifact.
const bytes=await readFile(process.argv[3]);
assert.equal(hash(bytes),fixed.artifactSha256);
const meta=JSON.parse(await readFile(process.argv[4],'utf8'));
validatePublicationRun(meta,fixed);
const plan=JSON.parse(await readFile(process.argv[5],'utf8'));
const sites=roles.map(v=>{const s=registry.find(s=>s.slug===v.old),p=plan.find(x=>x.slug===v.old);assert.equal(s.ref,v.sourceSha);assert.equal(s.repository,v.repository);assert.equal(p.sha,v.sourceSha);return {slug:s.slug,repository:s.repository,sha:p.sha,...(p.release?{release:p.release}:{})}});
const original=await prepareSnapshots(bytes,{publication:{...fixed,tag:'unused-local-only',sites,baselineManifest:registry.map(s=>({slug:s.slug,repository:s.repository,sha:s.ref})),registrations:registry}});
const rows=[];
for(const role of roles){
 const archive=original.archives.find(a=>a.site.slug===role.old);
 const old=original.registrations.find(s=>s.slug===role.old);
 const root=join(output,role.slug);
 await materializeStaticArtifact(old,root,{fetchImpl:async()=>new Response(archive.bytes)});
 // Only replace the compiled, previously public base path (not application logic).
 // CSP is inserted before executable content, for the new frozen offline stage.
 const policy="default-src 'self'; connect-src 'none'; form-action 'none'; object-src 'none'; base-uri 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; font-src 'self' data:";
 async function visit(dir){
  for(const ent of await readdir(dir,{withFileTypes:true})){
   const p=join(dir,ent.name);
   if(ent.isDirectory())await visit(p);
   else if(/\.(html|js|css|txt|json|rsc)$/i.test(ent.name)){
    let text=await readFile(p,'utf8');text=text.replaceAll('/'+role.old,'/'+role.slug);
    if(ent.name.endsWith('.html')){
     text=text.replace(/<meta\b[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/gi,'').replace(/<head(?:\s[^>]*)?>/i,m=>m+'<meta http-equiv="Content-Security-Policy" content="'+policy+'">');
    }
    await writeFile(p,text);
   }
  }
 }
 await visit(root);
 const s={slug:role.slug,repository:role.repository,ref:role.sourceSha,framework:role.role==='shop'?'next':'interactive',indexable:false,listed:false};
 await validateExport(root,s);
 const zip=join(output,role.slug+'-static.zip');
 execFileSync('zip',['-q','-r',zip,'.'],{cwd:root});
 const sha256=hash(await readFile(zip));
 rows.push({...role,sha256,artifactUrl:'https://github.com/'+fixed.repository+'/releases/download/'+role.slug+'/'+role.slug+'-static.zip'});
}
await writeFile(join(output,'roles.json'),JSON.stringify(rows,null,2)+'\n');
console.log(JSON.stringify(rows));
