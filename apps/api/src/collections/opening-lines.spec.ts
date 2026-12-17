import { describe, expect, it } from 'vitest';
import { openingLines } from './collections.service';

describe('openingLines', () => {
  it('leaves footnote numbers and markup out of a book’s opening', () => {
    expect(openingLines('Keykavus ibn Ziyar<sup>1</sup>, oğluna *belə* deyir:\n\nEy oğul', false)).toEqual({
      text: 'Keykavus ibn Ziyar, oğluna belə deyir:\n\nEy oğul',
      verse: false,
    });
  });

  it('runs prose on to whole paragraphs and cuts a long one at a sentence end', () => {
    const long = Array.from({ length: 60 }, (_, i) => `Cümlə nömrə ${i} burada bitir.`).join(' ');
    const { text } = openingLines(`Qısa giriş.\n\n${long}\n\nÜçüncü abzas.`, false)!;
    expect(text.startsWith('Qısa giriş.\n\nCümlə nömrə 0')).toBe(true);
    expect(text.endsWith('bitir.')).toBe(true);
    expect(text.length).toBeLessThanOrEqual(1000);
    expect(text).not.toContain('Üçüncü');
  });

  it('opens a play after its cast list, on the first paragraph that reads as text', () => {
    const play = [
      '*Üç pərdəli drama*',
      '### İştirak edənlər',
      '*Sevinc – müəllimə. Tərlan – onun əri. Fərhad. Maral. Qoca. Birinci kişi. İkinci kişi. Üçüncü kişi.*',
      '### Birinci şəkil',
      '*Otaq.*',
      'Sevinc (kitabı bükür). Hansı kitabı açırsan gözlərin önündə alovlu bir məhəbbət, əbədi bir sevgi görürsən.',
    ].join('\n\n');
    expect(openingLines(play, false, true)!.text).toBe('Sevinc (kitabı bükür). Hansı kitabı açırsan gözlərin önündə alovlu bir məhəbbət, əbədi bir sevgi görürsən.');
    expect(openingLines('### İştirak edənlər\n\nSevinc.\n\nTərlan.', false, true)).toBeNull();
  });

  it('keeps the first four lines of verse', () => {
    expect(openingLines('bir\niki<sup>2</sup>\n\nüç\ndörd\nbeş', true)).toEqual({ text: 'bir\niki\nüç\ndörd', verse: true });
  });
});
