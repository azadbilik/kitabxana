import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorksService } from './works.service';

const part = (collectionId: string) => ({ id: `${collectionId}-1`, collectionId, order: 1, wordCount: 10, genre: 'PROSE' });
const ids = (books: { collectionId: string }[]) => books.map((b) => b.collectionId);

describe('the list of books in parts', () => {
  const findMany = vi.fn();
  let service: any;

  beforeEach(() => {
    vi.useFakeTimers();
    findMany.mockReset();
    service = new WorksService({ work: { findMany } } as any, {} as any, {} as any);
  });
  afterEach(() => vi.useRealTimers());

  it('is read once for everyone asking, and the old one is given while a new one is read', async () => {
    findMany.mockResolvedValueOnce([part('a')]);
    const [x, y] = await Promise.all([service.wholeBookIndex(), service.wholeBookIndex()]);
    expect([ids(x), ids(y)]).toEqual([['a'], ['a']]);
    expect(findMany).toHaveBeenCalledTimes(1);

    vi.setSystemTime(Date.now() + 6 * 60_000);
    findMany.mockResolvedValueOnce([part('b')]);
    expect(ids(await service.wholeBookIndex())).toEqual(['a']);
    await vi.advanceTimersByTimeAsync(0);
    expect(ids(await service.wholeBookIndex())).toEqual(['b']);
    expect(findMany).toHaveBeenCalledTimes(2);
  });

  it('keeps the old list when reading a new one fails', async () => {
    findMany.mockResolvedValueOnce([part('a')]);
    await service.wholeBookIndex();
    vi.setSystemTime(Date.now() + 6 * 60_000);
    findMany.mockRejectedValueOnce(new Error('down'));
    expect(ids(await service.wholeBookIndex())).toEqual(['a']);
    await vi.advanceTimersByTimeAsync(0);
    findMany.mockResolvedValueOnce([part('b')]);
    expect(ids(await service.wholeBookIndex())).toEqual(['a']);
  });
});
