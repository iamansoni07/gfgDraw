import React from 'react';
import {
  MousePointer2,
  Square,
  Diamond,
  Circle,
  Frame,
  ArrowUpRight,
  Minus,
  PenTool,
  Type,
  Flame,
  Eraser,
  Undo2,
  Redo2,
  Lock,
  Boxes,
  Grid3x3,
  Image as ImageIcon,
  WandSparkles,
} from 'lucide-react';
import { ToolType } from '../types/canvas';
import { Tooltip } from '../ui/Tooltip';
import { STUDIO_CANVAS_TOP, STUDIO_TOOLBAR_GAP, STUDIO_TOOLBAR_H } from '../ui/layout';

interface ToolbarProps {
  activeTool: ToolType;
  onSelectTool: (tool: ToolType) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  readOnly?: boolean;
  theme: 'light' | 'dark';
  onToggleKits?: () => void;
  isKitsOpen?: boolean;
  onInsertImage?: () => void;
  onOpenFromText?: () => void;
}

export const Toolbar: React.FC<ToolbarProps> = ({
  activeTool,
  onSelectTool,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  readOnly = false,
  onToggleKits,
  isKitsOpen,
  onInsertImage,
  onOpenFromText,
}) => {
  const islandStyle: React.CSSProperties = {
    top: STUDIO_CANVAS_TOP + STUDIO_TOOLBAR_GAP,
    height: STUDIO_TOOLBAR_H,
  };

  if (readOnly) {
    return (
      <div
        aria-label="Read-only tool strip"
        className="ui-floating fixed left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 rounded-[14px] select-none"
        style={islandStyle}
      >
        <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-[var(--ui-warning-soft)] text-[var(--ui-warning)]">
          <Lock className="w-3.5 h-3.5" />
        </span>
        <span className="text-[12px] font-medium text-[var(--ui-text-2)] whitespace-nowrap">
          View only — editing is locked
        </span>
      </div>
    );
  }

  const toolGroups: {
    id: ToolType;
    label: string;
    icon: React.ReactNode;
    shortcut: string;
  }[][] = [
    [
      { id: 'select', label: 'Select', icon: <MousePointer2 className="w-4 h-4" />, shortcut: 'V' },
    ],
    [
      { id: 'rectangle', label: 'Rectangle', icon: <Square className="w-4 h-4" />, shortcut: 'R' },
      { id: 'diamond', label: 'Diamond', icon: <Diamond className="w-4 h-4" />, shortcut: 'D' },
      { id: 'ellipse', label: 'Ellipse', icon: <Circle className="w-4 h-4" />, shortcut: 'O' },
      { id: 'frame', label: 'Frame / Slide', icon: <Frame className="w-4 h-4" />, shortcut: 'S' },
    ],
    [
      { id: 'arrow', label: 'Connector', icon: <ArrowUpRight className="w-4 h-4" />, shortcut: 'A' },
      { id: 'line', label: 'Line', icon: <Minus className="w-4 h-4" />, shortcut: 'L' },
    ],
    [
      { id: 'table', label: 'Array / table', icon: <Grid3x3 className="w-4 h-4" />, shortcut: 'G' },
    ],
    [
      { id: 'pen', label: 'Ink Pen', icon: <PenTool className="w-4 h-4" />, shortcut: 'P' },
      { id: 'text', label: 'Text Card', icon: <Type className="w-4 h-4" />, shortcut: 'T' },
      { id: 'laser', label: 'Laser Pointer', icon: <Flame className="w-4 h-4 text-rose-500" />, shortcut: 'K' },
      { id: 'eraser', label: 'Eraser', icon: <Eraser className="w-4 h-4" />, shortcut: 'E' },
    ],
  ];

  const sep = <div className="w-px h-6 bg-[var(--ui-border)] mx-1 flex-shrink-0" aria-hidden="true" />;

  return (
    <div
      role="toolbar"
      aria-label="Tool strip"
      className="ui-floating fixed left-1/2 -translate-x-1/2 z-30 flex items-center gap-0.5 px-1.5 rounded-[14px] select-none max-w-[calc(100vw-48px)] max-md:overflow-x-auto max-md:[scrollbar-width:none]"
      style={islandStyle}
    >
      {/* Tools */}
      {toolGroups.map((group, gIdx) => (
        <React.Fragment key={gIdx}>
          {gIdx > 0 && sep}
          {group.map((tool) => {
            const isActive = activeTool === tool.id;
            return (
              <Tooltip key={tool.id} label={tool.label} shortcut={tool.shortcut} side="bottom" className="flex-shrink-0">
                <button
                  type="button"
                  onClick={() => onSelectTool(tool.id)}
                  aria-label={tool.label}
                  aria-pressed={isActive}
                  className={`relative w-9 h-9 flex items-center justify-center rounded-[9px] transition-all duration-150 ${
                    isActive
                      ? 'bg-[var(--ui-accent)] text-white shadow-[0_1px_2px_rgba(15,17,21,0.2),inset_0_1px_0_rgba(255,255,255,0.15)]'
                      : 'text-[var(--ui-text-2)] hover:text-[var(--ui-text)] hover:bg-[var(--ui-hover)]'
                  }`}
                >
                  {tool.icon}
                </button>
              </Tooltip>
            );
          })}
        </React.Fragment>
      ))}

      {/* One-shot actions: insert an image, draw a structure from text */}
      {(onInsertImage || onOpenFromText) && sep}
      {[
        onInsertImage && { label: 'Image', shortcut: 'I', icon: <ImageIcon className="w-4 h-4" />, onClick: onInsertImage },
        onOpenFromText && { label: 'Draw from text', shortcut: 'X', icon: <WandSparkles className="w-4 h-4" />, onClick: onOpenFromText },
      ]
        .filter(Boolean)
        .map((action) => {
          const a = action as { label: string; shortcut: string; icon: React.ReactNode; onClick: () => void };
          return (
            <Tooltip key={a.label} label={a.label} shortcut={a.shortcut} side="bottom" className="flex-shrink-0">
              <button
                type="button"
                onClick={a.onClick}
                aria-label={a.label}
                className="w-9 h-9 flex items-center justify-center rounded-[9px] transition-colors text-[var(--ui-text-2)] hover:text-[var(--ui-text)] hover:bg-[var(--ui-hover)]"
              >
                {a.icon}
              </button>
            </Tooltip>
          );
        })}

      {/* Smart Kits Toggle */}
      {onToggleKits && (
        <>
          {sep}
          <Tooltip label="Smart kits (DSA & system design)" side="bottom" className="flex-shrink-0">
            <button
              type="button"
              onClick={onToggleKits}
              aria-label="Domain Smart Kits"
              aria-pressed={!!isKitsOpen}
              className={`w-9 h-9 flex items-center justify-center rounded-[9px] transition-colors ${
                isKitsOpen
                  ? 'bg-[var(--ui-accent-soft-strong)] text-[var(--ui-accent-text)]'
                  : 'text-[var(--ui-text-2)] hover:text-[var(--ui-text)] hover:bg-[var(--ui-hover)]'
              }`}
            >
              <Boxes className="w-4 h-4" />
            </button>
          </Tooltip>
        </>
      )}

      {/* Undo / Redo */}
      {sep}
      <Tooltip label="Undo" shortcut="⌘Z" side="bottom" className="flex-shrink-0">
        <button type="button" onClick={onUndo} disabled={!canUndo} aria-label="Undo" className="ui-icon-btn">
          <Undo2 />
        </button>
      </Tooltip>
      <Tooltip label="Redo" shortcut="⌘Y" side="bottom" className="flex-shrink-0">
        <button type="button" onClick={onRedo} disabled={!canRedo} aria-label="Redo" className="ui-icon-btn">
          <Redo2 />
        </button>
      </Tooltip>
    </div>
  );
};
