import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  X,
  Bold,
  Italic,
  Heading,
  List,
  Code,
  Link as LinkIcon,
  Eye,
  Edit3,
  Columns,
  ExternalLink,
} from 'lucide-react';
import { YjsStore } from '../store/yjsStore';
import { CanvasNode } from '../types/canvas';
import { sanitizeMarkdownSpec } from '../engine/sanitize';
import { STUDIO_HEADER_H, STUDIO_FOOTER_H } from '../ui/layout';

interface DocSplitPaneProps {
  isOpen: boolean;
  onClose: () => void;
  store: YjsStore;
  activePageId: string;
  selectedNodes: string[];
  nodes: Record<string, CanvasNode>;
  theme: 'light' | 'dark';
  onNavigateToNode: (nodeId: string) => void;
}

export const DocSplitPane: React.FC<DocSplitPaneProps> = ({
  isOpen,
  onClose,
  store,
  activePageId,
  selectedNodes,
  nodes,
  theme,
  onNavigateToNode,
}) => {
  const [width, setWidth] = useState<number>(380);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [mode, setMode] = useState<'edit' | 'preview' | 'split'>('split');
  const [content, setContent] = useState<string>('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Sync content with Y.Text
  useEffect(() => {
    if (!store || !activePageId) return;

    const docText = store.getPageDocText(activePageId);
    setContent(docText.toString());

    const observer = () => {
      setContent(docText.toString());
    };

    docText.observe(observer);
    return () => {
      docText.unobserve(observer);
    };
  }, [store, activePageId]);

  // Handle local typing
  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newText = e.target.value;
    setContent(newText);
    store.setDocString(activePageId, newText);
  };

  // Dragging width resize
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const newWidth = window.innerWidth - e.clientX;
      if (newWidth >= 280 && newWidth <= 720) {
        setWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      if (isDragging) setIsDragging(false);
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  // Formatting helpers
  const insertFormatting = (prefix: string, suffix: string = '') => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = content.substring(start, end);
    const replacement = `${prefix}${selected || 'text'}${suffix}`;

    const newContent =
      content.substring(0, start) + replacement + content.substring(end);
    setContent(newContent);
    store.setDocString(activePageId, newContent);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + prefix.length,
        start + prefix.length + (selected ? selected.length : 4)
      );
    }, 0);
  };

  // Link selected node
  const handleLinkSelectedNode = () => {
    if (selectedNodes.length === 0) {
      alert('Please select a node or frame on the canvas first to link it.');
      return;
    }
    const nodeId = selectedNodes[0];
    const node = nodes[nodeId];
    const label = node
      ? node._ext?.frameTitle || node.text?.replace(/\n/g, ' ').slice(0, 24) || `Node ${nodeId.slice(0, 6)}`
      : `Node ${nodeId.slice(0, 6)}`;

    insertFormatting(`[[${label}|${nodeId}]]`, '');
  };

  if (!isOpen) return null;

  // Render markdown with clickable anchor chips
  const renderInteractiveMarkdown = (text: string) => {
    const cleanText = sanitizeMarkdownSpec(text);
    if (!cleanText.trim()) {
      return (
        <div className="ui-empty">
          <div className="ui-empty-icon">
            <FileText className="w-5 h-5" />
          </div>
          <div className="ui-empty-title">Document is empty</div>
          <div className="text-[12px] max-w-[260px]">
            Type in the editor or use "Link node" to anchor canvas elements.
          </div>
        </div>
      );
    }

    const lines = text.split('\n');

    return (
      <div className="space-y-2 text-[13px] leading-relaxed text-[var(--ui-text-2)]">
        {lines.map((line, idx) => {
          // Check for headers
          if (line.startsWith('# ')) {
            return (
              <h1 key={idx} className="text-[17px] font-semibold tracking-tight text-[var(--ui-text)] border-b border-[var(--ui-border)] pb-1.5 mt-3">
                {parseLineAnchors(line.slice(2))}
              </h1>
            );
          }
          if (line.startsWith('## ')) {
            return (
              <h2 key={idx} className="text-[15px] font-semibold tracking-tight text-[var(--ui-text)] mt-3">
                {parseLineAnchors(line.slice(3))}
              </h2>
            );
          }
          if (line.startsWith('### ')) {
            return (
              <h3 key={idx} className="text-[13.5px] font-semibold text-[var(--ui-text)] mt-2">
                {parseLineAnchors(line.slice(4))}
              </h3>
            );
          }
          if (line.startsWith('- ')) {
            return (
              <div key={idx} className="flex items-start gap-2 pl-2">
                <span className="mt-[9px] w-1 h-1 rounded-full bg-[var(--ui-text-3)] shrink-0" />
                <span>{parseLineAnchors(line.slice(2))}</span>
              </div>
            );
          }
          if (line.trim() === '---') {
            return <hr key={idx} className="border-[var(--ui-border)] my-3" />;
          }

          return (
            <p key={idx} className="text-[var(--ui-text-2)] min-h-[1.25rem]">
              {parseLineAnchors(line)}
            </p>
          );
        })}
      </div>
    );
  };

  const parseLineAnchors = (lineStr: string) => {
    // Regex for:
    // 1. [[Label|nodeId]] or [[nodeId]]
    // 2. @node:nodeId
    const anchorRegex = /\[\[(.*?)(?:\|(.*?))?\]\]|@node:([a-zA-Z0-9_-]+)/g;
    const elements: React.ReactNode[] = [];
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = anchorRegex.exec(lineStr)) !== null) {
      if (match.index > lastIndex) {
        elements.push(lineStr.slice(lastIndex, match.index));
      }

      let label = '';
      let targetId = '';

      if (match[3]) {
        // @node:targetId
        targetId = match[3];
        const targetNode = nodes[targetId];
        label = targetNode
          ? targetNode._ext?.frameTitle || targetNode.text?.replace(/\n/g, ' ').slice(0, 20) || `Node ${targetId.slice(0, 6)}`
          : `Node ${targetId.slice(0, 6)}`;
      } else {
        // [[Label|targetId]] or [[targetId]]
        if (match[2]) {
          label = match[1];
          targetId = match[2];
        } else {
          targetId = match[1];
          const targetNode = nodes[targetId];
          label = targetNode
            ? targetNode._ext?.frameTitle || targetNode.text?.replace(/\n/g, ' ').slice(0, 20) || `Node ${targetId.slice(0, 6)}`
            : `Node ${targetId.slice(0, 6)}`;
        }
      }

      elements.push(
        <button
          key={`anchor-${match.index}`}
          onClick={() => onNavigateToNode(targetId)}
          className="group inline-flex items-center gap-1 h-[22px] px-2 mx-0.5 align-middle text-[12px] font-medium rounded-md bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border border-[var(--ui-accent-border)] hover:bg-[var(--ui-accent-soft-strong)] transition-colors"
          title={`Click to navigate to canvas node: ${targetId}`}
        >
          <LinkIcon className="w-3 h-3 opacity-70" />
          <span>{label}</span>
          <ExternalLink className="w-3 h-3 opacity-50 group-hover:opacity-100 transition-opacity" />
        </button>
      );

      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < lineStr.length) {
      elements.push(lineStr.slice(lastIndex));
    }

    return elements.length > 0 ? elements : lineStr;
  };

  const segClass = (active: boolean) => `ui-segment${active ? ' is-active is-accent' : ''}`;
  const toolBtn = 'ui-icon-btn ui-icon-btn-sm';
  const paneLabel =
    'ui-section-label px-4 h-8 flex items-center shrink-0 border-b border-[var(--ui-border-subtle)] bg-[var(--ui-surface-2)]';

  return (
    <div
      style={{ width: `${width}px`, top: STUDIO_HEADER_H, bottom: STUDIO_FOOTER_H }}
      className="ui-drawer ui-drawer-right fixed right-0 z-30 max-w-[100vw] border-l select-text"
    >
      {/* Draggable left handle */}
      <div
        onMouseDown={handleMouseDown}
        className="group absolute top-0 bottom-0 -left-1.5 w-3 cursor-ew-resize z-40 flex justify-center"
        title="Drag to resize document pane"
      >
        <span
          className={`w-[2px] h-full transition-colors ${
            isDragging ? 'bg-[var(--ui-accent)]' : 'bg-transparent group-hover:bg-[var(--ui-accent)]'
          }`}
        />
      </div>

      {/* Pane Header */}
      <div className="ui-drawer-header">
        <div className="ui-drawer-title min-w-0">
          <FileText className="w-4 h-4 text-[var(--ui-accent-text)] shrink-0" />
          <span className="truncate">Document</span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* View Mode Toggle */}
          <div className="ui-segmented">
            <button onClick={() => setMode('edit')} className={segClass(mode === 'edit')} title="Edit mode">
              <Edit3 />
            </button>
            <button
              onClick={() => setMode('split')}
              className={segClass(mode === 'split')}
              title="Split mode (edit & preview)"
            >
              <Columns />
            </button>
            <button onClick={() => setMode('preview')} className={segClass(mode === 'preview')} title="Preview mode">
              <Eye />
            </button>
          </div>

          <button onClick={onClose} className="ui-icon-btn" title="Close document pane" aria-label="Close">
            <X />
          </button>
        </div>
      </div>

      {/* Markdown Toolbar */}
      {mode !== 'preview' && (
        <div className="h-10 px-3 flex items-center justify-between gap-2 border-b border-[var(--ui-border)] shrink-0">
          <div className="flex items-center gap-0.5">
            <button onClick={() => insertFormatting('**', '**')} className={toolBtn} title="Bold (**text**)">
              <Bold />
            </button>
            <button onClick={() => insertFormatting('*', '*')} className={toolBtn} title="Italic (*text*)">
              <Italic />
            </button>
            <button onClick={() => insertFormatting('## ')} className={toolBtn} title="Heading (## )">
              <Heading />
            </button>
            <button onClick={() => insertFormatting('- ')} className={toolBtn} title="Bullet list (- )">
              <List />
            </button>
            <button onClick={() => insertFormatting('`', '`')} className={toolBtn} title="Inline code (`code`)">
              <Code />
            </button>
          </div>

          {/* Link Selected Node Button */}
          <button
            onClick={handleLinkSelectedNode}
            disabled={selectedNodes.length === 0}
            className={`ui-btn ui-btn-sm ${selectedNodes.length > 0 ? 'ui-btn-soft' : 'ui-btn-ghost'}`}
            title={
              selectedNodes.length > 0
                ? 'Insert clickable link to selected canvas element'
                : 'Select a canvas node or frame first to link it'
            }
          >
            <LinkIcon />
            <span>Link node</span>
          </button>
        </div>
      )}

      {/* Editor & Preview Area */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        {mode === 'edit' && (
          <textarea
            ref={textareaRef}
            value={content}
            onChange={handleContentChange}
            placeholder="# System Architecture & Notes&#10;&#10;Document specifications here. Use [[node-title|node-id]] or @node:node-id to anchor canvas elements."
            className="flex-1 px-4 py-3 font-mono text-[12.5px] leading-relaxed resize-none outline-none bg-transparent overflow-y-auto text-[var(--ui-text)] placeholder:text-[var(--ui-text-3)]"
          />
        )}

        {mode === 'preview' && (
          <div className="flex-1 px-5 py-4 overflow-y-auto font-sans">
            {renderInteractiveMarkdown(content)}
          </div>
        )}

        {mode === 'split' && (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="h-1/2 flex flex-col min-h-0">
              <div className={paneLabel}>Markdown</div>
              <textarea
                ref={textareaRef}
                value={content}
                onChange={handleContentChange}
                placeholder="# Architecture Spec&#10;Type here..."
                className="flex-1 px-4 py-3 font-mono text-[12.5px] leading-relaxed resize-none outline-none bg-transparent overflow-y-auto text-[var(--ui-text)] placeholder:text-[var(--ui-text-3)]"
              />
            </div>
            <div className="h-1/2 flex flex-col min-h-0 overflow-hidden border-t border-[var(--ui-border)]">
              <div className={paneLabel}>Preview</div>
              <div className="flex-1 px-5 py-4 overflow-y-auto font-sans">
                {renderInteractiveMarkdown(content)}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Footer hint */}
      <div className="h-9 px-4 flex items-center justify-between gap-3 text-[11.5px] text-[var(--ui-text-3)] border-t border-[var(--ui-border)] bg-[var(--ui-surface-2)] shrink-0">
        <span className="truncate">
          Anchor with <code className="font-mono text-[var(--ui-text-2)]">@node:id</code> or{' '}
          <code className="font-mono text-[var(--ui-text-2)]">[[Title|id]]</code>
        </span>
        <span className="flex items-center gap-1.5 shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--ui-accent)]" />
          Live synced
        </span>
      </div>
    </div>
  );
};
