import { describe, expect, it } from 'vitest';
import { oneOfEachAnthology } from './variety';

const books = (...rows: [string, string][]) => rows.map(([titleAz, createdAt], i) => ({ id: i, titleAz, createdAt }));

describe('oneOfEachAnthology', () => {
  it('keeps the first of the books titled as one anthology\'s pages', () => {
    const shelf = oneOfEachAnthology(
      books(
        ['«Riyazül-aşiqin»dən', '2026-12-23'],
        ['«Riyazül-aşiqin»dən', '2026-12-23'],
        ['Qəzəllər', '2026-12-23'],
        ['«Riyazül-aşiqin»dən', '2026-01-02'],
        ['«Qarabağnamə»dən', '2026-12-23'],
      ),
      24,
    );
    expect(shelf.map((b) => b.id)).toEqual([0, 2, 4]);
  });

  it('takes books of one title added within a week as one anthology', () => {
    const shelf = oneOfEachAnthology(
      books(['Təzkireyi-Nəvvab', '2026-12-23'], ['Təzkireyi-Nəvvab', '2026-12-22'], ['Təzkireyi-Nəvvab', '2026-12-22'], ['İdrak', '2026-12-22']),
      24,
    );
    expect(shelf.map((b) => b.id)).toEqual([0, 3]);
  });

  it('keeps two poets\' books of one title added months apart', () => {
    expect(oneOfEachAnthology(books(['Leyli və Məcnun', '2026-03-01'], ['Leyli və Məcnun', '2026-11-18']), 24)).toHaveLength(2);
  });

  it('lets a kind of writing repeat: they are different books', () => {
    expect(oneOfEachAnthology(books(['Divan', '2026-12-16'], ['Divan', '2026-12-16'], ['Şeirlər', '2026-12-16'], ['Şeirlər', '2026-12-16']), 24)).toHaveLength(4);
  });

  it('stops at the size of the shelf', () => {
    expect(oneOfEachAnthology(books(['A', '2026-01-01'], ['B', '2026-02-01'], ['C', '2026-03-01']), 2).map((b) => b.titleAz)).toEqual(['A', 'B']);
  });
});
