import { describe, expect, it } from 'vitest';
import { contributePath, legacyContributeRedirect, parseContributeHash } from './contribute';

const hashOf = (href: string) => href.slice(href.indexOf('#'));

describe('contributePath', () => {
  it('keeps the work out of what the server is asked for', () => {
    expect(contributePath('az', { kind: 'translation', work: 'fuzuli-qezel-7' })).toBe('/contribute#translation=fuzuli-qezel-7');
    expect(contributePath('ru', { kind: 'author' })).toBe('/ru/contribute#author');
  });
  it('is read back by the form', () => {
    for (const target of [{ kind: 'translation', work: 'a=b & ç' }, { kind: 'translation' }, { kind: 'work' }] as const) {
      expect(parseContributeHash(hashOf(contributePath('en', target)))).toEqual(target);
    }
  });
});

describe('parseContributeHash', () => {
  it('ignores what is not a target', () => {
    for (const hash of ['', '#', '#main', '#translations=x']) expect(parseContributeHash(hash)).toBeNull();
  });
  it('survives a broken escape', () => {
    expect(parseContributeHash('#translation=%E0%A4%A')).toEqual({ kind: 'translation' });
  });
});

describe('legacyContributeRedirect', () => {
  const to = (path: string, query: string) => legacyContributeRedirect(path, new URLSearchParams(query));
  it('moves old links to the one page', () => {
    expect(to('/contribute', 'type=translation&work=saib-qezel-388')).toBe('/contribute#translation=saib-qezel-388');
    expect(to('/en/contribute', 'work=x')).toBe('/en/contribute#translation=x');
    expect(to('/ru/contribute', 'type=author')).toBe('/ru/contribute#author');
    expect(to('/contribute', 'type=nonsense')).toBe('/contribute');
  });
  it('leaves other addresses alone', () => {
    expect(to('/contribute', '')).toBeNull();
    expect(to('/contribute', 'utm_source=x')).toBeNull();
    expect(to('/works', 'type=translation&work=x')).toBeNull();
  });
});
