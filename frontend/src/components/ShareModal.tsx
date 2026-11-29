import React, { useState } from 'react';
import { X, Copy, Check, Users, Shield, Edit3, Eye, HardDrive, Wifi, FileCode2, Image, FileText } from 'lucide-react';
import { isLocalFirstMode } from '../store/yjsStore';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
  isLocalFirst?: boolean;
  onExportCanvas?: () => void;
  onExportPNG?: () => void;
  onExportSVG?: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  isOpen,
  onClose,
  roomId,
  isLocalFirst: propIsLocalFirst,
  onExportCanvas,
  onExportPNG,
  onExportSVG,
}) => {
  const [copiedRole, setCopiedRole] = useState<'edit' | 'view' | null>(null);

  if (!isOpen) return null;

  const isLocalFirst = propIsLocalFirst !== undefined ? propIsLocalFirst : isLocalFirstMode();

  const baseUrl = window.location.origin + window.location.pathname;
  const editorUrl = `${baseUrl}?room=${roomId}&role=edit`;
  const viewerUrl = `${baseUrl}?room=${roomId}&role=view`;

  const copyToClipboard = async (url: string, role: 'edit' | 'view') => {
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = url;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopiedRole(role);
      setTimeout(() => setCopiedRole(null), 2000);
    } catch (err) {
      console.error('Failed to copy', err);
    }
  };

  const exportCardClass =
    'ui-card ui-card-interactive flex flex-col items-start gap-2 p-3 text-left hover:border-[var(--ui-accent-border)]';

  return (
    <div className="ui-modal-backdrop">
      <div className="ui-modal max-w-lg" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="ui-modal-header">
          <div className="flex items-start gap-3 min-w-0">
            <div className="ui-icon-tile">
              <Users />
            </div>
            <div className="min-w-0">
              <h2 className="ui-modal-title">Share & collaborate</h2>
              <p className="ui-modal-subtitle">
                Share live sessions, present to students, or export portable files.
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="ui-icon-btn -mr-1.5 -mt-1" aria-label="Close">
            <X />
          </button>
        </div>

        <div className="ui-modal-body space-y-5">
          {/* Local-First vs Server Status */}
          {isLocalFirst ? (
            <div className="rounded-xl border border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft)] p-3 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="ui-live-dot" />
                  <span className="text-[13px] font-semibold text-[var(--ui-accent-text)]">
                    Local-first mode
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[12px] text-[var(--ui-text-2)]">
                  <HardDrive className="w-3.5 h-3.5" />
                  <span>IndexedDB + multi-tab sync</span>
                </div>
              </div>
              <p className="text-[12px] leading-relaxed text-[var(--ui-text-2)]">
                Running without external servers. Your board is preserved in local browser storage and syncs across tabs in real-time. Share using room URLs or export self-contained smart files.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-blue-500/25 bg-blue-500/[0.07] p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-60" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500" />
                </span>
                <span className="text-[13px] font-semibold text-blue-700 dark:text-blue-300">
                  Live multiplayer relay active
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[12px] text-[var(--ui-text-2)]">
                <Wifi className="w-3.5 h-3.5" />
                <span>WebSocket connected</span>
              </div>
            </div>
          )}

          {/* Room Info */}
          <div className="flex items-center justify-between gap-3 rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface-2)] px-3 py-2">
            <span className="text-[12px] text-[var(--ui-text-3)]">Session room</span>
            <span className="font-mono text-[12px] font-medium text-[var(--ui-text)] select-all truncate">
              {roomId}
            </span>
          </div>

          {/* Link 1: Editor Link */}
          <div>
            <label className="ui-label flex items-center gap-1.5">
              <Edit3 className="w-3.5 h-3.5 text-[var(--ui-accent-text)]" />
              <span>Editor link</span>
              <span className="text-[var(--ui-text-3)] font-normal">· Full drafting access</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={editorUrl}
                className="ui-input flex-1 min-w-0 font-mono text-[12px] select-all"
              />
              <button
                type="button"
                onClick={() => copyToClipboard(editorUrl, 'edit')}
                className="ui-btn ui-btn-primary shrink-0 min-w-[88px]"
              >
                {copiedRole === 'edit' ? (
                  <>
                    <Check />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Link 2: Read-Only Viewer Link */}
          <div>
            <label className="ui-label flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-amber-500" />
              <span>Spectator link</span>
              <span className="text-[var(--ui-text-3)] font-normal">· Read-only, student safe</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={viewerUrl}
                className="ui-input flex-1 min-w-0 font-mono text-[12px] select-all"
              />
              <button
                type="button"
                onClick={() => copyToClipboard(viewerUrl, 'view')}
                className="ui-btn ui-btn-secondary shrink-0 min-w-[88px]"
              >
                {copiedRole === 'view' ? (
                  <>
                    <Check className="text-[var(--ui-accent-text)]" />
                    <span className="text-[var(--ui-accent-text)]">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Portable Smart File Sharing Options */}
          {(onExportCanvas || onExportPNG || onExportSVG) && (
            <div className="space-y-2.5 pt-4 border-t border-[var(--ui-border-subtle)]">
              <div className="flex items-baseline justify-between gap-2">
                <span className="ui-section-label">Portable export</span>
                <span className="text-[11px] text-[var(--ui-text-3)]">No server required</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {onExportCanvas && (
                  <button type="button" onClick={onExportCanvas} className={exportCardClass}>
                    <FileCode2 className="w-4 h-4 text-[var(--ui-accent-text)]" />
                    <div>
                      <div className="font-mono text-[12px] font-medium text-[var(--ui-text)]">.canvas</div>
                      <div className="text-[11px] text-[var(--ui-text-3)]">JSON Canvas 1.0</div>
                    </div>
                  </button>
                )}
                {onExportPNG && (
                  <button type="button" onClick={onExportPNG} className={exportCardClass}>
                    <Image className="w-4 h-4 text-[var(--ui-accent-text)]" />
                    <div>
                      <div className="text-[13px] font-medium text-[var(--ui-text)]">Smart PNG</div>
                      <div className="text-[11px] text-[var(--ui-text-3)]">Embedded scene</div>
                    </div>
                  </button>
                )}
                {onExportSVG && (
                  <button type="button" onClick={onExportSVG} className={exportCardClass}>
                    <FileText className="w-4 h-4 text-[var(--ui-accent-text)]" />
                    <div>
                      <div className="text-[13px] font-medium text-[var(--ui-text)]">Smart SVG</div>
                      <div className="text-[11px] text-[var(--ui-text-3)]">Vector embed</div>
                    </div>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Note */}
        <div className="ui-modal-footer justify-start text-[12px] text-[var(--ui-text-3)]">
          <Shield className="w-3.5 h-3.5 text-[var(--ui-accent-text)] shrink-0" />
          <span>Real-time Yjs CRDT sync with IndexedDB browser persistence.</span>
        </div>
      </div>
    </div>
  );
};
