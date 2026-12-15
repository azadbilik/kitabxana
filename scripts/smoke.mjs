// Daily check of the live site: the pages, the sitemap, search and downloads answer, and carry
// what they are for. Plain fetches, no browser and no dependencies. Exits non-zero on any
// failure, and GitHub then emails whoever watches the workflow (.github/workflows/smoke.yml).
//
//   node scripts/smoke.mjs            BASE_URL overrides the site
const BASE = (process.env.BASE_URL ?? 'https://kitabxana.az').replace(/\/$/, '');
const UA = 'kitabxana-smoke/1.0';
const WORK = 'fuzuli-qezel-7';
/** The library only grows; far fewer works than this in the sitemap means it was cut short */
const MIN_WORKS = 50_000;

let failures = 0;
function check(ok, msg) {
  if (!ok) failures++;
  console.log(`  ${ok ? 'ok   ' : 'FAIL '} ${msg}`);
  return ok;
}

/** Three tries, so one dropped connection or a restart during a deploy is not an alarm */
async function get(path) {
  const url = path.startsWith('http') ? path : BASE + path;
  for (let attempt = 1; ; attempt++) {
    let failed;
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': UA },
        redirect: 'manual',
        signal: AbortSignal.timeout(60_000),
      });
      const body = Buffer.from(await res.arrayBuffer());
      if (res.status < 500 || attempt === 3) {
        return { status: res.status, headers: res.headers, body, text: body.toString('utf8') };
      }
    } catch (e) {
      failed = e;
    }
    if (attempt === 3) return { status: 0, headers: new Headers(), body: Buffer.alloc(0), text: '', error: failed.message };
    await new Promise((r) => setTimeout(r, 10_000 * attempt));
  }
}

async function expect(path, status, test = () => true, what = '') {
  const r = await get(path);
  const right = r.status === status;
  check(right && test(r), `${path} → ${r.status || r.error}${right ? (what && ` (${what})`) : `, expected ${status}`}`);
  return r;
}

const json = (r) => {
  try {
    return JSON.parse(r.text);
  } catch {
    return null;
  }
};
const has = (s) => (r) => r.text.includes(s);
const locs = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

console.log(`Pages of ${BASE}`);
await expect('/api/health', 200, (r) => json(r)?.status === 'ok', 'database answers');
for (const path of ['/', '/ru', '/en', '/works', '/authors', '/collections', '/agac', '/about']) {
  await expect(path, 200, has('</html>'));
}
for (const path of [`/works/${WORK}`, `/ru/works/${WORK}`, `/en/works/${WORK}`]) {
  await expect(path, 200, has(`/works/${WORK}`));
}
await expect('/works/no-such-work-xyz', 404);
await expect(`/az/works/${WORK}`, 308);

console.log('Search');
await expect('/api/search?q=fuzuli', 200, (r) => json(r)?.hits?.length > 0, 'finds works');
await expect('/search?q=fuzuli', 200, has('</html>'));

console.log('Download');
await expect(`/api/works/${WORK}/download?format=epub`, 200, (r) => r.body.subarray(0, 2).toString() === 'PK', 'an EPUB');

console.log('Sitemap');
await expect('/robots.txt', 200, has('Sitemap:'), 'names the sitemap');
const index = await expect('/sitemap.xml', 200, has('<sitemapindex'), 'an index');
const sections = locs(index.text).map((u) => new URL(u).pathname);
for (const name of ['pages', 'authors', 'collections', 'works-1']) {
  check(sections.includes(`/sitemaps/${name}.xml`), `the index lists ${name}`);
}
const works = new Set();
for (const path of sections) {
  const r = await expect(path, 200, (r) => r.text.endsWith('</urlset>') && locs(r.text).length > 0, 'whole, not empty');
  for (const u of locs(r.text)) {
    const slug = new URL(u).pathname.match(/\/works\/([^/]+)$/);
    if (slug && path.includes('/works-')) works.add(slug[1]);
  }
}
check(works.size >= MIN_WORKS, `${works.size} works in the sitemap (at least ${MIN_WORKS})`);

console.log(failures ? `\n${failures} failed` : '\nAll good');
process.exit(failures ? 1 : 0);
