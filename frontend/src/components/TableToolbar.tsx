import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Hash, Plus, X } from 'lucide-react';
import {
  addPointer,
  HIGHLIGHT_COLORS,
  insertColumn,
  insertRow,
  movePointer,
  removeColumn,
  removePointer,
  removeRow,
  renamePointer,
  setHighlight,
  TableData,
  tableSize,
} from '../engine/table';

interface TableToolbarProps {
  theme: 'light' | 'dark';
  table: TableData;
  cell: { row: number; col: number };
  /** Screen position: centred under the table. */
  left: number;
  top: number;
  onChange: (next: TableData) => void;
  onEditCell: () => void;
}

export function TableToolbar({ theme, table, cell, left, top, onChange, onEditCell }: TableToolbarProps) {
  const dark = theme === 'dark';
  const { rows, cols } = tableSize(table);
  const isArray = rows === 1;
  const current = table.highlights[`${cell.row}:${cell.col}`];
  const btn = `px-1.5 py-1 rounded text-[11px] font-medium whitespace-nowrap ${
    dark ? 'hover:bg-zinc-800 text-zinc-200' : 'hover:bg-zinc-100 text-zinc-700'
  } disabled:opacity-30 disabled:pointer-events-none`;
  const divider = <span className={`w-px h-5 ${dark ? 'bg-zinc-700' : 'bg-zinc-200'}`} />;

  return (
    <div
      role="toolbar"
      aria-label="Table"
      onPointerDown={(e) => e.stopPropagation()}
      className={`fixed z-40 -translate-x-1/2 flex flex-col gap-1 px-2 py-1.5 rounded-lg border shadow-xl select-none ${
        dark ? 'bg-[#11151D] border-[#1F2633]' : 'bg-white border-zinc-200'
      }`}
      style={{ left, top }}
    >
      <div className="flex items-center gap-1">
        <button type="button" className={`${btn} font-mono`} onClick={onEditCell} title="Edit this cell (Enter)">
          {isArray ? `[${cell.col}]` : `[${cell.row}][${cell.col}]`}
        </button>
        {divider}
        {HIGHLIGHT_COLORS.map(({ name, color }) => (
          <button
            key={color}
            type="button"
            title={`Highlight ${name.toLowerCase()}`}
            aria-label={`Highlight cell ${name.toLowerCase()}`}
            aria-pressed={current === color}
            onClick={() => onChange(setHighlight(table, cell.row, cell.col, current === color ? null : color))}
            className={`w-5 h-5 rounded-full border-2 ${current === color ? 'border-current' : 'border-transparent'}`}
            style={{ backgroundColor: color, color: dark ? '#fff' : '#111' }}
          />
        ))}
        {divider}
        <button type="button" className={btn} onClick={() => onChange(insertColumn(table, cell.col + 1))} title="Add a column after this one">
          + Col
        </button>
        <button type="button" className={btn} disabled={cols <= 1} onClick={() => onChange(removeColumn(table, cell.col))} title="Remove this column">
          − Col
        </button>
        <button type="button" className={btn} onClick={() => onChange(insertRow(table, cell.row + 1))} title="Add a row below">
          + Row
        </button>
        <button type="button" className={btn} disabled={rows <= 1} onClick={() => onChange(removeRow(table, cell.row))} title="Remove this row">
          − Row
        </button>
        {divider}
        <button
          type="button"
          className={`${btn} ${table.showIndex ? 'text-emerald-500' : ''}`}
          aria-pressed={table.showIndex}
          onClick={() => onChange({ ...table, showIndex: !table.showIndex })}
          title="Show indices"
        >
          <Hash className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-1 flex-wrap">
        {table.pointers.map((p) => (
          <span
            key={p.id}
            className={`flex items-center gap-0.5 pl-1.5 pr-0.5 py-0.5 rounded-full border text-[11px] font-mono font-bold ${
              dark ? 'border-zinc-700' : 'border-zinc-200'
            }`}
          >
            <button
              type="button"
              style={{ color: p.color }}
              title="Rename pointer"
              onClick={() => {
                const label = window.prompt('Pointer name', p.label);
                if (label) onChange(renamePointer(table, p.id, label));
              }}
            >
              {p.label}
            </button>
            {!isArray && (
              <button type="button" className={btn} aria-label={`Move ${p.label} up`} onClick={() => onChange(movePointer(table, p.id, -1, 0))}>
                <ArrowUp className="w-3 h-3" />
              </button>
            )}
            {!isArray && (
              <button type="button" className={btn} aria-label={`Move ${p.label} down`} onClick={() => onChange(movePointer(table, p.id, 1, 0))}>
                <ArrowDown className="w-3 h-3" />
              </button>
            )}
            <button type="button" className={btn} aria-label={`Move ${p.label} left`} onClick={() => onChange(movePointer(table, p.id, 0, -1))}>
              <ChevronLeft className="w-3 h-3" />
            </button>
            <button type="button" className={btn} aria-label={`Move ${p.label} right`} onClick={() => onChange(movePointer(table, p.id, 0, 1))}>
              <ChevronRight className="w-3 h-3" />
            </button>
            <button type="button" className={btn} aria-label={`Remove pointer ${p.label}`} onClick={() => onChange(removePointer(table, p.id))}>
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
        <button type="button" className={`${btn} flex items-center gap-1`} onClick={() => onChange(addPointer(table, cell.row, cell.col))}>
          <Plus className="w-3 h-3" /> Pointer
        </button>
      </div>
    </div>
  );
}

export default TableToolbar;
