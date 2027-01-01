import assert from 'node:assert/strict';
import { isUtf8 } from 'node:buffer';
import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createPreviewServer } from './test-transport.mjs';
import { buildRobots, hasNoindex } from './static-export.mjs';
import { isWithdrawn, retained, withdrawnPaths } from './withdrawn-showcases.mjs';
import registry from '../config/showcases.json' with { type: 'json' };

if (!process.argv[2]) throw new Error('Usage: node scripts/test-withdrawn-showcases.mjs <dist>');
const root = resolve(process.argv[2]);
const removed = registry.filter(site => isWithdrawn(site.slug));
assert.equal(removed.length, 19);
const slugPattern = new RegExp('(?<![a-z0-9-])(' + removed.map(s => s.slug).join('|') + ')(?![a-z0-9-])', 'i');

function decode(text) {
  return text.replace(/&#(x[\da-f]+|\d+);/gi, (_, n) =>
    String.fromCodePoint(n[0].toLowerCase() === 'x' ? parseInt(n.slice(1), 16) : Number(n)))
    .replace(/\\(?:u([\da-f]{4})|x([\da-f]{2}))/gi, (_, u, x) => String.fromCharCode(parseInt(u || x, 16)))
    .replace(/%([\da-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function check(text, file) {
  const found = slugPattern.exec(text);
  if (found) throw new Error('Withdrawn slug ' + found[1] + ' in ' + file);
}

function checkMarkup(text, file) {
  for (const [tag] of text.matchAll(/<[a-z][\w:-]*(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    for (const [, key, double, single, bare] of tag.matchAll(/\s(href|src|srcset|srcdoc)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
      const value = double ?? single ?? bare;
      for (const url of key.toLowerCase() === 'srcset' ? value.split(',') : [value]) check(decode(url), file);
    }
  }
  for (const [, body] of text.matchAll(/<(?:script|loc)\b[^>]*>([\s\S]*?)<\/(?:script|loc)\s*>/gi)) {
    check(decode(body).replace(/['"]\s*\+\s*['"]/g, ''), file);
  }
}

let htmlCount = 0;
for (const file of await readdir(root, {recursive:true, withFileTypes:true})) {
  const path = join(file.parentPath, file.name);
  const relative = path.slice(root.length + 1);
  check(decode(relative), relative);
  if (file.isDirectory()) continue;
  assert(file.isFile(), relative);
  const bytes = await readFile(path);
  const html = /\.html?$/i.test(relative);
  if (!html && !/\.(?:xml|css|[cm]?js|json|svg|txt|map|webmanifest)$/i.test(relative) && !isUtf8(bytes)) continue;
  const text = bytes.toString('utf8');
  check(text, relative);
  const decoded = decode(text);
  check(decoded, relative);
  if (html || /\.xml$/i.test(relative)) checkMarkup(decoded, relative);
  if (html) {
    htmlCount++;
    assert(hasNoindex(text), 'Missing noindex,nofollow in ' + relative);
    if (!retained.includes(relative.split('/')[0])) {
      for (const site of removed) assert(!decoded.includes(site.name), site.name + ' in ' + relative);
    }
  }
}

const manifest = JSON.parse(await readFile(join(root, 'manifest.json'), 'utf8'));
assert.deepEqual(manifest.map(site => site.slug).sort(), [...retained].sort());
assert.equal(await readFile(join(root, 'robots.txt'), 'utf8'), buildRobots());
const server = await createPreviewServer(root);
try {
  const expectStatus = async (path, status) => {
    const response = await fetch(server.url + path, {redirect:'manual'});
    await response.body?.cancel();
    assert.equal(response.status, status, path);
  };
  for (const site of removed) {
    for (const path of withdrawnPaths(site.slug)) await expectStatus(path, 404);
  }
  for (const slug of retained) await expectStatus('/' + slug + '/', 200);
  console.log('Verified 19 withdrawals, 6 retained sites and ' + htmlCount + ' HTML robots policies');
} finally {
  await server.close();
}
