#!/usr/bin/env node
// Upload scanned books to the R2 bucket the site reads them from, and list them in its index.json.
//   node scripts/scans-upload.mjs [--dry-run] <key>… | --all
// A key is the file's name in SCANS_DIR (default ~/kitabxana-scans) without .pdf, e.g. anl-518278.
// Settings come from deploy/tunnel/.env or the environment: R2_ACCOUNT_ID, R2_ACCESS_KEY_ID,
// R2_SECRET_ACCESS_KEY (a key that may write) and SCANS_R2_BUCKET (or SCANS_BACKUP_BUCKET).
// Never deletes anything, and never replaces a book: a corrected scan gets a new key. The index is
// written last, so the site offers a book only once it is there. Needs qpdf and rclone.
import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const KEY = /^(anl-\d+|halle-\d+|haf-\d+|kxn-\d+|preslib-[A-Za-z0-9]+|turuz-[a-z0-9]+(?:-[a-z0-9]+)*)$/;
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const envFile = path.join(path.dirname(fileURLToPath(import.meta.url)), '../deploy/tunnel/.env');
const env = { ...process.env };
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]] ??= m[2].trim().replace(/^(['"])(.*)\1$/, '$2');
  }
}
const dir = env.SCANS_DIR || path.join(os.homedir(), 'kitabxana-scans');
const keys = args.includes('--all')
  ? fs.readdirSync(dir).filter((f) => f.endsWith('.pdf')).map((f) => f.slice(0, -4)).filter((k) => KEY.test(k)).sort()
  : args.filter((a) => !a.startsWith('--'));
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
if (!keys.length) fail('Usage: node scripts/scans-upload.mjs [--dry-run] <key>… | --all');

const books = {};
for (const key of keys) {
  const file = path.join(dir, `${key}.pdf`);
  if (!KEY.test(key)) fail(`Not a book's key: ${key}`);
  if (!fs.existsSync(file)) fail(`No such file: ${file}`);
  const pages = Number(execFileSync('qpdf', ['--show-npages', file], { encoding: 'utf8' }).trim());
  if (!(pages > 0)) fail(`No pages in ${file}`);
  books[key] = { bytes: fs.statSync(file).size, pages };
}
const total = Object.values(books).reduce((sum, b) => sum + b.bytes, 0);
console.log(`${keys.length} book(s), ${(total / 1e6).toFixed(1)} MB`);
if (dryRun) {
  for (const [key, b] of Object.entries(books)) console.log(`  ${key}: ${b.pages} pages, ${(b.bytes / 1e6).toFixed(1)} MB`);
  process.exit(0);
}

const bucket = env.SCANS_R2_BUCKET || env.SCANS_BACKUP_BUCKET;
for (const [name, value] of Object.entries({
  R2_ACCESS_KEY_ID: env.R2_ACCESS_KEY_ID,
  R2_SECRET_ACCESS_KEY: env.R2_SECRET_ACCESS_KEY,
  'SCANS_R2_BUCKET (or SCANS_BACKUP_BUCKET)': bucket,
  R2_ACCOUNT_ID: env.R2_ENDPOINT || env.R2_ACCOUNT_ID,
})) if (!value) fail(`${name} is not set`);

const rcloneEnv = {
  RCLONE_CONFIG_R2_TYPE: 's3',
  RCLONE_CONFIG_R2_PROVIDER: 'Cloudflare',
  RCLONE_CONFIG_R2_REGION: 'auto',
  RCLONE_CONFIG_R2_ACCESS_KEY_ID: env.R2_ACCESS_KEY_ID,
  RCLONE_CONFIG_R2_SECRET_ACCESS_KEY: env.R2_SECRET_ACCESS_KEY,
  RCLONE_CONFIG_R2_ENDPOINT: env.R2_ENDPOINT || `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  RCLONE_CONFIG_R2_NO_CHECK_BUCKET: 'true',
};
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'kitabxana-scans-upload-'));
/** The keys go to rclone in its environment, never on the command line */
const rclone = (argv, stdio = 'inherit') => execFileSync('rclone', argv, { env: { ...process.env, ...rcloneEnv }, stdio });

try {
  // The index as it is; only a bucket that has none starts a new one
  const listed = rclone(['lsf', `r2:${bucket}`, '--include', '/index.json'], ['ignore', 'pipe', 'inherit']).toString().trim();
  const index = {};
  if (listed) {
    rclone(['copyto', `r2:${bucket}/index.json`, `${work}/old.json`]);
    Object.assign(index, JSON.parse(fs.readFileSync(path.join(work, 'old.json'), 'utf8')));
  }
  fs.writeFileSync(path.join(work, 'files.txt'), keys.map((k) => `${k}.pdf\n`).join(''));
  rclone(['copy', dir, `r2:${bucket}`, '--files-from', `${work}/files.txt`, '--immutable', '--checksum', '--transfers', '4', '--stats-one-line', '-v']);
  // Compares checksums, so a book is listed only when the bucket's copy is the same file
  rclone(['check', dir, `r2:${bucket}`, '--files-from', `${work}/files.txt`, '--one-way']);
  Object.assign(index, books);
  const sorted = Object.fromEntries(Object.entries(index).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })));
  fs.writeFileSync(path.join(work, 'index.json'), JSON.stringify(sorted, null, 1) + '\n');
  rclone(['copyto', `${work}/index.json`, `r2:${bucket}/index.json`]);
  console.log(`Index: ${Object.keys(sorted).length} book(s). The site sees the change within five minutes.`);
} finally {
  fs.rmSync(work, { recursive: true, force: true });
}
