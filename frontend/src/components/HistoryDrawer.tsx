import React, { useState, useEffect } from 'react';
import {
  History,
  X,
  RotateCcw,
  GitBranch,
  Plus,
  Trash2,
  Clock,
  CheckCircle2,
  AlertCircle,
  Tag,
} from 'lucide-react';
import { BoardVersion, HistoryStore } from '../store/historyStore';
import { YjsStore } from '../store/yjsStore';
import { STUDIO_HEADER_H, STUDIO_FOOTER_H } from '../ui/layout';

interface HistoryDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  store: YjsStore;
  roomId: string;
  theme: 'light' | 'dark';
  onSwitchRoom: (newRoomId: string) => void;
}

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  isOpen,
  onClose,
  store,
  roomId,
  theme,
  onSwitchRoom,
}) => {
  const [versions, setVersions] = useState<BoardVersion[]>([]);
  const [snapshotName, setSnapshotName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadVersions = async () => {
    try {
      const list = await HistoryStore.listSnapshots(roomId);
      setVersions(list);
    } catch (err) {
      console.warn('Failed to load version history', err);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadVersions();
    }
  }, [isOpen, roomId]);

  if (!isOpen) return null;

  const handleCreateSnapshot = async () => {
    if (!store) return;
    setIsCreating(true);
    try {
      await HistoryStore.saveSnapshot(
        roomId,
        store.doc,
        snapshotName.trim() || undefined,
        false
      );
      setSnapshotName('');
      await loadVersions();
      setStatusMsg({ type: 'success', text: 'Captured named version snapshot!' });
      setTimeout(() => setStatusMsg(null), 2500);
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to capture snapshot' });
    } finally {
      setIsCreating(false);
    }
  };

  const handleRestore = (ver: BoardVersion) => {
    if (
      window.confirm(
        `Are you sure you want to restore "${ver.name}"? Current canvas state will be overwritten by this snapshot.`
      )
    ) {
      HistoryStore.restoreSnapshot(store.doc, ver);
      setStatusMsg({ type: 'success', text: `Restored version: ${ver.name}` });
      setTimeout(() => setStatusMsg(null), 2500);
    }
  };

  const handleBranch = async (ver: BoardVersion) => {
    const branchName = prompt('Enter name for the new branched board:', `Branch of ${ver.name}`);
    if (branchName) {
      const newRoomId = await HistoryStore.branchAsNewBoard(ver, branchName);
      onSwitchRoom(newRoomId);
      onClose();
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(`Delete snapshot "${name}"?`)) {
      await HistoryStore.deleteSnapshot(id);
      await loadVersions();
    }
  };

  const formatTimestamp = (ts: number): string => {
    const date = new Date(ts);
    return date.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div
      style={{ top: STUDIO_HEADER_H, bottom: STUDIO_FOOTER_H }}
      className="ui-drawer ui-drawer-right fixed right-0 z-30 w-full sm:w-96 border-l select-text"
    >
      {/* Header */}
      <div className="ui-drawer-header">
        <div className="ui-drawer-title">
          <History className="w-4 h-4 text-[var(--ui-accent-text)]" />
          <span>Version history</span>
          <span className="ui-badge tabular-nums">{versions.length}</span>
        </div>
        <button onClick={onClose} className="ui-icon-btn" title="Close" aria-label="Close">
          <X />
        </button>
      </div>

      {/* Snapshot Creator Bar */}
      <div className="p-4 border-b border-[var(--ui-border)] space-y-2.5 shrink-0">
        <label className="ui-section-label block">New snapshot</label>
        <div className="flex gap-2">
          <input
            type="text"
            value={snapshotName}
            onChange={(e) => setSnapshotName(e.target.value)}
            placeholder="Name this milestone (e.g. v1.2 flow)"
            className="ui-input flex-1 min-w-0"
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCreateSnapshot();
            }}
          />
          <button
            onClick={handleCreateSnapshot}
            disabled={isCreating}
            className="ui-btn ui-btn-primary shrink-0 !h-[34px]"
          >
            {isCreating ? <span className="ui-spinner !w-3.5 !h-3.5" /> : <Plus />}
            <span>Save</span>
          </button>
        </div>

        {statusMsg && (
          <div
            className={`px-3 py-2 rounded-lg text-[12px] flex items-center gap-2 border ${
              statusMsg.type === 'success'
                ? 'bg-[var(--ui-accent-soft)] text-[var(--ui-accent-text)] border-[var(--ui-accent-border)]'
                : 'bg-[var(--ui-danger-soft)] text-[var(--ui-danger)] border-[var(--ui-danger-border)]'
            }`}
          >
            {statusMsg.type === 'success' ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">{statusMsg.text}</span>
          </div>
        )}
      </div>

      {/* Timeline List */}
      <div className="flex-1 p-4 overflow-y-auto space-y-2">
        {versions.length === 0 ? (
          <div className="ui-empty">
            <div className="ui-empty-icon">
              <Clock className="w-5 h-5" />
            </div>
            <div className="ui-empty-title">No snapshots yet</div>
            <p className="text-[12px] max-w-[240px]">
              Name a milestone above and click Save to capture a version.
            </p>
          </div>
        ) : (
          versions.map((ver) => (
            <div key={ver.id} className="ui-card group p-3 hover:border-[var(--ui-border-strong)]">
              <div className="flex items-start justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--ui-text)] truncate">
                  {ver.name}
                </span>
                <span className={`ui-badge shrink-0 !h-5 ${ver.isAutoSnapshot ? '' : 'ui-badge-accent'}`}>
                  {ver.isAutoSnapshot ? 'Auto' : 'Manual'}
                </span>
              </div>

              <div className="flex items-center gap-2 mt-1 text-[12px] text-[var(--ui-text-3)]">
                <span className="font-mono text-[11.5px]">{formatTimestamp(ver.timestamp)}</span>
                <span className="w-0.5 h-0.5 rounded-full bg-[var(--ui-text-3)]" />
                <span className="tabular-nums">{ver.nodeCount} nodes, {ver.edgeCount} edges</span>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-[var(--ui-border-subtle)]">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleRestore(ver)}
                    className="ui-btn ui-btn-soft ui-btn-sm"
                    title="Restore this version onto current board"
                  >
                    <RotateCcw />
                    <span>Restore</span>
                  </button>

                  <button
                    onClick={() => handleBranch(ver)}
                    className="ui-btn ui-btn-ghost ui-btn-sm"
                    title="Branch this version into a new board"
                  >
                    <GitBranch />
                    <span>Branch</span>
                  </button>
                </div>

                <button
                  onClick={() => handleDelete(ver.id, ver.name)}
                  className="ui-icon-btn ui-icon-btn-sm hover:!text-[var(--ui-danger)] hover:!bg-[var(--ui-danger-soft)]"
                  title="Delete snapshot"
                  aria-label="Delete snapshot"
                >
                  <Trash2 />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      <div className="h-9 px-4 flex items-center justify-between gap-3 text-[11.5px] text-[var(--ui-text-3)] border-t border-[var(--ui-border)] bg-[var(--ui-surface-2)] shrink-0">
        <span>Stored as Yjs CRDT state</span>
        <span>Restores are non-destructive</span>
      </div>
    </div>
  );
};
