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
  Pencil,
  Play,
  Search,
  Sparkles,
  Type as TypeIcon,
  Upload,
  WandSparkles,
} from 'lucide-react';
import { BrandMark } from '../ui/BrandMark';
import { Tooltip } from '../ui/Tooltip';
import { STUDIO_HEADER_H } from '../ui/layout';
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

/** Header for lecture boards (editor and student view), built on the shared UI kit. */
export const LectureHeader: React.FC<LectureHeaderProps> = (props) => {
  const {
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

  const menuAction = (action?: () => void) => () => {
    setMenuOpen(false);
    action?.();
  };

  const saveBadge =
    saveState === 'error' ? 'ui-badge ui-badge-warning !text-[var(--ui-danger)]' : saveState === 'retrying' ? 'ui-badge ui-badge-warning' : 'ui-badge';

  return (
    <header
      className="ui-chrome fixed top-0 left-0 right-0 z-40 flex items-center justify-between gap-3 px-3 sm:px-4 border-b select-none"
      style={{ height: STUDIO_HEADER_H }}
    >
      <div className="flex items-center gap-1.5 min-w-0">
        {onBack && (
          <button type="button" onClick={onBack} className="ui-btn ui-btn-ghost ui-btn-sm !h-8" title="Back to dashboard">
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden md:inline">Dashboard</span>
          </button>
        )}
        <BrandMark />
        <span className="text-[var(--ui-border-strong)] text-lg font-light select-none" aria-hidden="true">
          /
        </span>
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
            className="ui-input !h-8 w-40 sm:w-60 !text-[13px] font-medium"
          />
        ) : (
          <button
            type="button"
            onClick={() => !readOnly && setEditing(true)}
            title={readOnly ? title : 'Rename board'}
            className={`group flex items-center gap-1.5 h-8 px-2 rounded-lg text-[13.5px] font-semibold text-[var(--ui-text)] min-w-0 max-w-[160px] sm:max-w-[300px] transition-colors ${
              readOnly ? 'cursor-default' : 'hover:bg-[var(--ui-hover)]'
            }`}
          >
            <span className="truncate">{title}</span>
            {!readOnly && <Pencil className="w-3 h-3 flex-shrink-0 text-[var(--ui-text-3)] opacity-0 group-hover:opacity-100 transition-opacity" />}
          </button>
        )}
        {readOnly ? (
          <span className="ui-badge ui-badge-warning flex-shrink-0">
            <Eye className="w-3 h-3" /> Student view
          </span>
        ) : (
          saveState && (
            <span role="status" title={saveMessage || undefined} className={`${saveBadge} flex-shrink-0 max-w-[320px]`}>
              {saveState === 'saved' && <Check className="w-3 h-3" />}
              <span className="truncate">{saveState === 'error' && saveMessage ? saveMessage : SAVE_LABEL[saveState]}</span>
              {(saveState === 'error' || saveState === 'retrying') && onRetrySave && (
                <button type="button" onClick={onRetrySave} className="underline font-semibold ml-1">
                  Retry
                </button>
              )}
            </span>
          )
        )}
      </div>

      <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
        {readOnly ? (
          <>
            {props.onReplayDrawing && (
              <button type="button" onClick={props.onReplayDrawing} className="ui-btn ui-btn-ghost ui-btn-sm !h-8" title="Watch the board being drawn, piece by piece">
                <Footprints className="w-4 h-4" /> Replay drawing
              </button>
            )}
            {stepCount > 0 && onPlayWalkthrough && (
              <button type="button" onClick={onPlayWalkthrough} className="ui-btn ui-btn-primary ui-btn-sm !h-8">
                <Play className="w-3.5 h-3.5 fill-current" /> Walkthrough · {stepCount} steps
              </button>
            )}
          </>
        ) : (
          <>
            {onToggleSteps && (
              <Tooltip label="Build a step-by-step walkthrough">
                <button type="button" onClick={onToggleSteps} className={`ui-btn ui-btn-ghost ui-btn-sm !h-8 ${stepsOpen ? 'is-active' : ''}`}>
                  <Footprints className="w-4 h-4" />
                  <span>Steps{stepCount > 0 ? ` · ${stepCount}` : ''}</span>
                </button>
              </Tooltip>
            )}
            {onOpenFromText && (
              <Tooltip label="Array, tree, list or graph from text" shortcut="X">
                <button type="button" onClick={onOpenFromText} className="ui-btn ui-btn-ghost ui-btn-sm !h-8">
                  <WandSparkles className="w-4 h-4" />
                  <span className="hidden lg:inline">From text</span>
                </button>
              </Tooltip>
            )}
            {onStartPresentation && (
              <Tooltip label="Present frames as slides" shortcut="⌘↵">
                <button type="button" onClick={onStartPresentation} className="ui-btn ui-btn-ghost ui-btn-sm !h-8">
                  <Play className="w-4 h-4" />
                  <span className="hidden lg:inline">Present</span>
                </button>
              </Tooltip>
            )}

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className={`ui-icon-btn ${menuOpen ? 'is-active' : ''}`}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label="More"
              >
                <MoreHorizontal />
              </button>
              {menuOpen && (
                <div role="menu" className="ui-menu absolute right-0 top-10 w-64 z-50">
                  {props.onOpenCommandPalette && (
                    <MenuItem icon={<Search />} label="Quick actions" hint="⌘K" onClick={menuAction(props.onOpenCommandPalette)} />
                  )}
                  {props.onToggleCodeDrawer && <MenuItem icon={<Code />} label="Diagram as code (Mermaid)" onClick={menuAction(props.onToggleCodeDrawer)} />}
                  {props.onToggleDocs && <MenuItem icon={<TypeIcon />} label="Lecture notes" onClick={menuAction(props.onToggleDocs)} />}
                  {props.onOpenAiAssistant && <MenuItem icon={<Sparkles />} label="AI assistant" onClick={menuAction(props.onOpenAiAssistant)} />}
                  <div className="ui-menu-sep" />
                  <div className="ui-menu-label flex items-center gap-1">
                    <Download className="w-3 h-3" /> Export
                  </div>
                  {props.onExportPNG && <MenuItem icon={<ImageIcon />} label="PNG image" onClick={menuAction(props.onExportPNG)} />}
                  {props.onExportSVG && <MenuItem icon={<Layers />} label="SVG image" onClick={menuAction(props.onExportSVG)} />}
                  {props.onExportPDF && <MenuItem icon={<FileText />} label="Frames as PDF" onClick={menuAction(props.onExportPDF)} />}
                  {props.onExportCanvas && <MenuItem icon={<FileCode />} label=".canvas file (JSON Canvas)" onClick={menuAction(props.onExportCanvas)} />}
                  {props.onImportCanvasFile && (
                    <label className="ui-menu-item cursor-pointer">
                      <Upload />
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
                  className="ui-btn ui-btn-primary ui-btn-sm !h-8"
                >
                  <Link2 className="w-3.5 h-3.5" /> Student link
                  <ChevronDown className="w-3 h-3" />
                </button>
                {shareOpen && (
                  <div role="dialog" aria-label="Student link" className="ui-menu absolute right-0 top-10 w-80 z-50 !p-3 space-y-2.5 text-[12.5px]">
                    <label className="flex items-start gap-2 cursor-pointer text-[var(--ui-text)]">
                      <input
                        type="checkbox"
                        className="mt-0.5 accent-[var(--ui-accent)]"
                        checked={Boolean(isPublic)}
                        onChange={(e) => onTogglePublic?.(e.target.checked)}
                      />
                      <span>
                        <span className="font-semibold block">Students can open this link</span>
                        <span className="text-[var(--ui-text-2)]">View only. No account needed. Turn off to hide the board.</span>
                      </span>
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        readOnly
                        value={studentLink}
                        onFocus={(e) => e.target.select()}
                        aria-label="Student link"
                        className={`ui-input !h-8 flex-1 min-w-0 font-mono !text-[11px] ${isPublic ? '' : 'opacity-50'}`}
                      />
                      <button type="button" onClick={copyLink} disabled={!isPublic} className="ui-btn ui-btn-primary ui-btn-sm !h-8">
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

function MenuItem({ icon, label, hint, onClick }: { icon: React.ReactNode; label: string; hint?: string; onClick: () => void }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className="ui-menu-item w-full">
      {icon}
      <span className="flex-1 text-left">{label}</span>
      {hint && <kbd className="ui-kbd">{hint}</kbd>}
    </button>
  );
}

export default LectureHeader;
