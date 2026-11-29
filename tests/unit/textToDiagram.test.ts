import { describe, it, expect } from 'vitest';
import { buildDiagram, detectKind, DiagramResult } from '../../frontend/src/engine/textToDiagram';
import { getTable } from '../../frontend/src/engine/table';

const center = { x: 0, y: 0 };
const ok = (text: string, kind = detectKind(text)!) => {
  const result = buildDiagram(text, kind, center);
  if ('error' in result) throw new Error(result.error);
  return result as DiagramResult;
};

describe('detectKind', () => {
  it('reads the obvious shapes of input', () => {
    expect(detectKind('[5, 2, 8]')).toBe('array');
    expect(detectKind('5 2 8 1')).toBe('array');
    expect(detectKind('[3,9,20,null,null,15,7]')).toBe('tree');
    expect(detectKind('[[1,2],[3,4]]')).toBe('matrix');
    expect(detectKind('1 2 3\n4 5 6')).toBe('matrix');
    expect(detectKind('1 -> 2 -> 3 -> null')).toBe('list');
    expect(detectKind('A - B\nB - C')).toBe('graph');
    expect(detectKind('A: B, C')).toBe('graph');
  });

  it('lets a leading keyword decide', () => {
    expect(detectKind('tree [1, 2, 3]')).toBe('tree');
    expect(detectKind('edges [[0,1],[1,2]]')).toBe('graph');
    expect(detectKind('list 4 5 6')).toBe('list');
  });
});

describe('buildDiagram', () => {
  it('makes a named array table', () => {
    const r = ok('arr = [5, 2, 8, 1]');
    expect(r.nodes).toHaveLength(1);
    const table = getTable(r.nodes[0]);
    expect(table.cells).toEqual([['5', '2', '8', '1']]);
    expect(table.name).toBe('arr');
    expect(r.alternatives).toContain('tree');
  });

  it('pads ragged matrix rows', () => {
    const r = ok('[[1,2,3],[4]]');
    expect(getTable(r.nodes[0]).cells).toEqual([['1', '2', '3'], ['4', '', '']]);
  });

  it('builds a level-order tree with nulls and non-overlapping columns', () => {
    const r = ok('[3,9,20,null,null,15,7]');
    expect(r.nodes.map((n) => n.text)).toEqual(['3', '9', '20', '15', '7']);
    expect(r.edges).toHaveLength(4);
    const xs = r.nodes.map((n) => n.x);
    expect(new Set(xs).size).toBe(xs.length);
    const root = r.nodes[0];
    for (const child of r.nodes.slice(1)) expect(child.y).toBeGreaterThan(root.y);
    expect(r.edges.every((e) => e.fromSide === 'bottom' && e.toSide === 'top')).toBe(true);
  });

  it('rejects a tree without a root', () => {
    const r = buildDiagram('[null, 1]', 'tree', center);
    expect('error' in r).toBe(true);
  });

  it('builds singly and doubly linked lists, with a trailing null', () => {
    const single = ok('1 -> 2 -> 3 -> null');
    expect(single.nodes.map((n) => n.text)).toEqual(['1', '2', '3', 'null']);
    expect(single.edges).toHaveLength(3);
    expect(single.edges.every((e) => e.toEnd === 'arrow' && e.fromEnd === 'none')).toBe(true);
    const double = ok('1 <-> 2 <-> 3');
    expect(double.edges.every((e) => e.fromEnd === 'arrow' && e.toEnd === 'arrow')).toBe(true);
  });

  it('builds weighted undirected graphs and drops duplicate edges', () => {
    const r = ok('A - B : 4\nB - A : 4\nB - C (2)');
    expect(r.nodes.map((n) => n.text)).toEqual(['A', 'B', 'C']);
    expect(r.edges).toHaveLength(2);
    expect(r.edges.map((e) => e.label)).toEqual(['4', '2']);
    expect(r.edges.every((e) => e.toEnd === 'none')).toBe(true);
  });

  it('reads directed edges and adjacency lists', () => {
    const directed = ok('A -> B, B -> C');
    expect(directed.edges).toHaveLength(2);
    expect(directed.edges.every((e) => e.toEnd === 'arrow')).toBe(true);
    const adjacency = ok('A: B, C\nB: D');
    expect(adjacency.nodes.map((n) => n.text)).toEqual(['A', 'B', 'C', 'D']);
    expect(adjacency.edges).toHaveLength(3);
  });

  it('reads LeetCode-style edge lists', () => {
    const r = ok('edges [[0,1],[1,2],[2,0]]');
    expect(r.nodes).toHaveLength(3);
    expect(r.edges).toHaveLength(3);
  });

  it('spreads a larger graph out without stacking vertices', () => {
    const text = Array.from({ length: 12 }, (_, i) => `${i} - ${(i + 1) % 12}`).join('\n');
    const r = ok(text, 'graph');
    const centres = r.nodes.map((n) => [n.x, n.y]);
    for (let a = 0; a < centres.length; a++) {
      for (let b = a + 1; b < centres.length; b++) {
        expect(Math.hypot(centres[a][0] - centres[b][0], centres[a][1] - centres[b][1])).toBeGreaterThan(30);
      }
    }
  });

  it('lays out planar graphs without crossing edges, vertices well apart', () => {
    const r = ok('A - B : 4\nA - C : 2\nB - D : 5\nC - D : 8\nD - E : 3', 'graph');
    const centre = Object.fromEntries(r.nodes.map((n) => [n.id, [n.x + n.width / 2, n.y + n.height / 2]]));
    const orient = (a: number[], b: number[], c: number[]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    let crossings = 0;
    for (const e of r.edges) {
      for (const f of r.edges) {
        if (e.id >= f.id || [e.fromNode, e.toNode].some((id) => id === f.fromNode || id === f.toNode)) continue;
        const [a, b, c, d] = [centre[e.fromNode], centre[e.toNode], centre[f.fromNode], centre[f.toNode]];
        if (orient(a, b, c) * orient(a, b, d) < 0 && orient(c, d, a) * orient(c, d, b) < 0) crossings++;
      }
    }
    expect(crossings).toBe(0);
    const points = Object.values(centre);
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        expect(Math.hypot(points[i][0] - points[j][0], points[i][1] - points[j][1])).toBeGreaterThan(60);
      }
    }
  });

  it('enforces size limits with a readable message', () => {
    const r = buildDiagram(`[${Array.from({ length: 50 }, (_, i) => i).join(',')}]`, 'array', center);
    expect('error' in r && r.error).toMatch(/up to/);
  });
});
