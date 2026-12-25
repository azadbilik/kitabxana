import { describe, expect, it } from 'vitest';
import { incipitLines } from './incipit';

describe('incipitLines', () => {
  it('gives the first two lines, skipping blanks and marks', () => {
    expect(incipitLines('# Başlıq\n\n> Birinci<sup>1</sup>\n\nikinci', false)).toEqual(['Başlıq', 'Birinci']);
    expect(incipitLines('tək sətir', false)).toEqual(['tək sətir']);
    expect(incipitLines('', false)).toEqual([]);
  });

  it('drops emphasis marks and escapes inside a line', () => {
    expect(incipitLines('**Nuhun tufanı.** Su basdı\n*Bakı, 1912*', false)).toEqual(['Nuhun tufanı. Su basdı', 'Bakı, 1912']);
    expect(incipitLines('1\\. Birinci\n– Duxarxanda\\* biri var idi', false)).toEqual(['1. Birinci', '– Duxarxanda biri var idi']);
    expect(incipitLines('**\nsətir', false)).toEqual(['sətir']);
  });

  it('shortens a paragraph at a word', () => {
    const [line] = incipitLines('söz '.repeat(200), false)!;
    expect(line.length).toBeLessThanOrEqual(241);
    expect(line.endsWith('söz…')).toBe(true);
  });

  it('asks for the whole text when the head stops inside the two lines', () => {
    expect(incipitLines('bir uzun abzas', true)).toBeNull();
    expect(incipitLines('birinci\nikinci sətrin əvvə', true)).toBeNull();
  });

  it('trusts a cut head that reaches past them', () => {
    expect(incipitLines('birinci\nikinci\nüçün', true)).toEqual(['birinci', 'ikinci']);
    expect(incipitLines(`birinci\n${'söz '.repeat(100)}`, true)).toHaveLength(2);
  });
});
