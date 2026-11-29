import React, { useState } from 'react';
import {
  Radio,
  Video,
  Download,
  Upload,
  Share2,
  Users,
  Search,
  FileCode,
  Image,
  Layers,
  Pencil,
  Check,
  Play,
  FileText,
  Code,
  Sparkles,
  Bot,
  ShieldCheck,
  History,
  ChevronDown,
  Eye,
  MoreHorizontal,
} from 'lucide-react';
import { UserAwareness } from '../types/canvas';
import { PluginRegistry, CustomExporter } from '../sdk/pluginApi';
import { Tooltip } from '../ui/Tooltip';
import { BrandMark } from '../ui/BrandMark';
import { STUDIO_HEADER_H } from '../ui/layout';

interface StudioHeaderProps {
  documentTitle: string;
  onChangeDocumentTitle: (title: string) => void;
  remoteUsers: UserAwareness[];
  isFollowingPresenter: boolean;
  onToggleFollowPresenter: () => void;
  isPresenter: boolean;
  onTogglePresenter: () => void;
  role: 'edit' | 'view';
  onOpenShare: () => void;
  onExportCanvas: () => void;
  onExportPNG: () => void;
  onExportSVG: () => void;
  onExportPDF?: () => void;
  onCustomExport?: (exporter: CustomExporter) => void;
  onImportCanvasFile: (file: File) => void;
  onOpenCommandPalette?: () => void;
  onStartPresentation?: () => void;
  onToggleDocs?: () => void;
  isDocsOpen?: boolean;
  onToggleCodeDrawer?: () => void;
  isCodeDrawerOpen?: boolean;
  onOpenMcpModal?: () => void;
  onOpenAiAssistant?: () => void;
  onOpenWorkspace?: () => void;
  onToggleHistory?: () => void;
  isHistoryOpen?: boolean;
  isEncrypted?: boolean;
  theme: 'light' | 'dark';
}

export const StudioHeader: React.FC<StudioHeaderProps> = ({
  documentTitle,
  onChangeDocumentTitle,
  remoteUsers,
  isFollowingPresenter,
  onToggleFollowPresenter,
  isPresenter,
  onTogglePresenter,
  role,
  onOpenShare,
  onExportCanvas,
  onExportPNG,
  onExportSVG,
  onExportPDF,
  onCustomExport,
  onImportCanvasFile,
  onOpenCommandPalette,
  onStartPresentation,
  onToggleDocs,
  isDocsOpen,
  onToggleCodeDrawer,
  isCodeDrawerOpen,
  onOpenMcpModal,
  onOpenAiAssistant,
  onOpenWorkspace,
  onToggleHistory,
  isHistoryOpen,
  isEncrypted,
}) => {
  const [editingTitle, setEditingTitle] = useState(false);
  const [localTitle, setLocalTitle] = useState(documentTitle);
  const [exportOpen, setExportOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const isReadOnly = role === 'view';

  const handleSaveTitle = () => {
    if (localTitle.trim().length > 0) {
      onChangeDocumentTitle(localTitle.trim());
    }
    setEditingTitle(false);
  };

  return (
    <header
      className="ui-chrome fixed top-0 left-0 right-0 z-40 flex items-center justify-between gap-3 px-3 sm:px-4 border-b select-none"
      style={{ height: STUDIO_HEADER_H }}
    >
      {/* LEFT: Brand / workspace launcher · document title · command search */}
      <div className="flex items-center gap-1.5 min-w-0">
        <Tooltip label="Workspaces & boards">
          <button
            type="button"
            onClick={onOpenWorkspace}
            aria-label="Open workspace boards and folders"
            className="flex items-center gap-2 h-9 pl-1 pr-2 rounded-lg hover:bg-[var(--ui-hover)] transition-colors cursor-pointer"
          >
            <BrandMark />
            <span className="hidden sm:inline text-[13.5px] font-semibold tracking-[-0.01em] text-[var(--ui-text)]">
              GFG Draw
            </span>
            <ChevronDown className="hidden sm:block w-3.5 h-3.5 text-[var(--ui-text-3)]" />
          </button>
        </Tooltip>

        <span className="text-[var(--ui-border-strong)] text-lg font-light select-none" aria-hidden="true">
          /
        </span>

        {/* Document Title */}
        <div className="flex items-center min-w-0">
          {editingTitle && !isReadOnly ? (
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={localTitle}
                autoFocus
                onChange={(e) => setLocalTitle(e.target.value)}
                onBlur={handleSaveTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveTitle();
                  if (e.key === 'Escape') setEditingTitle(false);
                }}
                className="ui-input !h-8 w-36 sm:w-56 !text-[13px] font-medium"
              />
              <button type="button" onClick={handleSaveTitle} className="ui-icon-btn ui-icon-btn-sm is-active" aria-label="Save title">
                <Check />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => !isReadOnly && setEditingTitle(true)}
              title={isReadOnly ? documentTitle : 'Rename document'}
              className={`group flex items-center gap-1.5 h-8 px-2 rounded-lg text-[13.5px] font-medium text-[var(--ui-text)] max-w-[120px] sm:max-w-[260px] transition-colors ${
                isReadOnly ? 'cursor-default' : 'hover:bg-[var(--ui-hover)]'
              }`}
            >
              <span className="truncate">{documentTitle}</span>
              {!isReadOnly && (
                <Pencil className="w-3 h-3 flex-shrink-0 text-[var(--ui-text-3)] opacity-0 group-hover:opacity-100 transition-opacity" />
              )}
            </button>
          )}
        </div>

        {/* ⌘K Command Search */}
        <button
          type="button"
          onClick={onOpenCommandPalette}
          title="Search & commands (⌘K / Ctrl+K)"
          className="hidden lg:flex items-center gap-2 h-8 w-56 xl:w-64 ml-2 pl-2.5 pr-1.5 rounded-lg bg-[var(--ui-surface-2)] border border-[var(--ui-border)] text-[12.5px] text-[var(--ui-text-3)] hover:border-[var(--ui-border-strong)] hover:text-[var(--ui-text-2)] transition-colors"
        >
          <Search className="w-3.5 h-3.5" />
          <span className="flex-1 text-left">Search or run a command…</span>
          <kbd className="ui-kbd">⌘K</kbd>
        </button>
        <button
          type="button"
          onClick={onOpenCommandPalette}
          aria-label="Search & commands"
          className="ui-icon-btn hidden md:inline-flex lg:hidden"
        >
          <Search />
        </button>
      </div>

      {/* RIGHT */}
      <div className="flex items-center gap-1 sm:gap-1.5 flex-shrink-0">
        {/* Collaborators */}
        <div className="hidden sm:flex items-center -space-x-1.5 mr-1">
          {remoteUsers.slice(0, 4).map((user) => (
            <div
              key={user.id}
              title={user.name || 'Collaborator'}
              style={{ backgroundColor: user.color || '#19a25e' }}
              className="ui-avatar"
            >
              {(user.name || 'U').slice(0, 1).toUpperCase()}
            </div>
          ))}
          {remoteUsers.length > 4 && (
            <div className="ui-avatar !bg-[var(--ui-surface-3)] !text-[var(--ui-text-2)]">
              +{remoteUsers.length - 4}
            </div>
          )}
          {remoteUsers.length === 0 && (
            <div
              className="flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-[var(--ui-surface-2)] border border-[var(--ui-border)] text-[12px] text-[var(--ui-text-2)]"
              title="You are live in this studio session"
            >
              <span className="ui-live-dot" />
              <Users className="w-3.5 h-3.5" />
            </div>
          )}
        </div>

        {/* Encryption + role */}
        {isEncrypted && (
          <span
            title="End-to-end encrypted: AES-GCM 256-bit key lives only in the URL fragment (#key=...)"
            className="ui-badge ui-badge-accent"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Encrypted</span>
          </span>
        )}
        <span className={`hidden sm:inline-flex ui-badge ${isReadOnly ? 'ui-badge-warning' : ''}`}>
          {isReadOnly ? <Eye className="w-3.5 h-3.5" /> : <span className="ui-live-dot !w-1.5 !h-1.5" />}
          <span>{isReadOnly ? 'Viewing' : 'Editing'}</span>
        </span>

        <span className="ui-divider-v mx-1 hidden sm:block" />

        {/* Panels & assistants */}
        <div className="hidden md:flex items-center gap-0.5">
          {onToggleDocs && (
            <Tooltip label={isDocsOpen ? 'Close docs' : 'Docs'}>
              <button
                type="button"
                onClick={onToggleDocs}
                aria-label={isDocsOpen ? 'Close document spec pane' : 'Open document spec pane'}
                aria-pressed={!!isDocsOpen}
                className={`ui-icon-btn ${isDocsOpen ? 'is-active' : ''}`}
              >
                <FileText />
              </button>
            </Tooltip>
          )}
          {onToggleHistory && (
            <Tooltip label={isHistoryOpen ? 'Close history' : 'Version history'}>
              <button
                type="button"
                onClick={onToggleHistory}
                aria-label={isHistoryOpen ? 'Close version timeline' : 'Open version timeline'}
                aria-pressed={!!isHistoryOpen}
                className={`ui-icon-btn ${isHistoryOpen ? 'is-active' : ''}`}
              >
                <History />
              </button>
            </Tooltip>
          )}
          {onToggleCodeDrawer && (
            <Tooltip label={isCodeDrawerOpen ? 'Close code' : 'Diagram as code'}>
              <button
                type="button"
                onClick={onToggleCodeDrawer}
                aria-label={isCodeDrawerOpen ? 'Close code drawer' : 'Open diagram-as-code (Mermaid)'}
                aria-pressed={!!isCodeDrawerOpen}
                className={`ui-icon-btn ${isCodeDrawerOpen ? 'is-active' : ''}`}
              >
                <Code />
              </button>
            </Tooltip>
          )}
          {onOpenMcpModal && (
            <Tooltip label="Connect AI agent (MCP)">
              <button
                type="button"
                onClick={onOpenMcpModal}
                aria-label="Connect AI agent via Model Context Protocol (MCP)"
                className="ui-icon-btn"
              >
                <Bot />
              </button>
            </Tooltip>
          )}

          {/* Export / Import */}
          <div className="relative">
            <Tooltip label="Export & import">
              <button
                type="button"
                onClick={() => setExportOpen((o) => !o)}
                aria-label="Export / Import"
                aria-expanded={exportOpen}
                className={`ui-icon-btn ${exportOpen ? 'is-active' : ''}`}
              >
                <Download />
              </button>
            </Tooltip>

            {exportOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setExportOpen(false)} aria-hidden="true" />
                <div
                  className="ui-menu absolute right-0 top-10 w-60 z-50 select-none"
                  onClick={() => setExportOpen(false)}
                >
                  <div className="ui-menu-label">Export</div>
                  <button type="button" onClick={onExportCanvas} className="ui-menu-item">
                    <FileCode />
                    <span className="flex-1">JSON Canvas</span>
                    <span className="text-[11px] text-[var(--ui-text-3)]">.canvas</span>
                  </button>
                  <button type="button" onClick={onExportPNG} className="ui-menu-item">
                    <Image />
                    <span className="flex-1">PNG image</span>
                    <span className="text-[11px] text-[var(--ui-text-3)]">.png</span>
                  </button>
                  <button type="button" onClick={onExportSVG} className="ui-menu-item">
                    <Layers />
                    <span className="flex-1">SVG vector</span>
                    <span className="text-[11px] text-[var(--ui-text-3)]">.svg</span>
                  </button>
                  {onExportPDF && (
                    <button type="button" onClick={onExportPDF} className="ui-menu-item">
                      <FileText />
                      <span className="flex-1">Frames as PDF</span>
                      <span className="text-[11px] text-[var(--ui-text-3)]">.pdf</span>
                    </button>
                  )}

                  {/* Plugin Custom Exporters */}
                  {onCustomExport &&
                    PluginRegistry.getAllExporters().map((exp) => (
                      <button
                        key={exp.id}
                        type="button"
                        onClick={() => onCustomExport(exp)}
                        className="ui-menu-item"
                      >
                        <FileCode />
                        <span className="flex-1">{exp.label}</span>
                      </button>
                    ))}

                  <div className="ui-menu-sep" />
                  <div className="ui-menu-label">Import</div>
                  <label className="ui-menu-item" onClick={(e) => e.stopPropagation()}>
                    <Upload />
                    <span className="flex-1">Import .canvas file</span>
                    <input
                      type="file"
                      accept=".canvas,.json"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) onImportCanvasFile(file);
                        setExportOpen(false);
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Compact overflow menu (small screens) — same actions as the desktop toolbar */}
        <div className="relative md:hidden">
          <button
            type="button"
            onClick={() => setMoreOpen((o) => !o)}
            aria-label="More actions"
            aria-expanded={moreOpen}
            className={`ui-icon-btn ${moreOpen ? 'is-active' : ''}`}
          >
            <MoreHorizontal />
          </button>
          {moreOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMoreOpen(false)} aria-hidden="true" />
              <div
                className="ui-menu fixed right-3 w-60 z-50 max-h-[70vh] overflow-y-auto select-none"
                style={{ top: STUDIO_HEADER_H + 4 }}
                onClick={() => setMoreOpen(false)}
              >
                {onOpenCommandPalette && (
                  <button type="button" onClick={onOpenCommandPalette} className="ui-menu-item">
                    <Search />
                    <span className="flex-1">Search & commands</span>
                  </button>
                )}
                {onToggleDocs && (
                  <button type="button" onClick={onToggleDocs} className={`ui-menu-item ${isDocsOpen ? 'is-active' : ''}`}>
                    <FileText />
                    <span className="flex-1">Docs</span>
                    {isDocsOpen && <Check />}
                  </button>
                )}
                {onToggleHistory && (
                  <button type="button" onClick={onToggleHistory} className={`ui-menu-item ${isHistoryOpen ? 'is-active' : ''}`}>
                    <History />
                    <span className="flex-1">Version history</span>
                    {isHistoryOpen && <Check />}
                  </button>
                )}
                {onToggleCodeDrawer && (
                  <button type="button" onClick={onToggleCodeDrawer} className={`ui-menu-item ${isCodeDrawerOpen ? 'is-active' : ''}`}>
                    <Code />
                    <span className="flex-1">Diagram as code</span>
                    {isCodeDrawerOpen && <Check />}
                  </button>
                )}
                {onOpenMcpModal && (
                  <button type="button" onClick={onOpenMcpModal} className="ui-menu-item">
                    <Bot />
                    <span className="flex-1">Connect AI agent (MCP)</span>
                  </button>
                )}
                <div className="ui-menu-sep" />
                <div className="ui-menu-label">Live session</div>
                <button type="button" onClick={onToggleFollowPresenter} className={`ui-menu-item ${isFollowingPresenter ? 'is-active' : ''}`}>
                  <Radio />
                  <span className="flex-1">Follow presenter</span>
                  {isFollowingPresenter && <Check />}
                </button>
                {!isReadOnly && (
                  <button type="button" onClick={onTogglePresenter} className={`ui-menu-item ${isPresenter ? 'is-active' : ''}`}>
                    <Video />
                    <span className="flex-1">Broadcast my viewport</span>
                    {isPresenter && <Check />}
                  </button>
                )}
                <div className="ui-menu-sep" />
                <div className="ui-menu-label">Export</div>
                <button type="button" onClick={onExportCanvas} className="ui-menu-item">
                  <FileCode />
                  <span className="flex-1">JSON Canvas</span>
                </button>
                <button type="button" onClick={onExportPNG} className="ui-menu-item">
                  <Image />
                  <span className="flex-1">PNG image</span>
                </button>
                <button type="button" onClick={onExportSVG} className="ui-menu-item">
                  <Layers />
                  <span className="flex-1">SVG vector</span>
                </button>
                {onExportPDF && (
                  <button type="button" onClick={onExportPDF} className="ui-menu-item">
                    <FileText />
                    <span className="flex-1">Frames as PDF</span>
                  </button>
                )}
                {onCustomExport &&
                  PluginRegistry.getAllExporters().map((exp) => (
                    <button key={exp.id} type="button" onClick={() => onCustomExport(exp)} className="ui-menu-item">
                      <FileCode />
                      <span className="flex-1">{exp.label}</span>
                    </button>
                  ))}
                <label className="ui-menu-item" onClick={(e) => e.stopPropagation()}>
                  <Upload />
                  <span className="flex-1">Import .canvas file</span>
                  <input
                    type="file"
                    accept=".canvas,.json"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) onImportCanvasFile(file);
                      setMoreOpen(false);
                    }}
                    className="hidden"
                  />
                </label>
              </div>
            </>
          )}
        </div>

        {/* Live session controls */}
        <div className="hidden md:flex items-center gap-0.5">
          <Tooltip label={isFollowingPresenter ? 'Stop following presenter' : 'Follow presenter'}>
            <button
              type="button"
              onClick={onToggleFollowPresenter}
              aria-label={isFollowingPresenter ? 'Stop following presenter viewport' : 'Follow presenter viewport'}
              aria-pressed={isFollowingPresenter}
              className={`ui-btn ui-btn-ghost ui-btn-sm !h-8 ${isFollowingPresenter ? 'is-active' : ''}`}
            >
              <Radio className={isFollowingPresenter ? 'animate-pulse' : ''} />
              <span className="hidden xl:inline">{isFollowingPresenter ? 'Following' : 'Follow'}</span>
            </button>
          </Tooltip>

          {!isReadOnly && (
            <Tooltip label={isPresenter ? 'Stop broadcasting viewport' : 'Broadcast my viewport'}>
              <button
                type="button"
                onClick={onTogglePresenter}
                aria-label={isPresenter ? 'Stop broadcasting viewport' : 'Broadcast viewport as presenter'}
                aria-pressed={isPresenter}
                className={`ui-btn ui-btn-ghost ui-btn-sm !h-8 ${isPresenter ? 'is-active' : ''}`}
              >
                <Video />
                <span className="hidden xl:inline">{isPresenter ? 'Broadcasting' : 'Broadcast'}</span>
              </button>
            </Tooltip>
          )}
        </div>

        <span className="ui-divider-v mx-1 hidden md:block" />

        {/* AI */}
        {onOpenAiAssistant && (
          <button
            type="button"
            onClick={onOpenAiAssistant}
            title="AI Assistant: prompt-to-architecture, ERD, auto-tidy"
            className="ui-btn ui-btn-soft ui-btn-sm !h-8"
          >
            <Sparkles />
            <span className="hidden lg:inline">Ask AI</span>
          </button>
        )}

        {/* Present */}
        {onStartPresentation && (
          <button
            type="button"
            onClick={onStartPresentation}
            title="Start slide presentation (⌘+Enter)"
            className="ui-btn ui-btn-secondary ui-btn-sm !h-8"
          >
            <Play className="fill-current" />
            <span className="hidden sm:inline">Present</span>
          </button>
        )}

        {/* Share */}
        <button type="button" onClick={onOpenShare} className="ui-btn ui-btn-primary ui-btn-sm !h-8">
          <Share2 />
          <span>Share</span>
        </button>
      </div>
    </header>
  );
};
