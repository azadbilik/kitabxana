import * as fs from 'node:fs';
import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { r2Get } from './r2';
import { ScanStore, trimFolder } from './scan-store';

const objects = new Map<string, Buffer>();
const asked: string[] = [];
let failing = false;
let server: http.Server;
let endpoint: string;
const put = (key: string, bytes: number, index = bytes) => {
  objects.set(`${key}.pdf`, Buffer.alloc(bytes, 'x'));
  const old = JSON.parse(objects.get('index.json')?.toString() ?? '{}');
  objects.set('index.json', Buffer.from(JSON.stringify({ ...old, [key]: { bytes: index, pages: 7 } })));
};

beforeAll(async () => {
  server = http.createServer((req, res) => {
    const name = req.url!.replace('/books/', '');
    asked.push(name);
    const body = objects.get(name);
    res.setHeader('Last-Modified', 'Mon, 28 Dec 2026 08:00:00 GMT');
    res.statusCode = failing ? 500 : body ? 200 : 404;
    setTimeout(() => res.end(res.statusCode === 200 ? body : ''), 20);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => void server.close());

let dir: string;
let cacheDir: string;
beforeEach(() => {
  objects.clear();
  asked.length = 0;
  failing = false;
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'store-'));
  dir = path.join(root, 'local');
  cacheDir = path.join(root, 'cache');
  fs.mkdirSync(dir);
});
const store = (cacheBytes = 1e6) =>
  new ScanStore({ dir, cacheDir, cacheBytes, r2: { endpoint, bucket: 'books', accessKeyId: 'id', secretAccessKey: 'secret' } });
/** Puts a kept file's last opening in the past */
const age = (key: string, minutes: number) => {
  const at = new Date(Date.now() - minutes * 60_000);
  fs.utimesSync(path.join(cacheDir, `${key}.pdf`), at, at);
};

describe('ScanStore', () => {
  it('knows a book’s size and pages from the index, without fetching the book', async () => {
    put('anl-1', 100);
    const s = store();
    expect(await s.size('anl-1')).toBe(100);
    expect(await s.pages('anl-1')).toBe(7);
    expect(await s.size('anl-2')).toBeNull();
    expect(await s.path('anl-2')).toBeNull();
    expect(asked).toEqual(['index.json']);
  });

  it('fetches an opened book once, also for readers arriving together', async () => {
    put('anl-1', 100);
    const s = store();
    const paths = await Promise.all([s.path('anl-1'), s.path('anl-1'), s.path('anl-1')]);
    expect(new Set(paths).size).toBe(1);
    expect(fs.statSync(paths[0]!).size).toBe(100);
    // Opened again: the same file to a browser, whose ETag comes from the modification time
    await s.path('anl-1');
    expect(fs.statSync(paths[0]!).mtime.toISOString()).toBe('2026-12-28T08:00:00.000Z');
    expect(asked.filter((n) => n === 'anl-1.pdf')).toHaveLength(1);
  });

  it('takes the file on this machine first', async () => {
    put('anl-1', 100);
    fs.writeFileSync(path.join(dir, 'anl-1.pdf'), 'local');
    const s = store();
    expect(await s.size('anl-1')).toBe(5);
    expect(await s.path('anl-1')).toBe(path.join(dir, 'anl-1.pdf'));
    expect(asked).toEqual([]);
  });

  it('clears the books opened longest ago to make room', async () => {
    for (const key of ['anl-1', 'anl-2', 'anl-3']) put(key, 100);
    const s = store(250);
    await s.path('anl-1');
    await s.path('anl-2');
    age('anl-1', 10);
    age('anl-2', 20);
    await s.path('anl-3');
    expect(fs.readdirSync(cacheDir).sort()).toEqual(['anl-1.pdf', 'anl-3.pdf']);
  });

  it('answers 503 and keeps nothing when the bucket fails or sends a short file', async () => {
    put('anl-1', 100, 150);
    put('anl-2', 100);
    const s = store();
    await expect(s.path('anl-1')).rejects.toMatchObject({ status: 503 });
    failing = true;
    await expect(s.path('anl-2')).rejects.toMatchObject({ status: 503 });
    expect(fs.readdirSync(cacheDir)).toEqual([]);
    failing = false;
    expect(await s.path('anl-2')).toBeTruthy();
  });

  it('fetches more books than it does at once', async () => {
    const keys = Array.from({ length: 8 }, (_, i) => `anl-${i}`);
    keys.forEach((k) => put(k, 50));
    const s = store();
    expect((await Promise.all(keys.map((k) => s.path(k)))).every(Boolean)).toBe(true);
    expect(await Promise.all(keys.map((k) => s.path(k)))).toHaveLength(8);
  });

  it('keeps the last index when the bucket cannot be read, and does not ask on every request', async () => {
    put('anl-1', 100);
    const s = store();
    await s.size('anl-1');
    failing = true;
    vi.useFakeTimers({ now: Date.now() + 6 * 60_000, toFake: ['Date'] });
    try {
      expect(await s.size('anl-1')).toBe(100);
      await vi.waitFor(() => expect(asked).toHaveLength(2));
      await new Promise((r) => setTimeout(r, 60));
      expect(await s.size('anl-1')).toBe(100);
      expect(asked).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('trimFolder', () => {
  it('leaves what was opened in the last minute, and a missing folder alone', async () => {
    fs.mkdirSync(cacheDir);
    fs.writeFileSync(path.join(cacheDir, 'a.pdf'), 'x'.repeat(100));
    await trimFolder(cacheDir, 10);
    expect(fs.readdirSync(cacheDir)).toEqual(['a.pdf']);
    age('a', 2);
    await trimFolder(cacheDir, 10);
    expect(fs.readdirSync(cacheDir)).toEqual([]);
    await trimFolder(path.join(cacheDir, 'none'), 10);
  });
});

describe('r2Get', () => {
  it('signs as botocore does (S3SigV4Auth, region auto)', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-28T10:00:00Z'), toFake: ['Date'] });
    const fetched = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('ok'));
    try {
      await r2Get(
        { endpoint: 'https://acc.r2.cloudflarestorage.com', bucket: 'books', accessKeyId: 'AKID', secretAccessKey: 'SECRET' },
        'anl-518278.pdf',
      );
      const headers = fetched.mock.calls[0][1]!.headers as Record<string, string>;
      expect(headers.Authorization).toBe('AWS4-HMAC-SHA256 Credential=AKID/20261228/auto/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=ef981a5cb7be8f5d458b1b4a1a9413d60716127d94ceb7d529abce1cea704918');
    } finally {
      fetched.mockRestore();
      vi.useRealTimers();
    }
  });
  it('refuses names that are not ours', () =>
    expect(r2Get({ endpoint, bucket: 'b', accessKeyId: 'a', secretAccessKey: 's' }, '../x')).rejects.toThrow('Bad object name'));
});
