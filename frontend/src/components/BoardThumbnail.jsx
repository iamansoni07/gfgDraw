import React, { useEffect, useRef, useState } from 'react';
import { exportToSvg, restoreElements } from '@excalidraw/excalidraw';
import { PenLine } from 'lucide-react';

/**
 * Live preview of a saved board, rendered from its real Excalidraw elements.
 * Rendering is deferred until the card scrolls into view so long board lists
 * stay fast.
 */
function BoardThumbnail({ elements, theme = 'light' }) {
  const hostRef = useRef(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === 'undefined');
  const [failed, setFailed] = useState(false);

  const drawable = Array.isArray(elements) ? elements.filter((el) => el && !el.isDeleted) : [];
  const isEmpty = drawable.length === 0;

  // Only render once the thumbnail is near the viewport.
  useEffect(() => {
    const node = hostRef.current;
    if (!node || visible) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    io.observe(node);
    return () => io.disconnect();
  }, [visible, isEmpty]);

  useEffect(() => {
    if (!visible || isEmpty) return undefined;
    let cancelled = false;
    const node = hostRef.current;

    Promise.resolve()
      .then(() =>
        exportToSvg({
          // Normalise older / partial saved data the same way the editor does on load.
          elements: restoreElements(drawable, null),
          appState: {
            exportBackground: false,
            exportWithDarkMode: theme === 'dark',
            viewBackgroundColor: 'transparent',
          },
          files: null,
          exportPadding: 12,
        })
      )
      .then((svg) => {
        if (cancelled || !node) return;
        svg.removeAttribute('width');
        svg.removeAttribute('height');
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        svg.setAttribute('aria-hidden', 'true');
        svg.classList.add('board-thumbnail-svg');
        node.replaceChildren(svg);
        setFailed(false);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
    // drawable is derived from elements; re-render only when inputs change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, elements, theme, isEmpty]);

  return (
    <>
      <div className="canvas-grid-art" aria-hidden="true" />
      {isEmpty || failed ? (
        <div className="board-thumbnail-empty" aria-hidden="true">
          <PenLine size={18} />
          <span>{failed ? 'Preview unavailable' : 'Empty board'}</span>
        </div>
      ) : (
        <div ref={hostRef} className="board-thumbnail-preview" aria-hidden="true" />
      )}
    </>
  );
}

export default React.memo(BoardThumbnail);
