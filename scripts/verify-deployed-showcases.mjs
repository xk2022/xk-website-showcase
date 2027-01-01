import { isDeepStrictEqual } from 'node:util';
import { readFile, realpath, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { relative, resolve, isAbsolute } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const live = 'https://showcase.xplorekaleidoscope.com/';
const retained = [
  'carpentry', 'qiangang-windows', 'truck-transport', 'rotaract', 'logistics', 'apparel-store',
];
const withdrawn = [
  'honest', 'march-tangbao', 'hongjia-birdnest', 'yupinyuan-bento', 'hongjia-brand',
  'yuan-guang-pcb', 'consulting-chengce', 'longtong-logistics', 'guanghai-software',
  'taiyang-logistics', 'qingyun-packaging', 'esan-interior', 'little-me-inventory',
  'little-me-owner-demo', 'shengfengyang', 'rui-cafe', 'little-me-shop',
  'xk-shop-m1-r1-shop', 'xk-shop-m1-r1-admin',
];
const catalog = [
  '/', '/products/', '/clients/', '/templates/', '/labs/',
  '/products/xk-shop/', '/products/xk-shop/m1/', '/products/xk-shop/latest/',
];
const removedSlug = new RegExp('(?<![a-z0-9-])(' + withdrawn.join('|') + ')(?![a-z0-9-])', 'i');

function indexEntries(entries, expected) {
  if (!Array.isArray(entries)) throw new Error('expected an array');
  const index = new Map();
  for (const entry of entries) {
    const slug = entry?.slug;
    if (!expected.includes(slug)) throw new Error('unexpected slug: ' + slug);
    if (index.has(slug)) throw new Error('duplicate slug: ' + slug);
    index.set(slug, entry);
  }
  for (const slug of expected) {
    if (!index.has(slug)) throw new Error('missing slug: ' + slug);
  }
  return index;
}

async function registry() {
  try {
    const data = JSON.parse(await readFile(new URL('../config/showcases.json', import.meta.url), 'utf8'));
    const index = indexEntries(data, [...retained, ...withdrawn]);
    for (const { slug, ref, staticArtifact } of data) {
      if (typeof ref !== 'string' || !/^[a-f0-9]{40}$/.test(ref)) throw new Error(slug + ': invalid ref');
      if (staticArtifact !== undefined && (typeof staticArtifact?.sha256 !== 'string' ||
          !/^[a-f0-9]{64}$/.test(staticArtifact.sha256))) throw new Error(slug + ': invalid SHA-256');
    }
    return index;
  } catch (error) {
    throw new Error('config/showcases.json: ' + error.message);
  }
}

function checkManifest(data, sites) {
  const entries = indexEntries(data, retained);
  for (const [slug, entry] of entries) {
    const site = sites.get(slug);
    if (entry.sha !== site.ref) throw new Error(slug + ': SHA mismatch');
    if (slug === 'logistics' && (!site.staticArtifact?.path || entry.repository !== site.repository ||
        !isDeepStrictEqual(entry.staticArtifact, site.staticArtifact) || entry.release !== undefined)) {
      throw new Error('logistics: snapshot identity mismatch');
    }
    if (site.staticArtifact && entry.staticArtifact?.sha256 !== site.staticArtifact.sha256) {
      throw new Error(slug + ': static artifact SHA-256 mismatch');
    }
  }
}

function attribute(tag, name) {
  for (const [, key, double, single, bare] of tag.matchAll(/\s([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
    if (key.toLowerCase() === name) return double ?? single ?? bare;
  }
  return '';
}

async function checkPage(response, path) {
  const html = await response.text();
  if (!html.trim()) throw new Error('empty HTML');
  const markup = html.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const robots = (markup.match(/<meta\s[^>]*>/gi) ?? [])
    .filter(tag => attribute(tag, 'name').toLowerCase() === 'robots')
    .flatMap(tag => attribute(tag, 'content').toLowerCase().split(/[\s,]+/));
  if (!robots.includes('noindex') || robots.includes('index')) throw new Error('expected robots noindex');
  if (!catalog.includes(path)) return;
  const match = html.match(removedSlug);
  if (match) throw new Error('withdrawn slug: ' + match[0]);
  if (path !== '/') return;
  const links = new Set();
  for (const tag of markup.match(/<a\s[^>]*>/gi) ?? []) {
    const url = URL.parse(attribute(tag, 'href'), live);
    if (url?.origin === new URL(live).origin) links.add(url.pathname);
  }
  for (const slug of retained) {
    if (!links.has('/' + slug + '/')) throw new Error('missing link to /' + slug + '/');
  }
}

export async function verifyDeployedShowcases({
  base = live, fetchImpl = fetch, timeoutMs = 15000, attempts = 1, wait = delay,
} = {}) {
  const sites = await registry();
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 3) throw new Error('expected 1–3 attempts');
  async function check(path, status, validate) {
    for (let attempt = 1; attempt <= attempts; attempt++) {
      try {
        const response = await fetchImpl(new URL(path, base), {
          redirect: 'manual', signal: AbortSignal.timeout(timeoutMs),
        });
        if (response.status !== status || !validate) await response.body?.cancel();
        if (response.status !== status) throw new Error('expected HTTP ' + status + ', got ' + response.status);
        if (validate) await validate(response, path);
        return;
      } catch (error) {
        if (attempt === attempts) throw new Error(path + ': ' + error.message, { cause: error });
        await wait(2000 * attempt);
      }
    }
  }

  await check('/manifest.json', 200, async response => checkManifest(await response.json(), sites));
  for (const path of catalog) await check(path, 200, checkPage);
  for (const slug of retained) {
    await check('/' + slug + '/', 200, checkPage);
    await check('/' + slug + '/_showcase-preview.jpg', 200, async response => {
      if (!(await response.arrayBuffer()).byteLength) throw new Error('empty preview');
    });
  }
  for (const slug of withdrawn) {
    for (const suffix of ['', 'index.html', '_showcase-preview.jpg']) await check('/' + slug + '/' + suffix, 404);
    await check('/demo-return/' + slug + '/', 404);
  }
}

// Keep this small job closed to additional keys, steps and shell overrides.
export function verifyWorkflow(text) {
  const lines = text.split(/\r?\n/);
  const starts = lines.flatMap((line, i) => /^  verify-shop:\s*$/.test(line) ? [i] : []);
  if (starts.length !== 1) throw new Error('expected one verify-shop job');
  const body = [];
  for (const line of lines.slice(starts[0] + 1)) {
    if (/^ {0,2}\S/.test(line)) break;
    if (line.trim()) body.push(line.trimEnd());
  }
  const contract = [
    '    needs: deploy',
    '    runs-on: ubuntu-latest',
    '    permissions:',
    '      contents: read',
    '    steps:',
    /^      - uses: actions\/checkout@[a-f0-9]{40}$/,
    '        with:',
    '          persist-credentials: false',
    /^      - uses: actions\/setup-node@[a-f0-9]{40}$/,
    '        with:',
    "          node-version: '24'",
    '      - name: Verify retained and withdrawn showcases',
    '        run: node scripts/verify-deployed-showcases.mjs --live',
  ];
  if (body.length !== contract.length || contract.some((rule, i) =>
    typeof rule === 'string' ? body[i] !== rule : !rule.test(body[i]))) {
    throw new Error('unexpected verify-shop permissions, settings or steps');
  }
}

async function verifyDist(directory) {
  const root = await realpath(directory);
  if (!(await stat(root)).isDirectory()) throw new Error(directory + ': expected directory');
  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(new URL(req.url, live).pathname);
      const file = await realpath(resolve(root, '.' + path, path.endsWith('/') ? 'index.html' : ''));
      const rel = relative(root, file);
      if (isAbsolute(rel) || rel === '..' || rel.startsWith('../')) {
        res.writeHead(403).end();
        return;
      }
      res.end(await readFile(file));
    } catch (error) {
      res.writeHead(['ENOENT', 'ENOTDIR'].includes(error.code) ? 404 : 500).end();
    }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await verifyDeployedShowcases({ base: 'http://127.0.0.1:' + server.address().port });
  } finally {
    server.close();
    server.closeAllConnections();
  }
}

async function main(args) {
  if (args.length === 1 && args[0] === '--live') await verifyDeployedShowcases({ attempts: 3 });
  else if (args.length === 2 && args[0] === '--dist' && args[1] && !args[1].startsWith('-')) await verifyDist(args[1]);
  else throw new Error('Usage: node scripts/verify-deployed-showcases.mjs --live | --dist <directory>');
}

if (import.meta.main) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
