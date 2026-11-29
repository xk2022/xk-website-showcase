import { readFile } from 'node:fs/promises';
const schema = JSON.parse(await readFile(new URL('../config/catalog.schema.json', import.meta.url), 'utf8'));
const reserved = new Set(['products','clients','templates','labs','index','404','robots','manifest','nojekyll']);
const approved = s => s === 'approved-demo' || s === 'released';
const fail = (path, message) => { throw new Error(path + ': ' + message); };

// Dependency-free interpreter for the finite JSON Schema keywords used by v1.
// Unsupported keywords fail closed so schema changes cannot silently bypass checks.
const supported = new Set(['$schema','title','type','const','enum','pattern','minLength','maxLength','anyOf','items','uniqueItems','minItems','properties','required','additionalProperties']);
function shape(value, spec, path) {
  for (const key of Object.keys(spec)) if (!supported.has(key)) fail(path, 'unsupported schema keyword ' + key);
  if (spec.anyOf) {
    if (!spec.anyOf.some(branch => { try { shape(value, branch, path); return true; } catch { return false; } })) fail(path, 'no allowed schema alternative');
    return;
  }
  const actual = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
  if (spec.type && !(spec.type === 'integer' ? Number.isInteger(value) : actual === spec.type)) fail(path, 'expected ' + spec.type);
  if ('const' in spec && value !== spec.const) fail(path,'invalid version');
  if (spec.enum && !spec.enum.includes(value)) fail(path,'invalid enum');
  if (actual === 'string') {
    if (spec.pattern && !new RegExp(spec.pattern,'u').test(value)) fail(path,'invalid format');
    if (value.trim().length < (spec.minLength ?? 0) || value.length > (spec.maxLength ?? Infinity)) fail(path,'invalid text length');
    if (/[\u0000-\u001f\u007f]/u.test(value)) fail(path,'control characters not allowed');
  }
  if (actual === 'array') {
    if (value.length < (spec.minItems ?? 0)) fail(path,'too few items');
    if (spec.uniqueItems && new Set(value.map(x=>JSON.stringify(x))).size !== value.length) fail(path,'duplicate items');
    value.forEach((x,i)=>shape(x,spec.items,path+'['+i+']'));
  }
  if (actual === 'object') {
    for (const k of spec.required ?? []) if (!Object.hasOwn(value,k)) fail(path,'missing '+k);
    for (const k of Object.keys(value)) {
      if (!Object.hasOwn(spec.properties,k)) fail(path,'unknown field '+k);
      shape(value[k],spec.properties[k],path+'.'+k);
    }
  }
}
export function validateCatalog(catalog, registry, { fixture = false } = {}) {
  shape(catalog,schema,'catalog');
  const demos = new Map(registry.map(x=>[x.slug,x]));
  const ids = new Set(), slugs = new Set(), routes = new Set();
  const demo = (ref,path) => {
    const d = demos.get(ref);
    if (!d || d.listed === false) fail(path,'unknown or unlisted demo');
    return d;
  };
  const shot = (s,refs,path) => {
    if (!refs.includes(s.source) || s.path !== '/'+s.source+'/_showcase-preview.jpg') fail(path,'screenshot must resolve to linked demo');
    demo(s.source,path);
    if (s.rights !== (fixture ? 'synthetic-fixture' : 'approved-public-preview')) fail(path,'unapproved screenshot rights');
  };
  for (const e of catalog.entries) {
    const p = 'entry '+e.id;
    if (ids.has(e.id) || slugs.has(e.slug)) fail(p,'duplicate id or slug');
    ids.add(e.id); slugs.add(e.slug);
    if (reserved.has(e.slug) || reserved.has(e.id)) fail(p,'reserved route');
    const route = '/'+e.collection+'/'+e.slug+'/';
    if (routes.has(route)) fail(p,'duplicate route'); routes.add(route);
    if ((demos.has(e.id) || demos.has(e.slug)) && e.id !== e.slug) fail(p,'existing case id/slug must match');
    const visible = e.visibility === 'public';
    const linked = visible && approved(e.status);
    if (e.presentation) {
      const v = e.presentation;
      if (e.collection === 'clients' && v.clientConsent === 'not-applicable') fail(p,'client approval required');
      if (e.collection !== 'clients' && (v.clientConsent !== 'not-applicable' || v.caseKind !== 'product')) fail(p,'non-client presentation policy');
      if (v.caseKind === 'delivered' && (e.status !== 'released' || v.clientConsent !== 'approved' || !linked)) fail(p,'delivered claim requires approved release');
      if (e.collection === 'clients' && v.caseKind === 'product') fail(p,'client case kind');
    }
    if (visible && e.collection === 'clients' && e.presentation?.clientConsent !== 'approved') {
      if (linked || e.title !== '匿名案例' || e.brand !== '匿名') fail(p,'anonymous client must not identify brand or link demo');
    }
    if (!linked && (e.publishedDemoRef !== null || e.screenshot !== null)) fail(p,'unapproved demo or screenshot');
    if (linked && e.publishedDemoRef === null) fail(p,'approved public entry needs demo');
    if (e.indexPolicy === 'index' && (!linked || demo(e.publishedDemoRef,p).indexable === false || demo(e.publishedDemoRef,p).status === 'proposal')) fail(p,'index policy exceeds approval');
    if (e.publishedDemoRef !== null) {
      const d = demo(e.publishedDemoRef,p);
      if ((demos.has(e.id) || demos.has(e.slug)) && (d.slug !== e.id || e.slug !== d.slug)) fail(p,'existing demo identity must remain stable');
      if (e.screenshot) shot(e.screenshot,[d.slug],p);
    }
    const milestones = new Set();
    for (const m of e.milestones) {
      const q = p+'/'+m.id;
      if (milestones.has(m.id)) fail(q,'duplicate milestone'); milestones.add(m.id);
      if (m.visibility === 'public' && !visible) fail(q,'parent not public');
      const ready = linked && m.visibility === 'public' && approved(m.status);
      if (!ready && (m.demoRefs.length || m.screenshots.length || m.sourceReleaseRefs.length || m.releaseDate !== null || m.acceptanceSummary !== null)) fail(q,'unapproved release evidence');
      if (ready) {
        if (!m.demoRefs.length || !m.releaseDate || !m.acceptanceSummary) fail(q,'missing release evidence');
        const date = new Date(m.releaseDate+'T00:00:00Z');
        if (!Number.isFinite(+date) || date.toISOString().slice(0,10) !== m.releaseDate) fail(q,'invalid date');
        for (const ref of m.demoRefs) demo(ref,q);
        if (m.sourceReleaseRefs.length !== m.demoRefs.length || m.demoRefs.some(ref=>!m.sourceReleaseRefs.includes(ref))) fail(q,'source release references must match demo refs');
        for (const s of m.screenshots) shot(s,m.demoRefs,q);
      }
    }
  }
  for (const e of catalog.entries) for (const ref of e.relatedIds) {
    const other = catalog.entries.find(x=>x.id===ref);
    if (!other || ref===e.id || (e.visibility==='public' && other.visibility!=='public')) fail(e.id,'invalid related id');
  }
  return catalog;
}

// Consumer helper: derive only from validated data and the current registry; never construct a guessed link.
export function publicDemoLinks(catalog, registry, options) {
  validateCatalog(catalog,registry,options);
  return catalog.entries.filter(e=>e.visibility==='public' && approved(e.status)).map(e=>({
    id:e.id, href:'/'+e.publishedDemoRef+'/',
    milestones:e.milestones.filter(m=>m.visibility==='public' && approved(m.status)).map(m=>({id:m.id,hrefs:m.demoRefs.map(ref=>'/'+ref+'/')}))
  }));
}
