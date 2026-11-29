import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  X,
  Play,
  Pause,
} from 'lucide-react';
import { CanvasNode, Camera } from '../types/canvas';

interface PresentationOverlayProps {
  frames: CanvasNode[];
  activeSlideIndex: number;
  onNextSlide: () => void;
  onPrevSlide: () => void;
  onGoToSlide: (index: number) => void;
  onExit: () => void;
  theme: 'light' | 'dark';
}

export const PresentationOverlay: React.FC<PresentationOverlayProps> = ({
  frames,
  activeSlideIndex,
  onNextSlide,
  onPrevSlide,
  onGoToSlide,
  onExit,
  theme,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);

  const totalSlides = frames.length;
  const currentFrame = frames[activeSlideIndex];
  const slideTitle = currentFrame?._ext?.frameTitle || currentFrame?.text || `Slide ${activeSlideIndex + 1}`;

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        onNextSlide();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        onPrevSlide();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onExit();
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onNextSlide, onPrevSlide, onExit]);

  // Auto-play timer
  useEffect(() => {
    if (!isAutoPlaying) return;
    const interval = setInterval(() => {
      onNextSlide();
    }, 4000);
    return () => clearInterval(interval);
  }, [isAutoPlaying, onNextSlide]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const progressPercent = totalSlides > 0 ? ((activeSlideIndex + 1) / totalSlides) * 100 : 0;

  return (
    <div className="fixed inset-0 z-50 pointer-events-none select-none flex flex-col justify-between">
      {/* Top bar: slide title & exit button */}
      <div className="flex items-start justify-between gap-3 p-4">
        <div className="ui-floating pointer-events-auto flex items-center gap-2.5 h-9 pl-3 pr-3.5 min-w-0 !rounded-full text-[13px]">
          <span className="ui-live-dot" />
          <span className="text-[12px] font-medium text-[var(--ui-accent-text)] shrink-0">Presenting</span>
          <span className="ui-divider-v !h-3.5" />
          <span className="truncate max-w-[40vw] sm:max-w-[320px] font-medium text-[var(--ui-text)]">{slideTitle}</span>
        </div>

        <button
          type="button"
          onClick={onExit}
          title="Exit presentation (Esc)"
          className="ui-floating pointer-events-auto flex items-center gap-2 h-9 pl-3 pr-2 !rounded-full text-[13px] font-medium text-[var(--ui-text-2)] hover:text-[var(--ui-text)] transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
          <span>Exit</span>
          <span className="ui-kbd">Esc</span>
        </button>
      </div>

      {/* Floating bottom presentation HUD */}
      <div className="flex flex-col items-center pb-6 px-4">
        <div className="ui-floating pointer-events-auto relative overflow-hidden flex items-center gap-1 p-1.5 !rounded-full">
          {/* Previous Slide */}
          <button
            type="button"
            onClick={onPrevSlide}
            disabled={activeSlideIndex <= 0}
            title="Previous slide (Left arrow)"
            aria-label="Previous slide"
            className="ui-icon-btn !rounded-full"
          >
            <ChevronLeft />
          </button>

          {/* Slide Progress Counter */}
          <div className="flex items-center gap-1 px-2 min-w-[56px] justify-center font-mono text-[12.5px] tabular-nums">
            <span className="font-semibold text-[var(--ui-text)]">{activeSlideIndex + 1}</span>
            <span className="text-[var(--ui-text-3)]">/</span>
            <span className="text-[var(--ui-text-3)]">{totalSlides}</span>
          </div>

          {/* Next Slide */}
          <button
            type="button"
            onClick={onNextSlide}
            disabled={activeSlideIndex >= totalSlides - 1}
            title="Next slide (Right arrow / Space)"
            aria-label="Next slide"
            className="ui-icon-btn !rounded-full"
          >
            <ChevronRight />
          </button>

          <span className="ui-divider-v mx-1 !h-4" />

          {/* Auto-play toggle */}
          <button
            type="button"
            onClick={() => setIsAutoPlaying(!isAutoPlaying)}
            title={isAutoPlaying ? 'Pause slideshow' : 'Auto-advance slides'}
            aria-label={isAutoPlaying ? 'Pause slideshow' : 'Auto-advance slides'}
            className={`ui-icon-btn !rounded-full${isAutoPlaying ? ' is-active' : ''}`}
          >
            {isAutoPlaying ? <Pause /> : <Play />}
          </button>

          {/* Fullscreen Toggle */}
          <button
            type="button"
            onClick={toggleFullscreen}
            title="Toggle fullscreen (F)"
            aria-label="Toggle fullscreen"
            className="ui-icon-btn !rounded-full"
          >
            {isFullscreen ? <Minimize /> : <Maximize />}
          </button>

          {/* Progress hairline */}
          <div className="absolute left-4 right-4 bottom-0 h-[2px] rounded-full bg-[var(--ui-border-subtle)] overflow-hidden">
            <div
              className="h-full bg-[var(--ui-accent)] transition-all duration-300 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
