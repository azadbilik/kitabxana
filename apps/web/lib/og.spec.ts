import * as React from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { drawable, drawableLines, ogCard } from './og';

const png = async (card: Parameters<typeof ogCard>[0]) =>
  Buffer.from(await (await ogCard(card)).arrayBuffer()).subarray(1, 4).toString();

describe('share cards and Arabic script', () => {
  // The card's JSX is compiled for Next, which brings React in itself
  beforeAll(() => void vi.stubGlobal('React', React));

  it('leaves out the lines with Arabic letters and keeps the rest', () => {
    expect(drawableLines(['الحمد لله الذی خلق السموات العلی', 'K’andan tapar', 'Persian: حیران'])).toEqual(['K’andan tapar']);
  });

  it('takes only the Arabic words out of a title', () => {
    expect(drawable('Heyran (حیران دنبلی) xanım')).toBe('Heyran xanım');
    expect(drawable('Qəzəl  (1)')).toBe('Qəzəl  (1)');
  });

  it('draws a card whose every text has Arabic letters', async () => {
    expect(await png({ title: 'غزل', subtitle: 'Saib · صائب', eyebrow: 'دیوان', lines: ['ای دل', 'bir misra'] })).toBe('PNG');
  }, 15_000);

  it('draws the card of an Azerbaijani poem', async () => {
    expect(await png({ title: 'Könlüm', lines: ['Şahverdi bir söz dedi، belə'] })).toBe('PNG');
  }, 15_000);
});
