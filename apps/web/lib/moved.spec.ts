import { describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import middleware from '../middleware';
import { MOVED, movedPath } from './moved';

// next-intl's own build imports `next/server` in a way only Next resolves; a moved address never reaches it
vi.mock('next-intl/middleware', () => ({ default: () => () => new Response(null) }));

describe('movedPath', () => {
  it('leads a merged author to the one who has the texts, in the same language', () => {
    expect(movedPath('/authors/qasim-el-sairi')).toBe('/authors/sirvanli-molla-qasim');
    expect(movedPath('/ru/authors/qasim-el-sairi')).toBe('/ru/authors/sirvanli-molla-qasim');
    expect(movedPath('/en/authors/qasim-el-sairi/')).toBe('/en/authors/sirvanli-molla-qasim');
  });

  it('leaves every other path alone', () => {
    for (const p of ['/', '/authors', '/authors/fuzuli', '/works/qasim-el-sairi', '/constructor', '/authors/qasim-el-sairi/x'])
      expect(movedPath(p)).toBeNull();
  });

  it('never points at an address that itself moved', () => {
    for (const to of Object.values(MOVED)) expect(MOVED).not.toHaveProperty([to]);
  });
});

describe('middleware', () => {
  it('answers a moved address with one permanent redirect that keeps the query', async () => {
    const res = await middleware(new NextRequest('http://localhost:3000/ru/authors/molla-aga-bixud?sort=year'));
    expect(res.status).toBe(308);
    expect(new URL(res.headers.get('location')!).pathname).toBe('/ru/authors/aga-haci-molla-tagizade');
    expect(new URL(res.headers.get('location')!).search).toBe('?sort=year');
  });
});
