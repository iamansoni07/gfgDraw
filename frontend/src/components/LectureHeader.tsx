import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Code,
  Copy,
  Download,
  Eye,
  FileCode,
  FileText,
  Footprints,
  Image as ImageIcon,
  Layers,
  Link2,
  MoreHorizontal,
  Play,
  Search,
  Sparkles,
  Type as TypeIcon,
  Upload,
  WandSparkles,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import type { SaveState } from '../hooks/useBoardAutosave';

interface LectureHeaderProps {
  theme: 'light' | 'dark';
  title: string;
  onChangeTitle: (title: string) => void;
  readOnly: boolean;
  saveState?: SaveState;
  saveMessage?: string | null;
  onRetrySave?: () => void;
  onBack?: () => void;
  isPublic?: boolean;
  onTogglePublic?: (next: boolean) => void;
  studentLink?: string;
  stepCount?: number;
  stepsOpen?: boolean;
  onToggleSteps?: () => void;
  onPlayWalkthrough?: () => void;
  onReplayDrawing?: () => void;
  onOpenFromText?: () => void;
  onStartPresentation?: () => void;
  onOpenCommandPalette?: () => void;
  onToggleCodeDrawer?: () => void;
  onToggleDocs?: () => void;
  onOpenAiAssistant?: () => void;
  onExportPNG?: () => void;
  onExportSVG?: () => void;
  onExportPDF?: () => void;
  onExportCanvas?: () => void;
  onImportCanvasFile?: (file: File) => void;
}

const SAVE_LABEL: Record<SaveState, string> = {
  saved: 'Saved',
  pending: 'Unsaved changes',
  saving: 'Saving…',
  retrying: 'Retrying…',
  error: 'Not saved',
};

function useClickOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, close]);
  return ref;
}

export const LectureHeader: React.FC<LectureHeaderProps> = (props) => {
  const {
    theme,
    title,
    onChangeTitle,
    readOnly,
    saveState,
    saveMessage,
    onRetrySave,
    onBack,
    isPublic,
    onTogglePublic,
    studentLink,
    stepCount = 0,
    stepsOpen,
    onToggleSteps,
    onPlayWalkthrough,
    onOpenFromText,
    onStartPresentation,
  } = props;
  const dark = theme === 'dark';
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const [menuOpen, setMenuOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuRef = useClickOutside(menuOpen, () => setMenuOpen(false));
  const shareRef = useClickOutside(shareOpen, () => setShareOpen(false));

  useEffect(() => {
    if (!editing) setDraft(title);
  }, [title, editing]);

  const commitTitle = () => {
    const next = draft.trim();
    if (next && next !== title) onChangeTitle(next);
    setEditing(false);
  };

  const copyLink = async () => {
    if (!studentLink) return;
    try {
      await navigator.clipboard.writeText(studentLink);
    } catch {
      const input = document.createElement('input');
      input.value = studentLink;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      input.remove();
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const ghost = dark
    ? 'text-zinc-300 hover:text-white hover:bg-zinc-800'
    : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100';
  const panel = dark ? 'bg-[#11151D] border-[#1F2633] text-zinc-200' : 'bg-white border-zinc-200 text-zinc-800';
  const item = dark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100';
  const btn = `flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap transition-colors ${ghost}`;

  const saveTone =
    saveState === 'error'
      ? 'text-red-500 border-red-500/40 bg-red-500/10'
      : saveState === 'retrying'
        ? 'text-amber-500 border-amber-500/40 bg-amber-500/10'
        : dark
          ? 'text-zinc-400 border-zinc-700'
          : 'text-zinc-500 border-zinc-200';

  const menuAction = (action?: () => void) => () => {
    setMenuOpen(false);
    action?.();
  };

  return (
    <header
      className={`fixed top-0 left-0 right-0 h-[44px] z-40 flex items-center justify-between gap-3 px-3 border-b select-none ${
        dark ? 'bg-[#11151D] border-[#1F2633]' : 'bg-white border-[#E4E4E7]'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {onBack && (
          <button type="button" onClick={onBack} className={btn} title="Back to dashboard">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Dashboard</span>
          </button>
        )}
        <BrandMark size={22} theme={theme} className="flex-shrink-0" />
        {editing && !readOnly ? (
          <input
            value={draft}
            autoFocus
            maxLength={200}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitTitle();
              if (e.key === 'Escape') setEditing(false);
            }}
            aria-label="Board title"
            className={`w-56 px-1.5 py-0.5 text-sm font-semibold rounded border border-emerald-500 outline-none ${
              dark ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-900'
            }`}
          />
        ) : (
          <button
            type="button"
            onClick={() => !readOnly && setEditing(true)}
            title={readOnly ? title : 'Rename board'}
            className={`min-w-0 truncate text-sm font-semibold px-1 rounded ${
              dark ? 'text-zinc-100' : 'text-zinc-900'
            } ${readOnly ? 'cursor-default' : dark ? 'hover:bg-zinc-800' : 'hover:bg-zinc-100'}`}
          >
            {title}
          </button>
        )}
        {readOnly ? (
          <span className="flex-shrink-0 flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-medium text-amber-600 border-amber-500/40 bg-amber-500/10">
            <Eye className="w-3 h-3" /> Student view
          </span>
        ) : (
          saveState && (
            <span
              role="status"
              title={saveMessage || undefined}
              className={`flex-shrink-0 flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-medium ${saveTone}`}
            >
              {saveState === 'saved' && <Check className="w-3 h-3" />}
              <span className="max-w-[260px] truncate">{saveState === 'error' && saveMessage ? saveMessage : SAVE_LABEL[saveState]}</span>
              {(saveState === 'error' || saveState === 'retrying') && onRetrySave && (
                <button type="button" onClick={onRetrySave} className="underline font-semibold ml-1">
                  Retry
                </button>
              )}
            </span>
          )
        )}
      </div>

      <div className="flex items-center gap-1.5 flex-shrink-0">
        {readOnly ? (
          <>
            {props.onReplayDrawing && (
              <button type="button" onClick={props.onReplayDrawing} className={btn} title="Watch the board being drawn, piece by piece">
                <Footprints className="w-3.5 h-3.5" /> Replay drawing
              </button>
            )}
            {stepCount > 0 && onPlayWalkthrough && (
              <button
                type="button"
                onClick={onPlayWalkthrough}
                className="flex items-center gap-1.5 px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" /> Walkthrough · {stepCount} steps
              </button>
            )}
          </>
        ) : (
          <>
            {onToggleSteps && (
              <button
                type="button"
                onClick={onToggleSteps}
                title="Build a step-by-step walkthrough students can follow"
                className={`${btn} ${stepsOpen ? (dark ? 'bg-zinc-800 text-white' : 'bg-zinc-100 text-zinc-900') : ''}`}
              >
                <Footprints className="w-3.5 h-3.5" />
                <span>Steps{stepCount > 0 ? ` · ${stepCount}` : ''}</span>
              </button>
            )}
            {onOpenFromText && (
              <button type="button" onClick={onOpenFromText} className={btn} title="Draw an array, tree, list or graph from text (X)">
                <WandSparkles className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">From text</span>
              </button>
            )}
            {onStartPresentation && (
              <button type="button" onClick={onStartPresentation} className={btn} title="Present frames as slides (⌘/Ctrl+Enter)">
                <Play className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Present</span>
              </button>
            )}

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className={btn}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                title="More"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
              {menuOpen && (
                <div role="menu" className={`absolute right-0 top-9 w-60 p-1.5 rounded-lg border shadow-xl text-xs z-50 ${panel}`}>
                  {props.onOpenCommandPalette && (
                    <MenuItem icon={<Search className="w-3.5 h-3.5" />} label="Quick actions" hint="⌘K" className={item} onClick={menuAction(props.onOpenCommandPalette)} />
                  )}
                  {props.onToggleCodeDrawer && (
                    <MenuItem icon={<Code className="w-3.5 h-3.5" />} label="Diagram as code (Mermaid)" className={item} onClick={menuAction(props.onToggleCodeDrawer)} />
                  )}
                  {props.onToggleDocs && (
                    <MenuItem icon={<TypeIcon className="w-3.5 h-3.5" />} label="Lecture notes" className={item} onClick={menuAction(props.onToggleDocs)} />
                  )}
                  {props.onOpenAiAssistant && (
                    <MenuItem icon={<Sparkles className="w-3.5 h-3.5" />} label="AI assistant" className={item} onClick={menuAction(props.onOpenAiAssistant)} />
                  )}
                  <div className={`my-1 h-px ${dark ? 'bg-zinc-800' : 'bg-zinc-200'}`} />
                  <p className="px-2.5 pt-1 pb-0.5 text-[10px] uppercase tracking-wider opacity-60 flex items-center gap-1">
                    <Download className="w-3 h-3" /> Export
                  </p>
                  {props.onExportPNG && <MenuItem icon={<ImageIcon className="w-3.5 h-3.5" />} label="PNG image" className={item} onClick={menuAction(props.onExportPNG)} />}
                  {props.onExportSVG && <MenuItem icon={<Layers className="w-3.5 h-3.5" />} label="SVG image" className={item} onClick={menuAction(props.onExportSVG)} />}
                  {props.onExportPDF && <MenuItem icon={<FileText className="w-3.5 h-3.5" />} label="Frames as PDF" className={item} onClick={menuAction(props.onExportPDF)} />}
                  {props.onExportCanvas && <MenuItem icon={<FileCode className="w-3.5 h-3.5" />} label=".canvas file (JSON Canvas)" className={item} onClick={menuAction(props.onExportCanvas)} />}
                  {props.onImportCanvasFile && (
                    <label className={`w-full px-2.5 py-1.5 rounded flex items-center gap-2 cursor-pointer ${item}`}>
                      <Upload className="w-3.5 h-3.5" />
                      <span>Import .canvas file</span>
                      <input
                        type="file"
                        accept=".canvas,.json,.png,.svg"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) props.onImportCanvasFile?.(file);
                          setMenuOpen(false);
                        }}
                      />
                    </label>
                  )}
                </div>
              )}
            </div>

            {studentLink && (
              <div className="relative" ref={shareRef}>
                <button
                  type="button"
                  onClick={() => setShareOpen((o) => !o)}
                  aria-haspopup="dialog"
                  aria-expanded={shareOpen}
                  className="flex items-center gap-1.5 px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
                >
                  <Link2 className="w-3.5 h-3.5" /> Student link
                  <ChevronDown className="w-3 h-3" />
                </button>
                {shareOpen && (
                  <div role="dialog" aria-label="Student link" className={`absolute right-0 top-9 w-80 p-3 rounded-lg border shadow-xl text-xs z-50 space-y-2.5 ${panel}`}>
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        className="mt-0.5 accent-emerald-600"
                        checked={Boolean(isPublic)}
                        onChange={(e) => onTogglePublic?.(e.target.checked)}
                      />
                      <span>
                        <span className="font-semibold block">Students can open this link</span>
                        <span className="opacity-70">View only. No account needed. Turn off to hide the board.</span>
                      </span>
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        readOnly
                        value={studentLink}
                        onFocus={(e) => e.target.select()}
                        aria-label="Student link"
                        className={`flex-1 min-w-0 px-2 py-1 rounded border font-mono text-[11px] ${
                          dark ? 'bg-zinc-900 border-zinc-700' : 'bg-zinc-50 border-zinc-200'
                        } ${isPublic ? '' : 'opacity-50'}`}
                      />
                      <button
                        type="button"
                        onClick={copyLink}
                        disabled={!isPublic}
                        className="flex items-center gap-1 px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-40"
                      >
                        {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </header>
  );
};

function MenuItem({
  icon,
  label,
  hint,
  className,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  hint?: string;
  className: string;
  onClick: () => void;
}) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className={`w-full text-left px-2.5 py-1.5 rounded flex items-center gap-2 ${className}`}>
      {icon}
      <span className="flex-1">{label}</span>
      {hint && <kbd className="text-[10px] opacity-60">{hint}</kbd>}
    </button>
  );
}

export default LectureHeader;
