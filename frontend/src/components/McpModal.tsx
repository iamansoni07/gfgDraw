import React, { useState } from 'react';
import {
  Bot,
  X,
  Copy,
  Check,
  Terminal,
  Layers,
  Wrench,
  CheckCircle2,
} from 'lucide-react';

interface McpModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
  theme: 'light' | 'dark';
}

export const McpModal: React.FC<McpModalProps> = ({
  isOpen,
  onClose,
  roomId,
  theme,
}) => {
  const [copiedTab, setCopiedTab] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'claude' | 'cursor' | 'cli'>('claude');

  if (!isOpen) return null;

  const claudeConfig = JSON.stringify(
    {
      mcpServers: {
        'gfg-draw': {
          command: 'npx',
          args: ['tsx', 'mcp-server/src/index.ts', '--room', roomId],
        },
      },
    },
    null,
    2
  );

  const cursorConfig = JSON.stringify(
    {
      mcp: {
        servers: {
          'gfg-draw': {
            type: 'stdio',
            command: 'npx',
            args: ['tsx', 'mcp-server/src/index.ts', '--room', roomId],
          },
        },
      },
    },
    null,
    2
  );

  const cliCommand = `npx tsx mcp-server/src/index.ts --room "${roomId}"`;

  const copyToClipboard = (text: string, tabId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedTab(tabId);
    setTimeout(() => setCopiedTab(null), 2000);
  };

  const tabs: { id: 'claude' | 'cursor' | 'cli'; label: string; hint: string; icon: React.ReactNode }[] = [
    { id: 'claude', label: 'Claude Desktop', hint: 'claude_desktop_config.json', icon: <Bot /> },
    { id: 'cursor', label: 'Cursor', hint: '.cursor/mcp.json', icon: <Layers /> },
    { id: 'cli', label: 'CLI (stdio)', hint: 'Terminal command', icon: <Terminal /> },
  ];

  const exposedTools = [
    { name: 'get_board_summary', desc: 'Read nodes, connectors & frames' },
    { name: 'upsert_nodes_and_edges', desc: 'Create & update canvas elements' },
    { name: 'auto_layout_page', desc: 'DAG rank & coordinate leveling' },
    { name: 'clear_or_delete_elements', desc: 'Selective or total page wiping' },
  ];

  return (
    <div className="ui-modal-backdrop select-text">
      <div className="ui-modal max-w-xl">
        {/* Header */}
        <div className="ui-modal-header">
          <div className="flex items-start gap-3 min-w-0">
            <div className="ui-icon-tile">
              <Bot />
            </div>
            <div className="min-w-0">
              <h2 className="ui-modal-title">Connect an AI agent</h2>
              <p className="ui-modal-subtitle">Via the Model Context Protocol (MCP)</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="ui-icon-btn -mr-1.5 -mt-1" aria-label="Close">
            <X />
          </button>
        </div>

        {/* Content */}
        <div className="ui-modal-body space-y-5">
          <p className="text-[13px] leading-relaxed text-[var(--ui-text-2)]">
            Connect autonomous coding agents (Claude Desktop, Cursor, Antigravity) directly to your live whiteboard. Agents can inspect the canvas, lay out diagrams, and synthesize code architectures live.
          </p>

          {/* Room info */}
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] px-3 py-2.5">
            <div className="flex items-center gap-2 min-w-0 text-[12px]">
              <span className="ui-live-dot" />
              <span className="text-[var(--ui-text-2)]">Target room</span>
              <span className="font-mono font-medium text-[var(--ui-accent-text)] truncate">{roomId}</span>
            </div>
            <span className="text-[11px] text-[var(--ui-text-3)]">
              WebSocket: <span className="font-mono">demos.yjs.dev</span>
            </span>
          </div>

          {/* Config Tabs */}
          <div className="space-y-2.5">
            <div className="ui-segmented w-full sm:w-auto overflow-x-auto">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`ui-segment flex-1 sm:flex-none ${activeTab === t.id ? 'is-active is-accent' : ''}`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            {/* Code Box */}
            <div className="ui-code overflow-hidden">
              <div className="flex items-center justify-between gap-2 px-3 h-9 border-b border-[var(--ui-border)]">
                <span className="font-mono text-[11px] text-[var(--ui-text-3)] truncate">
                  {tabs.find((t) => t.id === activeTab)?.hint}
                </span>
                <button
                  onClick={() =>
                    copyToClipboard(
                      activeTab === 'claude'
                        ? claudeConfig
                        : activeTab === 'cursor'
                        ? cursorConfig
                        : cliCommand,
                      activeTab
                    )
                  }
                  className="ui-btn ui-btn-ghost ui-btn-sm -mr-1.5"
                >
                  {copiedTab === activeTab ? (
                    <>
                      <Check className="text-[var(--ui-accent-text)]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy />
                      <span>Copy config</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="m-0 p-3 overflow-x-auto font-mono text-[12px] leading-relaxed text-[var(--ui-text)] max-h-64">
                {activeTab === 'claude' && claudeConfig}
                {activeTab === 'cursor' && cursorConfig}
                {activeTab === 'cli' && cliCommand}
              </pre>
            </div>
          </div>

          {/* Exposed MCP Tools List */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5 text-[var(--ui-text-3)]" />
              <span className="ui-section-label">Exposed agent tools</span>
              <span className="text-[11px] text-[var(--ui-text-3)]">· JSON-RPC</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {exposedTools.map((tool) => (
                <div
                  key={tool.name}
                  className="flex items-start gap-2.5 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] p-2.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[var(--ui-accent-text)]" />
                  <div className="min-w-0">
                    <div className="font-mono text-[12px] font-medium text-[var(--ui-text)] truncate">
                      {tool.name}
                    </div>
                    <div className="text-[11.5px] text-[var(--ui-text-3)]">{tool.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="ui-modal-footer justify-between">
          <span className="text-[12px] text-[var(--ui-text-3)]">
            Protocol <span className="font-mono">2024-11-05</span>
          </span>
          <button onClick={onClose} className="ui-btn ui-btn-primary">
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
