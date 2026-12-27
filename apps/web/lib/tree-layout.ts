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
  /** Limbs and trunk, as one filled outline */
  limbs: string;
  /** Twigs, as one path per thickness */
  twigs: { d: string; w: number }[];
  /** Lines of bark on the trunk */
  bark: string;
  roots: string;
  /** Where the trunk meets the earth */
  ground: number;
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
const H = 1000;
/** The height of the trunk, from the earth to the fork */
const TRUNK = 222;
const GROUND = CY + TRUNK;
/** The trunk's width under the fork */
const TOP = 38;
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

type Pt = { x: number; y: number };

/** A smooth curve through the points, going on from the first (Catmull-Rom, as cubic curves) */
function curve(p: Pt[]): string {
  let d = '';
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)];
    d += `C${r2(b.x + (c.x - a.x) / 6)} ${r2(b.y + (c.y - a.y) / 6)} ${r2(c.x - (e.x - b.x) / 6)} ${r2(c.y - (e.y - b.y) / 6)} ${r2(c.x)} ${r2(c.y)}`;
  }
  return d;
}

/** Wood along a line: an outline as wide at each point as the wood is there, so it can taper */
function tapered(line: Pt[], width: number[]): string {
  const left: Pt[] = [], right: Pt[] = [];
  line.forEach((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = (-(b.y - a.y) / l) * (width[i] / 2), ny = ((b.x - a.x) / l) * (width[i] / 2);
    left.push({ x: p.x + nx, y: p.y + ny });
    right.unshift({ x: p.x - nx, y: p.y - ny });
  });
  return `M${r2(left[0].x)} ${r2(left[0].y)}${curve(left)}L${r2(right[0].x)} ${r2(right[0].y)}${curve(right)}Z`;
}

/** A round joint where limbs meet (wound the same way as the outlines, so that they add up) */
function knot(p: Pt, w: number): string {
  const r = r2(w / 2);
  return `M${r2(p.x - r)} ${r2(p.y)}a${r} ${r} 0 1 0 ${r2(2 * r)} 0a${r} ${r} 0 1 0 ${r2(-2 * r)} 0Z`;
}

/**
 * The roots: each leaves the trunk heading down its flank, turns outward and thins as it goes,
 * winding a little and forking on the way.
 */
function growRoots(): string {
  let d = '';
  const STEP = 13;
  const grow = (at: Pt, heading: number, aim: number, length: number, w0: number, seed: string, depth: number) => {
    const steps = Math.max(3, Math.round(length / STEP));
    // A main root swells out of the trunk's flank
    const line = [at], width = [depth ? w0 : w0 * 0.45];
    let { x, y } = at, a = heading;
    const phase = hash(seed) * 6.28, side = hash(seed + 's') < 0.5 ? -1 : 1;
    for (let i = 1; i <= steps; i++) {
      const f = i / steps;
      a += (aim + Math.sin(phase + i * 0.95) * 26 - a) * (depth ? 0.4 : 0.3);
      // Never up out of the earth, nor out of the picture
      a = Math.min(176, Math.max(4, a));
      if (y > H - 45) a += ((a > 90 ? 172 : 8) - a) * 0.55;
      x += STEP * Math.cos(a * RAD);
      y += STEP * Math.sin(a * RAD);
      line.push({ x, y });
      const w = w0 * (1 - f) ** 1.15 + 0.7;
      width.push(!depth && i < 3 ? w * (0.45 + 0.2 * i) : w);
      // Forks take turns, one to each side
      if (depth < 2 && i > 3 && i < steps - 2 && (i + Math.floor(phase)) % 4 === 0) {
        const s = (Math.floor(i / 4) % 2 ? 1 : -1) * side;
        grow({ x, y }, a + s * 12, Math.min(168, Math.max(12, aim + s * (30 + hash(seed + i) * 16))), length * (1 - f) * 0.8 + 16, w * 0.72, `${seed}.${i}`, depth + 1);
      }
    }
    d += tapered(line, width);
  };
  // Where on the trunk's foot each starts, which way it goes (0 = right, 90 = down), how far, how thick
  const main: [number, number, number, number][] = [
    [-21, 172, 235, 17], [-16, 152, 200, 17], [-8, 122, 135, 14], [1, 94, 112, 13],
    [9, 62, 130, 14], [16, 32, 190, 17], [21, 7, 250, 17],
  ];
  main.forEach(([dx, aim, length, w], i) => grow({ x: CX + dx * 0.65, y: GROUND - 48 }, 90 - dx * 0.5, aim, length + 40, w, `root${i}`, 0));
  return d;
}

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
      // Its parent: the nearest node further in, of its own bough if the bough has grown one, and
      // one it can grow on from without doubling back. The trunk is a favoured candidate: main
      // limbs start at the fork
      const own = nodes.some((m) => m.bough === bough && m.ring < ring);
      let best = 0, bestD = Math.hypot(x, y) * (own ? 0.66 : 0.62);
      for (let m = 1; m < nodes.length; m++) {
        const c = nodes[m];
        if (c.ring >= ring || (own && c.bough !== bough)) continue;
        const cr = Math.hypot(c.x, c.y);
        if (cr > Math.hypot(x, y) + (own ? 0 : 70)) continue;
        const d = Math.hypot(c.x - x, c.y - y) || 1;
        const onward = ((x - c.x) * c.x + (y - c.y) * c.y) / (d * cr);
        const cost = d * (1 + 1.8 * (1 - onward));
        if (cost < bestD) { bestD = cost; best = m; }
      }
      nodes.push({ x, y, bough, ring, leaves: part, parent: best, load: 0, tx: 0, ty: 0 });
    }
  }
  for (let m = nodes.length - 1; m > 0; m--) {
    nodes[m].load += nodes[m].leaves.length;
    nodes[nodes[m].parent].load += nodes[m].load;
  }

  const flip = (x: number, y: number) => `${r2(CX + x)} ${r2(CY - y)}`;
  // As in a real tree, wood is as thick as what it carries: a limb thins from where it leaves its
  // parent to where its own limbs take over
  const thick = nodes.map((c) => Math.min(25, Math.max(1.8, 0.98 * Math.sqrt(c.load))));
  const kidsOf: number[][] = nodes.map(() => []);
  for (let m = 1; m < nodes.length; m++) kidsOf[nodes[m].parent].push(m);
  const endW = nodes.map((_, m) => (m ? Math.max(1, ...kidsOf[m].map((k) => thick[k])) : TOP));
  // The main limbs part inside the trunk, side by side in the order they spread
  const mains = [...kidsOf[0]].sort((a, b) => nodes[a].x / Math.hypot(nodes[a].x, nodes[a].y) - nodes[b].x / Math.hypot(nodes[b].x, nodes[b].y));
  let limbs = '';
  for (let m = 1; m < nodes.length; m++) {
    const c = nodes[m], p = nodes[c.parent];
    const w0 = Math.min(endW[c.parent], thick[m] * 1.2);
    let sx = p.x, sy = p.y, hx = p.tx, hy = p.ty;
    if (!c.parent) {
      const u = mains.length > 1 ? mains.indexOf(m) / (mains.length - 1) : 0.5;
      sx = (u - 0.5) * (TOP - w0);
      sy = -58;
      // Up out of the trunk, already leaning to its side: the low boughs arch over
      hx = (c.x / Math.hypot(c.x, c.y)) * 0.75; hy = 1;
    }
    const d = Math.hypot(c.x - sx, c.y - sy), cr = Math.hypot(c.x, c.y);
    // Leave the parent the way it was heading, arrive growing outward
    const reach = c.parent ? 0.38 : 0.4;
    const c1x = sx + hx * d * reach, c1y = sy + hy * d * reach;
    const c2x = c.x - (c.x / cr) * d * 0.35, c2y = c.y - (c.y / cr) * d * 0.35;
    const ex = c.x - c2x, ey = c.y - c2y, el = Math.hypot(ex, ey) || 1;
    c.tx = ex / el; c.ty = ey / el;
    const steps = Math.min(9, Math.max(4, Math.round(d / 32)));
    // A little gnarl, none at the ends so that the joints stay smooth
    const gnarl = Math.min(7, d * 0.035) * (hash(`${c.bough}${m}`) < 0.5 ? -1 : 1);
    const line: Pt[] = [], width: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const f = i / steps, g = 1 - f;
      const x = g ** 3 * sx + 3 * g * g * f * c1x + 3 * g * f * f * c2x + f ** 3 * c.x;
      const y = g ** 3 * sy + 3 * g * g * f * c1y + 3 * g * f * f * c2y + f ** 3 * c.y;
      const sway = gnarl * Math.sin(f * Math.PI) ** 2 * Math.sin(f * Math.PI * 2);
      line.push({ x: CX + x - ((c.y - sy) / d) * sway, y: CY - y - ((c.x - sx) / d) * sway });
      width.push(w0 + (endW[m] - w0) * f ** 0.8);
    }
    limbs += tapered(line, width) + knot(line[steps], endW[m]);
  }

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
  /** The middle of the trunk at a share of its height: it leans a little and comes back */
  const lean = (f: number) => CX + 5 * Math.sin(f * Math.PI * 2) * Math.sin(f * Math.PI);
  const trunkW = (f: number) => TOP + 7 * (1 - f) + 16 * Math.max(0, 1 - f * 2.6) ** 2;
  const trunkLine: Pt[] = [], trunkWidth: number[] = [];
  for (let i = 0; i <= 8; i++) {
    const f = i / 8;
    trunkLine.push({ x: lean(f), y: GROUND - 16 - f * (TRUNK - 16 - 46) });
    trunkWidth.push(trunkW(f));
  }
  // Both ends close to a point, hidden among the roots and between the limbs
  trunkLine.unshift({ x: CX, y: GROUND + 4 });
  trunkWidth.unshift(20);
  trunkLine.push({ x: CX, y: CY + 28 });
  trunkWidth.push(8);
  limbs += tapered(trunkLine, trunkWidth);
  // Bark: a few lines up the trunk, following its flanks
  let bark = '';
  for (const [u, from, to] of [[-0.62, 0.08, 0.5], [-0.3, 0.3, 0.92], [0.02, 0.04, 0.42], [0.28, 0.36, 0.86], [0.6, 0.12, 0.66]]) {
    const line: Pt[] = [], width: number[] = [];
    for (let i = 0; i <= 5; i++) {
      const f = from + ((to - from) * i) / 5;
      line.push({ x: lean(f) + (u * trunkW(f)) / 2 + Math.sin(i * 1.9 + u * 9) * 0.9, y: GROUND + 6 - f * (TRUNK - 40) });
      width.push(0.2 + 1.3 * Math.sin((i / 5) * Math.PI));
    }
    bark += tapered(line, width);
  }
  const roots = growRoots();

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

  // ── a bough's name moves along its tip, or further out, where a fruit or a name is in its way ──
  const taken: Pt[] = [];
  for (const b of boughs) {
    // Points along the name, about as long as the longest are
    const along = (angle: number, r: number) => [-45, -30, -15, 0, 15, 30, 45].map((s) => {
      const a = angle * RAD + s / (r + 17);
      return { x: CX + (r + 17) * Math.cos(a), y: CY - (r + 17) * Math.sin(a) };
    });
    const hits = (at: Pt[]) => at.filter((q) =>
      boxes.some((o) => q.x > o[0] - 7 && q.x < o[2] + 7 && q.y > o[1] - 7 && q.y < o[3] + 7)
      || taken.some((o) => Math.hypot(o.x - q.x, o.y - q.y) < 15)).length;
    let best = { angle: b.angle, r: b.r }, bestCost = Infinity;
    for (const out of [0, 10, 20, 30, 45, 60]) for (const turn of [0, 4, -4, 8, -8, 12, -12, 16, -16]) {
      const cost = hits(along(b.angle + turn, b.r + out)) * 100 + out + Math.abs(turn);
      if (cost < bestCost) { bestCost = cost; best = { angle: r2(b.angle + turn), r: r2(b.r + out) }; }
    }
    Object.assign(b, best);
    // Boughs too small to be named (page.tsx) take no room
    if (b.n >= 10) taken.push(...along(b.angle, b.r));
  }

  return {
    w: W, h: H, cx: CX, cy: CY,
    leaves,
    limbs,
    twigs: twig.map((t, i) => ({ d: t.join(''), w: [0.7, 1.1, 1.6][i] })).filter((t) => t.d),
    bark, roots, ground: GROUND,
    rings: RING_YEARS.map((year, i) => ({ year, r: r2(edge[i + 1]) })),
    r0: R0, r1: R + 14,
    boughs,
    span: [A_LEFT, A_RIGHT],
  };
}
