import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';
import { r2Get, type R2Config } from './r2';

const run = promisify(execFile);
const TTL = 5 * 60_000;
/** A file opened this recently is never cleared away: a reader may be in the middle of it */
const IN_USE = 60_000;
/** Books fetched from the bucket at once; the rest wait their turn */
const MAX_FETCHES = 3;

/** `index.json` in the bucket: every book there, written by scripts/scans-upload.mjs */
export type ScanIndex = Record<string, { bytes: number; pages: number }>;

export interface ScanStoreOptions {
  /** Folder of `<key>.pdf` on this machine */
  dir: string | null;
  r2: R2Config | null;
  /** Where books fetched from the bucket are kept */
  cacheDir: string;
  cacheBytes: number;
}

/**
 * Deletes the files opened longest ago until the folder is within `maxBytes`. `keep` stays, and
 * so does anything opened in the last minute.
 */
export async function trimFolder(dir: string, maxBytes: number, keep?: string) {
  const names = await fs.promises.readdir(dir).catch(() => [] as string[]);
  const files: { file: string; bytes: number; at: number }[] = [];
  for (const name of names) {
    if (!name.endsWith('.pdf')) continue;
    const file = path.join(dir, name);
    const stat = await fs.promises.stat(file).catch(() => null);
    if (stat?.isFile()) files.push({ file, bytes: stat.size, at: stat.atimeMs });
  }
  let total = files.reduce((sum, f) => sum + f.bytes, 0);
  for (const f of files.sort((a, b) => a.at - b.at)) {
    if (total <= maxBytes) break;
    if (f.file === keep || Date.now() - f.at < IN_USE) continue;
    await fs.promises.rm(f.file, { force: true });
    total -= f.bytes;
  }
}

/**
 * Marks a kept file as just opened. Its modification time stays: the ETag comes from it, and a
 * browser reading a PDF in parts starts over when that changes.
 */
export async function touch(file: string) {
  const stat = await fs.promises.stat(file).catch(() => null);
  if (stat) await fs.promises.utimes(file, new Date(), stat.mtime).catch(() => undefined);
}

/**
 * The scanned books' files: in a folder on this machine (SCANS_DIR), in a private R2 bucket, or
 * both, the folder first. What the site needs to know of a book in the bucket (its size and
 * number of pages) comes from the bucket's index, so a work's page never waits for a book; the
 * book itself is fetched when a reader opens it and kept, the ones opened longest ago making room.
 */
export class ScanStore {
  private readonly logger = new Logger(ScanStore.name);
  private local = new Map<string, { bytes: number | null; at: number }>();
  private index: ScanIndex = {};
  private indexAt = 0;
  private loading: Promise<void> | null = null;
  private fetching = new Map<string, Promise<string>>();
  private running = 0;
  private waiting: (() => void)[] = [];

  constructor(private opts: ScanStoreOptions) {}

  get enabled() {
    return !!(this.opts.dir || this.opts.r2);
  }

  /** Size in bytes, or null when the book is nowhere */
  async size(key: string): Promise<number | null> {
    return this.localSize(key) ?? (await this.remote(key))?.bytes ?? null;
  }

  async pages(key: string): Promise<number | null> {
    if (this.localSize(key) == null) return (await this.remote(key))?.pages ?? null;
    const { stdout } = await run('qpdf', ['--show-npages', this.localPath(key)]);
    return Number(stdout.trim()) || null;
  }

  /** Path of the book's file on this machine, fetched from the bucket if need be; null when there is none */
  async path(key: string): Promise<string | null> {
    if (this.localSize(key) != null) return this.localPath(key);
    const entry = await this.remote(key);
    if (!entry) return null;
    const file = path.join(this.opts.cacheDir, `${key}.pdf`);
    const kept = await fs.promises.stat(file).catch(() => null);
    if (kept?.size === entry.bytes) {
      await touch(file);
      return file;
    }
    let pending = this.fetching.get(key);
    if (!pending) {
      pending = this.fetch(key, entry.bytes, file).finally(() => this.fetching.delete(key));
      this.fetching.set(key, pending);
    }
    return pending;
  }

  private localPath(key: string) {
    return path.join(this.opts.dir!, `${key}.pdf`);
  }

  private localSize(key: string): number | null {
    if (!this.opts.dir) return null;
    const hit = this.local.get(key);
    if (hit && Date.now() - hit.at < TTL) return hit.bytes;
    let bytes: number | null = null;
    try {
      const stat = fs.statSync(this.localPath(key));
      if (stat.isFile()) bytes = stat.size;
    } catch {
      // not there
    }
    this.local.set(key, { bytes, at: Date.now() });
    return bytes;
  }

  private async remote(key: string) {
    if (!this.opts.r2) return null;
    if (Date.now() - this.indexAt > TTL) {
      this.loading ??= this.loadIndex().finally(() => (this.loading = null));
      // Only the first request waits; later ones use the index as it was meanwhile
      if (!this.indexAt) await this.loading;
    }
    return Object.hasOwn(this.index, key) ? this.index[key] : null;
  }

  private async loadIndex() {
    try {
      const res = await r2Get(this.opts.r2!, 'index.json', AbortSignal.timeout(5000));
      this.index = (await res.json()) as ScanIndex;
    } catch (err) {
      // The last good index stands; the next try is in five minutes, not on every request
      this.logger.warn(`Scans index not read: ${(err as Error)?.message ?? err}`);
    }
    this.indexAt = Date.now();
  }

  private async fetch(key: string, bytes: number, file: string): Promise<string> {
    if (this.running >= MAX_FETCHES) await new Promise<void>((resolve) => this.waiting.push(resolve));
    else this.running++;
    const tmp = `${file}.${process.pid}.tmp`;
    try {
      await fs.promises.mkdir(this.opts.cacheDir, { recursive: true });
      await trimFolder(this.opts.cacheDir, Math.max(0, this.opts.cacheBytes - bytes));
      const res = await r2Get(this.opts.r2!, `${key}.pdf`, AbortSignal.timeout(120_000));
      if (!res.body) throw new Error('empty answer');
      await pipeline(Readable.fromWeb(res.body as any), fs.createWriteStream(tmp));
      const got = (await fs.promises.stat(tmp)).size;
      if (got !== bytes) throw new Error(`${got} bytes instead of ${bytes}`);
      // The bucket's date, so a book fetched again is still the same file to a browser
      const modified = new Date(res.headers.get('last-modified') ?? '');
      if (!Number.isNaN(modified.getTime())) await fs.promises.utimes(tmp, new Date(), modified);
      await fs.promises.rename(tmp, file);
      return file;
    } catch (err) {
      await fs.promises.rm(tmp, { force: true });
      this.logger.error(`Scan ${key} not fetched: ${(err as Error)?.message ?? err}`);
      throw new ServiceUnavailableException('The scan cannot be read right now');
    } finally {
      // The place passes to the next in line, or is given up
      const next = this.waiting.shift();
      if (next) next();
      else this.running--;
    }
  }
}
