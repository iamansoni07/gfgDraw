import { useCallback, useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';

export interface RadialTool {
  id: string;
  label: string;
  /** Letter keys that pick this item while the wheel is open (first one is shown). */
  keys: string[];
  Icon: LucideIcon;
}

interface RadialToolMenuProps {
  tools: RadialTool[];
  activeId: string;
  onSelect: (id: string) => void;
  enabled: boolean;
}

const BUTTON = 48;
const MIN_RADIUS = 104;
const GAP = 10;

const isTypingTarget = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));

function swallow(event: KeyboardEvent) {
  event.preventDefault();
  event.stopImmediatePropagation();
}

/**
 * Press F to open the tools in a ring around the pointer; pick one with a
 * click or its letter. F, Esc or a click outside closes it.
 */
export function RadialToolMenu({ tools, activeId, onSelect, enabled }: RadialToolMenuProps) {
  const [menu, setMenu] = useState<{ x: number; y: number; activeId: string } | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);

  const radius = Math.max(MIN_RADIUS, ((BUTTON + GAP) * tools.length) / (2 * Math.PI));
  const ring = (radius + BUTTON / 2 + 12) * 2;
  const edge = ring / 2 + 8;

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      pointer.current = { x: event.clientX, y: event.clientY };
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  const close = useCallback(() => {
    setMenu(null);
    setHovered(null);
  }, []);

  // Runs inside the key or click handler on purpose: picking the image tool
  // opens a file picker, which browsers only allow during a user gesture.
  const select = useCallback(
    (id: string) => {
      close();
      onSelect(id);
    },
    [close, onSelect],
  );

  useEffect(() => {
    if (!enabled) {
      setMenu(null);
      return undefined;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      const key = event.key.toLowerCase();

      if (!menu) {
        if (key !== 'f' || event.shiftKey || event.repeat || isTypingTarget(event.target)) return;
        swallow(event);
        const { x, y } = pointer.current ?? { x: window.innerWidth / 2, y: window.innerHeight / 2 };
        const clamp = (value: number, max: number) => Math.min(Math.max(value, edge), max - edge);
        setMenu({ x: clamp(x, window.innerWidth), y: clamp(y, window.innerHeight), activeId });
        return;
      }

      swallow(event);
      if (event.repeat) return;
      if (key === 'f' || key === 'escape') {
        close();
        return;
      }
      const tool = tools.find((t) => t.keys.includes(key));
      if (tool) select(tool.id);
    };
    // Capture phase on window, so it runs before the editor's own shortcuts.
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [enabled, menu, tools, activeId, edge, select, close]);

  if (!menu) return null;

  const focused = tools.find((t) => t.id === (hovered ?? menu.activeId));

  return (
    <div
      className="radial-menu-backdrop"
      onPointerDown={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <div
        className="radial-menu"
        role="menu"
        aria-label="Tools"
        style={{ left: menu.x, top: menu.y, ['--ring' as string]: `${ring}px` }}
        onPointerDown={(event) => event.stopPropagation()}
      >
        <div className="radial-menu-ring" aria-hidden="true" />
        <div className="radial-menu-hub" aria-hidden="true">
          <span className="radial-menu-hub-label">{focused?.label ?? 'Tools'}</span>
          <span className="radial-menu-hub-hint">F or Esc to close</span>
        </div>
        {tools.map((tool, index) => {
          const angle = (index / tools.length) * 2 * Math.PI - Math.PI / 2;
          const isActive = tool.id === menu.activeId;
          const letter = tool.keys[0].toUpperCase();
          return (
            <button
              key={tool.id}
              type="button"
              role="menuitemradio"
              aria-checked={isActive}
              aria-label={`${tool.label} (${letter})`}
              className={`radial-menu-item${isActive ? ' is-active' : ''}`}
              style={{
                ['--x' as string]: `${(Math.cos(angle) * radius).toFixed(1)}px`,
                ['--y' as string]: `${(Math.sin(angle) * radius).toFixed(1)}px`,
                ['--i' as string]: index,
              }}
              onPointerEnter={() => setHovered(tool.id)}
              onPointerLeave={() => setHovered(null)}
              onClick={() => select(tool.id)}
            >
              <tool.Icon size={20} strokeWidth={1.75} aria-hidden="true" />
              <kbd className="radial-menu-key">{letter}</kbd>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default RadialToolMenu;
