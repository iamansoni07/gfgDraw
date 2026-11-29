import React, { useState } from 'react';
import {
  Plus,
  X,
  Check,
  Grid,
  Sun,
  Moon,
  Maximize2,
  ZoomIn,
  ZoomOut,
  FileText,
} from 'lucide-react';
import { Camera, BoundingBox } from '../types/canvas';
import { Tooltip } from '../ui/Tooltip';
import { STUDIO_FOOTER_H } from '../ui/layout';

interface PageItem {
  id: string;
  name: string;
}

interface BottomTelemetryBarProps {
  pages: PageItem[];
  activePageId: string;
  onSelectPage: (pageId: string) => void;
  onCreatePage: () => void;
  onRenamePage: (pageId: string, newName: string) => void;
  onDeletePage: (pageId: string) => void;
  cursorWorldPos: { x: number; y: number } | null;
  selectedBounds: BoundingBox | null;
  camera: Camera;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onZoomToFit: () => void;
  showGrid: boolean;
  onToggleGrid: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  readOnly?: boolean;
}

export const BottomTelemetryBar: React.FC<BottomTelemetryBarProps> = ({
  pages,
  activePageId,
  onSelectPage,
  onCreatePage,
  onRenamePage,
  onDeletePage,
  cursorWorldPos,
  selectedBounds,
  camera,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onZoomToFit,
  showGrid,
  onToggleGrid,
  theme,
  onToggleTheme,
  readOnly = false,
}) => {
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [editingPageName, setEditingPageName] = useState('');

  const handleStartRename = (id: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (readOnly) return;
    setEditingPageId(id);
    setEditingPageName(name);
  };

  const handleSaveRename = (id: string) => {
    if (editingPageName.trim().length > 0) {
      onRenamePage(id, editingPageName.trim());
    }
    setEditingPageId(null);
  };

  const cursorX = cursorWorldPos ? Math.round(cursorWorldPos.x) : 0;
  const cursorY = cursorWorldPos ? Math.round(cursorWorldPos.y) : 0;

  const selW = selectedBounds ? Math.round(selectedBounds.maxX - selectedBounds.minX) : null;
  const selH = selectedBounds ? Math.round(selectedBounds.maxY - selectedBounds.minY) : null;

  return (
    <footer
      className="ui-chrome fixed bottom-0 left-0 right-0 z-40 flex items-center justify-between gap-3 px-2 border-t select-none"
      style={{ height: STUDIO_FOOTER_H }}
    >
      {/* LEFT: Pages */}
      <div className="flex items-center h-full gap-1 min-w-0 overflow-x-auto">
        {pages.map((p) => {
          const isActive = p.id === activePageId;
          const isEditing = editingPageId === p.id;

          return (
            <div
              key={p.id}
              onClick={() => onSelectPage(p.id)}
              className={`relative group flex items-center flex-shrink-0 h-[26px] pl-2 pr-1.5 rounded-md text-[12px] cursor-pointer transition-colors ${
                isActive
                  ? 'bg-[var(--ui-surface-3)] text-[var(--ui-text)] font-medium shadow-[inset_0_0_0_1px_var(--ui-border)]'
                  : 'text-[var(--ui-text-2)] hover:text-[var(--ui-text)] hover:bg-[var(--ui-hover)]'
              }`}
            >
              <FileText className={`w-3.5 h-3.5 mr-1.5 ${isActive ? 'text-[var(--ui-accent-text)]' : 'opacity-60'}`} />

              {isEditing ? (
                <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="text"
                    value={editingPageName}
                    autoFocus
                    onChange={(e) => setEditingPageName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveRename(p.id);
                      if (e.key === 'Escape') setEditingPageId(null);
                    }}
                    onBlur={() => handleSaveRename(p.id)}
                    className="ui-input !h-[22px] !w-24 !px-1.5 !text-[12px]"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveRename(p.id)}
                    className="text-[var(--ui-accent-text)]"
                    aria-label="Save page name"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <span
                  onDoubleClick={(e) => handleStartRename(p.id, p.name, e)}
                  title="Double-click to rename page"
                  className="max-w-[120px] truncate pr-0.5"
                >
                  {p.name}
                </span>
              )}

              {!readOnly && pages.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeletePage(p.id);
                  }}
                  title="Delete page"
                  aria-label={`Delete page ${p.name}`}
                  className="ml-1 w-4 h-4 flex items-center justify-center rounded opacity-0 group-hover:opacity-100 focus:opacity-100 text-[var(--ui-text-3)] hover:text-[var(--ui-danger)] hover:bg-[var(--ui-danger-soft)] transition-all"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}

        {!readOnly && (
          <button
            type="button"
            onClick={onCreatePage}
            title="Add page"
            aria-label="Add Page"
            className="ui-icon-btn ui-icon-btn-sm flex-shrink-0"
          >
            <Plus />
          </button>
        )}
      </div>

      {/* RIGHT: Telemetry, view toggles, zoom */}
      <div className="flex items-center h-full gap-1.5 flex-shrink-0 text-[11.5px] text-[var(--ui-text-3)]">
        {/* Cursor + selection readout */}
        <div className="hidden md:flex items-center gap-3 h-[26px] px-2.5 rounded-md bg-[var(--ui-surface-2)] border border-[var(--ui-border-subtle)] font-mono tabular-nums">
          <span>
            X <span className="text-[var(--ui-text)]">{cursorX}</span>
          </span>
          <span>
            Y <span className="text-[var(--ui-text)]">{cursorY}</span>
          </span>
          <span className="hidden lg:inline-block w-px h-3 bg-[var(--ui-border)]" />
          <span className="hidden lg:inline" title="Selected element dimensions">
            <span className="text-[var(--ui-text)]">
              {selW !== null && selH !== null ? `${selW} × ${selH}` : '— × —'}
            </span>
          </span>
        </div>

        <Tooltip label={showGrid ? 'Hide grid' : 'Show grid'} side="top">
          <button
            type="button"
            onClick={onToggleGrid}
            aria-label={showGrid ? 'Grid: ON' : 'Grid: OFF'}
            aria-pressed={showGrid}
            className={`ui-icon-btn ui-icon-btn-sm ${showGrid ? 'is-active' : ''}`}
          >
            <Grid />
          </button>
        </Tooltip>

        <Tooltip label={theme === 'dark' ? 'Light mode' : 'Dark mode'} side="top">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="ui-icon-btn ui-icon-btn-sm"
          >
            {theme === 'dark' ? <Sun /> : <Moon />}
          </button>
        </Tooltip>

        <span className="ui-divider-v !h-4 mx-0.5" />

        {/* Zoom */}
        <div className="ui-segmented !p-[2px]">
          <button type="button" onClick={onZoomOut} title="Zoom out" aria-label="Zoom Out" className="ui-segment !h-[22px] !min-w-[22px] !px-1">
            <ZoomOut className="!w-3.5 !h-3.5" />
          </button>
          <button
            type="button"
            onClick={onResetZoom}
            title="Reset to 100%"
            className="ui-segment !h-[22px] !px-1.5 min-w-[46px] font-mono tabular-nums !text-[11.5px] !text-[var(--ui-text)]"
          >
            {Math.round(camera.zoom * 100)}%
          </button>
          <button type="button" onClick={onZoomIn} title="Zoom in" aria-label="Zoom In" className="ui-segment !h-[22px] !min-w-[22px] !px-1">
            <ZoomIn className="!w-3.5 !h-3.5" />
          </button>
        </div>
        <Tooltip label="Zoom to fit" shortcut="⇧1" side="top">
          <button type="button" onClick={onZoomToFit} aria-label="Zoom to Fit" className="ui-icon-btn ui-icon-btn-sm">
            <Maximize2 />
          </button>
        </Tooltip>
      </div>
    </footer>
  );
};
