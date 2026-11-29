import React from 'react';
import { ArrowDown, ArrowUp, Camera, Eye, Play, RefreshCw, Trash2, Undo2, X } from 'lucide-react';
import { MAX_WALKTHROUGH_STEPS, WalkthroughStep } from '../types/board';

interface WalkthroughPanelProps {
  theme: 'light' | 'dark';
  steps: WalkthroughStep[];
  previewIndex: number | null;
  sizeBytes: number;
  onClose: () => void;
  onCapture: () => void;
  onRecapture: (index: number) => void;
  onPreview: (index: number) => void;
  onPlay: () => void;
  onRestore: (index: number) => void;
  onMove: (index: number, delta: -1 | 1) => void;
  onDelete: (index: number) => void;
  onRename: (index: number, title: string) => void;
  onNote: (index: number, note: string) => void;
}

function formatBytes(bytes: number) {
  return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function WalkthroughPanel(props: WalkthroughPanelProps) {
  const { theme, steps, previewIndex } = props;
  const dark = theme === 'dark';
  const full = steps.length >= MAX_WALKTHROUGH_STEPS;
  const surface = dark ? 'bg-[#11151D] border-[#1F2633] text-zinc-200' : 'bg-white border-zinc-200 text-zinc-800';
  const field = dark ? 'bg-zinc-900 border-zinc-700 text-zinc-100' : 'bg-zinc-50 border-zinc-200 text-zinc-900';
  const icon = `p-1 rounded ${dark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'} disabled:opacity-30 disabled:pointer-events-none`;

  return (
    <aside
      aria-label="Walkthrough steps"
      className={`fixed right-0 top-[44px] bottom-[30px] w-[320px] z-40 border-l flex flex-col shadow-xl ${surface}`}
    >
      <div className={`flex items-center justify-between px-3 h-10 border-b ${dark ? 'border-[#1F2633]' : 'border-zinc-200'}`}>
        {/* Inline colour: index.css styles h2 outside Tailwind's layers, so it beats utility classes. */}
        <h2 className="text-sm font-semibold" style={{ color: dark ? '#F3F4F6' : '#111827' }}>
          Walkthrough
        </h2>
        <button type="button" onClick={props.onClose} className={icon} aria-label="Close walkthrough panel">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 space-y-2 border-b border-inherit">
        <button
          type="button"
          onClick={props.onCapture}
          disabled={full}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-40"
        >
          <Camera className="w-4 h-4" /> Capture the board as step {steps.length + 1}
        </button>
        {full && <p className="text-[11px] text-amber-500">A walkthrough can have up to {MAX_WALKTHROUGH_STEPS} steps.</p>}
        {steps.length === 0 && (
          <p className="text-[11px] leading-relaxed opacity-75">
            Draw the starting state, then capture it. Change something (highlight a cell, move a pointer, add a node)
            and capture again. Students step through these in order, with changes animating between steps.
          </p>
        )}
      </div>

      <ol className="flex-1 overflow-y-auto p-2 space-y-2">
        {steps.map((step, index) => {
          const isPreview = previewIndex === index;
          return (
            <li
              key={step.id}
              className={`rounded-lg border p-2 space-y-1.5 ${
                isPreview ? 'border-emerald-500 ring-1 ring-emerald-500/40' : dark ? 'border-zinc-800' : 'border-zinc-200'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span className="flex-shrink-0 w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] font-bold grid place-items-center">
                  {index + 1}
                </span>
                <input
                  value={step.title}
                  onChange={(e) => props.onRename(index, e.target.value)}
                  aria-label={`Step ${index + 1} title`}
                  maxLength={80}
                  className={`flex-1 min-w-0 px-1.5 py-0.5 rounded border text-xs font-medium ${field}`}
                />
              </div>
              <textarea
                value={step.note ?? ''}
                onChange={(e) => props.onNote(index, e.target.value)}
                placeholder="Caption students see at this step"
                aria-label={`Step ${index + 1} caption`}
                rows={2}
                maxLength={400}
                className={`w-full px-1.5 py-1 rounded border text-[11px] resize-none ${field}`}
              />
              <div className="flex items-center gap-0.5">
                <button type="button" className={icon} title="Preview this step" onClick={() => props.onPreview(index)}>
                  <Eye className="w-3.5 h-3.5" />
                </button>
                <button type="button" className={icon} title="Replace with the current board" onClick={() => props.onRecapture(index)}>
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
                <button type="button" className={icon} title="Load this step back into the board (undoable)" onClick={() => props.onRestore(index)}>
                  <Undo2 className="w-3.5 h-3.5" />
                </button>
                <span className="flex-1" />
                <button type="button" className={icon} title="Move up" disabled={index === 0} onClick={() => props.onMove(index, -1)}>
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button type="button" className={icon} title="Move down" disabled={index === steps.length - 1} onClick={() => props.onMove(index, 1)}>
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button type="button" className={`${icon} text-red-500`} title="Delete step" onClick={() => props.onDelete(index)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </li>
          );
        })}
      </ol>

      {steps.length > 0 && (
        <div className={`p-3 border-t space-y-1.5 ${dark ? 'border-[#1F2633]' : 'border-zinc-200'}`}>
          <button
            type="button"
            onClick={props.onPlay}
            className={`w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded border text-xs font-semibold ${
              dark ? 'border-zinc-700 hover:bg-zinc-800' : 'border-zinc-300 hover:bg-zinc-50'
            }`}
          >
            <Play className="w-3.5 h-3.5" /> Play from step 1
          </button>
          <p className="text-[10px] opacity-60 text-center">
            {steps.length} step{steps.length === 1 ? '' : 's'} · {formatBytes(props.sizeBytes)} of the board’s 10 MB
          </p>
        </div>
      )}
    </aside>
  );
}

export default WalkthroughPanel;
