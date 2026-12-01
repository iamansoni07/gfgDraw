import { ChevronLeft, ChevronRight, Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import { WalkthroughStep } from '../types/board';
import { STUDIO_FOOTER_H } from '../ui/layout';

interface WalkthroughPlayerProps {
  theme: 'light' | 'dark';
  steps: WalkthroughStep[];
  index: number;
  playing: boolean;
  speed: 1 | 2;
  exitLabel: string;
  isReplay: boolean;
  onGo: (index: number) => void;
  onTogglePlay: () => void;
  onToggleSpeed: () => void;
  onExit: () => void;
}

export function WalkthroughPlayer(props: WalkthroughPlayerProps) {
  const { steps, index, playing } = props;
  const step = steps[index];
  const last = steps.length - 1;
  const btn = `p-1.5 rounded hover:bg-[var(--ui-hover)] disabled:opacity-30 disabled:pointer-events-none`;

  return (
    <div
      className="fixed left-1/2 -translate-x-1/2 z-40 flex flex-col items-center gap-2 pointer-events-none w-[min(640px,calc(100vw-32px))]"
      style={{ bottom: STUDIO_FOOTER_H + 12 }}
    >
      {step && (step.note || !props.isReplay) && (
        <div
          role="status"
          aria-live="polite"
          className={`pointer-events-auto max-w-full px-4 py-2 rounded-lg border shadow-lg text-sm text-center bg-[var(--ui-surface-glass)] border-[var(--ui-border)] text-[var(--ui-text)]`}
        >
          <span className="font-semibold">{step.title}</span>
          {step.note && <span className="block text-xs mt-0.5 opacity-80 whitespace-pre-wrap">{step.note}</span>}
        </div>
      )}
      <div
        role="toolbar"
        aria-label="Walkthrough controls"
        className={`pointer-events-auto flex items-center gap-1 px-2 py-1.5 rounded-full border shadow-xl bg-[var(--ui-surface)] border-[var(--ui-border)] text-[var(--ui-text-2)]`}
      >
        <button type="button" className={btn} onClick={() => props.onGo(0)} disabled={index === 0} aria-label="First step">
          <SkipBack className="w-4 h-4" />
        </button>
        <button type="button" className={btn} onClick={() => props.onGo(index - 1)} disabled={index === 0} aria-label="Previous step">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="px-2 text-xs font-mono tabular-nums whitespace-nowrap" aria-live="polite">
          {props.isReplay ? 'Drawing' : 'Step'} {index + 1} / {steps.length}
        </span>
        <button type="button" className={btn} onClick={() => props.onGo(index + 1)} disabled={index === last} aria-label="Next step">
          <ChevronRight className="w-4 h-4" />
        </button>
        <button type="button" className={btn} onClick={() => props.onGo(last)} disabled={index === last} aria-label="Last step">
          <SkipForward className="w-4 h-4" />
        </button>
        <span className={`w-px h-5 mx-1 bg-[var(--ui-border)]`} />
        <button
          type="button"
          onClick={props.onTogglePlay}
          className="p-1.5 rounded-full bg-[var(--ui-accent)] hover:bg-[var(--ui-accent-hover)] text-white"
          aria-label={playing ? 'Pause' : 'Play'}
        >
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
        </button>
        <button type="button" className={`${btn} text-xs font-mono font-semibold w-9`} onClick={props.onToggleSpeed} aria-label="Playback speed">
          {props.speed}x
        </button>
        <span className={`w-px h-5 mx-1 bg-[var(--ui-border)]`} />
        <button type="button" className={`${btn} flex items-center gap-1 text-xs font-medium px-2`} onClick={props.onExit}>
          <X className="w-3.5 h-3.5" /> {props.exitLabel}
        </button>
      </div>
    </div>
  );
}

export default WalkthroughPlayer;
