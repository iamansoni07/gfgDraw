import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, describeError, resolveAssetUrl, statusOf } from '../api/client';
import { setAssetUrlResolver } from '../engine/imageCache';
import { convertExcalidrawElements, ExcalidrawElement } from '../engine/legacyExcalidraw';
import { BoardContent } from '../types/board';
import { LectureBinding, LectureIO, WhiteboardApp } from './WhiteboardApp';
import { BrandMark } from './BrandMark';

interface LectureBoardProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  readOnly?: boolean;
}

// Image nodes store "/api/files/<key>"; the canvas resolves it against the API host.
setAssetUrlResolver(resolveAssetUrl);

function boardIO(boardId: string): LectureIO {
  return {
    save: async (body) => {
      await api.put(`/boards/${boardId}`, body);
    },
    setPublic: async (isPublic) => {
      await api.put(`/boards/${boardId}`, { isPublic });
    },
    uploadImage: async (file) => {
      const res = await api.post(`/boards/${boardId}/files`, file, { headers: { 'Content-Type': file.type } });
      return res.data.url;
    },
    reload: async () => {
      const res = await api.get(`/boards/${boardId}`);
      return { title: res.data.title, content: res.data.content, updatedAt: res.data.updatedAt };
    },
    uploadThumbnail: async (image) => {
      await api.put(`/boards/${boardId}/thumbnail`, image, { headers: { 'Content-Type': image.type } });
    },
  };
}

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; binding: LectureBinding }
  | { status: 'error'; message: string; notFound: boolean };

/** Loads a board from the API and opens it in the editor (or the student view). */
export function LectureBoard({ theme, onToggleTheme, readOnly = false }: LectureBoardProps) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    api
      .get(`/boards/${id}`)
      .then((res) => {
        if (cancelled) return;
        const board = res.data;
        let content: BoardContent | null = board.content;
        let notice: string | undefined;
        if (!content && Array.isArray(board.elements) && board.elements.length > 0) {
          const converted = convertExcalidrawElements(board.elements as ExcalidrawElement[]);
          content = converted.content;
          notice = `Converted from the old editor${
            converted.skipped ? `; ${converted.skipped} image${converted.skipped === 1 ? '' : 's'} could not be brought over` : ''
          }.`;
        }
        setState({
          status: 'ready',
          binding: {
            boardId: board._id,
            initialTitle: board.title || 'Untitled Board',
            initialContent: content,
            isPublic: board.isPublic,
            canEdit: Boolean(board.canEdit) && !readOnly,
            hasThumbnail: Boolean(board.hasThumbnail),
            updatedAt: board.updatedAt,
            notice: board.canEdit && !readOnly ? notice : undefined,
            onBack: () => navigate('/'),
            io: boardIO(board._id),
          },
        });
      })
      .catch((error) => {
        if (cancelled) return;
        const notFound = statusOf(error) === 404;
        setState({
          status: 'error',
          notFound,
          message: notFound
            ? readOnly
              ? 'This board doesn’t exist, or its instructor has turned the student link off.'
              : 'This board doesn’t exist, or it belongs to another instructor.'
            : describeError(error, 'The board could not be loaded.'),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [id, readOnly, navigate]);

  if (state.status === 'ready') {
    return (
      <WhiteboardApp
        key={state.binding.boardId}
        theme={theme}
        onToggleTheme={onToggleTheme}
        readOnly={!state.binding.canEdit}
        lecture={state.binding}
      />
    );
  }

  return (
    <div className="board-status-page">
      <BrandMark size={40} theme={theme} />
      {state.status === 'loading' ? (
        <p role="status">Opening board…</p>
      ) : (
        <>
          <h1>{state.notFound ? 'Board not available' : 'Couldn’t open this board'}</h1>
          <p>{state.message}</p>
          {!readOnly && <Link to="/">Back to dashboard</Link>}
        </>
      )}
    </div>
  );
}

/** Creates a board and replaces /board/new with its real address. */
export function NewLectureBoard() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  // StrictMode runs effects twice in development; one board, not two.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    api
      .post('/boards', { title: 'Untitled Board' })
      .then((res) => navigate(`/board/${res.data._id}`, { replace: true }))
      .catch((err) => setError(describeError(err, 'The board could not be created.')));
  }, [navigate]);

  return (
    <div className="board-status-page">
      <BrandMark size={40} />
      {error ? (
        <>
          <h1>Couldn’t create a board</h1>
          <p>{error}</p>
          <Link to="/">Back to dashboard</Link>
        </>
      ) : (
        <p role="status">Creating board…</p>
      )}
    </div>
  );
}

export default LectureBoard;
