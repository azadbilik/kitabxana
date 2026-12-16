import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorksService } from './works.service';

type Kept = { keptOrder(key: string, load: () => Promise<string[]>): Promise<string[]> };
const service = () => new WorksService({} as never, {} as never, {} as never) as unknown as Kept;

describe('the kept order of a works list', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('is worked out once for everyone asking at the same time', async () => {
    const s = service();
    const load = vi.fn(async () => ['a']);
    expect(await Promise.all([s.keptOrder('k', load), s.keptOrder('k', load)])).toEqual([['a'], ['a']]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('is given while a new one is worked out once its time is up', async () => {
    const s = service();
    await s.keptOrder('k', async () => ['old']);
    vi.advanceTimersByTime(6 * 60_000);
    let done!: (ids: string[]) => void;
    expect(await s.keptOrder('k', () => new Promise((r) => (done = r)))).toEqual(['old']);
    done(['new']);
    await vi.advanceTimersByTimeAsync(0);
    expect(await s.keptOrder('k', async () => ['never'])).toEqual(['new']);
  });

  it('stays when the new one fails, and is tried again', async () => {
    const s = service();
    await s.keptOrder('k', async () => ['old']);
    vi.advanceTimersByTime(6 * 60_000);
    expect(await s.keptOrder('k', async () => Promise.reject(new Error('db')))).toEqual(['old']);
    await vi.advanceTimersByTimeAsync(0);
    const again = vi.fn(async () => ['new']);
    expect(await s.keptOrder('k', again)).toEqual(['old']);
    expect(again).toHaveBeenCalledTimes(1);
  });
});
