import { CanvasEdge, CanvasNode, ConnectionSide } from '../types/canvas';
import { generateHexId } from './camera';
import { CELL_H, CELL_W, createTableNode, MAX_COLS, MAX_ROWS } from './table';

export type DiagramKind = 'array' | 'matrix' | 'tree' | 'list' | 'graph';

export const DIAGRAM_KINDS: { kind: DiagramKind; label: string; example: string }[] = [
  { kind: 'array', label: 'Array', example: 'arr = [5, 2, 8, 1, 9, 3]' },
  { kind: 'matrix', label: 'Matrix / DP table', example: '[[0, 1, 1], [1, 1, 2], [1, 2, 4]]' },
  { kind: 'tree', label: 'Binary tree', example: '[3, 9, 20, null, null, 15, 7]' },
  { kind: 'list', label: 'Linked list', example: '1 -> 2 -> 3 -> 4 -> null' },
  { kind: 'graph', label: 'Graph', example: 'A - B : 4\nA - C : 2\nB - D : 5\nC - D : 8\nD - E : 3' },
];

export interface DiagramResult {
  kind: DiagramKind;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  summary: string;
  /** Other kinds the same text could also be drawn as. */
  alternatives: DiagramKind[];
}

export type DiagramOutcome = DiagramResult | { error: string };

const LIMITS = { array: MAX_COLS, tree: 63, list: 30, graph: 40 };
const NODE_SIZE = 44;
const KEYWORDS: [RegExp, DiagramKind][] = [
  [/^(array|arr)\b/i, 'array'],
  [/^(matrix|grid|dp|table)\b/i, 'matrix'],
  [/^(binary\s+tree|tree|bst)\b/i, 'tree'],
  [/^(linked\s*list|list|ll)\b/i, 'list'],
  [/^(directed\s+graph|digraph|graph|edges)\b/i, 'graph'],
];

const NULLS = new Set(['null', 'none', 'nil', '#', '~', '']);

interface Prepared {
  body: string;
  name?: string;
  keywordKind?: DiagramKind;
  directed: boolean;
}

/** Strips a leading keyword ("tree", "graph", …) and a variable name ("arr = …"). */
function prepare(input: string): Prepared {
  let body = input.trim();
  let keywordKind: DiagramKind | undefined;
  let directed = false;
  let name: string | undefined;

  // "arr = [...]" names the array; a name that is also a keyword ("tree = …")
  // picks the kind too.
  const assign = /^([A-Za-z_][\w]{0,15})\s*=\s*(?=[[\d"'-])/.exec(body);
  if (assign) {
    name = assign[1];
    body = body.slice(assign[0].length);
    keywordKind = KEYWORDS.find(([pattern]) => pattern.test(name!))?.[1];
    return { body, name, keywordKind, directed };
  }

  for (const [pattern, kind] of KEYWORDS) {
    const m = pattern.exec(body);
    if (m) {
      keywordKind = kind;
      directed = /directed|digraph/i.test(m[0]);
      body = body.slice(m[0].length).replace(/^\s*:?\s*/, '');
      break;
    }
  }
  return { body, name, keywordKind, directed };
}

function splitValues(text: string): string[] {
  return text
    .split(/[,\s]+/)
    .map((v) => v.trim().replace(/^["']|["']$/g, ''))
    .filter((v, i, all) => v !== '' || (i > 0 && i < all.length - 1));
}

/** Parses "[a, b, [c, d]]" with bare words allowed; returns null if it isn't bracketed. */
function parseBracketed(text: string): unknown[] | null {
  const src = text.trim();
  if (!src.startsWith('[')) return null;
  let i = 0;
  const parseList = (): unknown[] => {
    const items: unknown[] = [];
    i += 1; // [
    let token = '';
    const flush = () => {
      const value = token.trim().replace(/^["']|["']$/g, '');
      if (token.trim() !== '') items.push(value);
      token = '';
    };
    while (i < src.length) {
      const ch = src[i];
      if (ch === '[') {
        items.push(parseList());
        continue;
      }
      if (ch === ']') {
        flush();
        i += 1;
        return items;
      }
      if (ch === ',') flush();
      else token += ch;
      i += 1;
    }
    throw new Error('A closing ] is missing');
  };
  const result = parseList();
  if (src.slice(i).trim()) throw new Error('Unexpected text after the closing ]');
  return result;
}

const LIST_ARROW = /\s*(<->|<-->|->|-->|→|⇄|↔)\s*/;

export function detectKind(input: string): DiagramKind | null {
  const { body, keywordKind } = prepare(input);
  if (keywordKind) return keywordKind;
  if (!body) return null;
  if (/^\[\s*\[/.test(body)) return 'matrix';
  if (body.startsWith('[')) {
    return /\b(null|none|nil)\b|#/i.test(body) ? 'tree' : 'array';
  }
  const lines = body.split(/\n|;/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 1 && LIST_ARROW.test(lines[0]) && lines[0].split(LIST_ARROW).filter((p) => !LIST_ARROW.test(p)).length >= 3) {
    return 'list';
  }
  if (lines.some((l) => /^[^:]+:\s*\S/.test(l) || /^\S+\s*(-|->|--|—)\s*\S+/.test(l))) return 'graph';
  if (lines.length > 1 && lines.every((l) => /^[-\w.]+(\s*[,\s]\s*[-\w.]+)*$/.test(l))) return 'matrix';
  if (lines.length === 1 && LIST_ARROW.test(lines[0])) return 'list';
  return 'array';
}

export function buildDiagram(input: string, kind: DiagramKind, center: { x: number; y: number }): DiagramOutcome {
  const prepared = prepare(input);
  if (!prepared.body) return { error: 'Type something to draw' };
  try {
    switch (kind) {
      case 'array':
        return buildArray(prepared, center);
      case 'matrix':
        return buildMatrix(prepared, center);
      case 'tree':
        return buildTree(prepared, center);
      case 'list':
        return buildList(prepared, center);
      case 'graph':
        return buildGraph(prepared, center);
    }
  } catch (err) {
    return { error: (err as Error).message };
  }
}

function alternativesFor(kind: DiagramKind, body: string): DiagramKind[] {
  if (kind === 'array') return ['tree', 'list'];
  if (kind === 'tree') return ['array'];
  if (kind === 'matrix' && /^\[\s*\[/.test(body)) return ['graph'];
  if (kind === 'list') return ['array', 'graph'];
  return [];
}

// ---- Array & matrix ----

function arrayValues(body: string): string[] {
  const bracketed = parseBracketed(body);
  if (bracketed) {
    if (bracketed.some(Array.isArray)) throw new Error('This looks like a matrix. Pick “Matrix / DP table”.');
    return bracketed.map(String);
  }
  return splitValues(body.replace(LIST_ARROW, ' '));
}

function buildArray(p: Prepared, center: { x: number; y: number }): DiagramOutcome {
  const values = arrayValues(p.body);
  if (values.length === 0) return { error: 'No values found' };
  if (values.length > LIMITS.array) return { error: `Arrays can have up to ${LIMITS.array} cells` };
  const node = createTableNode(center.x - (values.length * CELL_W) / 2, center.y - CELL_H / 2, [values], { name: p.name });
  return {
    kind: 'array',
    nodes: [node],
    edges: [],
    summary: `Array of ${values.length} cell${values.length === 1 ? '' : 's'}`,
    alternatives: alternativesFor('array', p.body),
  };
}

function buildMatrix(p: Prepared, center: { x: number; y: number }): DiagramOutcome {
  let rows: string[][];
  const bracketed = parseBracketed(p.body);
  if (bracketed) {
    rows = bracketed.map((row) => (Array.isArray(row) ? row.map(String) : [String(row)]));
  } else {
    rows = p.body
      .split('\n')
      .map((line) => splitValues(line))
      .filter((r) => r.length > 0);
  }
  if (rows.length === 0) return { error: 'No rows found' };
  const cols = Math.max(...rows.map((r) => r.length));
  if (rows.length > MAX_ROWS || cols > MAX_COLS) return { error: `Tables can be up to ${MAX_ROWS} × ${MAX_COLS}` };
  const node = createTableNode(center.x - (cols * CELL_W) / 2, center.y - (rows.length * CELL_H) / 2, rows, { name: p.name });
  return {
    kind: 'matrix',
    nodes: [node],
    edges: [],
    summary: `${rows.length} × ${cols} table`,
    alternatives: alternativesFor('matrix', p.body),
  };
}

// ---- Shared node/edge builders ----

function circleNode(x: number, y: number, label: string): CanvasNode {
  return {
    id: generateHexId(),
    type: 'shape',
    x,
    y,
    width: NODE_SIZE,
    height: NODE_SIZE,
    color: '#111827',
    text: label,
    _ext: { shape: 'ellipse', strokeColor: '#111827', strokeWidth: 2, renderMode: 'precision', fontSize: label.length > 3 ? 12 : 15, createdAt: Date.now() },
  };
}

function connect(
  from: CanvasNode,
  to: CanvasNode,
  fromSide: ConnectionSide,
  toSide: ConnectionSide,
  options: { arrow?: boolean; both?: boolean; label?: string } = {},
): CanvasEdge {
  return {
    id: generateHexId(),
    fromNode: from.id,
    toNode: to.id,
    fromSide,
    toSide,
    fromEnd: options.both ? 'arrow' : 'none',
    toEnd: options.arrow || options.both ? 'arrow' : 'none',
    color: '#111827',
    routing: 'straight',
    ...(options.label ? { label: options.label } : {}),
    _ext: { strokeWidth: 2, routing: 'straight' },
  };
}

/** Picks the sides facing each other, so edges leave and enter cleanly. */
function facingSides(a: CanvasNode, b: CanvasNode): [ConnectionSide, ConnectionSide] {
  const dx = b.x + b.width / 2 - (a.x + a.width / 2);
  const dy = b.y + b.height / 2 - (a.y + a.height / 2);
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? ['right', 'left'] : ['left', 'right'];
  return dy > 0 ? ['bottom', 'top'] : ['top', 'bottom'];
}

// ---- Binary tree (LeetCode level order) ----

interface TreeSlot {
  value: string;
  left: TreeSlot | null;
  right: TreeSlot | null;
  depth: number;
  order: number;
}

function buildTree(p: Prepared, center: { x: number; y: number }): DiagramOutcome {
  const bracketed = parseBracketed(p.body);
  const values = bracketed ? bracketed.map((v) => (Array.isArray(v) ? '' : String(v))) : splitValues(p.body);
  if (values.length === 0 || NULLS.has(values[0].toLowerCase())) return { error: 'The tree needs a root value first' };

  const isNull = (v: string | undefined) => v === undefined || NULLS.has(v.toLowerCase());
  const root: TreeSlot = { value: values[0], left: null, right: null, depth: 0, order: 0 };
  const queue: TreeSlot[] = [root];
  let count = 1;
  let i = 1;
  while (queue.length && i < values.length) {
    const parent = queue.shift()!;
    for (const side of ['left', 'right'] as const) {
      const v = values[i++];
      if (!isNull(v)) {
        const child: TreeSlot = { value: v, left: null, right: null, depth: parent.depth + 1, order: 0 };
        parent[side] = child;
        queue.push(child);
        count += 1;
      }
    }
  }
  if (count > LIMITS.tree) return { error: `Trees can have up to ${LIMITS.tree} nodes` };

  // In-order position gives every node its own column, so subtrees never overlap.
  let column = 0;
  let maxDepth = 0;
  const walk = (slot: TreeSlot | null) => {
    if (!slot) return;
    walk(slot.left);
    slot.order = column++;
    maxDepth = Math.max(maxDepth, slot.depth);
    walk(slot.right);
  };
  walk(root);

  const gapX = 56;
  const gapY = 84;
  const width = (column - 1) * gapX;
  const height = maxDepth * gapY;
  const left = center.x - width / 2 - NODE_SIZE / 2;
  const top = center.y - height / 2 - NODE_SIZE / 2;

  const nodes: CanvasNode[] = [];
  const edges: CanvasEdge[] = [];
  const place = (slot: TreeSlot): CanvasNode => {
    const node = circleNode(left + slot.order * gapX, top + slot.depth * gapY, slot.value);
    nodes.push(node);
    for (const child of [slot.left, slot.right]) {
      if (child) {
        const childNode = place(child);
        edges.push(connect(node, childNode, 'bottom', 'top'));
      }
    }
    return node;
  };
  place(root);

  return {
    kind: 'tree',
    nodes,
    edges,
    summary: `Binary tree with ${count} node${count === 1 ? '' : 's'}, ${maxDepth + 1} level${maxDepth ? 's' : ''}`,
    alternatives: alternativesFor('tree', p.body),
  };
}

// ---- Linked list ----

function buildList(p: Prepared, center: { x: number; y: number }): DiagramOutcome {
  const source = p.body.replace(/^\[|\]$/g, '');
  const doubly = /<->|<-->|⇄|↔/.test(source);
  let values = source.includes('-') || /[→⇄↔]/.test(source)
    ? source.split(LIST_ARROW).filter((part) => !LIST_ARROW.test(part)).map((v) => v.trim())
    : splitValues(source);
  values = values.filter((v, i) => v !== '' || i === values.length - 1);
  const endsInNull = values.length > 0 && NULLS.has(values[values.length - 1].toLowerCase());
  if (endsInNull) values = values.slice(0, -1);
  if (values.length === 0) return { error: 'No list values found' };
  if (values.length > LIMITS.list) return { error: `Lists can have up to ${LIMITS.list} nodes` };

  const boxW = 64;
  const boxH = 40;
  const gap = 44;
  const total = values.length + (endsInNull ? 1 : 0);
  const width = total * boxW + (total - 1) * gap;
  let x = center.x - width / 2;
  const y = center.y - boxH / 2;

  const nodes: CanvasNode[] = [];
  const edges: CanvasEdge[] = [];
  for (const value of values) {
    nodes.push({
      id: generateHexId(),
      type: 'shape',
      x,
      y,
      width: boxW,
      height: boxH,
      color: '#111827',
      text: value,
      _ext: { shape: 'rectangle', strokeColor: '#111827', strokeWidth: 2, renderMode: 'precision', fontSize: 15, createdAt: Date.now() },
    });
    x += boxW + gap;
  }
  if (endsInNull) {
    nodes.push({
      id: generateHexId(),
      type: 'text',
      x,
      y,
      width: boxW,
      height: boxH,
      color: '#6B7280',
      text: 'null',
      _ext: { shape: 'label', strokeColor: '#6B7280', fontSize: 14, createdAt: Date.now() },
    });
  }
  for (let k = 0; k < nodes.length - 1; k++) {
    edges.push(connect(nodes[k], nodes[k + 1], 'right', 'left', { arrow: true, both: doubly && k < values.length - 1 }));
  }

  return {
    kind: 'list',
    nodes,
    edges,
    summary: `${doubly ? 'Doubly' : 'Singly'} linked list of ${values.length} node${values.length === 1 ? '' : 's'}`,
    alternatives: alternativesFor('list', p.body),
  };
}

// ---- Graph ----

interface ParsedEdge {
  from: string;
  to: string;
  weight?: string;
  directed: boolean;
}

function parseGraph(p: Prepared): { names: string[]; edges: ParsedEdge[] } {
  const names: string[] = [];
  const seen = new Set<string>();
  const addName = (name: string) => {
    if (!seen.has(name)) {
      seen.add(name);
      names.push(name);
    }
  };
  const edges: ParsedEdge[] = [];

  const bracketed = parseBracketed(p.body);
  if (bracketed) {
    for (const pair of bracketed) {
      if (!Array.isArray(pair) || pair.length < 2) throw new Error('Write edges as [[from, to], …] or one “A - B” per line');
      const [from, to, weight] = pair.map(String);
      addName(from);
      addName(to);
      edges.push({ from, to, weight, directed: p.directed });
    }
    return { names, edges };
  }

  // "A - B, B - C" puts several edges on a line, but in "A: B, C" the commas
  // separate neighbours, so only split lines that aren't adjacency lists.
  const lines = p.body
    .split(/\n|;/)
    .flatMap((l) => (l.includes(':') && !/(-|->|→)/.test(l.split(':')[0]) ? [l] : l.split(',')))
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of lines) {
    const adjacency = /^([^:\-–>]+?)\s*:\s*(.+)$/.exec(line);
    const edgeMatch = /^(.+?)\s*(<->|->|-->|→|--|-|—|–)\s*(.+?)(?:\s*(?::|\(|=)\s*(-?[\d.]+)\)?)?$/.exec(line);
    if (edgeMatch) {
      const [, from, arrow, to, weight] = edgeMatch;
      const isDirected = p.directed || /->|-->|→/.test(arrow);
      addName(from.trim());
      addName(to.trim());
      edges.push({ from: from.trim(), to: to.trim(), weight, directed: isDirected && arrow !== '<->' });
    } else if (adjacency) {
      const from = adjacency[1].trim();
      addName(from);
      for (const neighbour of splitValues(adjacency[2])) {
        addName(neighbour);
        edges.push({ from, to: neighbour, directed: p.directed });
      }
    } else {
      for (const lone of splitValues(line)) addName(lone);
    }
  }
  return { names, edges };
}

function buildGraph(p: Prepared, center: { x: number; y: number }): DiagramOutcome {
  const { names, edges: parsed } = parseGraph(p);
  if (names.length === 0) return { error: 'No vertices found. Write one edge per line, like “A - B”.' };
  if (names.length > LIMITS.graph) return { error: `Graphs can have up to ${LIMITS.graph} vertices` };

  const positions = layoutGraph(names, parsed);
  const nodesByName = new Map<string, CanvasNode>();
  const nodes = names.map((name) => {
    const pos = positions.get(name)!;
    const node = circleNode(center.x + pos.x - NODE_SIZE / 2, center.y + pos.y - NODE_SIZE / 2, name);
    nodesByName.set(name, node);
    return node;
  });

  const undirectedSeen = new Set<string>();
  const edges: CanvasEdge[] = [];
  for (const e of parsed) {
    if (!e.directed) {
      const k = [e.from, e.to].sort().join('\u0000');
      if (undirectedSeen.has(k)) continue;
      undirectedSeen.add(k);
    }
    if (e.from === e.to) continue;
    const a = nodesByName.get(e.from)!;
    const b = nodesByName.get(e.to)!;
    const [fromSide, toSide] = facingSides(a, b);
    edges.push(connect(a, b, fromSide, toSide, { arrow: e.directed, label: e.weight }));
  }

  const directed = parsed.some((e) => e.directed);
  return {
    kind: 'graph',
    nodes,
    edges,
    summary: `${directed ? 'Directed' : 'Undirected'} graph: ${names.length} vertices, ${edges.length} edge${edges.length === 1 ? '' : 's'}`,
    alternatives: alternativesFor('graph', p.body),
  };
}

type Point = { x: number; y: number };

function circlePositions(order: string[]): Map<string, Point> {
  const n = order.length;
  const radius = Math.max(90, (n * 70) / (2 * Math.PI));
  return new Map(
    order.map((name, i) => {
      const angle = (i / n) * 2 * Math.PI - Math.PI / 2;
      return [name, { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }];
    }),
  );
}

/** Seeded (deterministic) Fruchterman–Reingold pass, centred on the origin. */
function forceDirected(names: string[], edges: ParsedEdge[], start: Map<string, Point>): Map<string, Point> {
  const n = names.length;
  const pos = names.map((name) => ({ ...start.get(name)! }));
  const index = new Map(names.map((name, i) => [name, i]));
  const k = 95;
  let temperature = 60;
  for (let iter = 0; iter < 300; iter++) {
    const disp = pos.map(() => ({ x: 0, y: 0 }));
    for (let a = 0; a < n; a++) {
      for (let b = a + 1; b < n; b++) {
        const dx = pos[a].x - pos[b].x;
        const dy = pos[a].y - pos[b].y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const force = (k * k) / dist;
        disp[a].x += (dx / dist) * force;
        disp[a].y += (dy / dist) * force;
        disp[b].x -= (dx / dist) * force;
        disp[b].y -= (dy / dist) * force;
      }
    }
    for (const e of edges) {
      const a = index.get(e.from)!;
      const b = index.get(e.to)!;
      if (a === b) continue;
      const dx = pos[a].x - pos[b].x;
      const dy = pos[a].y - pos[b].y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const force = (dist * dist) / k;
      disp[a].x -= (dx / dist) * force;
      disp[a].y -= (dy / dist) * force;
      disp[b].x += (dx / dist) * force;
      disp[b].y += (dy / dist) * force;
    }
    for (let a = 0; a < n; a++) {
      const d = Math.max(1, Math.hypot(disp[a].x, disp[a].y));
      pos[a].x += (disp[a].x / d) * Math.min(d, temperature);
      pos[a].y += (disp[a].y / d) * Math.min(d, temperature);
    }
    temperature = Math.max(1, temperature * 0.97);
  }
  const cx = pos.reduce((sum, q) => sum + q.x, 0) / n;
  const cy = pos.reduce((sum, q) => sum + q.y, 0) / n;
  return new Map(names.map((name, i) => [name, { x: pos[i].x - cx, y: pos[i].y - cy }]));
}

function countCrossings(edges: ParsedEdge[], pos: Map<string, Point>): number {
  const orient = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  let count = 0;
  for (let i = 0; i < edges.length; i++) {
    for (let j = i + 1; j < edges.length; j++) {
      const e = edges[i];
      const f = edges[j];
      if (e.from === f.from || e.from === f.to || e.to === f.from || e.to === f.to) continue;
      const a = pos.get(e.from)!;
      const b = pos.get(e.to)!;
      const c = pos.get(f.from)!;
      const d = pos.get(f.to)!;
      if (orient(a, b, c) * orient(a, b, d) < 0 && orient(c, d, a) * orient(c, d, b) < 0) count++;
    }
  }
  return count;
}

/** Vertices in depth-first order, so neighbours tend to sit next to each other on a circle. */
function traversalOrder(names: string[], edges: ParsedEdge[]): string[] {
  const adjacent = new Map(names.map((name) => [name, [] as string[]]));
  for (const e of edges) {
    adjacent.get(e.from)!.push(e.to);
    adjacent.get(e.to)!.push(e.from);
  }
  const seen = new Set<string>();
  const order: string[] = [];
  const visit = (name: string) => {
    if (seen.has(name)) return;
    seen.add(name);
    order.push(name);
    adjacent.get(name)!.forEach(visit);
  };
  names.forEach(visit);
  return order;
}

/**
 * Tries a circle in input order and in traversal order, plus a force-directed
 * pass from each, and keeps the one with the fewest edge crossings (ties go
 * to the earlier, tidier candidate). Crossing edges put their weights on top
 * of each other.
 */
function layoutGraph(names: string[], edges: ParsedEdge[]): Map<string, Point> {
  const circle = circlePositions(names);
  if (names.length <= 3) return circle;
  const traversal = circlePositions(traversalOrder(names, edges));
  const candidates = [circle, traversal, forceDirected(names, edges, circle), forceDirected(names, edges, traversal)];
  let best = candidates[0];
  let bestCrossings = countCrossings(edges, best);
  for (const candidate of candidates.slice(1)) {
    if (bestCrossings === 0) break;
    const crossings = countCrossings(edges, candidate);
    if (crossings < bestCrossings) {
      best = candidate;
      bestCrossings = crossings;
    }
  }
  return best;
}
