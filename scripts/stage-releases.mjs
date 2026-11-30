import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { githubRequest } from './release.mjs';
import { verifyRelease } from './release-gate.mjs';

export const stagePattern=/^xk-shop-m[123]-r[1-9][0-9]*-(shop|admin)$/;
const sha=/^[a-f0-9]{40}$/,digest=/^[a-f0-9]{64}$/;
const repos={shop:'xk2022/xk-shop-little-me',admin:'xk2022/xk-app-little-me'};
const empty=()=>({schemaVersion:1,releases:[],latest:null});
const fail=m=>{throw new Error('Stage release: '+m)};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join(',')===keys.sort().join(',');
const num=x=>Number.isSafeInteger(x)&&x>0;
const id=r=>r.milestone+'-r'+r.revision;
const immutable=r=>JSON.stringify([r.product,r.milestone,r.revision,r.dataset,r.pairEvidence,r.roles]);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function validateStageReleases(ledger,registry,{previous}={}){
 if(!exact(ledger,['schemaVersion','releases','latest'])||ledger.schemaVersion!==1||!Array.isArray(ledger.releases))fail('invalid ledger');
 const records=new Map(),slugs=new Set(),registryMap=new Map(registry.map(s=>[s.slug,s]));
 for(const r of ledger.releases){
  if(!exact(r,['product','milestone','revision','dataset','pairEvidence','roles','status','approval'])||r.product!=='xk-shop'||!['m1','m2','m3'].includes(r.milestone)||!num(r.revision)||!/^synthetic-[a-z0-9-]+$/.test(r.dataset)||!['candidate','approved','archived'].includes(r.status))fail('invalid release identity');
  if(records.has(id(r)))fail('duplicate version');records.set(id(r),r);
  if(!exact(r.pairEvidence,['repository','runId','shaShop','shaAdmin'])||r.pairEvidence.repository!==repos.admin||!num(r.pairEvidence.runId)||!sha.test(r.pairEvidence.shaShop)||!sha.test(r.pairEvidence.shaAdmin))fail('invalid pair evidence');
  if(!Array.isArray(r.roles)||r.roles.length!==2||r.roles.map(x=>x.role).join(',')!=='shop,admin')fail('exactly two ordered roles required');
  for(const v of r.roles){
   if(!exact(v,['role','slug','repository','sourceSha','sha256','sourceRunId','artifactUrl','reviewed','limitations'])||v.repository!==repos[v.role]||v.slug!=='xk-shop-'+id(r)+'-'+v.role||!sha.test(v.sourceSha)||!digest.test(v.sha256)||!num(v.sourceRunId)||v.reviewed!==true||!Array.isArray(v.limitations)||!v.limitations.length||v.limitations.some(x=>typeof x!=='string'||!x.trim()))fail('unreviewed or invalid role');
   if(v.sourceSha!==r.pairEvidence[v.role==='shop'?'shaShop':'shaAdmin'])fail('role SHA differs from pair');
   const expected='https://github.com/xk2022/xk-website-showcase/releases/download/'+v.slug+'/'+v.slug+'-static.zip';
   if(v.artifactUrl!==expected||slugs.has(v.slug))fail('invalid immutable artifact URL or duplicate slug');slugs.add(v.slug);
   const s=registryMap.get(v.slug);
   if(!s||s.repository!==v.repository||s.ref!==v.sourceSha||s.listed!==false||s.indexable!==false||s.framework!==(v.role==='shop'?'next':'interactive')||s.releaseGate!==undefined||s.staticArtifact?.url!==v.artifactUrl||s.staticArtifact?.sha256!==v.sha256||s.staticArtifact?.sourceSha!==v.sourceSha)fail('registry mismatch '+v.slug);
  }
  if(r.status==='candidate'){if(r.approval!==null)fail('candidate cannot have approval');}
  else if(!exact(r.approval,['hubSha','runId','reviewed'])||!sha.test(r.approval.hubSha)||!num(r.approval.runId)||r.approval.reviewed!==true)fail('missing reviewed deployment approval');
 }
 for(const s of registry)if(stagePattern.test(s.slug)&&!slugs.has(s.slug))fail('stage registry entry lacks ledger record');
 if(ledger.latest!==null&&(!records.has(ledger.latest)||records.get(ledger.latest).status!=='approved'))fail('latest must point to approved version');
 if(previous){
  for(const old of previous.releases){
   const r=records.get(id(old));
   if(!r||immutable(r)!==immutable(old))fail('historical version cannot be removed or rewritten');
   if(old.status==='archived'&&r.status!=='archived'||old.status==='approved'&&r.status==='candidate')fail('invalid historical status transition');
   if(old.approval&&!equal(old.approval,r.approval))fail('historical approval immutable');
  }
  for(const r of ledger.releases){
   const old=previous.releases.find(x=>id(x)===id(r));
   if(!old&&r.status!=='candidate')fail('new version must first deploy as candidate');
   if(old?.status==='candidate'&&r.status==='archived')fail('candidate must first be approved');
  }
 }
 return records;
}
export function approvedStage(ledger,milestone){return ledger.releases.filter(r=>r.status==='approved'&&r.milestone===milestone).sort((a,b)=>b.revision-a.revision);}
export function latestStage(ledger){return ledger.latest===null?null:ledger.releases.find(r=>id(r)===ledger.latest);}

// Promotion must reference a prior successful Hub main workflow including actual
// public role verification, with the exact immutable candidate in that revision.
export async function verifyPromotionEvidence(ledger,previous,request=githubRequest){
 for(const r of ledger.releases){
  const old=previous.releases.find(x=>id(x)===id(r));
  if(old?.status!=='candidate'||r.status!=='approved')continue;
  const p=r.approval,base='repos/xk2022/xk-website-showcase';
  const run=await request(base+'/actions/runs/'+p.runId);
  if(run.head_sha!==p.hubSha||run.head_branch!=='main'||run.path!=='.github/workflows/deploy.yml'||run.event!=='push'||run.status!=='completed'||run.conclusion!=='success')fail('approval run is not a successful main deployment');
  const jobs=await request(base+'/actions/runs/'+p.runId+'/attempts/'+run.run_attempt+'/jobs?per_page=100');
  if(jobs.total_count>100||!jobs.jobs?.some(j=>j.name==='verify-stage'&&j.conclusion==='success'&&j.steps?.some(s=>s.name==='Verify published stage role assets and browser flow'&&s.conclusion==='success')))fail('missing live stage verification');
  const file=await request(base+'/contents/config/stage-releases.json?ref='+p.hubSha);
  const oldLedger=JSON.parse(Buffer.from(file.content,'base64').toString('utf8'));
  const candidate=oldLedger.releases.find(x=>id(x)===id(r));
  if(candidate?.status!=='candidate'||immutable(candidate)!==immutable(r))fail('approval run did not deploy this exact candidate');
 }
}
export async function readStageLedger(){return JSON.parse(await readFile(new URL('../config/stage-releases.json',import.meta.url),'utf8'));}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const ledger=await readStageLedger(),registry=JSON.parse(await readFile(new URL('../config/showcases.json',import.meta.url),'utf8'));
 const base=process.argv[2];
 if(!sha.test(base||''))fail('explicit baseline SHA required');
 const existing=execFileSync('git',['ls-tree',base,'--','config/stage-releases.json'],{encoding:'utf8'});
 const previous=existing.trim()?JSON.parse(execFileSync('git',['show',base+':config/stage-releases.json'],{encoding:'utf8'})):empty();
 validateStageReleases(ledger,registry,{previous});
 // The public storefront still requires the exact successful source push CI.
 for(const r of ledger.releases){
  const shop=r.roles[0];
  const evidence=await verifyRelease({slug:shop.slug,repository:shop.repository,ref:shop.sourceSha,releaseGate:{workflow:'.github/workflows/check.yml',job:'storefront'}},shop.sourceSha,githubRequest);
  if(evidence.run_id!==shop.sourceRunId){
   // A later successful push on the same SHA must not rewrite immutable historical evidence.
   const prefix='repos/'+shop.repository+'/actions/runs/'+shop.sourceRunId;
   const recorded=await githubRequest(prefix);
   if(recorded.id!==shop.sourceRunId||recorded.head_sha!==shop.sourceSha||recorded.path!=='.github/workflows/check.yml'||recorded.event!=='push'||recorded.status!=='completed'||recorded.conclusion!=='success')fail('recorded storefront source gate evidence is invalid');
   const jobs=await githubRequest(prefix+'/attempts/'+recorded.run_attempt+'/jobs?per_page=100');
   if(jobs.total_count>100||!jobs.jobs?.some(j=>j.name==='storefront'&&j.head_sha===shop.sourceSha&&j.run_id===shop.sourceRunId&&j.conclusion==='success'))fail('recorded storefront source job is invalid');
  }
 }
 await verifyPromotionEvidence(ledger,previous);
 console.log('Stage ledger baseline and promotion evidence verified');
}
