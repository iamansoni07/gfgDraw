import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Excalidraw } from '@excalidraw/excalidraw';
import '@excalidraw/excalidraw/index.css';
import axios from 'axios';
import { DSA_TEMPLATES } from '../utils/dsaTemplates';

import { API_URL } from '../config';
import {
  ArrowLeft,
  Sun,
  Moon,
  Check,
  Share2,
  SkipBack,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  LayoutTemplate,
  Eye,
} from 'lucide-react';
import { BrandMark } from '../ui/BrandMark';

const uiOptions = {
  canvasActions: {
    toggleTheme: false,
    export: false,
    loadScene: false,
    saveToActiveFile: false,
    clearCanvas: false,
    changeViewBackgroundColor: false,
  },
};

function Whiteboard({ readOnly = false, theme = 'light', onToggleTheme }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [title, setTitle] = useState('Untitled Board');
  const [excalidrawAPI, setExcalidrawAPI] = useState(null);
  const [saveStatus, setSaveStatus] = useState('idle');
  const [copyStatus, setCopyStatus] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);

  // Playback state (active when readOnly is true and allElements.length > 0)
  const [allElements, setAllElements] = useState([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);

  // Synchronize canvas background color according to theme
  const canvasDefaults = {
    viewBackgroundColor: theme === 'dark' ? '#FFFFFF' : '#F8F9FA',
    gridModeEnabled: false,
  };

  useEffect(() => {
    if (!id || id === 'new') {
      return;
    }

    let cancelled = false;

    const fetchBoard = async () => {
      try {
        const response = await axios.get(`${API_URL}/${id}`);
        if (cancelled) {
          return;
        }

        const rawElements = response.data.elements || [];
        const validElements = rawElements.filter((el) => !el.isDeleted);

        setTitle(response.data.title || 'Untitled Board');
        setAllElements(validElements);

        if (readOnly) {
          setCurrentStep(validElements.length);
          setIsPlaying(false);
        }

        if (excalidrawAPI) {
          excalidrawAPI.updateScene({
            elements: readOnly ? validElements : rawElements,
            appState: {
              viewBackgroundColor: theme === 'dark' ? '#FFFFFF' : '#F8F9FA',
            },
          });
        }
      } catch (error) {
        console.error('Failed to load board:', error);
      }
    };

    fetchBoard();

    return () => {
      cancelled = true;
    };
  }, [id, excalidrawAPI, readOnly]);

  // Synchronize canvas background color with theme changes
  useEffect(() => {
    if (!excalidrawAPI) {
      return;
    }
    excalidrawAPI.updateScene({
      appState: {
        viewBackgroundColor: theme === 'dark' ? '#FFFFFF' : '#F8F9FA',
      },
    });
  }, [theme, excalidrawAPI]);

  // In readOnly mode, slice elements according to currentStep
  useEffect(() => {
    if (!readOnly || !excalidrawAPI) {
      return;
    }
    excalidrawAPI.updateScene({
      elements: allElements.slice(0, currentStep),
    });
  }, [currentStep, allElements, readOnly, excalidrawAPI]);

  // Timer interval for playback
  useEffect(() => {
    if (!isPlaying || !readOnly || allElements.length === 0) {
      return;
    }

    const intervalTime = playbackSpeed === 2 ? 300 : 600;
    const timer = window.setInterval(() => {
      setCurrentStep((prevStep) => {
        const nextStep = prevStep + 1;
        if (nextStep >= allElements.length) {
          setIsPlaying(false);
          return allElements.length;
        }
        return nextStep;
      });
    }, intervalTime);

    return () => window.clearInterval(timer);
  }, [isPlaying, readOnly, playbackSpeed, allElements.length]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (currentStep >= allElements.length) {
      setCurrentStep(0);
    }
    setIsPlaying(true);
  };

  const handleStepBack = () => {
    setIsPlaying(false);
    setCurrentStep((prev) => Math.max(0, prev - 1));
  };

  const handleStepForward = () => {
    setIsPlaying(false);
    setCurrentStep((prev) => Math.min(allElements.length, prev + 1));
  };

  const handleReset = () => {
    setIsPlaying(false);
    setCurrentStep(0);
  };

  const handleShowAll = () => {
    setIsPlaying(false);
    setCurrentStep(allElements.length);
  };

  const handleToggleSpeed = () => {
    setPlaybackSpeed((prev) => (prev === 1 ? 2 : 1));
  };

  const handleSliderChange = (event) => {
    setIsPlaying(false);
    setCurrentStep(Number(event.target.value));
  };

  const saveToServer = useCallback(async () => {
    const elements = excalidrawAPI?.getSceneElements() ?? [];
    setSaveStatus('saving');

    try {
      if (id && id !== 'new') {
        await axios.put(`${API_URL}/${id}`, { title, elements });
      } else {
        const response = await axios.post(API_URL, {
          title,
          elements,
          isPublic: true,
        });
        navigate(`/board/${response.data._id}`, { replace: true });
      }

      setSaveStatus('saved');
      window.setTimeout(() => setSaveStatus('idle'), 1600);
    } catch (error) {
      console.error('Failed to save board:', error);
      setSaveStatus('error');
      window.setTimeout(() => setSaveStatus('idle'), 2000);
    }
  }, [excalidrawAPI, id, navigate, title]);

  const getViewportCenter = useCallback(() => {
    const appState = excalidrawAPI?.getAppState?.();
    if (!appState) {
      return { centerX: 0, centerY: 0 };
    }

    const zoom = appState.zoom?.value ?? 1;
    const width = appState.width ?? 0;
    const height = appState.height ?? 0;
    const centerX = width / (2 * zoom) - (appState.scrollX ?? 0);
    const centerY = height / (2 * zoom) - (appState.scrollY ?? 0);
    return { centerX, centerY };
  }, [excalidrawAPI]);

  const insertTemplate = useCallback(
    (generator) => {
      if (!excalidrawAPI || readOnly) {
        return;
      }

      const { centerX, centerY } = getViewportCenter();
      const created = generator(centerX, centerY);
      const existing = excalidrawAPI.getSceneElements() ?? [];
      excalidrawAPI.updateScene({
        elements: [...existing, ...created],
      });
    },
    [excalidrawAPI, getViewportCenter, readOnly],
  );

  const handleShareLink = async () => {
    const shareUrl = `${window.location.origin}/view/${id}`;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = shareUrl;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }
      setCopyStatus(true);
      window.setTimeout(() => setCopyStatus(false), 2000);
    } catch (err) {
      console.error('Failed to copy share link:', err);
    }
  };

  const saveLabel =
    saveStatus === 'saving'
      ? 'Saving...'
      : saveStatus === 'saved'
        ? 'Saved!'
        : saveStatus === 'error'
          ? 'Save failed'
          : 'Save Board';

  return (
    <div className={`whiteboard${readOnly ? ' is-readonly' : ''}`}>
      <header className="app-header">
        <div className="header-left">
          {!readOnly && (
            <>
              <Link
                to="/"
                className="back-to-dashboard-btn"
                title="Back to Dashboard"
                aria-label="Back to Dashboard"
              >
                <ArrowLeft className="back-icon" size={16} aria-hidden="true" />
                <span>Dashboard</span>
              </Link>
              <span className="header-divider" aria-hidden="true" />
            </>
          )}

          <div className="brand">
            <BrandMark size={26} />
            {readOnly ? (
              <h1 className="board-title-static" title={title}>
                {title}
              </h1>
            ) : (
              <input
                className="board-title-input"
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                aria-label="Board title"
              />
            )}
          </div>
        </div>

        <div className="header-actions">
          {/* Theme Toggle Button */}
          {onToggleTheme && (
            <button
              type="button"
              className="theme-toggle-btn"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          )}

          {readOnly ? (
            <span className="student-view-badge">
              <Eye size={14} aria-hidden="true" />
              Student view · read-only
            </span>
          ) : (
            <>
              {id && id !== 'new' && (
                <button
                  className={`share-link-btn${copyStatus ? ' is-copied' : ''}`}
                  type="button"
                  onClick={handleShareLink}
                  aria-label="Share student link"
                >
                  {copyStatus ? <Check className="btn-icon" size={15} aria-hidden="true" /> : <Share2 className="btn-icon" size={15} aria-hidden="true" />}
                  <span>{copyStatus ? 'Link copied' : 'Share link'}</span>
                </button>
              )}

              <button
                className={`save-board-btn${saveStatus === 'saved' ? ' is-saved' : ''}`}
                type="button"
                onClick={saveToServer}
                disabled={saveStatus === 'saving'}
              >
                {saveLabel}
              </button>
            </>
          )}
        </div>
      </header>

      <div className="canvas-stage">
        <Excalidraw
          excalidrawAPI={(api) => setExcalidrawAPI(api)}
          UIOptions={uiOptions}
          initialData={{ appState: canvasDefaults }}
          gridModeEnabled={false}
          welcomeScreen={false}
          theme={theme === 'dark' ? 'dark' : 'light'}
          viewModeEnabled={readOnly}
        />

        {readOnly && allElements.length > 0 && (
          <nav className="playback-dock" aria-label="Sequential stroke playback">
            <div className="playback-controls-group">
              <button
                type="button"
                className="playback-btn playback-reset-btn"
                onClick={handleReset}
                disabled={currentStep === 0}
                title="Reset (0)"
                aria-label="Reset to step 0"
              >
                <SkipBack size={15} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="playback-btn playback-step-btn"
                onClick={handleStepBack}
                disabled={currentStep === 0}
                title="Step Back (-1)"
                aria-label="Step Back"
              >
                <ChevronLeft size={17} aria-hidden="true" />
              </button>

              <button
                type="button"
                className={`playback-btn playback-play-btn${isPlaying ? ' is-playing' : ''}`}
                onClick={handleTogglePlay}
                title={isPlaying ? 'Pause' : 'Play'}
                aria-label={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? (
                  <Pause size={15} fill="currentColor" aria-hidden="true" />
                ) : (
                  <Play size={15} fill="currentColor" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                className="playback-btn playback-step-btn"
                onClick={handleStepForward}
                disabled={currentStep >= allElements.length}
                title="Step Forward (+1)"
                aria-label="Step Forward"
              >
                <ChevronRight size={17} aria-hidden="true" />
              </button>

              <button
                type="button"
                className="playback-btn playback-show-all-btn"
                onClick={handleShowAll}
                disabled={currentStep === allElements.length}
                title="Show All"
                aria-label="Show All elements"
              >
                Show all
              </button>
            </div>

            <span className="playback-divider" aria-hidden="true" />

            <div className="playback-scrubber-group">
              <input
                type="range"
                className="playback-slider"
                min={0}
                max={allElements.length}
                value={currentStep}
                onChange={handleSliderChange}
                onMouseDown={() => setIsPlaying(false)}
                onTouchStart={() => setIsPlaying(false)}
                aria-label="Replay scrub slider"
              />
              <span className="playback-counter-badge">
                Step {currentStep} / {allElements.length}
              </span>
            </div>

            <span className="playback-divider" aria-hidden="true" />

            <div className="playback-speed-group">
              <button
                type="button"
                className="playback-btn playback-speed-btn"
                onClick={handleToggleSpeed}
                title={`Playback speed: ${playbackSpeed}x (click to toggle)`}
                aria-label={`Playback speed ${playbackSpeed}x`}
              >
                {playbackSpeed}x
              </button>
            </div>
          </nav>
        )}

        {!readOnly && (
          <div className="dsa-templates-root">
            <button
              type="button"
              className={`dsa-templates-toggle${templatesOpen ? ' is-open' : ''}`}
              onClick={() => setTemplatesOpen((open) => !open)}
              aria-expanded={templatesOpen}
              aria-controls="dsa-templates-drawer"
            >
              <LayoutTemplate size={16} aria-hidden="true" />
              <span>DSA templates</span>
            </button>

            {templatesOpen && (
              <aside
                id="dsa-templates-drawer"
                className="dsa-templates-drawer"
                aria-label="DSA templates"
              >
                <p className="dsa-templates-hint">
                  Insert a starter diagram at the center of the current view.
                </p>
                <ul className="dsa-templates-list">
                  {DSA_TEMPLATES.map((template) => (
                    <li key={template.id} className="dsa-template-item">
                      <div className="dsa-template-copy">
                        <span className="dsa-template-category">{template.category}</span>
                        <h3 className="dsa-template-name">{template.name}</h3>
                        <p className="dsa-template-desc">{template.description}</p>
                      </div>
                      <button
                        type="button"
                        className="dsa-template-insert-btn"
                        onClick={() => insertTemplate(template.generator)}
                      >
                        Insert
                      </button>
                    </li>
                  ))}
                </ul>
              </aside>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default Whiteboard;
