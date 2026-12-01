import { describe, it, expect } from 'vitest';
import {
  addPointer,
  createTableNode,
  getTable,
  insertColumn,
  movePointer,
  removeColumn,
  removeRow,
  setCell,
  setHighlight,
  tableCellAt,
  withTable,
  CELL_W,
} from '../../frontend/src/engine/table';

describe('table edits', () => {
  it('sizes the node from its cells and finds cells by position', () => {
    const node = createTableNode(100, 50, [['1', '2', '3']]);
    expect(node.width).toBe(3 * CELL_W);
    expect(tableCellAt(node, 100 + CELL_W * 1.5, 60)).toEqual({ row: 0, col: 1 });
    expect(tableCellAt(node, 10, 10)).toBeNull();
  });

  it('keeps highlights and pointers on the same values when columns move', () => {
    let t = getTable(createTableNode(0, 0, [['a', 'b', 'c']]));
    t = setHighlight(t, 0, 2, '#10B981');
    t = addPointer(t, 0, 2);
    t = insertColumn(t, 0);
    expect(t.cells[0]).toEqual(['', 'a', 'b', 'c']);
    expect(t.highlights).toEqual({ '0:3': '#10B981' });
    expect(t.pointers[0].col).toBe(3);
    t = removeColumn(t, 3);
    expect(t.highlights).toEqual({});
    expect(t.pointers).toHaveLength(0);
  });

  it('clamps pointer moves to the table and labels pointers i, j, k', () => {
    let t = getTable(createTableNode(0, 0, [['1', '2']]));
    t = addPointer(t, 0, 0);
    t = addPointer(t, 0, 1);
    expect(t.pointers.map((p) => p.label)).toEqual(['i', 'j']);
    t = movePointer(t, t.pointers[0].id, 0, -5);
    expect(t.pointers[0].col).toBe(0);
    t = movePointer(t, t.pointers[0].id, 0, 9);
    expect(t.pointers[0].col).toBe(1);
  });

  it('grows the node when cells are added and never drops the last row', () => {
    const node = createTableNode(0, 0, [['1']]);
    const wider = withTable(node, insertColumn(getTable(node), 1));
    expect(wider.width).toBe(2 * CELL_W);
    expect(removeRow(getTable(node), 0).cells).toEqual([['1']]);
    expect(setCell(getTable(node), 0, 0, 'x').cells).toEqual([['x']]);
  });
});
