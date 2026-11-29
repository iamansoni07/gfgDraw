import React, { useState, useEffect } from 'react';
import {
  Folder,
  Star,
  Search,
  Plus,
  Trash2,
  Copy,
  FolderPlus,
  Tag,
  X,
  Layers,
  Clock,
  Sparkles,
  Server,
  HardDrive,
  FileText,
  ChevronRight,
} from 'lucide-react';
import { BoardMetadata, WorkspaceStore } from '../store/workspaceStore';
import { STARTER_TEMPLATES, StarterTemplate } from '../data/templates';

interface WorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeRoomId: string;
  onSelectBoard: (roomId: string) => void;
  theme: 'light' | 'dark';
}

export const WorkspaceModal: React.FC<WorkspaceModalProps> = ({
  isOpen,
  onClose,
  activeRoomId,
  onSelectBoard,
  theme,
}) => {
  const [boards, setBoards] = useState<BoardMetadata[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFolder, setSelectedFolder] = useState<string>('all');
  const [onlyStarred, setOnlyStarred] = useState(false);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);

  // Template Picker state
  const [isTemplatePickerOpen, setIsTemplatePickerOpen] = useState(false);
  const [newBoardTitle, setNewBoardTitle] = useState('');
  const [newFolderName, setNewFolderName] = useState('');
  const [showAddFolder, setShowAddFolder] = useState(false);

  const isServerMode = !!(import.meta as any).env?.VITE_SERVER_URL;

  const loadBoards = async () => {
    const list = await WorkspaceStore.listBoards();
    setBoards(list);
  };

  useEffect(() => {
    if (isOpen) {
      loadBoards();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Extract unique folders and tags
  const folders = Array.from(new Set(boards.map((b) => b.folder || 'General')));
  const allTags = Array.from(new Set(boards.flatMap((b) => b.tags || [])));

  // Filter boards
  const filteredBoards = boards.filter((b) => {
    if (onlyStarred && !b.isStarred) return false;
    if (selectedFolder !== 'all' && (b.folder || 'General') !== selectedFolder)
      return false;
    if (selectedTag && (!b.tags || !b.tags.includes(selectedTag))) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = b.title.toLowerCase().includes(q);
      const matchFolder = (b.folder || '').toLowerCase().includes(q);
      const matchTags = (b.tags || []).some((t) => t.toLowerCase().includes(q));
      if (!matchTitle && !matchFolder && !matchTags) return false;
    }
    return true;
  });

  const handleCreateNewBlank = async () => {
    const title = prompt('Enter new board title:', 'Untitled Blueprint');
    if (!title) return;
    const newBoard = await WorkspaceStore.createBoard(
      title,
      selectedFolder !== 'all' ? selectedFolder : 'General'
    );
    await loadBoards();
    onSelectBoard(newBoard.id);
    onClose();
  };

  const handleCreateFromTemplate = async (template: StarterTemplate) => {
    const title = prompt(
      'Enter board title for this blueprint:',
      `${template.name} Architecture`
    );
    if (!title) return;
    const newBoard = await WorkspaceStore.createBoard(
      title,
      selectedFolder !== 'all' ? selectedFolder : 'General',
      template.id
    );
    await loadBoards();
    setIsTemplatePickerOpen(false);
    onSelectBoard(newBoard.id);
    onClose();
  };

  const handleToggleStar = async (b: BoardMetadata, e: React.MouseEvent) => {
    e.stopPropagation();
    await WorkspaceStore.updateBoard(b.id, { isStarred: !b.isStarred });
    await loadBoards();
  };

  const handleDuplicate = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await WorkspaceStore.duplicateBoard(id);
    await loadBoards();
  };

  const handleDelete = async (b: BoardMetadata, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm(`Delete board "${b.title}"? This cannot be undone.`)) {
      await WorkspaceStore.deleteBoard(b.id);
      await loadBoards();
      if (b.id === activeRoomId) {
        const remaining = boards.filter((item) => item.id !== b.id);
        if (remaining.length > 0) onSelectBoard(remaining[0].id);
      }
    }
  };

  const handleAddFolder = () => {
    if (newFolderName.trim()) {
      setSelectedFolder(newFolderName.trim());
      setNewFolderName('');
      setShowAddFolder(false);
    }
  };

  const navItemClass = (active: boolean) =>
    `ui-menu-item justify-between h-8 ${
      active ? 'is-active !bg-[var(--ui-accent-soft)] !text-[var(--ui-accent-text)] font-medium' : 'text-[var(--ui-text-2)]'
    }`;

  return (
    <div className="ui-modal-backdrop select-text">
      <div className="ui-modal max-w-5xl h-[min(680px,calc(100vh-32px))]">
        {/* Top Header */}
        <div className="ui-modal-header items-center">
          <div className="flex items-center gap-3 min-w-0">
            <div className="ui-icon-tile">
              <Layers />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="ui-modal-title">Workspace</h2>
                <span className={`ui-badge ${isServerMode ? 'ui-badge-accent' : ''}`}>
                  {isServerMode ? <Server className="w-3 h-3" /> : <HardDrive className="w-3 h-3" />}
                  <span>{isServerMode ? 'Self-hosted server' : 'Local storage'}</span>
                </span>
              </div>
              <p className="ui-modal-subtitle">Browse, organize and create boards</p>
            </div>
          </div>

          <button onClick={onClose} className="ui-icon-btn -mr-1.5" aria-label="Close">
            <X />
          </button>
        </div>

        {/* Workspace Body: Split Left Nav & Right Boards Grid */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0">
          {/* Left Navigation Rail */}
          <div className="md:w-60 shrink-0 flex flex-col justify-between border-b md:border-b-0 md:border-r border-[var(--ui-border-subtle)] bg-[var(--ui-surface-2)] max-h-56 md:max-h-none">
            <div className="p-3 space-y-5 overflow-y-auto">
              {/* Filter Tabs */}
              <div className="space-y-0.5">
                <button
                  onClick={() => {
                    setSelectedFolder('all');
                    setOnlyStarred(false);
                    setSelectedTag(null);
                  }}
                  className={navItemClass(selectedFolder === 'all' && !onlyStarred)}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Layers />
                    <span>All boards</span>
                  </div>
                  <span className="text-[11px] tabular-nums text-[var(--ui-text-3)]">{boards.length}</span>
                </button>

                <button onClick={() => setOnlyStarred(true)} className={navItemClass(onlyStarred)}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Star className="!text-amber-500 fill-amber-500" />
                    <span>Starred</span>
                  </div>
                  <span className="text-[11px] tabular-nums text-[var(--ui-text-3)]">
                    {boards.filter((b) => b.isStarred).length}
                  </span>
                </button>
              </div>

              {/* Folders Section */}
              <div className="space-y-1">
                <div className="flex items-center justify-between px-2">
                  <span className="ui-section-label">Folders</span>
                  <button
                    onClick={() => setShowAddFolder(!showAddFolder)}
                    className={`ui-icon-btn ui-icon-btn-sm -mr-1.5 ${showAddFolder ? 'is-active' : ''}`}
                    title="Add Folder"
                  >
                    <FolderPlus />
                  </button>
                </div>

                {showAddFolder && (
                  <div className="flex gap-1.5 px-1 py-1">
                    <input
                      type="text"
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder="Folder name..."
                      className="ui-input h-7 text-[12px] px-2"
                      onKeyDown={(e) => e.key === 'Enter' && handleAddFolder()}
                    />
                    <button onClick={handleAddFolder} className="ui-btn ui-btn-primary ui-btn-sm">
                      Add
                    </button>
                  </div>
                )}

                <div className="space-y-0.5">
                  {folders.map((folder) => (
                    <button
                      key={folder}
                      onClick={() => {
                        setSelectedFolder(folder);
                        setOnlyStarred(false);
                      }}
                      className={navItemClass(selectedFolder === folder && !onlyStarred)}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Folder />
                        <span className="truncate">{folder}</span>
                      </div>
                      <span className="text-[11px] tabular-nums text-[var(--ui-text-3)]">
                        {boards.filter((b) => (b.folder || 'General') === folder).length}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Tags Section */}
              {allTags.length > 0 && (
                <div className="space-y-2">
                  <span className="ui-section-label px-2 flex items-center gap-1.5">
                    <Tag className="w-3 h-3" />
                    Tags
                  </span>
                  <div className="flex flex-wrap gap-1 px-1">
                    {allTags.map((tag) => (
                      <button
                        key={tag}
                        onClick={() =>
                          setSelectedTag(selectedTag === tag ? null : tag)
                        }
                        className={`inline-flex items-center h-6 px-2 rounded-full border text-[11.5px] transition-colors ${
                          selectedTag === tag
                            ? 'border-[var(--ui-accent-border)] bg-[var(--ui-accent-soft-strong)] text-[var(--ui-accent-text)] font-medium'
                            : 'border-[var(--ui-border)] bg-[var(--ui-surface)] text-[var(--ui-text-2)] hover:border-[var(--ui-border-strong)]'
                        }`}
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom info */}
            <div className="hidden md:block px-5 py-3 text-[11px] text-[var(--ui-text-3)] border-t border-[var(--ui-border-subtle)]">
              GFG Draw v4.0 Precision Studio
            </div>
          </div>

          {/* Right Main Grid */}
          <div className="flex-1 flex flex-col min-h-0 min-w-0">
            {/* Top Bar inside Grid */}
            <div className="shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 border-b border-[var(--ui-border-subtle)]">
              <div className="relative flex-1 sm:max-w-xs">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ui-text-3)] pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search boards, folders, tags..."
                  className="ui-input pl-8"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsTemplatePickerOpen(true)}
                  className="ui-btn ui-btn-secondary flex-1 sm:flex-none"
                >
                  <Sparkles className="text-[var(--ui-accent-text)]" />
                  <span>From template</span>
                </button>

                <button onClick={handleCreateNewBlank} className="ui-btn ui-btn-primary flex-1 sm:flex-none">
                  <Plus />
                  <span>Blank board</span>
                </button>
              </div>
            </div>

            {/* Boards Grid Cards */}
            <div className="flex-1 p-4 overflow-y-auto">
              {filteredBoards.length === 0 ? (
                <div className="ui-empty py-16">
                  <div className="ui-empty-icon">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="ui-empty-title">No boards found</div>
                  <p>No blueprints match your filter.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {filteredBoards.map((b) => {
                    const isActive = b.id === activeRoomId;
                    return (
                      <div
                        key={b.id}
                        onClick={() => {
                          onSelectBoard(b.id);
                          onClose();
                        }}
                        className={`ui-card ui-card-interactive group flex flex-col justify-between p-3.5 ${
                          isActive ? 'is-active' : ''
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="flex-1 truncate text-[13px] font-semibold text-[var(--ui-text)]">
                              {b.title}
                            </h3>
                            <button
                              onClick={(e) => handleToggleStar(b, e)}
                              className="ui-icon-btn ui-icon-btn-sm -mr-1 -mt-1"
                              title={b.isStarred ? 'Unstar' : 'Star'}
                            >
                              <Star
                                className={
                                  b.isStarred ? 'text-amber-500 fill-amber-500' : ''
                                }
                              />
                            </button>
                          </div>

                          <div className="mt-2 flex items-center gap-2 text-[12px] text-[var(--ui-text-3)]">
                            <span className="inline-flex items-center gap-1 h-5 px-1.5 rounded-md bg-[var(--ui-surface-3)] text-[11.5px] text-[var(--ui-text-2)]">
                              <Folder className="w-3 h-3" />
                              {b.folder || 'General'}
                            </span>
                            <span className="tabular-nums">{b.nodeCount || 0} nodes</span>
                          </div>
                        </div>

                        {/* Card Footer Actions */}
                        <div className="mt-4 pt-2.5 flex items-center justify-between border-t border-[var(--ui-border-subtle)]">
                          <span className="flex items-center gap-1.5 text-[11.5px] text-[var(--ui-text-3)]">
                            <Clock className="w-3 h-3" />
                            {new Date(b.updatedAt).toLocaleDateString()}
                          </span>

                          <div className="flex items-center gap-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                            <button
                              onClick={(e) => handleDuplicate(b.id, e)}
                              className="ui-icon-btn ui-icon-btn-sm"
                              title="Duplicate Board"
                            >
                              <Copy />
                            </button>
                            <button
                              onClick={(e) => handleDelete(b, e)}
                              className="ui-icon-btn ui-icon-btn-sm hover:!text-[var(--ui-danger)] hover:!bg-[var(--ui-danger-soft)]"
                              title="Delete Board"
                            >
                              <Trash2 />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

      </div>

        {/* Blueprint Template Picker Dialog */}
        {isTemplatePickerOpen && (
          <div className="ui-modal-backdrop z-60 select-text">
            <div className="ui-modal max-w-2xl">
              <div className="ui-modal-header">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="ui-icon-tile">
                    <Sparkles />
                  </div>
                  <div className="min-w-0">
                    <h2 className="ui-modal-title">Start from a template</h2>
                    <p className="ui-modal-subtitle">Pick a starter blueprint for your new board</p>
                  </div>
                </div>
                <button
                  onClick={() => setIsTemplatePickerOpen(false)}
                  className="ui-icon-btn -mr-1.5 -mt-1"
                  aria-label="Close"
                >
                  <X />
                </button>
              </div>

              <div className="ui-modal-body">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {STARTER_TEMPLATES.map((tmpl) => (
                    <div
                      key={tmpl.id}
                      onClick={() => handleCreateFromTemplate(tmpl)}
                      className="ui-card ui-card-interactive group p-3.5 hover:!border-[var(--ui-accent-border)]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[var(--ui-text)]">
                          {tmpl.name}
                        </span>
                        <span className="ui-badge ui-badge-accent shrink-0">{tmpl.category}</span>
                      </div>
                      <p className="mt-1.5 text-[12px] leading-snug text-[var(--ui-text-2)]">
                        {tmpl.description}
                      </p>
                      <div className="mt-3 flex items-center justify-between text-[11.5px] text-[var(--ui-text-3)]">
                        <span className="tabular-nums">
                          {tmpl.doc.nodes.length} nodes, {tmpl.doc.edges.length} connectors
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity text-[var(--ui-accent-text)]" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
    </div>
  );
};
