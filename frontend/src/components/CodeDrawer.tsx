import React, { useState } from 'react';
import {
  Code,
  X,
  Play,
  RefreshCw,
  Copy,
  Check,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import {
  parseMermaidFlowchart,
  layoutDiagramToCanvas,
  serializeCanvasToMermaid,
} from '../engine/diagramCodeSync';
import { CanvasNode, CanvasEdge } from '../types/canvas';
import { YjsStore } from '../store/yjsStore';
import { STUDIO_HEADER_H, STUDIO_FOOTER_H, STUDIO_RAIL_W } from '../ui/layout';

interface CodeDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  store: YjsStore;
  activePageId: string;
  nodes: Record<string, CanvasNode>;
  edges: Record<string, CanvasEdge>;
  theme: 'light' | 'dark';
}

const TEMPLATES: { label: string; code: string }[] = [
  {
    label: 'Microservices Pipeline',
    code: `flowchart TD
    Client["Web / Mobile Client"]
    API["API Gateway"]
    Auth["Auth Service"]
    Order["Order Service"]
    Payment["Payment Worker"]
    DB[("PostgreSQL DB")]
    Cache[("Redis Cache")]

    Client --> API
    API --> Auth
    API --> Order
    Order --> Cache
    Order --> Payment
    Order --> DB`,
  },
  {
    label: 'DSA: Binary Search',
    code: `flowchart TD
    Start(["Start (arr, target)"])
    Init["low = 0, high = n - 1"]
    Cond{"low <= high?"}
    Calc["mid = (low + high) / 2"]
    Found{"arr[mid] == target?"}
    ReturnMid["return mid"]
    Compare{"arr[mid] < target?"}
    ShiftRight["low = mid + 1"]
    ShiftLeft["high = mid - 1"]
    NotFound["return -1"]

    Start --> Init
    Init --> Cond
    Cond -->|Yes| Calc
    Cond -->|No| NotFound
    Calc --> Found
    Found -->|Yes| ReturnMid
    Found -->|No| Compare
    Compare -->|Yes| ShiftRight
    Compare -->|No| ShiftLeft
    ShiftRight --> Cond
    ShiftLeft --> Cond`,
  },
  {
    label: 'Decision Flow',
    code: `flowchart LR
    A["User Request"] --> B{"Valid Session?"}
    B -->|Yes| C["Process Action"]
    B -->|No| D["Redirect Login"]
    C --> E["200 OK"]`,
  },
];

export const CodeDrawer: React.FC<CodeDrawerProps> = ({
  isOpen,
  onClose,
  store,
  activePageId,
  nodes,
  edges,
  theme,
}) => {
  const [code, setCode] = useState<string>(TEMPLATES[0].code);
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleApplyToCanvas = () => {
    try {
      const parsed = parseMermaidFlowchart(code);
      if (parsed.nodes.size === 0) {
        setStatusMsg('No valid nodes found to layout.');
        return;
      }

      // Calculate center or offset based on existing elements
      const existingNodes = Object.values(nodes);
      let originX = 150;
      let originY = 150;
      if (existingNodes.length > 0) {
        const maxX = Math.max(...existingNodes.map((n) => n.x + n.width));
        originX = maxX + 100;
      }

      const { nodes: newNodes, edges: newEdges } = layoutDiagramToCanvas(parsed, {
        x: originX,
        y: originY,
      });

      // Commit to Yjs
      store.doc.transact(() => {
        for (const n of newNodes) {
          store.setNode(activePageId, n);
        }
        for (const e of newEdges) {
          store.setEdge(activePageId, e);
        }
      });

      setStatusMsg(`Added ${newNodes.length} nodes & ${newEdges.length} connectors!`);
      setTimeout(() => setStatusMsg(null), 3000);
    } catch (err: any) {
      setStatusMsg(`Error parsing syntax: ${err.message || 'Syntax error'}`);
    }
  };

  const handleSyncFromCanvas = () => {
    const generated = serializeCanvasToMermaid(nodes, edges, 'TD');
    setCode(generated);
    setStatusMsg('Synced live canvas into Mermaid code!');
    setTimeout(() => setStatusMsg(null), 2500);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      style={{ top: STUDIO_HEADER_H, bottom: STUDIO_FOOTER_H, left: STUDIO_RAIL_W }}
      className="ui-drawer ui-drawer-left fixed z-30 w-full sm:w-96 max-w-[calc(100vw-56px)] border-r select-text"
    >
      {/* Header */}
      <div className="ui-drawer-header">
        <div className="ui-drawer-title">
          <Code className="w-4 h-4 text-[var(--ui-accent-text)]" />
          <span>Diagram as code</span>
          <span className="ui-badge">Mermaid</span>
        </div>
        <button onClick={onClose} className="ui-icon-btn" title="Close" aria-label="Close">
          <X />
        </button>
      </div>

      {/* Templates Bar */}
      <div className="px-4 pt-3 pb-3 flex flex-col gap-2 border-b border-[var(--ui-border-subtle)] shrink-0">
        <span className="ui-section-label">Presets</span>
        <div className="flex items-center gap-1.5 overflow-x-auto -mx-1 px-1 pb-0.5">
          {TEMPLATES.map((tmpl) => (
            <button
              key={tmpl.label}
              onClick={() => setCode(tmpl.code)}
              className="ui-btn ui-btn-secondary ui-btn-sm shrink-0"
            >
              {tmpl.label}
            </button>
          ))}
        </div>
      </div>

      {/* Editor */}
      <div className="flex-1 flex flex-col min-h-0 relative p-4">
        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="flowchart TD&#10;    A --> B"
          spellCheck={false}
          className="ui-code flex-1 w-full p-3 resize-none outline-none overflow-y-auto transition-[border-color,box-shadow] focus:border-[var(--ui-accent)] focus:shadow-[0_0_0_3px_var(--ui-ring)]"
        />
        {statusMsg && (
          <div className="ui-floating absolute bottom-6 left-6 right-6 px-3 py-2 text-[12px] flex items-center gap-2 !rounded-[10px]">
            <Sparkles className="w-3.5 h-3.5 shrink-0 text-[var(--ui-accent-text)]" />
            <span className="truncate">{statusMsg}</span>
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="p-4 flex flex-col gap-2 border-t border-[var(--ui-border)] bg-[var(--ui-surface-2)] shrink-0">
        <button onClick={handleApplyToCanvas} className="ui-btn ui-btn-primary w-full">
          <Play className="fill-current" />
          <span>Apply to canvas</span>
          <span className="opacity-70 font-normal">· auto-layout</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            onClick={handleSyncFromCanvas}
            className="ui-btn ui-btn-secondary ui-btn-sm flex-1"
            title="Generate Mermaid code from current board nodes and edges"
          >
            <RefreshCw />
            <span>Sync from canvas</span>
          </button>
          <button
            onClick={handleCopy}
            className="ui-btn ui-btn-secondary ui-btn-sm"
            title="Copy Mermaid code"
          >
            {copied ? <Check className="text-[var(--ui-accent-text)]" /> : <Copy />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
