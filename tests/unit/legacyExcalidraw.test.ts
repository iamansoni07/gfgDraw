import { describe, it, expect } from 'vitest';
import { convertExcalidrawElements } from '../../frontend/src/engine/legacyExcalidraw';

describe('convertExcalidrawElements', () => {
  it('converts shapes, bound text, bound arrows and pen strokes; skips images and deleted elements', () => {
    const { content, converted, skipped } = convertExcalidrawElements([
      { id: 'r', type: 'rectangle', x: 0, y: 0, width: 100, height: 50, strokeColor: '#1e1e1e', backgroundColor: '#ffec99' },
      { id: 'e', type: 'ellipse', x: 300, y: 0, width: 60, height: 60 },
      { id: 't', type: 'text', x: 10, y: 10, width: 40, height: 20, text: 'root', containerId: 'r', fontSize: 20 },
      { id: 'free', type: 'text', x: 0, y: 200, width: 80, height: 25, text: 'O(n log n)' },
      {
        id: 'a', type: 'arrow', x: 100, y: 25, width: 200, height: 5,
        points: [[0, 0], [200, 5]], startBinding: { elementId: 'r' }, endBinding: { elementId: 'e' }, endArrowhead: 'arrow',
      },
      { id: 'l', type: 'line', x: 0, y: 300, width: 50, height: 0, points: [[0, 0], [50, 0]] },
      { id: 'p', type: 'freedraw', x: 5, y: 5, width: 10, height: 10, points: [[0, 0], [5, 5]] },
      { id: 'img', type: 'image', x: 0, y: 0, width: 10, height: 10 },
      { id: 'gone', type: 'rectangle', x: 0, y: 0, width: 10, height: 10, isDeleted: true },
    ]);

    const page = content.pages[0];
    const byId = Object.fromEntries(page.nodes.map((n) => [n.id, n]));
    expect(byId.r.text).toBe('root');
    expect(byId.r._ext?.backgroundColor).toBe('#ffec99');
    expect(byId.e._ext?.shape).toBe('ellipse');
    expect(byId.free.type).toBe('text');
    expect(byId.p._ext?.freehandPoints).toEqual([[5, 5, 0.5], [10, 10, 0.5]]);
    expect(byId.gone).toBeUndefined();

    const arrow = page.edges.find((e) => e.id === 'a')!;
    expect(arrow.fromNode).toBe('r');
    expect(arrow.toNode).toBe('e');
    expect(arrow.fromSide).toBe('right');
    expect(arrow.toSide).toBe('left');
    expect(arrow.toEnd).toBe('arrow');
    const line = page.edges.find((e) => e.id === 'l')!;
    expect(line.toEnd).toBe('none');
    expect(line._ext?.points).toEqual([[0, 300], [50, 300]]);

    expect(skipped).toBe(1);
    expect(converted).toBe(page.nodes.length + page.edges.length);
  });
});
