import { useCallback, useEffect, useRef, useState } from 'react';
import { describeError, statusOf } from '../api/errors';
import type { YjsStore } from '../store/yjsStore';
import type { BoardContent } from '../types/board';

export type SaveBoard = (body: { title: string; content: BoardContent; elementCount: number }) => Promise<void>;

export type SaveState = 'saved' | 'pending' | 'saving' | 'retrying' | 'error';

const DEBOUNCE_MS = 1000;
// Keeps a long stretch of drawing from going unsaved: save at least this often.
const MAX_WAIT_MS = 5000;
const RETRY_MS = 5000;

/**
 * Saves a lecture board to the API whenever the document or title changes.
 * Network and server errors are retried; a rejected save (expired login, board
 * too large, no access) stops and is reported, and the unsaved work stays in
 * the open tab.
 */
export function useBoardAutosave(options: {
  store: YjsStore | null;
  save?: SaveBoard;
  title: string;
  enabled: boolean;
}) {
  const { store, save: saveBoard, title, enabled } = options;
  const [state, setState] = useState<SaveState>('saved');
  const [message, setMessage] = useState<string | null>(null);

  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const blockedRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const firstDirtyAtRef = useRef<number | null>(null);
  const titleRef = useRef(title);
  const savedTitleRef = useRef(title);
  const saveRef = useRef<() => Promise<void>>(async () => {});

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const schedule = useCallback((delay: number) => {
    clearTimer();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      void saveRef.current();
    }, delay);
  }, []);

  const save = useCallback(async () => {
    if (!store || !saveBoard || !enabled) return;
    if (savingRef.current) {
      dirtyRef.current = true;
      return;
    }
    clearTimer();
    savingRef.current = true;
    dirtyRef.current = false;
    firstDirtyAtRef.current = null;
    setState('saving');

    const content = store.serializeContent();
    const elementCount = content.pages.reduce((sum, page) => sum + page.nodes.length + page.edges.length, 0);
    const sentTitle = titleRef.current;
    try {
      await saveBoard({ title: sentTitle, content, elementCount });
      savedTitleRef.current = sentTitle;
      blockedRef.current = false;
      setMessage(null);
      setState(dirtyRef.current ? 'pending' : 'saved');
    } catch (error) {
      dirtyRef.current = true;
      const status = statusOf(error);
      if (status === undefined || status >= 500 || status === 429) {
        setState('retrying');
        setMessage(status === undefined ? 'Offline — retrying…' : 'Server error — retrying…');
        savingRef.current = false;
        schedule(RETRY_MS);
        return;
      }
      blockedRef.current = true;
      setState('error');
      setMessage(
        status === 401
          ? 'Your login expired. Log in again in another tab, then press Retry.'
          : describeError(error, 'This board could not be saved.'),
      );
    } finally {
      savingRef.current = false;
    }
    if (dirtyRef.current && !blockedRef.current) {
      schedule(DEBOUNCE_MS);
    }
  }, [store, saveBoard, enabled, schedule]);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const markDirty = useCallback(() => {
    if (!enabled) return;
    dirtyRef.current = true;
    if (blockedRef.current) return;
    const now = Date.now();
    if (firstDirtyAtRef.current === null) firstDirtyAtRef.current = now;
    setState((prev) => (prev === 'saving' ? prev : 'pending'));
    if (now - firstDirtyAtRef.current >= MAX_WAIT_MS) {
      void saveRef.current();
    } else {
      schedule(DEBOUNCE_MS);
    }
  }, [enabled, schedule]);

  // Document edits. Loading the board from the server is not an edit.
  useEffect(() => {
    if (!store || !enabled) return undefined;
    const onUpdate = (_update: Uint8Array, origin: unknown) => {
      if (origin === 'load') return;
      markDirty();
    };
    store.doc.on('update', onUpdate);
    return () => store.doc.off('update', onUpdate);
  }, [store, enabled, markDirty]);

  useEffect(() => {
    titleRef.current = title;
    if (title !== savedTitleRef.current) markDirty();
  }, [title, markDirty]);

  useEffect(() => {
    if (!enabled) return undefined;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (dirtyRef.current || savingRef.current) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [enabled]);

  useEffect(() => clearTimer, []);

  const saveNow = useCallback(async () => {
    blockedRef.current = false;
    if (dirtyRef.current || state === 'error') {
      dirtyRef.current = true;
      await saveRef.current();
    }
  }, [state]);

  const hasUnsavedChanges = useCallback(() => dirtyRef.current || savingRef.current, []);

  return { state, message, saveNow, hasUnsavedChanges };
}
