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

describe('a read whose connection fails', () => {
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

  it('is tried again, and the page never knows', async () => {
    fetched.mockRejectedValueOnce(new TypeError('fetch failed')).mockRejectedValueOnce(new TypeError('fetch failed'));
    fetched.mockResolvedValueOnce(answer({ slug: 'vurgun' }));
    const got = api.getAuthor('vurgun');
    await vi.advanceTimersByTimeAsync(600);
    expect(await got).toEqual({ slug: 'vurgun' });
    expect(fetched).toHaveBeenCalledTimes(3);
  });

  it('fails after the last try, and an error answer is not tried again', async () => {
    fetched.mockRejectedValue(new TypeError('fetch failed'));
    const failed = expect(api.getAuthor('vurgun')).rejects.toThrow('fetch failed');
    await vi.advanceTimersByTimeAsync(3000);
    await failed;
    expect(fetched).toHaveBeenCalledTimes(4);

    fetched.mockReset().mockResolvedValue(answer({ message: 'no' }, 500));
    await expect(api.getAuthor('vurgun')).rejects.toThrow('no');
    expect(fetched).toHaveBeenCalledTimes(1);
  });
});

describe('a work asked for by an old or unknown slug', () => {
  const error = async (current: unknown) => {
    vi.resetModules();
    vi.stubGlobal('fetch', vi.fn(async (url: string) =>
      String(url).endsWith('/works/old') || !current ? answer({}, 404) : answer(current)));
    const { getWorkOrRedirect } = await import('./api');
    return getWorkOrRedirect('old', 'ru', '/opengraph-image').catch((e) => e.digest as string);
  };
  afterEach(() => void vi.unstubAllGlobals());

  it('sends a renamed work’s share image to the new address', async () => {
    expect(await error({ slug: 'new' })).toMatch(/^NEXT_REDIRECT;.*;\/ru\/works\/new\/opengraph-image;308;/);
  });

  it('answers 404 when there is no such work', async () => {
    expect(await error(null)).toBe('NEXT_HTTP_ERROR_FALLBACK;404');
  });
});
