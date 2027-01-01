import config from '../config/withdrawn-showcases.json' with { type: 'json' };
import registry from '../config/showcases.json' with { type: 'json' };

export const retained = Object.freeze([
  'carpentry', 'qiangang-windows', 'truck-transport', 'rotaract', 'logistics', 'apparel-store',
]);

export function validateWithdrawals(data, sites = registry) {
  if (!Array.isArray(data?.slugs)) throw new Error('Expected withdrawn slugs array');
  const known = new Set(sites.map(site => site.slug));
  const result = new Set();
  for (const slug of data.slugs) {
    if (!known.has(slug)) throw new Error('Unknown withdrawn slug: ' + slug);
    if (retained.includes(slug)) throw new Error('Cannot withdraw retained site: ' + slug);
    if (result.has(slug)) throw new Error('Duplicate withdrawn slug: ' + slug);
    result.add(slug);
  }
  return result;
}

const withdrawn = validateWithdrawals(config);
export const isWithdrawn = slug => withdrawn.has(slug);
export const isAvailable = site => !isWithdrawn(site.slug);
export const publicEntry = entry => entry.visibility === 'public' &&
  ![entry.id, entry.slug, entry.publishedDemoRef].some(isWithdrawn);

export function approvedDemoRefs(catalog, ledger) {
  return new Set([
    ...catalog.entries.filter(publicEntry).map(entry => entry.publishedDemoRef).filter(Boolean),
    ...ledger.releases.filter(r => r.status === 'approved')
      .flatMap(r => r.roles.filter(isAvailable).map(role => role.slug)),
  ]);
}

export function withdrawnPaths(slug) {
  const root = '/' + slug + '/';
  return [root, root + 'index.html', root + '_showcase-preview.jpg', root + 'sitemap.xml',
    '/demo-return/' + slug + '/', '/clients/' + slug + '/',
    ...(slug === 'shengfengyang' ? [root + 'story/'] : [])];
}
