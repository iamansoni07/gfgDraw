import { CanvasNode } from '../types/canvas';
import { generateHexId } from './camera';

export interface TablePointer {
  id: string;
  label: string;
  row: number;
  col: number;
  color: string;
}

export interface TableData {
  cells: string[][];
  showIndex: boolean;
  /** "row:col" → highlight colour. */
  highlights: Record<string, string>;
  pointers: TablePointer[];
  /** Optional variable name drawn to the left, e.g. "arr". */
  name?: string;
}

export const CELL_W = 56;
export const CELL_H = 44;
export const MAX_ROWS = 30;
export const MAX_COLS = 40;

export const HIGHLIGHT_COLORS = [
  { name: 'Green', color: '#10B981' },
  { name: 'Amber', color: '#F59E0B' },
  { name: 'Red', color: '#EF4444' },
  { name: 'Blue', color: '#3B82F6' },
  { name: 'Violet', color: '#8B5CF6' },
];

const POINTER_COLORS = ['#EF4444', '#3B82F6', '#F59E0B', '#8B5CF6', '#EC4899', '#0EA5E9'];
const POINTER_LABELS = ['i', 'j', 'k', 'lo', 'hi', 'mid', 'left', 'right', 'p', 'q'];

const key = (row: number, col: number) => `${row}:${col}`;

export function isTable(node: CanvasNode | undefined): boolean {
  return node?._ext?.shape === 'dsa-table';
}

export function getTable(node: CanvasNode): TableData {
  const raw = (node._ext as any)?.table as Partial<TableData> | undefined;
  const cells = raw?.cells?.length ? raw.cells : [['']];
  return {
    cells,
    showIndex: raw?.showIndex ?? true,
    highlights: raw?.highlights ?? {},
    pointers: raw?.pointers ?? [],
    ...(raw?.name ? { name: raw.name } : {}),
  };
}

export function tableSize(table: TableData) {
  return { rows: table.cells.length, cols: Math.max(1, ...table.cells.map((r) => r.length)) };
}

function normalise(cells: string[][]): string[][] {
  const cols = Math.max(1, ...cells.map((r) => r.length));
  return cells.map((row) => Array.from({ length: cols }, (_, c) => row[c] ?? ''));
}

export function createTableNode(
  x: number,
  y: number,
  cells: string[][],
  options: { name?: string; color?: string; showIndex?: boolean } = {},
): CanvasNode {
  const table: TableData = {
    cells: normalise(cells.length ? cells : [['']]),
    showIndex: options.showIndex ?? true,
    highlights: {},
    pointers: [],
    ...(options.name ? { name: options.name } : {}),
  };
  const { rows, cols } = tableSize(table);
  const color = options.color || '#111827';
  return {
    id: generateHexId(),
    type: 'shape',
    x,
    y,
    width: cols * CELL_W,
    height: rows * CELL_H,
    color,
    _ext: { shape: 'dsa-table', strokeColor: color, strokeWidth: 1.5, table, createdAt: Date.now() } as any,
  };
}

/** Writes table data back, growing or shrinking the node so cells keep their size. */
export function withTable(node: CanvasNode, next: TableData): CanvasNode {
  const prev = tableSize(getTable(node));
  const cellW = node.width / prev.cols || CELL_W;
  const cellH = node.height / prev.rows || CELL_H;
  const cells = normalise(next.cells);
  const rows = cells.length;
  const cols = cells[0].length;
  return {
    ...node,
    width: cols * cellW,
    height: rows * cellH,
    _ext: { ...node._ext, table: { ...next, cells } } as any,
  };
}

export function cellRect(node: CanvasNode, row: number, col: number) {
  const { rows, cols } = tableSize(getTable(node));
  const w = node.width / cols;
  const h = node.height / rows;
  return { x: node.x + col * w, y: node.y + row * h, w, h };
}

export function tableCellAt(node: CanvasNode, wx: number, wy: number): { row: number; col: number } | null {
  if (wx < node.x || wy < node.y || wx > node.x + node.width || wy > node.y + node.height) return null;
  const { rows, cols } = tableSize(getTable(node));
  const col = Math.min(cols - 1, Math.floor(((wx - node.x) / node.width) * cols));
  const row = Math.min(rows - 1, Math.floor(((wy - node.y) / node.height) * rows));
  return { row, col };
}

// ---- Edits (all return a new table) ----

export function setCell(table: TableData, row: number, col: number, value: string): TableData {
  const cells = table.cells.map((r) => [...r]);
  if (cells[row] && col < cells[row].length) cells[row][col] = value.slice(0, 40);
  return { ...table, cells };
}

function remap(table: TableData, map: (row: number, col: number) => [number, number] | null): TableData {
  const highlights: Record<string, string> = {};
  for (const [k, color] of Object.entries(table.highlights)) {
    const [r, c] = k.split(':').map(Number);
    const moved = map(r, c);
    if (moved) highlights[key(moved[0], moved[1])] = color;
  }
  const pointers = table.pointers.flatMap((p) => {
    const moved = map(p.row, p.col);
    return moved ? [{ ...p, row: moved[0], col: moved[1] }] : [];
  });
  return { ...table, highlights, pointers };
}

export function insertColumn(table: TableData, at: number): TableData {
  if (tableSize(table).cols >= MAX_COLS) return table;
  const cells = table.cells.map((r) => [...r.slice(0, at), '', ...r.slice(at)]);
  return remap({ ...table, cells }, (r, c) => [r, c >= at ? c + 1 : c]);
}

export function removeColumn(table: TableData, at: number): TableData {
  if (tableSize(table).cols <= 1) return table;
  const cells = table.cells.map((r) => r.filter((_, c) => c !== at));
  const cols = cells[0].length;
  return remap({ ...table, cells }, (r, c) => (c === at ? null : [r, Math.min(cols - 1, c > at ? c - 1 : c)]));
}

export function insertRow(table: TableData, at: number): TableData {
  if (tableSize(table).rows >= MAX_ROWS) return table;
  const { cols } = tableSize(table);
  const cells = [...table.cells.slice(0, at), Array(cols).fill(''), ...table.cells.slice(at)];
  return remap({ ...table, cells }, (r, c) => [r >= at ? r + 1 : r, c]);
}

export function removeRow(table: TableData, at: number): TableData {
  if (tableSize(table).rows <= 1) return table;
  const cells = table.cells.filter((_, r) => r !== at);
  return remap({ ...table, cells }, (r, c) => (r === at ? null : [Math.min(cells.length - 1, r > at ? r - 1 : r), c]));
}

export function setHighlight(table: TableData, row: number, col: number, color: string | null): TableData {
  const highlights = { ...table.highlights };
  if (color) highlights[key(row, col)] = color;
  else delete highlights[key(row, col)];
  return { ...table, highlights };
}

export function addPointer(table: TableData, row: number, col: number): TableData {
  const used = new Set(table.pointers.map((p) => p.label));
  const label = POINTER_LABELS.find((l) => !used.has(l)) ?? `p${table.pointers.length + 1}`;
  const color = POINTER_COLORS[table.pointers.length % POINTER_COLORS.length];
  return { ...table, pointers: [...table.pointers, { id: generateHexId(), label, row, col, color }] };
}

export function movePointer(table: TableData, id: string, dRow: number, dCol: number): TableData {
  const { rows, cols } = tableSize(table);
  return {
    ...table,
    pointers: table.pointers.map((p) =>
      p.id === id
        ? {
            ...p,
            row: Math.max(0, Math.min(rows - 1, p.row + dRow)),
            col: Math.max(0, Math.min(cols - 1, p.col + dCol)),
          }
        : p,
    ),
  };
}

export function renamePointer(table: TableData, id: string, label: string): TableData {
  const clean = label.trim().slice(0, 8);
  if (!clean) return table;
  return { ...table, pointers: table.pointers.map((p) => (p.id === id ? { ...p, label: clean } : p)) };
}

export function removePointer(table: TableData, id: string): TableData {
  return { ...table, pointers: table.pointers.filter((p) => p.id !== id) };
}

// ---- Drawing ----

const MONO = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

function withAlpha(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

export function drawTable(
  ctx: CanvasRenderingContext2D,
  node: CanvasNode,
  strokeColor: string,
  strokeWidth: number,
  theme: 'light' | 'dark',
): void {
  const table = getTable(node);
  const { rows, cols } = tableSize(table);
  const w = node.width / cols;
  const h = node.height / rows;
  const { x, y } = node;
  const muted = theme === 'dark' ? '#6B7280' : '#9CA3AF';
  const surface = theme === 'dark' ? '#161B22' : '#FFFFFF';
  const lineWidth = Math.min(2, Math.max(1, strokeWidth));

  ctx.save();
  ctx.fillStyle = surface;
  ctx.fillRect(x, y, node.width, node.height);

  for (const [k, color] of Object.entries(table.highlights)) {
    const [r, c] = k.split(':').map(Number);
    if (r >= rows || c >= cols) continue;
    ctx.fillStyle = withAlpha(color, theme === 'dark' ? 0.32 : 0.22);
    ctx.fillRect(x + c * w, y + r * h, w, h);
  }

  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  for (let c = 1; c < cols; c++) {
    ctx.moveTo(x + c * w, y);
    ctx.lineTo(x + c * w, y + node.height);
  }
  for (let r = 1; r < rows; r++) {
    ctx.moveTo(x, y + r * h);
    ctx.lineTo(x + node.width, y + r * h);
  }
  ctx.stroke();
  ctx.lineWidth = lineWidth + 0.5;
  ctx.strokeRect(x, y, node.width, node.height);

  for (const [k, color] of Object.entries(table.highlights)) {
    const [r, c] = k.split(':').map(Number);
    if (r >= rows || c >= cols) continue;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + c * w + 1, y + r * h + 1, w - 2, h - 2);
  }

  const fontSize = Math.max(11, Math.min(20, h * 0.42));
  ctx.font = `600 ${fontSize}px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = strokeColor;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const value = table.cells[r]?.[c] ?? '';
      if (value) ctx.fillText(value, x + c * w + w / 2, y + r * h + h / 2, w - 8);
    }
  }

  if (table.showIndex) {
    ctx.font = `500 10px ${MONO}`;
    ctx.fillStyle = muted;
    for (let c = 0; c < cols; c++) ctx.fillText(String(c), x + c * w + w / 2, y - 9);
    if (rows > 1) {
      ctx.textAlign = 'right';
      for (let r = 0; r < rows; r++) ctx.fillText(String(r), x - 7, y + r * h + h / 2);
    }
  }

  if (table.name) {
    ctx.font = `600 ${Math.max(12, fontSize * 0.85)}px ${MONO}`;
    ctx.fillStyle = strokeColor;
    ctx.textAlign = 'right';
    const offset = rows > 1 && table.showIndex ? 24 : 10;
    ctx.fillText(rows === 1 ? `${table.name} =` : table.name, x - offset, rows === 1 ? y + h / 2 : y - 9);
  }

  drawPointers(ctx, node, table, w, h, rows);
  ctx.restore();
}

function drawPointers(ctx: CanvasRenderingContext2D, node: CanvasNode, table: TableData, w: number, h: number, rows: number) {
  const stacks = new Map<string, number>();
  ctx.font = `700 12px ${MONO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const p of table.pointers) {
    // Row/col can be fractional while a walkthrough animates between steps.
    const slot = `${Math.round(p.row)}:${Math.round(p.col)}`;
    const depth = stacks.get(slot) ?? 0;
    stacks.set(slot, depth + 1);
    const cx = node.x + p.col * w + w / 2;

    if (rows === 1) {
      const top = node.y + node.height + 6;
      ctx.strokeStyle = p.color;
      ctx.fillStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, top + 18);
      ctx.lineTo(cx, top + 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx, top);
      ctx.lineTo(cx - 5, top + 7);
      ctx.lineTo(cx + 5, top + 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillText(p.label, cx, top + 28 + depth * 15);
    } else {
      const cellX = node.x + p.col * w;
      const cellY = node.y + p.row * h;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cellX + 2, cellY + 2, w - 4, h - 4);
      const tagW = Math.max(16, ctx.measureText(p.label).width + 8);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.roundRect(cellX + 3 + depth * (tagW + 2), cellY + 3, tagW, 14, 3);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 10px ${MONO}`;
      ctx.fillText(p.label, cellX + 3 + depth * (tagW + 2) + tagW / 2, cellY + 10.5);
      ctx.font = `700 12px ${MONO}`;
    }
  }
}

/** Dashed outline for the cell the instructor is working on (not saved). */
export function drawActiveCell(
  ctx: CanvasRenderingContext2D,
  node: CanvasNode,
  row: number,
  col: number,
  zoom: number,
  theme: 'light' | 'dark',
) {
  const rect = cellRect(node, row, col);
  ctx.save();
  ctx.strokeStyle = theme === 'dark' ? '#10B981' : '#059669';
  ctx.lineWidth = 2 / zoom;
  ctx.setLineDash([5 / zoom, 3 / zoom]);
  ctx.strokeRect(rect.x + 3, rect.y + 3, rect.w - 6, rect.h - 6);
  ctx.restore();
}
