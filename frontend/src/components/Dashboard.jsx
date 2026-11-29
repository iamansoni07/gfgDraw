import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  Plus,
  Search,
  X,
  ChevronDown,
  Sun,
  Moon,
  Layers,
  Share2,
  Check,
  Trash2,
  Clock,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  LayoutGrid,
  Shapes,
  PenLine,
  Infinity as InfinityIcon,
  SearchX,
  LogOut,
} from 'lucide-react';

import { api, describeError, resolveAssetUrl } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { BrandMark } from '../ui/BrandMark';

function formatFriendlyDate(dateString) {
  if (!dateString) return 'Updated recently';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return 'Updated recently';

  const now = new Date();
  const diffInMs = now.getTime() - date.getTime();
  const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

  if (diffInDays === 0 && date.getDate() === now.getDate()) {
    return 'Updated today';
  }
  if (diffInDays <= 1 && date.getDate() === now.getDate() - 1) {
    return 'Updated yesterday';
  }
  if (diffInDays < 7) {
    return `Updated ${diffInDays}d ago`;
  }

  return `Updated ${date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })}`;
}

function Dashboard({ theme = 'light', onToggleTheme }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [copiedId, setCopiedId] = useState(null);
  const [boardToDelete, setBoardToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState(null);

  const toastTimeoutRef = useRef(null);
  const copyTimeoutRef = useRef(null);

  const showToast = (message, type = 'success') => {
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    setToast({ message, type });
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null);
    }, 2800);
  };

  useEffect(() => {
    let cancelled = false;

    const fetchBoards = async () => {
      try {
        const response = await api.get('/boards');
        if (cancelled) return;
        setBoards(Array.isArray(response.data) ? response.data : []);
      } catch (err) {
        if (cancelled) return;
        console.error('Failed to load boards:', err);
        setError(describeError(err, 'Unable to load lecture boards. Ensure the backend server is running.'));
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    fetchBoards();

    return () => {
      cancelled = true;
    };
  }, []);

  // Handle ESC key for modal
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (!isDeleting) {
          setBoardToDelete(null);
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDeleting]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    api
      .get('/boards')
      .then((res) => {
        setBoards(Array.isArray(res.data) ? res.data : []);
      })
      .catch((err) => {
        console.error('Failed to reload boards:', err);
        setError(describeError(err, 'Unable to load lecture boards. Ensure the backend server is running.'));
      })
      .finally(() => {
        setLoading(false);
      });
  };

  const handleCopyShareLink = async (e, boardId) => {
    e.stopPropagation();
    const shareUrl = `${window.location.origin}/view/${boardId}`;

    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = shareUrl;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }

      setCopiedId(boardId);
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = setTimeout(() => setCopiedId(null), 2000);

      showToast('Student view link copied to clipboard!');
    } catch (err) {
      console.error('Failed to copy link:', err);
      showToast('Failed to copy share link', 'error');
    }
  };

  const promptDeleteBoard = (e, board) => {
    e.stopPropagation();
    setBoardToDelete(board);
  };

  const confirmDeleteBoard = async () => {
    if (!boardToDelete) return;
    setIsDeleting(true);

    try {
      await api.delete(`/boards/${boardToDelete._id}`);
      setBoards((prev) => prev.filter((b) => b._id !== boardToDelete._id));
      showToast('Board deleted successfully');
      setBoardToDelete(null);
    } catch (err) {
      console.error('Failed to delete board:', err);
      showToast('Failed to delete board. Please try again.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredAndSortedBoards = boards
    .filter((board) => {
      const title = board.title || 'Untitled Board';
      return title.toLowerCase().includes(searchQuery.toLowerCase());
    })
    .sort((a, b) => {
      if (sortBy === 'alphabetical') {
        const titleA = (a.title || 'Untitled Board').toLowerCase();
        const titleB = (b.title || 'Untitled Board').toLowerCase();
        return titleA.localeCompare(titleB);
      }
      if (sortBy === 'oldest') {
        return new Date(a.updatedAt || 0) - new Date(b.updatedAt || 0);
      }
      return new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0);
    });

  const sessionCountText = `${boards.length} ${boards.length === 1 ? 'session' : 'sessions'}`;

  return (
    <div className="dashboard-page">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`dashboard-toast ${toast.type === 'error' ? 'toast-error' : 'toast-success'}`}
          role="status"
          aria-live="polite"
        >
          {toast.type === 'error' ? (
            <AlertCircle className="toast-icon" size={16} />
          ) : (
            <CheckCircle2 className="toast-icon" size={16} />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Header Bar */}
      <header className="dashboard-header">
        <div className="dashboard-header-inner">
          <div className="brand-lockup">
            <BrandMark size={28} />
            <span className="brand-title-text">GFG Draw</span>
            <span className="brand-divider" aria-hidden="true">/</span>
            <div className="workspace-pill">
              <span className="status-dot-pulse" aria-hidden="true" />
              <span>{user ? `${user.name}’s boards` : 'Instructor workspace'}</span>
            </div>
          </div>

          <div className="header-right-actions">
            <button
              type="button"
              className="theme-toggle-btn"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <button
              type="button"
              onClick={() => navigate('/canvas')}
              className="header-secondary-btn"
              title="Launch Infinite Whiteboard (JSON Canvas 1.0 + Realtime Multiplayer)"
            >
              <Layers size={15} />
              <span>Infinite Canvas</span>
            </button>

            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login', { replace: true });
              }}
              className="header-secondary-btn"
              title={user ? `Logged in as ${user.email}` : undefined}
            >
              <LogOut size={15} />
              <span>Log out</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/board/new')}
              className="create-board-btn"
            >
              <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
              <span>New board</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="dashboard-main">
        <div className="dashboard-container">
          {/* Hero */}
          <section className="dashboard-hero">
            <div className="hero-copy">
              <span className="hero-eyebrow">
                <LayoutGrid size={13} />
                Workspace
              </span>
              <h1 className="hero-title">Lecture whiteboards</h1>
              <p className="hero-subtitle">
                Interactive drawings, blueprints, and live lecture visual aids for your students.
              </p>
            </div>

            <div className="quick-start-grid">
              <button type="button" className="quick-start-card" onClick={() => navigate('/board/new')}>
                <span className="quick-start-icon is-accent">
                  <PenLine size={18} />
                </span>
                <span className="quick-start-text">
                  <span className="quick-start-title">New lecture board</span>
                  <span className="quick-start-desc">Arrays, trees, walkthroughs & a student link</span>
                </span>
                <ArrowRight size={16} className="quick-start-arrow" />
              </button>
              <button type="button" className="quick-start-card" onClick={() => navigate('/canvas')}>
                <span className="quick-start-icon">
                  <InfinityIcon size={18} />
                </span>
                <span className="quick-start-text">
                  <span className="quick-start-title">Infinite canvas</span>
                  <span className="quick-start-desc">Realtime multiplayer drafting studio</span>
                </span>
                <ArrowRight size={16} className="quick-start-arrow" />
              </button>
            </div>
          </section>

          {/* Action / Filter Strip */}
          <section className="dashboard-toolbar">
            <div className="toolbar-headline">
              <div className="headline-text-group">
                <h2 className="toolbar-title">All boards</h2>
                <span className="sessions-count-pill">{sessionCountText}</span>
              </div>
            </div>

            <div className="toolbar-controls">
              <div className="search-field">
                <Search className="search-field-icon" size={15} aria-hidden="true" />
                <input
                  type="text"
                  placeholder="Search boards…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="search-field-input"
                  aria-label="Search boards by title"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="search-clear-action"
                    aria-label="Clear search"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              <div className="sort-control">
                <label htmlFor="board-sort-select" className="sort-label">Sort</label>
                <div className="sort-select-wrapper">
                  <select
                    id="board-sort-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="sort-select"
                    aria-label="Sort lecture boards"
                  >
                    <option value="recent">Most recent</option>
                    <option value="alphabetical">Title A–Z</option>
                    <option value="oldest">Oldest first</option>
                  </select>
                  <ChevronDown className="sort-caret" size={14} aria-hidden="true" />
                </div>
              </div>
            </div>
          </section>

          {/* Loading Skeleton State */}
          {loading && (
            <div className="boards-grid">
              {[1, 2, 3, 4, 5, 6].map((item) => (
                <div key={item} className="skeleton-card" aria-hidden="true">
                  <div className="skeleton-preview shimmer" />
                  <div className="skeleton-body">
                    <div className="skeleton-title shimmer" />
                    <div className="skeleton-subtitle shimmer" />
                    <div className="skeleton-footer shimmer" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Connection Error State */}
          {!loading && error && (
            <div className="status-banner">
              <div className="banner-icon-wrap" aria-hidden="true">
                <AlertCircle size={18} />
              </div>
              <div className="banner-content">
                <h3 className="banner-title">Failed to load boards</h3>
                <p className="banner-text">{error}</p>
                <button type="button" onClick={handleRetry} className="banner-action-btn">
                  Retry connection
                </button>
              </div>
            </div>
          )}

          {/* Empty State - No boards in database */}
          {!loading && !error && boards.length === 0 && (
            <div className="empty-state-card">
              <div className="empty-state-art" aria-hidden="true">
                <div className="empty-art-circle">
                  <Shapes size={30} strokeWidth={1.75} />
                </div>
              </div>
              <h2 className="empty-state-title">No lecture boards yet</h2>
              <p className="empty-state-text">
                Your workspace is ready. Launch a new drawing canvas to prepare sketches, architectural blueprints, or code walkthroughs.
              </p>
              <button type="button" onClick={() => navigate('/board/new')} className="create-board-btn">
                <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
                <span>Create your first board</span>
              </button>
            </div>
          )}

          {/* Empty State - Search Query Yielded 0 Matches */}
          {!loading && !error && boards.length > 0 && filteredAndSortedBoards.length === 0 && (
            <div className="empty-search-card">
              <div className="empty-search-icon" aria-hidden="true">
                <SearchX size={22} />
              </div>
              <h3 className="empty-search-title">No matching boards</h3>
              <p className="empty-search-desc">
                Nothing matched &ldquo;{searchQuery}&rdquo;. Try another term or clear the filter.
              </p>
              <button type="button" onClick={() => setSearchQuery('')} className="clear-search-action-btn">
                Clear search
              </button>
            </div>
          )}

          {/* Board Cards Grid */}
          {!loading && !error && filteredAndSortedBoards.length > 0 && (
            <div className="boards-grid">
              {filteredAndSortedBoards.map((board) => {
                const elementCount = board.elementCount ?? 0;
                const isCopied = copiedId === board._id;

                return (
                  <div
                    key={board._id}
                    className="board-card"
                    tabIndex={0}
                    onClick={() => navigate(`/board/${board._id}`)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(`/board/${board._id}`);
                      }
                    }}
                    role="button"
                    aria-label={`Open board: ${board.title || 'Untitled Board'}`}
                  >
                    {/* Card Preview */}
                    <div className="board-card-thumbnail">
                      <div className="canvas-grid-art" aria-hidden="true" />
                      {board.thumbnailUrl ? (
                        <img
                          className="board-card-preview"
                          src={resolveAssetUrl(board.thumbnailUrl)}
                          alt=""
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="board-thumbnail-empty" aria-hidden="true">
                          <PenLine size={18} />
                          <span>{elementCount === 0 ? 'Empty board' : 'Open to see a preview'}</span>
                        </div>
                      )}
                      <div className="thumbnail-badge-row">
                        <span className="elements-count-badge">
                          {elementCount} {elementCount === 1 ? 'element' : 'elements'}
                        </span>
                      </div>

                      {/* Quick Actions (Copy & Delete) */}
                      <div className="card-quick-actions">
                        <button
                          type="button"
                          className={`card-action-icon-btn ${isCopied ? 'is-copied' : ''}`}
                          onClick={(e) => handleCopyShareLink(e, board._id)}
                          aria-label="Copy Share Link"
                          title={isCopied ? 'Link copied!' : 'Copy student link'}
                        >
                          {isCopied ? <Check size={14} strokeWidth={2.5} /> : <Share2 size={14} />}
                        </button>

                        <button
                          type="button"
                          className="card-action-icon-btn btn-danger"
                          onClick={(e) => promptDeleteBoard(e, board)}
                          aria-label="Delete Board"
                          title="Delete board"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="board-card-body">
                      <div className="board-card-main-info">
                        <h3 className="board-card-title" title={board.title || 'Untitled Board'}>
                          {board.title?.trim() || 'Untitled Board'}
                        </h3>
                        <div className="board-card-timestamp">
                          <Clock size={12} />
                          <span>{formatFriendlyDate(board.updatedAt)}</span>
                        </div>
                      </div>
                      <span className="open-canvas-link" aria-hidden="true">
                        <span>Open</span>
                        <ArrowRight className="open-canvas-arrow" size={14} />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* Delete Confirmation Modal */}
      {boardToDelete && (
        <div
          className="modal-backdrop"
          onClick={() => {
            if (!isDeleting) setBoardToDelete(null);
          }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-dialog-title"
        >
          <div className="modal-surface" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-danger-icon" aria-hidden="true">
                <Trash2 size={18} />
              </div>
              <div className="modal-title-group">
                <h3 id="delete-dialog-title" className="modal-title">Delete board?</h3>
                <p className="modal-description">
                  <strong className="modal-highlight">
                    &ldquo;{boardToDelete.title || 'Untitled Board'}&rdquo;
                  </strong>{' '}
                  will be permanently deleted. Students with the link will lose access. This action cannot be undone.
                </p>
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="modal-btn-cancel"
                onClick={() => setBoardToDelete(null)}
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="modal-btn-delete"
                onClick={confirmDeleteBoard}
                disabled={isDeleting}
              >
                {isDeleting && <span className="ui-spinner" style={{ width: 13, height: 13 }} />}
                {isDeleting ? 'Deleting…' : 'Delete board'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Dashboard;
