import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  X,
  Key,
  Database,
  Grid,
  Send,
  Loader2,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
} from 'lucide-react';
import { YjsStore } from '../store/yjsStore';
import { CanvasNode, CanvasEdge } from '../types/canvas';
import {
  parseMermaidFlowchart,
  layoutDiagramToCanvas,
} from '../engine/diagramCodeSync';

interface AiAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  store: YjsStore;
  activePageId: string;
  nodes: Record<string, CanvasNode>;
  edges: Record<string, CanvasEdge>;
  selectedNodes: string[];
  theme: 'light' | 'dark';
}

type Provider = 'openai' | 'anthropic' | 'gemini' | 'ollama';
type WorkflowTab = 'prompt-diagram' | 'schema-erd' | 'auto-tidy';

export const AiAssistantModal: React.FC<AiAssistantModalProps> = ({
  isOpen,
  onClose,
  store,
  activePageId,
  nodes,
  edges,
  selectedNodes,
  theme,
}) => {
  const [activeTab, setActiveTab] = useState<WorkflowTab>('prompt-diagram');
  const [provider, setProvider] = useState<Provider>('gemini');
  const [apiKeys, setApiKeys] = useState<Record<string, string>>({
    openai: '',
    anthropic: '',
    gemini: '',
    ollama: 'http://localhost:11434',
  });
  const [showKeyConfig, setShowKeyConfig] = useState(false);

  const [prompt, setPrompt] = useState('');
  const [schemaInput, setSchemaInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Load API keys from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem('gfg_draw_ai_config');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.keys) setApiKeys((prev) => ({ ...prev, ...parsed.keys }));
        if (parsed.provider) setProvider(parsed.provider);
      }
    } catch (e) {
      console.warn('Failed to load AI keys from storage', e);
    }
  }, []);

  const saveConfig = (newKeys: Record<string, string>, newProv: Provider) => {
    setApiKeys(newKeys);
    setProvider(newProv);
    localStorage.setItem(
      'gfg_draw_ai_config',
      JSON.stringify({ keys: newKeys, provider: newProv })
    );
  };

  if (!isOpen) return null;

  // Call the user's selected LLM API
  const callLlm = async (systemInstruction: string, userPrompt: string): Promise<string> => {
    const key = apiKeys[provider];

    if (provider !== 'ollama' && (!key || key.trim().length === 0)) {
      throw new Error(`API key for ${provider.toUpperCase()} is required. Click the Key icon to configure.`);
    }

    if (provider === 'openai') {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${key.trim()}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.2,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error?.message || `OpenAI request failed: ${res.statusText}`);
      }
      const data = await res.json();
      return data.choices[0]?.message?.content || '';
    } else if (provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${key.trim()}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: `${systemInstruction}\n\nUser request:\n${userPrompt}` }],
            },
          ],
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error?.message || `Gemini request failed: ${res.statusText}`);
      }
      const data = await res.json();
      return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else if (provider === 'anthropic') {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': key.trim(),
          'anthropic-version': '2023-06-01',
          'dangerously-allow-browser': 'true',
        },
        body: JSON.stringify({
          model: 'claude-3-5-sonnet-20241022',
          system: systemInstruction,
          messages: [{ role: 'user', content: userPrompt }],
          max_tokens: 1500,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error?.message || `Anthropic request failed: ${res.statusText}`);
      }
      const data = await res.json();
      return data.content?.[0]?.text || '';
    } else if (provider === 'ollama') {
      const endpoint = (apiKeys.ollama || 'http://localhost:11434').replace(/\/$/, '');
      const res = await fetch(`${endpoint}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'llama3.2',
          prompt: `${systemInstruction}\n\n${userPrompt}`,
          stream: false,
        }),
      });
      if (!res.ok) {
        throw new Error(`Ollama connection error to ${endpoint}. Ensure Ollama is running.`);
      }
      const data = await res.json();
      return data.response || '';
    }

    throw new Error('Unsupported provider');
  };

  // Helper to extract clean mermaid code from response
  const extractMermaidCode = (raw: string): string => {
    const codeBlockMatch = raw.match(/```(?:mermaid)?([\s\S]*?)```/);
    if (codeBlockMatch) {
      return codeBlockMatch[1].trim();
    }
    return raw.trim();
  };

  // Workflow 1: Prompt to Architecture / Flowchart
  const handleGenerateArchitecture = async () => {
    if (!prompt.trim()) return;
    setIsLoading(true);
    setStatusMsg(null);

    try {
      const systemPrompt = `You are an expert systems architect. Output ONLY valid Mermaid flowchart code (starting with "flowchart TD" or "flowchart LR").
Use valid Mermaid syntax:
- Nodes: A["Label"], B{"Decision"}, C[(Database)], D(("Circle"))
- Connectors: A --> B, A -->|label| B
- Grouping: subgraph "Name" ... end
Do NOT output markdown explanations or prose—output ONLY the mermaid diagram block.`;

      const reply = await callLlm(systemPrompt, prompt);
      const mermaidCode = extractMermaidCode(reply);
      const parsed = parseMermaidFlowchart(mermaidCode);

      if (parsed.nodes.size === 0) {
        throw new Error('Could not parse valid nodes from the generated architecture.');
      }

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

      store.doc.transact(() => {
        for (const n of newNodes) store.setNode(activePageId, n);
        for (const e of newEdges) store.setEdge(activePageId, e);
      });

      setStatusMsg({
        type: 'success',
        text: `Successfully generated ${newNodes.length} nodes & ${newEdges.length} connectors on canvas!`,
      });
      setPrompt('');
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Generation failed' });
    } finally {
      setIsLoading(false);
    }
  };

  // Workflow 2: SQL / Prisma to ERD
  const handleGenerateErd = async () => {
    if (!schemaInput.trim()) return;
    setIsLoading(true);
    setStatusMsg(null);

    try {
      const systemPrompt = `You are a database engineer. Convert this SQL DDL or Prisma schema into a clean Mermaid flowchart diagram.
Start with "flowchart TD".
Represent each table or entity as a node:
TableName["Table: TableName\\n- id (PK)\\n- field1\\n- field2"]
Represent foreign key relationships as edges:
TableA -->|fk_relation| TableB
Output ONLY the mermaid block, no prose.`;

      const reply = await callLlm(systemPrompt, schemaInput);
      const mermaidCode = extractMermaidCode(reply);
      const parsed = parseMermaidFlowchart(mermaidCode);

      if (parsed.nodes.size === 0) {
        throw new Error('No tables or entities parsed from schema.');
      }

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

      store.doc.transact(() => {
        for (const n of newNodes) store.setNode(activePageId, n);
        for (const e of newEdges) store.setEdge(activePageId, e);
      });

      setStatusMsg({
        type: 'success',
        text: `Generated ERD with ${newNodes.length} entity tables!`,
      });
      setSchemaInput('');
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'ERD generation failed' });
    } finally {
      setIsLoading(false);
    }
  };

  // Workflow 3: Auto-Tidy Selection
  const handleAutoTidySelection = () => {
    const targetNodeIds = selectedNodes.length > 0 ? selectedNodes : Object.keys(nodes);

    if (targetNodeIds.length <= 1) {
      setStatusMsg({
        type: 'error',
        text: 'Select 2 or more nodes on the canvas to auto-tidy.',
      });
      return;
    }

    const targetNodes = targetNodeIds.map((id) => nodes[id]).filter(Boolean);
    if (targetNodes.length === 0) return;

    // Sort nodes primarily by top-to-bottom or left-to-right
    targetNodes.sort((a, b) => a.y - b.y || a.x - b.x);

    // Compute average spacing and tidy them into aligned columns / rows
    const startX = targetNodes[0].x;
    const startY = targetNodes[0].y;
    const GAP_Y = 80;

    store.doc.transact(() => {
      targetNodes.forEach((node, index) => {
        const updatedNode: CanvasNode = {
          ...node,
          x: startX,
          y: startY + index * (node.height + GAP_Y),
        };
        store.setNode(activePageId, updatedNode);
      });
    });

    setStatusMsg({
      type: 'success',
      text: `Auto-tidied ${targetNodes.length} nodes into aligned layout!`,
    });
  };

  const workflowTabs: { id: WorkflowTab; label: string; icon: React.ReactNode }[] = [
    { id: 'prompt-diagram', label: 'Prompt to diagram', icon: <Sparkles /> },
    { id: 'schema-erd', label: 'SQL / Prisma to ERD', icon: <Database /> },
    { id: 'auto-tidy', label: 'Auto-tidy', icon: <Grid /> },
  ];

  return (
    <div className="ui-modal-backdrop select-text">
      <div className="ui-modal max-w-xl">
        {/* Modal Header */}
        <div className="ui-modal-header">
          <div className="flex items-start gap-3 min-w-0">
            <div className="ui-icon-tile">
              <Sparkles />
            </div>
            <div className="min-w-0">
              <h2 className="ui-modal-title">AI assistant</h2>
              <p className="ui-modal-subtitle">Bring your own key to generate and tidy diagrams</p>
            </div>
          </div>

          <div className="flex items-center gap-1 -mr-1.5 -mt-1">
            <button
              onClick={() => setShowKeyConfig(!showKeyConfig)}
              className={`ui-icon-btn ${showKeyConfig ? 'is-active' : ''}`}
              title="Configure API Keys"
            >
              <Key />
            </button>
            <button onClick={onClose} className="ui-icon-btn" aria-label="Close">
              <X />
            </button>
          </div>
        </div>

        {/* API Key Configuration Drawer (collapsible) */}
        {showKeyConfig && (
          <div className="shrink-0 px-5 py-4 space-y-3 border-b border-[var(--ui-border-subtle)] bg-[var(--ui-surface-2)]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="ui-section-label">API keys</span>
              <span className="text-[11.5px] text-[var(--ui-text-3)]">Keys stay in your browser</span>
            </div>

            <div className="ui-segmented w-full overflow-x-auto">
              {(['gemini', 'openai', 'anthropic', 'ollama'] as Provider[]).map((prov) => (
                <button
                  key={prov}
                  onClick={() => saveConfig(apiKeys, prov)}
                  className={`ui-segment flex-1 capitalize ${provider === prov ? 'is-active is-accent' : ''}`}
                >
                  {prov}
                </button>
              ))}
            </div>

            <div>
              <label className="ui-label">
                {provider === 'ollama' ? 'Ollama Endpoint URL' : `${provider.toUpperCase()} API Key`}
              </label>
              <input
                type={provider === 'ollama' ? 'text' : 'password'}
                value={apiKeys[provider]}
                onChange={(e) =>
                  saveConfig({ ...apiKeys, [provider]: e.target.value }, provider)
                }
                placeholder={
                  provider === 'ollama'
                    ? 'http://localhost:11434'
                    : `Paste your ${provider.toUpperCase()} key...`
                }
                className="ui-input font-mono text-[12px]"
              />
            </div>
          </div>
        )}

        {/* Workflow Tabs */}
        <div className="shrink-0 px-5 pt-4">
          <div className="ui-segmented w-full overflow-x-auto">
            {workflowTabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`ui-segment flex-1 whitespace-nowrap ${activeTab === t.id ? 'is-active is-accent' : ''}`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Tab Body */}
        <div className="ui-modal-body space-y-4">
          {activeTab === 'prompt-diagram' && (
            <div className="space-y-3">
              <p className="text-[13px] leading-relaxed text-[var(--ui-text-2)]">
                Describe any distributed system, flowchart, or algorithm in plain English.
                The assistant will generate native GFG Draw nodes with DAG auto-layout.
              </p>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="e.g. Scalable microservices video streaming pipeline with CDN, transcoding worker queue, and S3 object storage..."
                rows={4}
                className="ui-input resize-none"
              />
              {/* Quick suggestions */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[12px] text-[var(--ui-text-3)] mr-0.5">Try</span>
                {[
                  'OAuth2 Authentication Flow',
                  'Event-Driven Order Processing with Kafka',
                  'LRU Cache Algorithm State Machine',
                ].map((s) => (
                  <button
                    key={s}
                    onClick={() => setPrompt(s)}
                    className="inline-flex items-center h-6 px-2.5 rounded-full border border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-[12px] text-[var(--ui-text-2)] transition-colors hover:border-[var(--ui-accent-border)] hover:bg-[var(--ui-accent-soft)] hover:text-[var(--ui-accent-text)]"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'schema-erd' && (
            <div className="space-y-3">
              <p className="text-[13px] leading-relaxed text-[var(--ui-text-2)]">
                Paste SQL DDL (<code className="font-mono text-[12px]">CREATE TABLE ...</code>) or a Prisma schema. Generates interconnected ERD entities with fields, types, and foreign key relations.
              </p>
              <textarea
                value={schemaInput}
                onChange={(e) => setSchemaInput(e.target.value)}
                placeholder="CREATE TABLE users (&#10;  id SERIAL PRIMARY KEY,&#10;  email VARCHAR(255)&#10;);&#10;&#10;CREATE TABLE orders (&#10;  id SERIAL PRIMARY KEY,&#10;  user_id INT REFERENCES users(id),&#10;  total DECIMAL&#10;);"
                rows={5}
                className="ui-input font-mono text-[12px] resize-none"
              />
            </div>
          )}

          {activeTab === 'auto-tidy' && (
            <div className="space-y-3">
              <p className="text-[13px] leading-relaxed text-[var(--ui-text-2)]">
                Organize unaligned nodes into clean, spaced orthogonal hierarchies.
              </p>
              <div
                className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-[13px] ${
                  selectedNodes.length > 0
                    ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                    : 'border-[var(--ui-border)] bg-[var(--ui-surface-2)] text-[var(--ui-text-2)]'
                }`}
              >
                <Grid className="w-4 h-4 shrink-0 opacity-80" />
                <span>
                  {selectedNodes.length > 0
                    ? `Selected nodes to tidy: ${selectedNodes.length} elements`
                    : `No selection — will tidy all ${Object.keys(nodes).length} nodes on current page.`}
                </span>
              </div>
            </div>
          )}

          {/* Status Message */}
          {statusMsg && (
            <div
              className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-[13px] ${
                statusMsg.type === 'success'
                  ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)]'
                  : 'border-[var(--ui-danger-border)] bg-[var(--ui-danger-soft)] text-[var(--ui-danger)]'
              }`}
            >
              {statusMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-px" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-px" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="ui-modal-footer justify-between">
          <div className="flex items-center gap-1.5 text-[12px] text-[var(--ui-text-3)] min-w-0">
            <span className="hidden sm:inline">Provider</span>
            <span className="ui-badge ui-badge-accent capitalize">{provider}</span>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={onClose} className="ui-btn ui-btn-ghost">
              Close
            </button>

            {activeTab === 'prompt-diagram' && (
              <button
                onClick={handleGenerateArchitecture}
                disabled={isLoading || !prompt.trim()}
                className="ui-btn ui-btn-primary"
              >
                {isLoading ? <Loader2 className="animate-spin" /> : <Send />}
                <span>Generate diagram</span>
              </button>
            )}

            {activeTab === 'schema-erd' && (
              <button
                onClick={handleGenerateErd}
                disabled={isLoading || !schemaInput.trim()}
                className="ui-btn ui-btn-primary"
              >
                {isLoading ? <Loader2 className="animate-spin" /> : <Database />}
                <span>Generate ERD</span>
              </button>
            )}

            {activeTab === 'auto-tidy' && (
              <button onClick={handleAutoTidySelection} className="ui-btn ui-btn-primary">
                <Grid />
                <span>Apply auto-tidy</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
