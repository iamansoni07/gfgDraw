import { useCallback, useEffect, useRef } from 'react';
import type { YjsStore } from '../store/yjsStore';
import { renderThumbnail } from '../engine/thumbnail';

// Wait for a pause in drawing, and upload at most this often while editing.
const QUIET_MS = 4000;
const MIN_INTERVAL_MS = 30000;

/**
 * Keeps the dashboard preview of a lecture board up to date: renders the
 * first page and uploads it after edits (throttled), right away when the
 * board has no preview yet, and on demand via `flush` (e.g. leaving the board).
 * Failures are silent; the next edit tries again.
 */
export function useBoardThumbnail(options: {
  store: YjsStore | null;
  upload?: (image: Blob) => Promise<void>;
  enabled: boolean;
  hasThumbnail: boolean;
}) {
  const { store, upload, enabled, hasThumbnail } = options;
  const dirtyRef = useRef(!hasThumbnail);
  const hasThumbnailRef = useRef(hasThumbnail);
  const lastUploadRef = useRef(0);
  const busyRef = useRef<Promise<void> | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const run = useCallback(async () => {
    if (!store || !upload || !enabled || !dirtyRef.current) return;
    if (busyRef.current) return busyRef.current;
    dirtyRef.current = false;
    const work = (async () => {
      try {
        const page = store.getFirstPageId();
        const nodes = store.getPageNodes(page);
        // A new, still-empty board doesn't need a blank preview.
        if (!hasThumbnailRef.current && Object.keys(nodes).length === 0) return;
        const blob = await renderThumbnail(nodes, store.getPageEdges(page));
        if (!blob) return;
        await upload(blob);
        hasThumbnailRef.current = true;
        lastUploadRef.current = Date.now();
      } catch {
        dirtyRef.current = true;
      }
    })();
    busyRef.current = work;
    try {
      await work;
    } finally {
      busyRef.current = null;
    }
  }, [store, upload, enabled]);

  const schedule = useCallback(
    (delay: number) => {
      if (timerRef.current !== null) return;
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        void run();
      }, delay);
    },
    [run],
  );

  useEffect(() => {
    if (!store || !enabled || !upload) return undefined;
    const onUpdate = (_update: Uint8Array, origin: unknown) => {
      if (origin === 'load') return;
      dirtyRef.current = true;
      schedule(Math.max(QUIET_MS, lastUploadRef.current + MIN_INTERVAL_MS - Date.now()));
    };
    store.doc.on('update', onUpdate);
    // Boards without a preview (new, or converted from the old editor) get one shortly after opening.
    if (dirtyRef.current) schedule(1500);
    return () => {
      store.doc.off('update', onUpdate);
      clearTimer();
      // Leaving the board some other way than the Back button: best effort.
      if (dirtyRef.current) void run();
    };
  }, [store, enabled, upload, schedule, run]);

  const flush = useCallback(async () => {
    clearTimer();
    await run();
  }, [run]);

  return { flush };
}
