import React, { useState } from 'react';
import {
  Boxes,
  X,
  Layers,
  Cpu,
  Plus,
  Puzzle,
} from 'lucide-react';
import { SMART_KITS, SmartKitItem } from '../engine/smartKits';
import { YjsStore } from '../store/yjsStore';
import { Camera } from '../types/canvas';
import { STUDIO_HEADER_H, STUDIO_FOOTER_H, STUDIO_RAIL_W } from '../ui/layout';

interface SmartKitsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  store: YjsStore;
  activePageId: string;
  camera: Camera;
  theme: 'light' | 'dark';
  onSelectNode?: (nodeId: string) => void;
}

export const SmartKitsDrawer: React.FC<SmartKitsDrawerProps> = ({
  isOpen,
  onClose,
  store,
  activePageId,
  camera,
  theme,
  onSelectNode,
}) => {
  const [activeCategory, setActiveCategory] = useState<'dsa' | 'system' | 'plugins'>('dsa');

  if (!isOpen) return null;

  const filteredKits = SMART_KITS.filter((kit) => kit.category === activeCategory);

  const handleInsertKit = (kit: SmartKitItem) => {
    // Drop into visible canvas center
    const viewportCenterX = -camera.x + (window.innerWidth / 2) / camera.zoom;
    const viewportCenterY = -camera.y + (window.innerHeight / 2) / camera.zoom;

    const x = Math.round(viewportCenterX - kit.defaultWidth / 2);
    const y = Math.round(viewportCenterY - kit.defaultHeight / 2);

    const accentColor = theme === 'dark' ? '#10B981' : '#059669';
    const newNode = kit.createNode(x, y, accentColor);

    store.setNode(activePageId, newNode);
    if (onSelectNode) {
      onSelectNode(newNode.id);
    }
  };

  const tabClass = (active: boolean) =>
    `ui-segment flex-1 !h-7${active ? ' is-active is-accent' : ''}`;

  return (
    <div
      style={{ top: STUDIO_HEADER_H, bottom: STUDIO_FOOTER_H, left: STUDIO_RAIL_W }}
      className="ui-drawer ui-drawer-left fixed z-30 w-full sm:w-80 max-w-[calc(100vw-56px)] border-r select-none"
    >
      {/* Header */}
      <div className="ui-drawer-header">
        <div className="ui-drawer-title">
          <Boxes className="w-4 h-4 text-[var(--ui-accent-text)]" />
          <span>Smart kits</span>
          <span className="ui-badge tabular-nums">{filteredKits.length}</span>
        </div>
        <button onClick={onClose} className="ui-icon-btn" title="Close" aria-label="Close">
          <X />
        </button>
      </div>

      {/* Category Tabs */}
      <div className="px-4 py-3 border-b border-[var(--ui-border)] shrink-0">
        <div className="ui-segmented w-full">
          <button onClick={() => setActiveCategory('dsa')} className={tabClass(activeCategory === 'dsa')}>
            <Layers />
            <span>Data structures</span>
          </button>
          <button onClick={() => setActiveCategory('system')} className={tabClass(activeCategory === 'system')}>
            <Cpu />
            <span>System</span>
          </button>
          <button onClick={() => setActiveCategory('plugins')} className={tabClass(activeCategory === 'plugins')}>
            <Puzzle />
            <span>Plugins</span>
          </button>
        </div>
      </div>

      {/* Kits List */}
      <div className="flex-1 p-4 overflow-y-auto space-y-2">
        <div className="ui-section-label pb-1">Click to add to canvas</div>

        {filteredKits.map((kit) => (
          <div
            key={kit.id}
            onClick={() => handleInsertKit(kit)}
            className="ui-card ui-card-interactive group p-3 hover:!border-[var(--ui-accent-border)]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-[var(--ui-text)] group-hover:text-[var(--ui-accent-text)] transition-colors">
                {kit.name}
              </span>
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-md shrink-0 bg-[var(--ui-surface-3)] text-[var(--ui-text-3)] group-hover:bg-[var(--ui-accent)] group-hover:text-[var(--ui-accent-fg)] transition-colors">
                <Plus className="w-3.5 h-3.5" />
              </span>
            </div>
            <p className="mt-1 text-[12px] text-[var(--ui-text-3)] leading-snug">
              {kit.description}
            </p>
          </div>
        ))}
      </div>

      {/* Footer Info */}
      <div className="h-9 px-4 flex items-center justify-between gap-3 text-[11.5px] text-[var(--ui-text-3)] border-t border-[var(--ui-border)] bg-[var(--ui-surface-2)] shrink-0">
        <span>Parametric shapes</span>
        <span>Auto connector ports</span>
      </div>
    </div>
  );
};
