import { describe, expect, it } from 'vitest';
import { layoutTree, type LeafIn } from './tree-layout';

const leaves: LeafIn[] = Array.from({ length: 300 }, (_, i) => ({
  key: `a${i}`, bough: ['left', 'top', 'right'][i % 3], year: 900 + ((i * 37) % 1120), works: i % 50, fruit: i % 40 === 0,
}));

describe('layoutTree', () => {
  const tree = layoutTree(leaves, ['left', 'top', 'right']);

  it('draws the same tree every time', () => {
    expect(layoutTree(leaves, ['left', 'top', 'right'])).toEqual(tree);
  });

  it('draws all the wood, with no broken numbers', () => {
    for (const d of [tree.limbs, tree.roots, tree.bark]) {
      expect(d).toMatch(/^M/);
      expect(d).not.toMatch(/NaN|Infinity|undefined/);
    }
  });

  it('keeps the roots in the earth and inside the picture', () => {
    const ys = tree.roots.split(/(?=[MCLZ])/).flatMap((c) => (c.match(/-?[\d.]+/g) ?? []).map(Number).filter((_, i) => i % 2 === 1));
    expect(Math.max(...ys)).toBeLessThanOrEqual(tree.h);
    expect(Math.min(...ys)).toBeGreaterThan(tree.cy);
  });

  it('grows a tree with a single author', () => {
    expect(layoutTree(leaves.slice(0, 1), ['left']).limbs).not.toMatch(/NaN/);
  });
});
