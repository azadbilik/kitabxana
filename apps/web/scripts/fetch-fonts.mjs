// Brings the full font families into the repository: public/fonts/full/*.woff2 and the rules that
// load them, styles/fonts-full.css. The build used to download them from Google every time
// (next/font/google), and failed when Google's answer was not what it expected. Run it only to
// add a family or take a newer version of one:
//
//   node apps/web/scripts/fetch-fonts.mjs
//
// The files are cached for a year by name: when they change, raise V. Then cut the core files
// again (scripts/subset-fonts.py) if Inter or Literata changed.
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';

const V = 1;
const WEB = new URL('../', import.meta.url);
const DIR = new URL('public/fonts/full/', WEB);
/** Google sends woff2 cut by unicode-range only to a browser it knows */
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/104.0.0.0 Safari/537.36';

const FAMILIES = [
  { name: 'Inter', variable: '--f-inter', axes: 'wght@100..900', ofl: 'inter' },
  { name: 'Literata', variable: '--f-literata', axes: 'ital,wght@0,200..900;1,200..900', ofl: 'literata' },
  { name: 'Noto Naskh Arabic', variable: '--f-naskh', axes: 'wght@400..700', ofl: 'notonaskharabic' },
  { name: 'Andika', variable: '--f-andika', axes: 'ital,wght@0,400;0,700;1,400;1,700', ofl: 'andika' },
  { name: 'Cormorant Garamond', variable: '--f-cormorant', axes: 'wght@500;600;700', ofl: 'cormorantgaramond' },
  { name: 'Source Serif 4', variable: '--f-source-serif', axes: 'ital,wght@0,200..900;1,200..900', ofl: 'sourceserif4' },
  { name: 'Alegreya Sans', variable: '--f-alegreya-sans', axes: 'wght@400;500;700', ofl: 'alegreyasans' },
  { name: 'Amiri', variable: '--f-amiri', axes: 'wght@400;700', ofl: 'amiri' },
];
/**
 * A local font resized to the family's measures, so text does not jump when the family arrives:
 * [local font, ascent, descent, size-adjust], the numbers next/font worked out
 */
const FALLBACK = {
  'Inter': ['Arial', '90.44%', '22.52%', '107.12%'],
  'Literata': ['Times New Roman', '99.62%', '26.07%', '118.15%'],
  'Noto Naskh Arabic': ['Times New Roman', '91.43%', '54.22%', '116.92%'],
  'Andika': ['Arial', '116.34%', '37.23%', '104.93%'],
  'Cormorant Garamond': ['Times New Roman', '95.27%', '29.59%', '96.98%'],
  'Source Serif 4': ['Times New Roman', '87.87%', '28.41%', '117.91%'],
  'Alegreya Sans': ['Arial', '103.67%', '34.56%', '86.81%'],
  'Amiri': ['Times New Roman', '112.47%', '63.44%', '99.94%'],
};

async function get(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  return res;
}
const field = (rule, name) => rule.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim();

const css = [];
const files = new Map(); // file name → bytes
for (const { name, axes, ofl } of FAMILIES) {
  const text = await (await get(`https://fonts.googleapis.com/css2?family=${name.replace(/ /g, '+')}:${axes}&display=swap`)).text();
  const faces = [...text.matchAll(/\/\* ([\w-]+) \*\/\s*@font-face\s*\{([^}]*)\}/g)].map(([, subset, rule]) => ({
    subset,
    style: field(rule, 'font-style'),
    weight: field(rule, 'font-weight'),
    range: field(rule, 'unicode-range'),
    url: rule.match(/url\(([^)]+\.woff2)\)/)?.[1],
  }));
  if (!faces.length || faces.some((f) => !f.url || !f.range)) throw new Error(`${name}: unexpected answer from Google`);
  const slug = name.toLowerCase().replace(/ /g, '-');
  const named = new Map(); // url → file name; a variable font is one file for all its weights
  for (const f of faces) {
    if (!named.has(f.url)) {
      const one = faces.filter((g) => g.url === f.url).length > 1 || f.weight.includes(' ');
      const file = [slug, f.style === 'italic' && 'italic', !one && f.weight, f.subset].filter(Boolean).join('-') + `.v${V}.woff2`;
      if (files.has(file)) throw new Error(`two files named ${file}`);
      named.set(f.url, file);
      files.set(file, Buffer.from(await (await get(f.url)).arrayBuffer()));
    }
    css.push(`@font-face {
  font-family: '${name}';
  font-style: ${f.style};
  font-weight: ${f.weight};
  font-display: swap;
  src: url('/fonts/full/${named.get(f.url)}') format('woff2');
  unicode-range: ${f.range};
}`);
  }
  const [local, ascent, descent, size] = FALLBACK[name];
  css.push(`@font-face {
  font-family: '${name} Fallback';
  src: local('${local}');
  ascent-override: ${ascent};
  descent-override: ${descent};
  line-gap-override: 0%;
  size-adjust: ${size};
}`);
  files.set(`${slug}.OFL.txt`, Buffer.from(await (await get(`https://raw.githubusercontent.com/google/fonts/main/ofl/${ofl}/OFL.txt`)).arrayBuffer()));
  console.log(name, faces.length, 'faces', named.size, 'files');
}

await mkdir(DIR, { recursive: true });
for (const f of await readdir(DIR)) if (!files.has(f)) await rm(new URL(f, DIR));
for (const [f, bytes] of files) await writeFile(new URL(f, DIR), bytes);
await writeFile(
  new URL('styles/fonts-full.css', WEB),
  `/*
 * The full font families, written by scripts/fetch-fonts.mjs: don't edit by hand.
 * None is preloaded: a file loads when a page has a letter the core files (fonts.css) lack,
 * Cyrillic above all (unicode-range), or when the reader picks the look or typeface that uses it.
 */
:root {
${FAMILIES.map((f) => `  ${f.variable}: '${f.name}', '${f.name} Fallback';`).join('\n')}
}
${css.join('\n')}
`,
);
console.log(files.size - FAMILIES.length, 'font files,', Math.round([...files.values()].reduce((n, b) => n + b.length, 0) / 1024), 'KB');
