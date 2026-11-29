import { useEffect, useMemo, useRef, useState } from 'react';
import { WandSparkles, X } from 'lucide-react';
import { buildDiagram, detectKind, DiagramKind, DIAGRAM_KINDS } from '../engine/textToDiagram';
import { renderEdge, renderNode } from '../engine/renderer';
import { CanvasNode } from '../types/canvas';

interface DrawFromTextModalProps {
  open: boolean;
  theme: 'light' | 'dark';
  onClose: () => void;
  onInsert: (text: string, kind: DiagramKind) => void;
}

const PREVIEW_W = 560;
const PREVIEW_H = 240;

export function DrawFromTextModal({ open, theme, onClose, onInsert }: DrawFromTextModalProps) {
  const dark = theme === 'dark';
  const [text, setText] = useState('');
  const [choice, setChoice] = useState<'auto' | DiagramKind>('auto');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textRef = useRef<HTMLTextAreaElement | null>(null);

  const detected = useMemo(() => detectKind(text), [text]);
  const kind = choice === 'auto' ? detected : choice;
  const result = useMemo(() => (kind && text.trim() ? buildDiagram(text, kind, { x: 0, y: 0 }) : null), [text, kind]);
  const ok = result && !('error' in result) ? result : null;

  useEffect(() => {
    if (open) window.setTimeout(() => textRef.current?.focus(), 0);
  }, [open]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !open) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = PREVIEW_W * dpr;
    canvas.height = PREVIEW_H * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = dark ? '#0B0E14' : '#F7F7F5';
    ctx.fillRect(0, 0, PREVIEW_W, PREVIEW_H);
    if (!ok) return;

    const nodes: Record<string, CanvasNode> = Object.fromEntries(ok.nodes.map((n) => [n.id, n]));
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of ok.nodes) {
      minX = Math.min(minX, n.x - 30);
      minY = Math.min(minY, n.y - 24);
      maxX = Math.max(maxX, n.x + n.width + 10);
      maxY = Math.max(maxY, n.y + n.height + 40);
    }
    const zoom = Math.min(1.4, (PREVIEW_W - 24) / (maxX - minX), (PREVIEW_H - 24) / (maxY - minY));
    const camera = {
      zoom,
      x: PREVIEW_W / 2 - ((minX + maxX) / 2) * zoom,
      y: PREVIEW_H / 2 - ((minY + maxY) / 2) * zoom,
    };
    ctx.save();
    ctx.translate(camera.x, camera.y);
    ctx.scale(zoom, zoom);
    const renderCtx = {
      ctx,
      camera,
      theme,
      globalRenderMode: 'precision' as const,
      selectedIds: new Set<string>(),
      currentPageId: 'preview',
      dpr,
    };
    for (const edge of ok.edges) renderEdge(edge, nodes, null, renderCtx);
    for (const node of ok.nodes) renderNode(node, null, renderCtx);
    ctx.restore();
  }, [ok, open, dark, theme]);

  if (!open) return null;

  const submit = () => {
    if (ok && kind) onInsert(text, kind);
  };

  const chip = (active: boolean) =>
    `px-2.5 py-1 rounded-full border text-xs font-medium whitespace-nowrap ${
      active
        ? 'bg-emerald-600 border-emerald-600 text-white'
        : dark
          ? 'border-zinc-700 text-zinc-300 hover:bg-zinc-800'
          : 'border-zinc-200 text-zinc-600 hover:bg-zinc-100'
    }`;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="from-text-title"
        className={`w-[min(600px,100%)] rounded-xl border shadow-2xl ${
          dark ? 'bg-[#11151D] border-[#1F2633] text-zinc-100' : 'bg-white border-zinc-200 text-zinc-900'
        }`}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose();
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit();
        }}
      >
        <div className={`flex items-center justify-between px-4 h-12 border-b ${dark ? 'border-[#1F2633]' : 'border-zinc-200'}`}>
          <h2
            id="from-text-title"
            className="text-sm font-semibold flex items-center gap-2"
            style={{ color: dark ? '#F3F4F6' : '#111827' }}
          >
            <WandSparkles className="w-4 h-4 text-emerald-500" /> Draw from text
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className={`p-1 rounded ${dark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'}`}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <textarea
            ref={textRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            spellCheck={false}
            aria-label="Diagram text"
            placeholder={'[3, 9, 20, null, null, 15, 7]\n1 -> 2 -> 3 -> null\nA - B : 4'}
            className={`w-full px-3 py-2 rounded-lg border font-mono text-sm resize-y outline-none focus:border-emerald-500 ${
              dark ? 'bg-zinc-900 border-zinc-700' : 'bg-zinc-50 border-zinc-200'
            }`}
          />

          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Draw as">
            <button type="button" role="radio" aria-checked={choice === 'auto'} className={chip(choice === 'auto')} onClick={() => setChoice('auto')}>
              Auto{detected && choice === 'auto' ? `: ${DIAGRAM_KINDS.find((k) => k.kind === detected)?.label}` : ''}
            </button>
            {DIAGRAM_KINDS.map(({ kind: k, label }) => (
              <button key={k} type="button" role="radio" aria-checked={choice === k} className={chip(choice === k)} onClick={() => setChoice(k)}>
                {label}
              </button>
            ))}
          </div>

          <canvas
            ref={canvasRef}
            aria-label="Preview"
            className={`w-full rounded-lg border ${dark ? 'border-zinc-800' : 'border-zinc-200'}`}
            style={{ aspectRatio: `${PREVIEW_W} / ${PREVIEW_H}` }}
          />

          <div className="min-h-[20px] text-xs">
            {!text.trim() ? (
              <span className="opacity-70">
                Try an example:{' '}
                {DIAGRAM_KINDS.map(({ kind: k, label, example }) => (
                  <button
                    key={k}
                    type="button"
                    className="underline decoration-dotted mr-2 hover:text-emerald-500"
                    onClick={() => {
                      setText(example);
                      setChoice('auto');
                    }}
                  >
                    {label}
                  </button>
                ))}
              </span>
            ) : result && 'error' in result ? (
              <span className="text-red-500">{result.error}</span>
            ) : ok ? (
              <span>
                {ok.summary}
                {ok.alternatives.length > 0 && (
                  <span className="opacity-70">
                    {' · Draw as '}
                    {ok.alternatives.map((alt, i) => (
                      <button key={alt} type="button" className="underline decoration-dotted hover:text-emerald-500" onClick={() => setChoice(alt)}>
                        {(i ? ', ' : '') + DIAGRAM_KINDS.find((k) => k.kind === alt)?.label.toLowerCase()}
                      </button>
                    ))}
                    {' instead'}
                  </span>
                )}
              </span>
            ) : null}
          </div>
        </div>

        <div className={`flex items-center justify-end gap-2 px-4 py-3 border-t ${dark ? 'border-[#1F2633]' : 'border-zinc-200'}`}>
          <span className="mr-auto text-[11px] opacity-60">⌘/Ctrl + Enter to insert</span>
          <button type="button" onClick={onClose} className={`px-3 py-1.5 rounded text-xs font-medium ${dark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'}`}>
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={!ok}
            className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-40"
          >
            Insert
          </button>
        </div>
      </div>
    </div>
  );
}

export default DrawFromTextModal;
