/**
 * The literature tree's drawing (/agac): where every leaf sits and how the boughs reach it.
 *
 * Time runs outward from the fork of the trunk, as a tree grows: the oldest authors by the
 * trunk, the living at the tips, with the eras as growth rings. Each kind of writing is a bough
 * with its own slice of the crown. A leaf starts at its bough and its year, leaves that land on
 * each other are pushed apart, and then the wood is drawn to where the leaves ended up: limbs to
 * every cluster, twigs from leaf to leaf.
 *
 * Pure and deterministic (no Math.random, no dates): the server lays the tree out once and
 * everyone gets the same picture.
 */

export interface LeafIn {
  /** Stable id: seeds the leaf's small variations */
  key: string;
  bough: string;
  year: number;
  works: number;
  /** Drawn as a pomegranate */
  fruit: boolean;
  /** A name to set beside the leaf, where there is room */
  label?: string;
}

export interface LeafOut {
  x: number;
  y: number;
  /** Degrees, the way the leaf points */
  rot: number;
  /** Leaf length, or the fruit's radius */
  size: number;
  ring: number;
  tone: number;
  /** Where the name goes, if it found room */
  label?: { x: number; y: number; anchor: 'start' | 'end' | 'middle' };
}

export interface TreeLayout {
  w: number;
  h: number;
  /** The fork of the trunk: the centre the rings are drawn around */
  cx: number;
  cy: number;
  leaves: LeafOut[];
  /** Limbs, thickest first */
  limbs: { d: string; w: number }[];
  /** Twigs, as one path per thickness */
  twigs: { d: string; w: number }[];
  trunk: string;
  roots: { d: string; w: number }[];
  rings: { year: number; r: number }[];
  /** Where the crown begins and ends, from the fork */
  r0: number;
  r1: number;
  /** Where each bough's name goes: its angle (degrees, 90 = straight up) and the radius of its tip */
  boughs: { key: string; angle: number; r: number; n: number }[];
  /** Crown span in degrees, left end and right end */
  span: [number, number];
}

/** Years where one era's ring ends and the next begins */
export const RING_YEARS = [1000, 1250, 1500, 1700, 1830, 1895, 1920, 1956, 1991];
const FIRST_YEAR = 600;
const LAST_YEAR = 2026;

const W = 1280;
const CX = W / 2;
const CY = 640;
const H = 990;
const R0 = 64;
const R = 575;
/** The crown: from lower left, over the top, to lower right (degrees, y up) */
const A_LEFT = 202;
const A_RIGHT = -22;
const RAD = Math.PI / 180;
/** Share of the crown that is foliage */
const FILL = 0.43;
/** Width of a letter of a name, in the drawing's units (names are set at 11.5) */
const LABEL_CHAR = 6.5;

export const ringOf = (year: number) => RING_YEARS.filter((y) => y <= year).length;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

const r2 = (n: number) => Math.round(n * 10) / 10;

export function layoutTree(input: LeafIn[], boughOrder: string[]): TreeLayout {
  const n = input.length;

  // ── sizes ──
  const size = input.map((l) => l.fruit
    ? Math.min(13, 6 + 0.75 * Math.log2(l.works + 2))
    : Math.min(19, 10.5 + 0.9 * Math.log2(l.works + 1)));
  /** Room a leaf takes among the others: a circle narrower than the leaf is long, so foliage overlaps */
  const room = input.map((l, i) => (l.fruit ? size[i] + 6 : size[i] * 0.4));
  // Leaves are scaled so that the crown is about half foliage, however many authors there are
  const crown = (((A_LEFT - A_RIGHT) * RAD) / 2) * (R * R - R0 * R0);
  let fruitArea = 0, leafArea = 0;
  input.forEach((l, i) => (l.fruit ? (fruitArea += Math.PI * room[i] ** 2) : (leafArea += Math.PI * room[i] ** 2)));
  const grow = Math.min(2.2, Math.max(0.6, Math.sqrt((crown * FILL - fruitArea) / leafArea)));
  input.forEach((l, i) => { if (!l.fruit) { size[i] *= grow; room[i] *= grow; } });

  // ── time → radius: every ring gets the area its leaves need ──
  const rings = RING_YEARS.length + 1;
  const need = new Array(rings).fill(0);
  input.forEach((l, i) => (need[ringOf(l.year)] += room[i] * room[i]));
  const total = need.reduce((a, b) => a + b, 0);
  const share = need.map((a) => Math.max(a, total * 0.035));
  const shareSum = share.reduce((a, b) => a + b, 0);
  const edge: number[] = [R0];
  for (let i = 0; i < rings; i++) edge.push(Math.sqrt(edge[i] ** 2 + ((R * R - R0 * R0) * share[i]) / shareSum));
  const yearEdge = [FIRST_YEAR, ...RING_YEARS, LAST_YEAR];
  const radiusOf = (year: number) => {
    const k = ringOf(year);
    const f = Math.min(1, Math.max(0, (year - yearEdge[k]) / (yearEdge[k + 1] - yearEdge[k])));
    return Math.sqrt(edge[k] ** 2 + f * (edge[k + 1] ** 2 - edge[k] ** 2));
  };

  // ── boughs: a slice of the crown each, wider for the fuller ──
  const count = new Map<string, number>();
  for (const l of input) count.set(l.bough, (count.get(l.bough) ?? 0) + 1);
  const order = boughOrder.filter((b) => count.has(b));
  const weight = order.map((b) => Math.max(2.2, count.get(b)! ** 0.8));
  const weightSum = weight.reduce((a, b) => a + b, 0);
  const sector = new Map<string, { mid: number; half: number }>();
  let at = A_LEFT;
  order.forEach((b, i) => {
    const width = ((A_LEFT - A_RIGHT) * weight[i]) / weightSum;
    sector.set(b, { mid: at - width / 2, half: width / 2 });
    at -= width;
  });

  // ── where each leaf wants to be ──
  const groups = new Map<string, number[]>();
  input.forEach((l, i) => {
    const k = `${l.bough}|${ringOf(l.year)}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(i);
  });
  const tx = new Float64Array(n), ty = new Float64Array(n);
  for (const idx of groups.values()) {
    idx.sort((a, b) => input[a].year - input[b].year || (input[a].key < input[b].key ? -1 : 1));
    const s = sector.get(input[idx[0]].bough)!;
    idx.forEach((i, j) => {
      const r = radiusOf(input[i].year);
      // A small group stays by its bough; a large one fans out across the slice
      const reach = Math.min(s.half * 0.92, (room[i] * 2.4 * Math.sqrt(idx.length)) / r / RAD);
      const u = ((j * 0.61803398875 + hash(input[i].key) * 0.2) % 1) * 2 - 1;
      const a = (s.mid + u * reach) * RAD;
      tx[i] = r * Math.cos(a);
      ty[i] = r * Math.sin(a);
    });
  }

  // ── push apart what overlaps (y is up here; flipped at the end) ──
  const px = Float64Array.from(tx), py = Float64Array.from(ty);
  for (let i = 0; i < n; i++) {
    px[i] += (hash(input[i].key + 'x') - 0.5) * 6;
    py[i] += (hash(input[i].key + 'y') - 0.5) * 6;
  }
  const CELL = 80;
  for (let it = 0; it < 260; it++) {
    const pull = it < 180 ? 0.02 : 0.004;
    for (let i = 0; i < n; i++) {
      px[i] += (tx[i] - px[i]) * pull;
      py[i] += (ty[i] - py[i]) * pull;
    }
    const grid = new Map<number, number[]>();
    for (let i = 0; i < n; i++) {
      const k = Math.floor(px[i] / CELL) * 4096 + Math.floor(py[i] / CELL);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k)!.push(i);
    }
    for (let i = 0; i < n; i++) {
      const gx = Math.floor(px[i] / CELL), gy = Math.floor(py[i] / CELL);
      for (let ax = gx - 1; ax <= gx + 1; ax++) for (let ay = gy - 1; ay <= gy + 1; ay++) {
        const cell = grid.get(ax * 4096 + ay);
        if (!cell) continue;
        for (const j of cell) {
          if (j <= i) continue;
          let dx = px[j] - px[i], dy = py[j] - py[i];
          let d = Math.hypot(dx, dy);
          const min = room[i] + room[j];
          if (d >= min) continue;
          if (d < 0.01) { dx = hash(input[i].key + j) - 0.5; dy = hash(input[j].key + i) - 0.5; d = Math.hypot(dx, dy); }
          // A fruit holds its place more than a leaf does
          const wi = input[i].fruit ? 0.25 : 0.5, wj = input[j].fruit ? 0.25 : 0.5;
          const push = (min - d) / d / (wi + wj);
          px[i] -= dx * push * wi; py[i] -= dy * push * wi;
          px[j] += dx * push * wj; py[j] += dy * push * wj;
        }
      }
    }
    // Keep clear of the fork and out of the gap where the trunk stands
    for (let i = 0; i < n; i++) {
      const r = Math.hypot(px[i], py[i]);
      const min = R0 * 0.85 + room[i];
      if (r < min) { px[i] *= min / r; py[i] *= min / r; }
      const max = R + 12 - room[i];
      if (r > max) { px[i] *= max / r; py[i] *= max / r; }
      let a = Math.atan2(py[i], px[i]) / RAD;
      if (a < -90) a += 360;
      const lim = a > A_LEFT + 2 ? A_LEFT + 2 : a < A_RIGHT - 2 ? A_RIGHT - 2 : null;
      if (lim != null) { const rr = Math.hypot(px[i], py[i]); px[i] = rr * Math.cos(lim * RAD); py[i] = rr * Math.sin(lim * RAD); }
    }
  }

  // ── the wood: a node per cluster of leaves, linked back towards the trunk ──
  interface Node { x: number; y: number; bough: string; ring: number; leaves: number[]; parent: number; load: number; tx: number; ty: number }
  const nodes: Node[] = [{ x: 0, y: 0, bough: '', ring: -1, leaves: [], parent: -1, load: 0, tx: 0, ty: 1 }];
  const angleOf = (i: number) => Math.atan2(py[i], px[i]);
  const keys = [...groups.keys()].sort((a, b) => Number(a.split('|')[1]) - Number(b.split('|')[1]) || order.indexOf(a.split('|')[0]) - order.indexOf(b.split('|')[0]));
  for (const k of keys) {
    const [bough, ringS] = k.split('|');
    const ring = Number(ringS);
    const idx = [...groups.get(k)!].sort((a, b) => angleOf(a) - angleOf(b));
    const parts = Math.ceil(idx.length / 24);
    for (let p = 0; p < parts; p++) {
      const part = idx.slice(Math.round((p * idx.length) / parts), Math.round(((p + 1) * idx.length) / parts));
      let x = 0, y = 0;
      for (const i of part) { x += px[i]; y += py[i]; }
      x /= part.length; y /= part.length;
      // The limb reaches the near side of its cluster, not its middle
      const r = Math.hypot(x, y);
      const near = Math.min(...part.map((i) => Math.hypot(px[i], py[i])));
      const f = part.length > 2 ? (near + (r - near) * 0.45) / r : 1;
      x *= f; y *= f;
      // Its parent: the nearest node further in, of its own bough if the bough has grown one
      // The trunk itself is a candidate, and a favoured one: main limbs start at the fork
      let best = 0, bestD = Math.hypot(x, y) * 0.72;
      const own = nodes.some((m) => m.bough === bough && m.ring < ring);
      for (let m = 1; m < nodes.length; m++) {
        const c = nodes[m];
        if (c.ring >= ring || (own && c.bough !== bough)) continue;
        if (Math.hypot(c.x, c.y) > Math.hypot(x, y) + (own ? 0 : 70)) continue;
        const d = Math.hypot(c.x - x, c.y - y);
        if (d < bestD) { bestD = d; best = m; }
      }
      nodes.push({ x, y, bough, ring, leaves: part, parent: best, load: 0, tx: 0, ty: 0 });
    }
  }
  for (let m = nodes.length - 1; m > 0; m--) {
    nodes[m].load += nodes[m].leaves.length;
    nodes[nodes[m].parent].load += nodes[m].load;
  }

  const flip = (x: number, y: number) => `${r2(CX + x)} ${r2(CY - y)}`;
  const limbs: { d: string; w: number }[] = [];
  for (let m = 1; m < nodes.length; m++) {
    const c = nodes[m], p = nodes[c.parent];
    const d = Math.hypot(c.x - p.x, c.y - p.y);
    const cr = Math.hypot(c.x, c.y);
    // Leave the parent the way it was heading, arrive growing outward
    const c1x = p.x + p.tx * d * 0.4, c1y = p.y + p.ty * d * 0.4;
    const ox = c.x / cr, oy = c.y / cr;
    const c2x = c.x - ox * d * 0.35, c2y = c.y - oy * d * 0.35;
    const ex = c.x - c2x, ey = c.y - c2y, el = Math.hypot(ex, ey) || 1;
    c.tx = ex / el; c.ty = ey / el;
    limbs.push({
      d: `M${flip(p.x, p.y)}C${flip(c1x, c1y)} ${flip(c2x, c2y)} ${flip(c.x, c.y)}`,
      w: r2(Math.min(20, Math.max(1.4, 0.78 * Math.sqrt(c.load)))),
    });
  }
  limbs.sort((a, b) => b.w - a.w);

  // ── twigs: each leaf hangs from the nearest leaf (or node) that is closer to the limb ──
  const rot = new Float64Array(n);
  const twig: [string[], string[], string[]] = [[], [], []];
  for (let m = 1; m < nodes.length; m++) {
    const c = nodes[m];
    const dist = (i: number) => Math.hypot(px[i] - c.x, py[i] - c.y);
    const byDist = [...c.leaves].sort((a, b) => dist(a) - dist(b));
    const kids = new Map<number, number>();
    const parentOf = new Map<number, number>();
    byDist.forEach((i, j) => {
      let best = -1, bestD = dist(i);
      for (let q = 0; q < j; q++) {
        const o = byDist[q];
        const d = Math.hypot(px[i] - px[o], py[i] - py[o]);
        if (d < bestD) { bestD = d; best = o; }
      }
      parentOf.set(i, best);
    });
    for (let j = byDist.length - 1; j >= 0; j--) {
      const i = byDist[j], p = parentOf.get(i)!;
      const mine = (kids.get(i) ?? 0) + 1;
      kids.set(i, mine);
      if (p >= 0) kids.set(p, (kids.get(p) ?? 0) + mine);
    }
    for (const i of byDist) {
      const p = parentOf.get(i)!;
      const fx = p < 0 ? c.x : px[p], fy = p < 0 ? c.y : py[p];
      const dx = px[i] - fx, dy = py[i] - fy;
      const sway = (hash(input[i].key + 'r') - 0.5) * 50;
      rot[i] = Math.atan2(dy, dx) / RAD + sway;
      // A slight bow, so the twigs are not ruled lines
      const bow = (hash(input[i].key + 'b') - 0.5) * 0.3;
      const mx = (fx + px[i]) / 2 - dy * bow, my = (fy + py[i]) / 2 + dx * bow;
      const load = kids.get(i)!;
      twig[load > 7 ? 2 : load > 2 ? 1 : 0].push(`M${flip(fx, fy)}Q${flip(mx, my)} ${flip(px[i], py[i])}`);
    }
  }

  // ── trunk and roots ──
  const top = 24;
  const ground = H - 86 - CY;
  const half = top / 2, base = top * 0.7, flare = top * 1.35;
  const trunk =
    `M${r2(CX - half)} ${CY - 6}` +
    `C${r2(CX - half)} ${CY + ground * 0.5} ${r2(CX - base)} ${CY + ground * 0.8} ${r2(CX - flare)} ${CY + ground}` +
    `L${r2(CX + flare)} ${CY + ground}` +
    `C${r2(CX + base)} ${CY + ground * 0.8} ${r2(CX + half)} ${CY + ground * 0.5} ${r2(CX + half)} ${CY - 6}Z`;
  const gy = CY + ground;
  const roots = [
    { dx: -150, dy: 46, w: 9 }, { dx: -84, dy: 68, w: 7 }, { dx: -26, dy: 78, w: 6 },
    { dx: 38, dy: 76, w: 6.5 }, { dx: 96, dy: 62, w: 7.5 }, { dx: 162, dy: 40, w: 8.5 },
    { dx: -205, dy: 22, w: 4 }, { dx: 214, dy: 18, w: 4 },
  ].map((r) => ({
    d: `M${r2(CX + Math.sign(r.dx) * flare * 0.55)} ${gy - 8}Q${r2(CX + r.dx * 0.45)} ${gy + r.dy * 0.25} ${r2(CX + r.dx)} ${gy + r.dy}`,
    w: r.w,
  }));

  // ── bough names at their tips ──
  const boughs = order.map((b) => {
    let far = 0, sx = 0, sy = 0, c = 0;
    input.forEach((l, i) => {
      if (l.bough !== b) return;
      const r = Math.hypot(px[i], py[i]);
      far = Math.max(far, r + size[i] * 0.6);
      // The outer leaves say where the bough ends up
      if (r > far * 0.75) { sx += px[i]; sy += py[i]; c++; }
    });
    return { key: b, angle: r2(Math.atan2(sy, sx) / RAD), r: r2(far), n: count.get(b)! };
  });

  const leaves: LeafOut[] = input.map((l, i) => ({
    x: r2(CX + px[i]), y: r2(CY - py[i]),
    rot: Math.round(-rot[i]),
    size: r2(size[i]),
    ring: ringOf(l.year),
    tone: Math.floor(hash(l.key + 't') * 3),
  }));

  // ── names: beside the fruit, on the first side that is free of other fruits and names ──
  const boxes: [number, number, number, number][] = [];
  leaves.forEach((l, i) => { if (input[i].fruit) boxes.push([l.x - l.size, l.y - l.size, l.x + l.size, l.y + l.size * 1.45]); });
  const free = (b: [number, number, number, number]) =>
    b[0] > 4 && b[2] < W - 4 && b[1] > 4 && !boxes.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  const named = leaves.map((_, i) => i).filter((i) => input[i].label).sort((a, b) => input[b].works - input[a].works);
  for (const i of named) {
    const l = leaves[i], text = input[i].label!;
    const w = text.length * LABEL_CHAR + 4, h = 14, s = l.size;
    const tries: [number, number, 'start' | 'end' | 'middle'][] = [
      [l.x + s + 4, l.y - 7, 'start'], [l.x - s - 4 - w, l.y - 7, 'end'],
      [l.x - w / 2, l.y - s - h - 1, 'middle'], [l.x - w / 2, l.y + s * 1.5 + 1, 'middle'],
    ];
    // The side away from the trunk first
    if (l.x < CX) [tries[0], tries[1]] = [tries[1], tries[0]];
    for (const [x, y, anchor] of tries) {
      const box: [number, number, number, number] = [x, y, x + w, y + h];
      if (!free(box)) continue;
      boxes.push(box);
      l.label = { x: r2(anchor === 'start' ? x : anchor === 'end' ? x + w : x + w / 2), y: r2(y + 11), anchor };
      break;
    }
  }

  return {
    w: W, h: H, cx: CX, cy: CY,
    leaves,
    limbs,
    twigs: twig.map((t, i) => ({ d: t.join(''), w: [0.7, 1.1, 1.6][i] })).filter((t) => t.d),
    trunk, roots,
    rings: RING_YEARS.map((year, i) => ({ year, r: r2(edge[i + 1]) })),
    r0: R0, r1: R + 14,
    boughs,
    span: [A_LEFT, A_RIGHT],
  };
}
