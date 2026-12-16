import { describe, expect, it } from 'vitest';
import { openingLines } from './collections.service';

describe('openingLines', () => {
  it('leaves footnote numbers and markup out of a book’s opening', () => {
    expect(openingLines('Keykavus ibn Ziyar<sup>1</sup>, oğluna *belə* deyir:\n\nEy oğul', false)).toEqual({
      text: 'Keykavus ibn Ziyar, oğluna belə deyir:',
      verse: false,
    });
  });

  it('keeps the first four lines of verse', () => {
    expect(openingLines('bir\niki<sup>2</sup>\n\nüç\ndörd\nbeş', true)).toEqual({ text: 'bir\niki\nüç\ndörd', verse: true });
  });
});
