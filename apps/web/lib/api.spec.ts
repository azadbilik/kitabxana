import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const MINUTE = 60_000;
const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const settle = () => vi.advanceTimersByTimeAsync(0);

describe('answers shared between readers', () => {
  let fetched: ReturnType<typeof vi.fn>;
  let api: typeof import('./api').api;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.resetModules();
    fetched = vi.fn();
    vi.stubGlobal('fetch', fetched);
    api = (await import('./api')).api;
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('gives the old answer at once when its time is up, and refreshes behind it, once', async () => {
    fetched.mockResolvedValueOnce(answer({ works: 1 }));
    expect(await api.getTag('ana')).toEqual({ works: 1 });

    vi.advanceTimersByTime(6 * MINUTE);
    let arrive!: (r: Response) => void;
    fetched.mockReturnValueOnce(new Promise((r) => (arrive = r)));
    expect(await api.getTag('ana')).toEqual({ works: 1 });
    expect(await api.getTag('ana')).toEqual({ works: 1 });
    expect(fetched).toHaveBeenCalledTimes(2);

    arrive(answer({ works: 2 }));
    await settle();
    expect(await api.getTag('ana')).toEqual({ works: 2 });
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it('waits for a fresh answer when the old one is over an hour past its time', async () => {
    fetched.mockResolvedValueOnce(answer({ works: 1 }));
    await api.getTag('ana');
    vi.advanceTimersByTime(66 * MINUTE);
    fetched.mockResolvedValueOnce(answer({ works: 2 }));
    expect(await api.getTag('ana')).toEqual({ works: 2 });
  });

  it('keeps the old answer when the refresh fails, and drops it on a 404', async () => {
    fetched.mockResolvedValueOnce(answer({ works: 1 }));
    await api.getTag('ana');
    vi.advanceTimersByTime(6 * MINUTE);
    fetched.mockResolvedValueOnce(answer({}, 500));
    await api.getTag('ana');
    await settle();
    expect(await api.getTag('ana')).toEqual({ works: 1 });

    vi.advanceTimersByTime(MINUTE);
    fetched.mockResolvedValueOnce(answer({}, 404));
    await api.getTag('ana');
    await settle();
    fetched.mockResolvedValueOnce(answer({}, 404));
    await expect(api.getTag('ana')).rejects.toMatchObject({ status: 404 });
  });
});
