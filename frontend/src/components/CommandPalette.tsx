import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  MousePointer2,
  Square,
  Diamond,
  Circle,
  Frame,
  ArrowUpRight,
  PenTool,
  Type,
  Flame,
  Eraser,
  Play,
  Grid,
  Sun,
  Moon,
  Maximize2,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignVerticalJustifyCenter,
  AlignHorizontalJustifyCenter,
  Layers,
  Copy,
  Download,
  FileCode,
  Image,
  FileText,
  Plus,
} from 'lucide-react';
import { ToolType, RenderMode } from '../types/canvas';

export interface CommandItem {
  id: string;
  title: string;
  category: 'Tools' | 'Styles' | 'View & Stage' | 'Arrange & Selection' | 'Export & Document';
  shortcut?: string;
  icon: React.ReactNode;
  perform: () => void;
  disabled?: boolean;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  theme: 'light' | 'dark';
  onSelectTool: (tool: ToolType) => void;
  onSelectRenderMode: (mode: RenderMode) => void;
  onToggleGrid: () => void;
  onToggleTheme: () => void;
  onZoomToFit: () => void;
  onStartPresentation: () => void;
  onAlign: (alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  onDistribute: (axis: 'horizontal' | 'vertical') => void;
  onBringToFront: () => void;
  onSendToBack: () => void;
  onDuplicate: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onDelete: () => void;
  onCreatePage: () => void;
  onExportCanvas: () => void;
  onExportPNG: () => void;
  onExportSVG: () => void;
  onExportPDF: () => void;
  hasSelection: boolean;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  theme,
  onSelectTool,
  onSelectRenderMode,
  onToggleGrid,
  onToggleTheme,
  onZoomToFit,
  onStartPresentation,
  onAlign,
  onDistribute,
  onBringToFront,
  onSendToBack,
  onDuplicate,
  onCopy,
  onPaste,
  onDelete,
  onCreatePage,
  onExportCanvas,
  onExportPNG,
  onExportSVG,
  onExportPDF,
  hasSelection,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const commands: CommandItem[] = useMemo(
    () => [
      // Tools
      {
        id: 'tool-select',
        title: 'Select Tool',
        category: 'Tools',
        shortcut: 'V',
        icon: <MousePointer2 className="w-3.5 h-3.5" />,
        perform: () => onSelectTool('select'),
      },
      {
        id: 'tool-rect',
        title: 'Rectangle Tool',
        category: 'Tools',
        shortcut: 'R',
        icon: <Square className="w-3.5 h-3.5" />,
        perform: () => onSelectTool('rectangle'),
      },
      {
        id: 'tool-diamond',
        title: 'Diamond Tool',
        category: 'Tools',
        shortcut: 'D',
        icon: <Diamond className="w-3.5 h-3.5" />,
        perform: () => onSelectTool('diamond'),
      },
      {
        id: 'tool-ellipse',
        title: 'Ellipse Tool',
        category: 'Tools',
        shortcut: 'O',
        icon: <Circle className="w-3.5 h-3.5" />,
        perform: () => onSelectTool('ellipse'),
      },
      {
        id: 'tool-frame',
        title: 'Frame / Slide Tool',
        category: 'Tools',
        shortcut: 'F',
        icon: <Frame className="w-3.5 h-3.5" />,
        perform: () => onSelectTool('frame'),
      },
      {
        id: 'tool-arrow',
        title: 'Connector Arrow Tool',
        category: 'Tools',
        shortcut: 'A',
        icon: <ArrowUpRight className="w-3.5 h-3.5" />,
        perform: () => onSelectTool('arrow'),
      },
      {
        id: 'tool-pen',
        title: 'Ink Pen Tool',
        category: 'Tools',
        shortcut: 'P',
        icon: <PenTool className="w-3.5 h-3.5" />,
        perform: () => onSelectTool('pen'),
      },
      {
        id: 'tool-text',
        title: 'Text Card Tool',
        category: 'Tools',
        shortcut: 'T',
        icon: <Type className="w-3.5 h-3.5" />,
        perform: () => onSelectTool('text'),
      },
      {
        id: 'tool-laser',
        title: 'Laser Pointer Tool',
        category: 'Tools',
        shortcut: 'K',
        icon: <Flame className="w-3.5 h-3.5 text-red-500" />,
        perform: () => onSelectTool('laser'),
      },
      {
        id: 'tool-eraser',
        title: 'Eraser Tool',
        category: 'Tools',
        shortcut: 'E',
        icon: <Eraser className="w-3.5 h-3.5" />,
        perform: () => onSelectTool('eraser'),
      },

      // Styles
      {
        id: 'style-precision',
        title: 'Precision Style (Clean Vector)',
        category: 'Styles',
        icon: <Square className="w-3.5 h-3.5" />,
        perform: () => onSelectRenderMode('precision'),
      },
      {
        id: 'style-blueprint',
        title: 'Blueprint Style (Drafting Hairlines)',
        category: 'Styles',
        icon: <Square className="w-3.5 h-3.5 text-blue-400" />,
        perform: () => onSelectRenderMode('blueprint'),
      },
      {
        id: 'style-ink',
        title: 'Ink Style (Organic Modulation)',
        category: 'Styles',
        icon: <PenTool className="w-3.5 h-3.5" />,
        perform: () => onSelectRenderMode('ink'),
      },

      // View & Stage
      {
        id: 'view-present',
        title: 'Start Slide Presentation Mode',
        category: 'View & Stage',
        shortcut: '⌘Enter',
        icon: <Play className="w-3.5 h-3.5 text-emerald-500" />,
        perform: onStartPresentation,
      },
      {
        id: 'view-zoom-fit',
        title: 'Zoom to Fit Diagram',
        category: 'View & Stage',
        shortcut: '⇧1',
        icon: <Maximize2 className="w-3.5 h-3.5" />,
        perform: onZoomToFit,
      },
      {
        id: 'view-toggle-grid',
        title: 'Toggle Dot Grid',
        category: 'View & Stage',
        shortcut: 'G',
        icon: <Grid className="w-3.5 h-3.5" />,
        perform: onToggleGrid,
      },
      {
        id: 'view-toggle-theme',
        title: `Switch to ${theme === 'dark' ? 'Studio Paper (Light)' : 'Carbon Studio (Dark)'}`,
        category: 'View & Stage',
        icon: theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />,
        perform: onToggleTheme,
      },

      // Arrange & Selection
      {
        id: 'align-left',
        title: 'Align Left',
        category: 'Arrange & Selection',
        icon: <AlignLeft className="w-3.5 h-3.5" />,
        disabled: !hasSelection,
        perform: () => onAlign('left'),
      },
      {
        id: 'align-center',
        title: 'Align Center (Horizontal)',
        category: 'Arrange & Selection',
        icon: <AlignCenter className="w-3.5 h-3.5" />,
        disabled: !hasSelection,
        perform: () => onAlign('center'),
      },
      {
        id: 'align-right',
        title: 'Align Right',
        category: 'Arrange & Selection',
        icon: <AlignRight className="w-3.5 h-3.5" />,
        disabled: !hasSelection,
        perform: () => onAlign('right'),
      },
      {
        id: 'align-top',
        title: 'Align Top',
        category: 'Arrange & Selection',
        icon: <AlignHorizontalJustifyCenter className="w-3.5 h-3.5" />,
        disabled: !hasSelection,
        perform: () => onAlign('top'),
      },
      {
        id: 'align-middle',
        title: 'Align Middle (Vertical)',
        category: 'Arrange & Selection',
        icon: <AlignVerticalJustifyCenter className="w-3.5 h-3.5" />,
        disabled: !hasSelection,
        perform: () => onAlign('middle'),
      },
      {
        id: 'align-bottom',
        title: 'Align Bottom',
        category: 'Arrange & Selection',
        icon: <AlignHorizontalJustifyCenter className="w-3.5 h-3.5" />,
        disabled: !hasSelection,
        perform: () => onAlign('bottom'),
      },
      {
        id: 'distribute-h',
        title: 'Distribute Horizontally',
        category: 'Arrange & Selection',
        icon: <AlignCenter className="w-3.5 h-3.5" />,
        disabled: !hasSelection,
        perform: () => onDistribute('horizontal'),
      },
      {
        id: 'distribute-v',
        title: 'Distribute Vertically',
        category: 'Arrange & Selection',
        icon: <AlignVerticalJustifyCenter className="w-3.5 h-3.5" />,
        disabled: !hasSelection,
        perform: () => onDistribute('vertical'),
      },
      {
        id: 'layer-front',
        title: 'Bring to Front',
        category: 'Arrange & Selection',
        shortcut: ']',
        icon: <Layers className="w-3.5 h-3.5" />,
        disabled: !hasSelection,
        perform: onBringToFront,
      },
      {
        id: 'layer-back',
        title: 'Send to Back',
        category: 'Arrange & Selection',
        shortcut: '[',
        icon: <Layers className="w-3.5 h-3.5" />,
        disabled: !hasSelection,
        perform: onSendToBack,
      },
      {
        id: 'edit-copy',
        title: 'Copy Selection',
        category: 'Arrange & Selection',
        shortcut: '⌘C',
        icon: <Copy className="w-3.5 h-3.5" />,
        disabled: !hasSelection,
        perform: onCopy,
      },
      {
        id: 'edit-paste',
        title: 'Paste from Clipboard',
        category: 'Arrange & Selection',
        shortcut: '⌘V',
        icon: <Copy className="w-3.5 h-3.5" />,
        perform: onPaste,
      },
      {
        id: 'edit-duplicate',
        title: 'Duplicate Selection',
        category: 'Arrange & Selection',
        shortcut: '⌘D',
        icon: <Copy className="w-3.5 h-3.5" />,
        disabled: !hasSelection,
        perform: onDuplicate,
      },
      {
        id: 'edit-delete',
        title: 'Delete Selection',
        category: 'Arrange & Selection',
        shortcut: '⌫',
        icon: <Eraser className="w-3.5 h-3.5 text-red-500" />,
        disabled: !hasSelection,
        perform: onDelete,
      },

      // Export & Document
      {
        id: 'doc-new-page',
        title: 'Create New Canvas Page',
        category: 'Export & Document',
        icon: <Plus className="w-3.5 h-3.5" />,
        perform: onCreatePage,
      },
      {
        id: 'export-pdf',
        title: 'Export Frames as PDF Presentation',
        category: 'Export & Document',
        icon: <FileText className="w-3.5 h-3.5 text-emerald-500" />,
        perform: onExportPDF,
      },
      {
        id: 'export-canvas',
        title: 'Export JSON Canvas 1.0 (.canvas)',
        category: 'Export & Document',
        icon: <FileCode className="w-3.5 h-3.5" />,
        perform: onExportCanvas,
      },
      {
        id: 'export-png',
        title: 'Export High-Res PNG Image',
        category: 'Export & Document',
        icon: <Image className="w-3.5 h-3.5" />,
        perform: onExportPNG,
      },
      {
        id: 'export-svg',
        title: 'Export Clean Vector SVG',
        category: 'Export & Document',
        icon: <Download className="w-3.5 h-3.5" />,
        perform: onExportSVG,
      },
    ],
    [
      onSelectTool,
      onSelectRenderMode,
      onToggleGrid,
      onToggleTheme,
      onZoomToFit,
      onStartPresentation,
      onAlign,
      onDistribute,
      onBringToFront,
      onSendToBack,
      onDuplicate,
      onCopy,
      onPaste,
      onDelete,
      onCreatePage,
      onExportCanvas,
      onExportPNG,
      onExportSVG,
      onExportPDF,
      theme,
      hasSelection,
    ]
  );

  const filteredCommands = useMemo(() => {
    if (!query.trim()) return commands;
    const lower = query.toLowerCase();
    return commands.filter(
      (cmd) =>
        cmd.title.toLowerCase().includes(lower) ||
        cmd.category.toLowerCase().includes(lower) ||
        (cmd.shortcut && cmd.shortcut.toLowerCase().includes(lower))
    );
  }, [commands, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Keyboard navigation inside palette
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredCommands.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredCommands.length) % Math.max(1, filteredCommands.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const selected = filteredCommands[selectedIndex];
      if (selected && !selected.disabled) {
        selected.perform();
        onClose();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh] bg-[var(--ui-overlay)] backdrop-blur-[2px] select-none animate-in fade-in duration-100"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[640px] flex flex-col max-h-[76vh] overflow-hidden rounded-2xl border border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text)] shadow-[var(--ui-shadow-xl)] animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        {/* Search Input Bar */}
        <div className="shrink-0 flex items-center gap-3 px-4 h-14 border-b border-[var(--ui-border-subtle)]">
          <Search className="w-[18px] h-[18px] shrink-0 text-[var(--ui-text-3)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search commands, tools, or actions..."
            className="flex-1 min-w-0 bg-transparent border-0 outline-none text-[15px] text-[var(--ui-text)] placeholder:text-[var(--ui-text-3)]"
          />
          <kbd className="ui-kbd shrink-0">Esc</kbd>
        </div>

        {/* Commands List */}
        <div className="flex-1 min-h-0 max-h-[400px] overflow-y-auto p-2">
          {filteredCommands.length === 0 ? (
            <div className="ui-empty">
              <div className="ui-empty-icon">
                <Search className="w-5 h-5" />
              </div>
              <div className="ui-empty-title">No results</div>
              <p>No matching commands found.</p>
            </div>
          ) : (
            filteredCommands.map((cmd, idx) => {
              const isSelected = idx === selectedIndex;
              const showGroup = idx === 0 || filteredCommands[idx - 1].category !== cmd.category;
              return (
                <React.Fragment key={cmd.id}>
                  {showGroup && (
                    <div className={`ui-section-label px-2.5 pb-1.5 ${idx === 0 ? 'pt-1.5' : 'pt-3.5'}`}>
                      {cmd.category}
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={cmd.disabled}
                    onClick={() => {
                      cmd.perform();
                      onClose();
                    }}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`relative w-full flex items-center justify-between gap-3 h-9 px-2.5 rounded-lg text-left text-[13px] transition-colors ${
                      isSelected
                        ? 'bg-[var(--ui-hover)] text-[var(--ui-text)]'
                        : 'text-[var(--ui-text-2)]'
                    } ${cmd.disabled ? 'opacity-40 pointer-events-none' : ''}`}
                  >
                    {isSelected && (
                      <span className="absolute left-0 top-2 bottom-2 w-[2px] rounded-full bg-[var(--ui-accent)]" />
                    )}
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`flex items-center justify-center w-6 h-6 shrink-0 rounded-md border border-[var(--ui-border-subtle)] bg-[var(--ui-surface-2)] ${
                          isSelected ? 'text-[var(--ui-text)]' : 'text-[var(--ui-text-3)]'
                        }`}
                      >
                        {cmd.icon}
                      </span>
                      <span className={`truncate ${isSelected ? 'font-medium' : ''}`}>{cmd.title}</span>
                    </div>

                    {cmd.shortcut && <kbd className="ui-kbd shrink-0">{cmd.shortcut}</kbd>}
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        {/* Footer Hint */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 h-10 border-t border-[var(--ui-border-subtle)] bg-[var(--ui-surface-2)] text-[12px] text-[var(--ui-text-3)]">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <kbd className="ui-kbd">↑</kbd>
              <kbd className="ui-kbd">↓</kbd>
              <span>Navigate</span>
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="ui-kbd">↵</kbd>
              <span>Select</span>
            </span>
            <span className="hidden sm:flex items-center gap-1.5">
              <kbd className="ui-kbd">Esc</kbd>
              <span>Close</span>
            </span>
          </div>
          <span className="hidden sm:inline font-medium text-[var(--ui-text-3)]">GFG Draw</span>
        </div>
      </div>
    </div>
  );
};
