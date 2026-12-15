import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import az from '../messages/az.json';
import { COMMON_MESSAGES, PAGE_MESSAGES, pickMessages } from './client-messages';

const root = join(__dirname, '..');
const files = ['app', 'components'].flatMap((dir) =>
  (readdirSync(join(root, dir), { recursive: true }) as string[]).filter((f) => f.endsWith('.tsx')).map((f) => join(root, dir, f)),
);

describe('messages sent to the browser', () => {
  it('cover every namespace a browser component asks for', () => {
    const sent = [...COMMON_MESSAGES, ...Object.values(PAGE_MESSAGES).flat()];
    const missing = files.flatMap((file) => {
      const source = readFileSync(file, 'utf8');
      if (!source.startsWith("'use client'")) return [];
      return [...source.matchAll(/useTranslations\('([^']+)'\)/g)]
        .map((m) => m[1])
        .filter((ns) => !sent.some((s) => ns === s || ns.startsWith(`${s}.`)))
        .map((ns) => `${file}: ${ns}`);
    });
    expect(missing).toEqual([]);
  });

  it('are picked in the shape of the message file', () => {
    expect(pickMessages(az, ['theme', 'contribute.options'])).toEqual({ theme: az.theme, contribute: { options: az.contribute.options } });
  });
});
