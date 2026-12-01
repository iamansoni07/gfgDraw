import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  Camera,
  CanvasNode,
  CanvasEdge,
  ToolType,
  RenderMode,
  UserAwareness,
  LaserPoint,
  BoundingBox,
  ConnectionSide,
  ResizeHandle,
  FillStyle,
  SnapGuide,
  DistanceMeasurement,
  RoutingMode,
  EndpointMarker,
} from '../types/canvas';
import {
  screenToWorld,
  worldToScreen,
  zoomAtScreenPoint,
  getZoomToFitCamera,
  generateHexId,
} from '../engine/camera';
import { SpatialIndex, getNodeBoundingBox, getEdgeBoundingBox } from '../engine/spatialIndex';
import {
  renderNode,
  renderEdge,
  drawGrid,
  drawMagneticPorts,
  renderSelectionOverlay,
  renderLaser,
  renderRemoteCursors,
  getAnchorPoint,
  renderSnapGuides,
  renderDistanceMeasurement,
} from '../engine/renderer';
import { computeSnap, computeDistanceMeasurement } from '../engine/snapping';
import { routeEdge, hitTestEdge } from '../engine/connectorRouter';
import { exportFramesToPdf } from '../engine/pdfExport';
import { RenderCacheManager } from '../engine/renderCache';
import { YjsStore } from '../store/yjsStore';
import {
  exportCanvasFile,
  parseCanvasFile,
  exportCanvasToPNG,
  exportPageToSVG,
  downloadFile,
  getAllNodesBounds,
} from '../engine/export';
import { StudioHeader } from './StudioHeader';
import { Toolbar } from './Toolbar';
import { RulerOverlay } from './RulerOverlay';
import { BottomTelemetryBar } from './BottomTelemetryBar';
import { SelectionInspector } from './SelectionInspector';
import { ShareModal } from './ShareModal';
import { PresentationOverlay } from './PresentationOverlay';
import { CommandPalette } from './CommandPalette';
import { DocSplitPane } from './DocSplitPane';
import { CodeDrawer } from './CodeDrawer';
import { SmartKitsDrawer } from './SmartKitsDrawer';
import { AiAssistantModal } from './AiAssistantModal';
import { McpModal } from './McpModal';
import { WorkspaceModal } from './WorkspaceModal';
import { HistoryDrawer } from './HistoryDrawer';
import { embedSceneInPng, embedSceneInSvg, extractSceneFromFile } from '../engine/sceneEmbed';
import { isSessionEncrypted } from '../engine/crypto';
import { STUDIO_CANVAS_TOP, STUDIO_CANVAS_LEFT, STUDIO_FOOTER_H } from '../ui/layout';
import { CustomExporter } from '../sdk/pluginApi';
import {
  ArrowUpRight,
  Circle,
  Diamond,
  Eraser,
  Flame,
  Frame,
  Grid3x3,
  Image as ImageIcon,
  Minus,
  MousePointer2,
  PenTool,
  Square,
  Type,
  WandSparkles,
} from 'lucide-react';
import { LectureHeader } from './LectureHeader';
import { RadialToolMenu, RadialTool } from './RadialToolMenu';
import { TableToolbar } from './TableToolbar';
import { DrawFromTextModal } from './DrawFromTextModal';
import { WalkthroughPanel } from './WalkthroughPanel';
import { WalkthroughPlayer } from './WalkthroughPlayer';
import { SaveBoard, useBoardAutosave } from '../hooks/useBoardAutosave';
import { useBoardThumbnail } from '../hooks/useBoardThumbnail';
import { describeError } from '../api/errors';
import { onImageLoaded, readAsDataUrl, readImageSize } from '../engine/imageCache';
import {
  cellRect,
  createTableNode,
  drawActiveCell,
  getTable,
  isTable,
  setCell,
  tableCellAt,
  TableData,
  tableSize,
  withTable,
} from '../engine/table';
import { buildDiagram, DiagramKind } from '../engine/textToDiagram';
import {
  captureStep,
  DisplayScene,
  drawingOrderSteps,
  interpolateScene,
  Scene,
  sceneBounds,
  stepBytes,
} from '../engine/walkthrough';
import { BoardContent, MAX_WALKTHROUGH_STEPS, WalkthroughStep } from '../types/board';

/** Server calls for a lecture board, supplied by LectureBoard so the editor itself has no API client. */
export interface LectureIO {
  save: SaveBoard;
  setPublic: (isPublic: boolean) => Promise<void>;
  /** Uploads an image and returns the URL to store on the node. */
  uploadImage: (file: File) => Promise<string>;
  /** Latest saved copy, for the student view's refresh. */
  reload: () => Promise<{ title: string; content: BoardContent | null; updatedAt?: string }>;
  /** Replaces the dashboard preview image. */
  uploadThumbnail: (image: Blob) => Promise<void>;
}

/** A board stored on the API server (the lecture editor and student view). */
export interface LectureBinding {
  boardId: string;
  initialTitle: string;
  initialContent: BoardContent | null;
  isPublic: boolean;
  canEdit: boolean;
  hasThumbnail: boolean;
  updatedAt?: string;
  /** Shown once after opening, e.g. after converting an old Excalidraw board. */
  notice?: string;
  onBack?: () => void;
  io: LectureIO;
}

interface WhiteboardAppProps {
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  roomId?: string;
  readOnly?: boolean;
  lecture?: LectureBinding;
}

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const STEP_ANIMATION_MS = 450;

const WHEEL_TOOLS: RadialTool[] = [
  { id: 'select', label: 'Select', keys: ['v'], Icon: MousePointer2 },
  { id: 'rectangle', label: 'Rectangle', keys: ['r'], Icon: Square },
  { id: 'diamond', label: 'Diamond', keys: ['d'], Icon: Diamond },
  { id: 'ellipse', label: 'Ellipse', keys: ['o'], Icon: Circle },
  { id: 'arrow', label: 'Arrow', keys: ['a'], Icon: ArrowUpRight },
  { id: 'line', label: 'Line', keys: ['l'], Icon: Minus },
  { id: 'pen', label: 'Pen', keys: ['p'], Icon: PenTool },
  { id: 'text', label: 'Text', keys: ['t'], Icon: Type },
  { id: 'table', label: 'Array / table', keys: ['g'], Icon: Grid3x3 },
  { id: 'from-text', label: 'Draw from text', keys: ['x'], Icon: WandSparkles },
  { id: 'image', label: 'Image', keys: ['i'], Icon: ImageIcon },
  { id: 'frame', label: 'Frame / slide', keys: ['s'], Icon: Frame },
  { id: 'laser', label: 'Laser pointer', keys: ['k'], Icon: Flame },
  { id: 'eraser', label: 'Eraser', keys: ['e'], Icon: Eraser },
];

interface Playback {
  steps: WalkthroughStep[];
  index: number;
  playing: boolean;
  speed: 1 | 2;
  isReplay: boolean;
}

export const WhiteboardApp: React.FC<WhiteboardAppProps> = ({
  theme: propTheme = 'light',
  onToggleTheme,
  roomId: propRoomId,
  readOnly: propReadOnly = false,
  lecture,
}) => {
  // Query params extraction (e.g. ?room=abc&role=view)
  const urlParams = new URLSearchParams(window.location.search);
  const roomId = lecture ? `board-${lecture.boardId}` : propRoomId || urlParams.get('room') || 'precision-studio';
  const role: 'edit' | 'view' = lecture
    ? lecture.canEdit && !propReadOnly
      ? 'edit'
      : 'view'
    : (urlParams.get('role') as 'edit' | 'view') || (propReadOnly ? 'view' : 'edit');
  const isReadOnly = role === 'view';

  // Visual Theme: Drafting Vellum (light) vs Obsidian Studio (dark)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('gfg_theme') as 'light' | 'dark') || propTheme;
  });

  const toggleLocalTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    localStorage.setItem('gfg_theme', next);
    if (onToggleTheme) onToggleTheme();
  };

  // Canvas Ref
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Engine state
  const [camera, setCamera] = useState<Camera>({ x: 0, y: 0, zoom: 1 });
  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [globalRenderMode, setGlobalRenderMode] = useState<RenderMode>('precision');
  const [strokeColor, setStrokeColor] = useState<string>('#059669');
  const [strokeWidth, setStrokeWidth] = useState<number>(2);
  const [showGrid, setShowGrid] = useState<boolean>(true);

  // Live Cursor Telemetry (Screen & World coordinates)
  const [cursorScreenPos, setCursorScreenPos] = useState<{ x: number; y: number } | null>(null);
  const [cursorWorldPos, setCursorWorldPos] = useState<{ x: number; y: number } | null>(null);

  // Board Title
  const [boardTitle, setBoardTitle] = useState<string>(lecture?.initialTitle || 'Untitled Studio Diagram');

  // Multi-Page state
  const [pages, setPages] = useState<{ id: string; name: string }[]>([]);
  const [activePageId, setActivePageId] = useState<string>('page-1');

  // Selection & Interactions
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [hoveredAnchor, setHoveredAnchor] = useState<{ nodeId: string; side: ConnectionSide } | null>(null);
  const [marqueeBox, setMarqueeBox] = useState<BoundingBox | null>(null);

  // Laser Pointer & Multiplayer Awareness
  const [laserPoints, setLaserPoints] = useState<LaserPoint[]>([]);
  const [remoteUsers, setRemoteUsers] = useState<UserAwareness[]>([]);
  const [isFollowingPresenter, setIsFollowingPresenter] = useState<boolean>(false);
  const [isPresenter, setIsPresenter] = useState<boolean>(false);

  // Inline Text Editor
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState<string>('');

  // Modals & Stage Overlays
  const [shareOpen, setShareOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [isPresentationMode, setIsPresentationMode] = useState(false);
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);

  // Phase 3 & 4 Studio Drawers & Modals
  const [currentRoomId, setCurrentRoomId] = useState<string>(roomId);
  const [isDocsOpen, setIsDocsOpen] = useState<boolean>(false);
  const [isCodeDrawerOpen, setIsCodeDrawerOpen] = useState<boolean>(false);
  const [isSmartKitsOpen, setIsSmartKitsOpen] = useState<boolean>(false);
  const [isAiAssistantOpen, setIsAiAssistantOpen] = useState<boolean>(false);
  const [isMcpModalOpen, setIsMcpModalOpen] = useState<boolean>(false);
  const [isWorkspaceOpen, setIsWorkspaceOpen] = useState<boolean>(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [isEncrypted, setIsEncrypted] = useState<boolean>(() => isSessionEncrypted());

  // Snapping & Measurement Guides
  const [snapGuides, setSnapGuides] = useState<SnapGuide[]>([]);
  const [distanceMeasurement, setDistanceMeasurement] = useState<DistanceMeasurement | null>(null);
  const [isAltKeyHeld, setIsAltKeyHeld] = useState(false);

  // Lecture boards, tables, draw-from-text and walkthroughs
  const [storeInstance, setStoreInstance] = useState<YjsStore | null>(null);
  const [isPublic, setIsPublic] = useState<boolean>(lecture?.isPublic ?? true);
  const [notice, setNotice] = useState<{ text: string; tone: 'info' | 'error' } | null>(
    lecture?.notice ? { text: lecture.notice, tone: 'info' } : null,
  );
  const [activeCell, setActiveCell] = useState<{ nodeId: string; row: number; col: number } | null>(null);
  const [cellEditor, setCellEditor] = useState<{ nodeId: string; row: number; col: number; value: string } | null>(null);
  const [fromTextOpen, setFromTextOpen] = useState(false);
  const [stepsOpen, setStepsOpen] = useState(false);
  const [playback, setPlayback] = useState<Playback | null>(null);
  const stepAnimRef = useRef<{ from: Scene; to: Scene; start: number } | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const lastUpdatedAtRef = useRef<string | undefined>(lecture?.updatedAt);
  const isLecture = Boolean(lecture);
  const interactionLocked = isReadOnly || playback !== null;

  // Yjs Store & Spatial Index references
  const storeRef = useRef<YjsStore | null>(null);
  const spatialIndexRef = useRef<SpatialIndex>(new SpatialIndex());

  // Interaction tracking refs
  const isInteractingRef = useRef<boolean>(false);
  const interactionStartRef = useRef<{ screenX: number; screenY: number; worldX: number; worldY: number }>({
    screenX: 0,
    screenY: 0,
    worldX: 0,
    worldY: 0,
  });
  const spacebarHeldRef = useRef<boolean>(false);
  const freehandPointsRef = useRef<number[][]>([]);
  const initialNodesStateRef = useRef<Record<string, CanvasNode>>({});
  const isDraggingSegmentRef = useRef<{ edgeId: string; startOffset: number; isVertical: boolean } | null>(null);
  const internalClipboardRef = useRef<{ nodes: CanvasNode[]; edges: CanvasEdge[] } | null>(null);
  const frameChildrenInitialPosRef = useRef<Record<string, { x: number; y: number }>>({});
  const animationFrameRef = useRef<number | null>(null);

  // High-Scale Offscreen Render Cache & Multi-Touch/Stylus Refs
  const renderCacheRef = useRef<RenderCacheManager>(new RenderCacheManager());
  const activePointersRef = useRef<Map<number, { x: number; y: number; pointerType: string }>>(new Map());
  const prevPinchRef = useRef<{ distance: number; midpoint: { x: number; y: number } } | null>(null);
  const hasActivePenRef = useRef<boolean>(false);

  // Room switching handler
  const handleSwitchRoom = (newRoomId: string) => {
    setCurrentRoomId(newRoomId);
    const url = new URL(window.location.href);
    url.searchParams.set('room', newRoomId);
    window.history.pushState({}, '', url.toString());
  };

  // Canvas anchor navigation (used by DocSplitPane chips)
  const handleNavigateToNode = (nodeId: string) => {
    if (!storeRef.current) return;
    const nodes = storeRef.current.getPageNodes(activePageId);
    const targetNode = nodes[nodeId];
    if (targetNode) {
      const screenCenterX = window.innerWidth / 2;
      const screenCenterY = window.innerHeight / 2;
      const targetCameraX = -(targetNode.x + targetNode.width / 2) + screenCenterX / camera.zoom;
      const targetCameraY = -(targetNode.y + targetNode.height / 2) + screenCenterY / camera.zoom;
      setCamera((prev) => ({ ...prev, x: targetCameraX, y: targetCameraY }));
      setSelectedIds(new Set([nodeId]));
    }
  };

  // Drag and drop handler for smart PNG/SVG and JSON Canvas files
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    if (isReadOnly || !storeRef.current) return;
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      const file = files[0];
      try {
        // A PNG/SVG exported from GFG Draw carries its scene; any other image
        // is placed on the board where it was dropped.
        const doc = await extractSceneFromFile(file);
        if (doc) {
          storeRef.current.importFromJSONCanvas(activePageId, doc);
        } else if (file.type.startsWith('image/')) {
          const rect = canvasRef.current?.getBoundingClientRect();
          const at = rect ? screenToWorld(e.clientX - rect.left, e.clientY - rect.top, camera) : undefined;
          await insertImageFile(file, at);
        } else {
          const fallback = await parseCanvasFile(file);
          storeRef.current.importFromJSONCanvas(activePageId, fallback);
        }
      } catch (err) {
        setNotice({ text: `Couldn’t import that file: ${(err as Error).message}`, tone: 'error' });
      }
    }
  };

  // 1. Initialize Yjs Store
  useEffect(() => {
    let cancelled = false;
    const store = new YjsStore({
      roomId: lecture ? roomId : currentRoomId,
      role,
      persistence: lecture ? 'memory' : 'local',
    });
    storeRef.current = store;

    if (lecture) {
      store.loadContent(lecture.initialContent);
    }
    setActivePageId(store.getFirstPageId());
    setPages(store.getAllPages());
    setStoreInstance(store);

    // Local canvases: once the browser's saved pages have loaded, open the
    // first one (not the placeholder page made while loading).
    store.whenReady().then(() => {
      if (cancelled) return;
      const firstPage = store.getFirstPageId();
      setActivePageId(firstPage);
      store.setupUndoManager(firstPage);
      setPages(store.getAllPages());

      if (lecture) return;
      const cachedTemplate = localStorage.getItem(`gfg_init_doc_${currentRoomId}`);
      if (cachedTemplate) {
        try {
          const parsed = JSON.parse(cachedTemplate);
          store.importFromJSONCanvas(firstPage, parsed);
          localStorage.removeItem(`gfg_init_doc_${currentRoomId}`);
        } catch (err) {
          console.warn('Failed to load cached template doc', err);
        }
      }
    });

    // Subscription for doc changes
    const unsubDoc = store.subscribe(() => {
      setPages(store.getAllPages());
      triggerRender();
    });

    // Subscription for awareness changes
    const unsubAwareness = store.subscribeAwareness((users) => {
      setRemoteUsers(users);
    });

    return () => {
      cancelled = true;
      unsubDoc();
      unsubAwareness();
      store.destroy();
    };
    // The lecture board is loaded once per mount; LectureBoard remounts on a new id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentRoomId, role]);

  const autosave = useBoardAutosave({
    store: storeInstance,
    save: lecture?.io.save,
    title: boardTitle,
    enabled: isLecture && role === 'edit',
  });

  const thumbnail = useBoardThumbnail({
    store: storeInstance,
    upload: lecture?.io.uploadThumbnail,
    enabled: isLecture && role === 'edit',
    hasThumbnail: lecture?.hasThumbnail ?? true,
  });

  useEffect(() => onImageLoaded(() => triggerRender()), []);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(null), notice.tone === 'error' ? 6000 : 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Students see the instructor's saved changes without reloading.
  useEffect(() => {
    if (!lecture || role !== 'view') return undefined;
    const timer = window.setInterval(async () => {
      if (document.hidden || playback || !storeRef.current) return;
      try {
        const latest = await lecture.io.reload();
        if (latest.updatedAt && latest.updatedAt !== lastUpdatedAtRef.current && latest.content) {
          lastUpdatedAtRef.current = latest.updatedAt;
          storeRef.current.loadContent(latest.content);
          setBoardTitle(latest.title);
          setActivePageId((current) =>
            storeRef.current?.getAllPages().some((p) => p.id === current) ? current : storeRef.current!.getFirstPageId(),
          );
        }
      } catch {
        // Keep showing the last copy; the next poll tries again.
      }
    }, 8000);
    return () => window.clearInterval(timer);
  }, [lecture, role, playback]);

  // Periodic automatic history snapshot
  useEffect(() => {
    // Lecture boards are saved to the API server, not to local snapshots.
    if (lecture) return undefined;
    const timer = setInterval(() => {
      if (storeRef.current && role === 'edit') {
        import('../store/historyStore').then(({ HistoryStore }) => {
          if (storeRef.current) {
            HistoryStore.saveSnapshot(currentRoomId, storeRef.current.doc, undefined, true).catch(() => {});
          }
        });
      }
    }, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [currentRoomId, role]);

  // Trigger repaint
  const [, setRepaintCount] = useState(0);
  const triggerRender = useCallback(() => {
    setRepaintCount((c) => (c + 1) % 10000);
  }, []);

  // ---- Walkthrough playback ----

  /** What the canvas shows while a walkthrough plays, instead of the live page. */
  const getDisplayScene = (): DisplayScene | null => {
    if (!playback) return null;
    const target = playback.steps[playback.index];
    if (!target) return null;
    const anim = stepAnimRef.current;
    if (anim) {
      const t = (performance.now() - anim.start) / STEP_ANIMATION_MS;
      if (t < 1) {
        requestAnimationFrame(() => triggerRender());
        return interpolateScene(anim.from, anim.to, t);
      }
      stepAnimRef.current = null;
    }
    return { nodes: target.nodes, edges: target.edges, alpha: {} };
  };

  const goToStep = useCallback((index: number) => {
    setPlayback((pb) => {
      if (!pb) return pb;
      const next = Math.max(0, Math.min(pb.steps.length - 1, index));
      if (next === pb.index) return pb;
      stepAnimRef.current = { from: pb.steps[pb.index], to: pb.steps[next], start: performance.now() };
      return { ...pb, index: next };
    });
  }, []);

  const startPlayback = (steps: WalkthroughStep[], isReplay: boolean, index = 0, fitCamera = true) => {
    if (steps.length === 0) return;
    setSelectedIds(new Set());
    setActiveCell(null);
    setCellEditor(null);
    setEditingNodeId(null);
    stepAnimRef.current = null;
    setPlayback({ steps, index, playing: false, speed: 1, isReplay });
    if (fitCamera && canvasRef.current) {
      setCamera(getZoomToFitCamera(sceneBounds(steps), canvasRef.current.clientWidth, canvasRef.current.clientHeight));
    }
  };

  const stopPlayback = () => {
    stepAnimRef.current = null;
    setPlayback(null);
  };

  const togglePlaying = () => {
    setPlayback((pb) => {
      if (!pb) return pb;
      if (!pb.playing && pb.index >= pb.steps.length - 1) {
        stepAnimRef.current = { from: pb.steps[pb.index], to: pb.steps[0], start: performance.now() };
        return { ...pb, index: 0, playing: true };
      }
      return { ...pb, playing: !pb.playing };
    });
  };

  useEffect(() => {
    if (!playback?.playing) return undefined;
    if (playback.index >= playback.steps.length - 1) {
      setPlayback((pb) => (pb ? { ...pb, playing: false } : pb));
      return undefined;
    }
    const delay = (playback.isReplay ? 900 : 2400) / playback.speed;
    const timer = window.setTimeout(() => goToStep(playback.index + 1), delay);
    return () => window.clearTimeout(timer);
  }, [playback, goToStep]);

  // Rebuild the hit-test index whenever the page or its content changes.
  // (It used to rebuild only on page switches, so new shapes couldn't be
  // clicked or erased until you changed pages.)
  const indexedRef = useRef<{ store: YjsStore; page: string; version: number } | null>(null);
  useEffect(() => {
    const store = storeRef.current;
    if (!store) return;
    const version = store.getVersion();
    const last = indexedRef.current;
    if (last && last.store === store && last.page === activePageId && last.version === version) return;
    spatialIndexRef.current.rebuild(store.getPageNodes(activePageId), store.getPageEdges(activePageId));
    indexedRef.current = { store, page: activePageId, version };
  });

  // Handle "Follow Presenter" camera lerp loop
  useEffect(() => {
    if (!isFollowingPresenter) return;

    const presenter = remoteUsers.find((u) => u.isPresenter && u.viewport);
    if (presenter && presenter.viewport) {
      const target = presenter.viewport;
      setCamera((prev) => ({
        x: prev.x + (target.x - prev.x) * 0.2,
        y: prev.y + (target.y - prev.y) * 0.2,
        zoom: prev.zoom + (target.zoom - prev.zoom) * 0.2,
      }));
    }
  }, [remoteUsers, isFollowingPresenter]);

  // 2. Main Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();

    if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    const store = storeRef.current;
    const display = getDisplayScene();
    const nodes = display ? display.nodes : store ? store.getPageNodes(activePageId) : {};
    const edges = display ? display.edges : store ? store.getPageEdges(activePageId) : {};
    const alpha = display?.alpha ?? {};

    const renderCtx = {
      ctx,
      camera,
      theme,
      globalRenderMode,
      selectedIds,
      hoveredAnchor,
      laserPoints,
      remoteUsers,
      currentPageId: activePageId,
      marqueeBox,
      dpr,
      spatialIndex: spatialIndexRef.current,
      showGrid,
    };

    const isActivelyModifying =
      !display && isInteractingRef.current && (selectedIds.size > 0 || activeTool === 'pen');

    if (isActivelyModifying) {
      const allNodesList = Object.values(nodes);
      const allEdgesList = Object.values(edges);
      const staticNodes = allNodesList.filter((n) => !selectedIds.has(n.id));
      const staticEdges = allEdgesList.filter(
        (e) => !selectedIds.has(e.fromNode) && !selectedIds.has(e.toNode) && !selectedIds.has(e.id)
      );

      const version = store ? store.getVersion() : 1;
      if (!renderCacheRef.current.shouldReuseCache(camera, activePageId, theme, globalRenderMode, showGrid, version)) {
        renderCacheRef.current.updateStaticCache(
          rect.width,
          rect.height,
          dpr,
          renderCtx,
          staticNodes,
          staticEdges,
          version
        );
      }
      renderCacheRef.current.blitStaticCache(ctx, rect.width, rect.height);

      // World Transform for active interactive elements
      ctx.save();
      ctx.translate(camera.x, camera.y);
      ctx.scale(camera.zoom, camera.zoom);

      // Render active edges
      for (const edge of allEdgesList) {
        if (selectedIds.has(edge.fromNode) || selectedIds.has(edge.toNode) || selectedIds.has(edge.id)) {
          renderEdge(edge, nodes, null, renderCtx);
        }
      }

      // Render active nodes
      for (const id of selectedIds) {
        const node = nodes[id];
        if (node) renderNode(node, null, renderCtx);
      }
    } else {
      renderCacheRef.current.invalidate();

      // Canvas Background Surface:
      // Light Mode: Studio Paper #F7F7F5
      // Dark Mode: Carbon Studio #0B0E14
      ctx.fillStyle = theme === 'dark' ? '#0D0F13' : '#FAFAFA';
      ctx.fillRect(0, 0, rect.width, rect.height);

      // Dot Matrix Background Grid
      if (showGrid) {
        drawGrid(ctx, camera, rect.width, rect.height, theme);
      }

      // World Transform
      ctx.save();
      ctx.translate(camera.x, camera.y);
      ctx.scale(camera.zoom, camera.zoom);

      // Render Edges
      for (const edge of Object.values(edges)) {
        ctx.globalAlpha = alpha[edge.id] ?? 1;
        renderEdge(edge, nodes, null, renderCtx);
      }

      // Render Nodes
      for (const node of Object.values(nodes)) {
        ctx.globalAlpha = alpha[node.id] ?? 1;
        renderNode(node, null, renderCtx);
        ctx.globalAlpha = 1;

        // Magnetic Anchor Ports when connecting
        if ((activeTool === 'arrow' || activeTool === 'line') && node._ext?.shape) {
          drawMagneticPorts(node, ctx, hoveredAnchor?.side, theme);
        }
      }
    }

    // Live Freehand Pen Stroke
    if (activeTool === 'pen' && freehandPointsRef.current.length > 1) {
      const liveNode: CanvasNode = {
        id: 'temp-live',
        type: 'shape',
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        _ext: {
          freehandPoints: freehandPointsRef.current,
          strokeWidth,
          strokeColor,
        },
      };
      renderNode(liveNode, null, renderCtx);
    }

    // Render Magnetic Alignment Snap Guides
    renderSnapGuides(ctx, snapGuides, theme);

    // Render CAD-style Distance Telemetry Lines
    if (distanceMeasurement) {
      renderDistanceMeasurement(ctx, distanceMeasurement, theme);
    }

    // Cell being worked on in a selected table
    if (!display && activeCell && selectedIds.has(activeCell.nodeId) && isTable(nodes[activeCell.nodeId])) {
      drawActiveCell(ctx, nodes[activeCell.nodeId], activeCell.row, activeCell.col, camera.zoom, theme);
    }

    // Selection Bounding Box with Circular Resize Handles
    if (!display && selectedIds.size > 0) {
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;

      for (const id of selectedIds) {
        const node = nodes[id];
        if (node) {
          const b = getNodeBoundingBox(node);
          minX = Math.min(minX, b.minX);
          minY = Math.min(minY, b.minY);
          maxX = Math.max(maxX, b.maxX);
          maxY = Math.max(maxY, b.maxY);
        }
      }

      if (minX !== Infinity) {
        renderSelectionOverlay({ minX, minY, maxX, maxY }, ctx, camera, theme);
      }
    }

    // Marquee Drag Selection Box
    if (marqueeBox) {
      ctx.save();
      const emerald = theme === 'dark' ? '#19A25E' : '#0F8A4E';
      ctx.strokeStyle = emerald;
      ctx.fillStyle = theme === 'dark' ? 'rgba(25, 162, 94, 0.12)' : 'rgba(15, 138, 78, 0.08)';
      ctx.lineWidth = 1 / camera.zoom;
      ctx.setLineDash([4 / camera.zoom, 4 / camera.zoom]);
      const w = marqueeBox.maxX - marqueeBox.minX;
      const h = marqueeBox.maxY - marqueeBox.minY;
      ctx.fillRect(marqueeBox.minX, marqueeBox.minY, w, h);
      ctx.strokeRect(marqueeBox.minX, marqueeBox.minY, w, h);
      ctx.restore();
    }

    // Fading Laser Pointer Trail
    renderLaser(laserPoints, ctx);

    // Remote Multiplayer Cursors
    renderRemoteCursors(remoteUsers, ctx, activePageId, camera);

    ctx.restore(); // Undo Camera transform
    ctx.restore(); // Undo DPR scale
  });

  // Laser decay animation frame loop
  useEffect(() => {
    if (laserPoints.length === 0) return;
    const interval = requestAnimationFrame(() => {
      const now = Date.now();
      setLaserPoints((prev) => prev.filter((p) => now - p.time < 1200));
      triggerRender();
    });
    return () => cancelAnimationFrame(interval);
  }, [laserPoints, triggerRender]);

  // 3. Pointer & Mouse Event Handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Stylus Palm Rejection:
    if (e.pointerType === 'pen') {
      hasActivePenRef.current = true;
    }
    if (e.pointerType === 'touch' && hasActivePenRef.current) {
      return;
    }

    activePointersRef.current.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      pointerType: e.pointerType,
    });

    // Multi-touch 2-finger gesture initiation (Pinch-to-zoom / Two-finger pan)
    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      prevPinchRef.current = { distance: dist, midpoint: { x: midX, y: midY } };
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;
    const worldPos = screenToWorld(screenX, screenY, camera);

    isInteractingRef.current = true;
    interactionStartRef.current = {
      screenX,
      screenY,
      worldX: worldPos.x,
      worldY: worldPos.y,
    };

    // Pan with spacebar or middle mouse
    if (spacebarHeldRef.current || e.button === 1) {
      return;
    }

    if (interactionLocked) return;

    // Laser pointer tool
    if (activeTool === 'laser') {
      setLaserPoints([{ x: worldPos.x, y: worldPos.y, time: Date.now() }]);
      return;
    }

    // Freehand pen tool
    if (activeTool === 'pen') {
      freehandPointsRef.current = [[worldPos.x, worldPos.y, e.pressure || 0.5]];
      return;
    }

    // Select Tool Hit Testing
    if (activeTool === 'select') {
      const edges = storeRef.current ? storeRef.current.getPageEdges(activePageId) : {};
      const nodes = storeRef.current ? storeRef.current.getPageNodes(activePageId) : {};

      // 1. Check if user clicked an edge connector or its middle segment handle
      let hitEdgeId: string | null = null;
      let isMidSeg = false;
      for (const edge of Object.values(edges)) {
        const routed = routeEdge(edge, nodes, spatialIndexRef.current);
        const test = hitTestEdge(worldPos.x, worldPos.y, routed, 8);
        if (test.hit) {
          hitEdgeId = edge.id;
          isMidSeg = test.isMiddleSegment;
          break;
        }
      }

      if (hitEdgeId) {
        setSelectedIds(new Set([hitEdgeId]));
        setActiveCell(null);
        if (isMidSeg) {
          const edge = edges[hitEdgeId];
          const routed = routeEdge(edge, nodes, spatialIndexRef.current);
          isDraggingSegmentRef.current = {
            edgeId: hitEdgeId,
            startOffset: edge._ext?.segmentOffset || 0,
            isVertical: routed.isMiddleVertical ?? true,
          };
        }
        return;
      }

      // 2. Node Hit Testing
      const hits = spatialIndexRef.current.hitTest(worldPos.x, worldPos.y, 8);
      if (hits.length > 0) {
        const topHitId = hits[hits.length - 1].id;
        let newSel: Set<string>;
        if (e.shiftKey) {
          newSel = new Set(selectedIds);
          if (newSel.has(topHitId)) newSel.delete(topHitId);
          else newSel.add(topHitId);
        } else if (!selectedIds.has(topHitId)) {
          newSel = new Set([topHitId]);
        } else {
          newSel = selectedIds;
        }
        setSelectedIds(newSel);

        const hitNode = nodes[topHitId];
        const hitCell = hitNode && isTable(hitNode) ? tableCellAt(hitNode, worldPos.x, worldPos.y) : null;
        setActiveCell(hitCell && !e.shiftKey ? { nodeId: topHitId, ...hitCell } : null);

        if (storeRef.current) {
          const allNodes = storeRef.current.getPageNodes(activePageId);
          initialNodesStateRef.current = allNodes;

          // Frame child detection: if any selected node is a frame, find its enclosed children
          const frameChildren: Record<string, { x: number; y: number }> = {};
          for (const sId of newSel) {
            const frameNode = allNodes[sId];
            if (frameNode && (frameNode.type === 'frame' || frameNode._ext?.shape === 'frame')) {
              for (const other of Object.values(allNodes)) {
                if (other.id !== frameNode.id && !newSel.has(other.id)) {
                  if (
                    other.x >= frameNode.x &&
                    other.x + other.width <= frameNode.x + frameNode.width &&
                    other.y >= frameNode.y &&
                    other.y + other.height <= frameNode.y + frameNode.height
                  ) {
                    frameChildren[other.id] = { x: other.x, y: other.y };
                  }
                }
              }
            }
          }
          frameChildrenInitialPosRef.current = frameChildren;
        }
      } else {
        // Clicked empty space
        if (!e.shiftKey) {
          setSelectedIds(new Set());
        }
        setActiveCell(null);
        setMarqueeBox({
          minX: worldPos.x,
          minY: worldPos.y,
          maxX: worldPos.x,
          maxY: worldPos.y,
        });
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Stylus Palm Rejection:
    if (e.pointerType === 'touch' && hasActivePenRef.current) {
      return;
    }

    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        pointerType: e.pointerType,
      });
    }

    // Two-finger pinch-to-zoom and pan
    if (activePointersRef.current.size === 2 && prevPinchRef.current) {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const pts = Array.from(activePointersRef.current.values());
      const newDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const newMidX = (pts[0].x + pts[1].x) / 2;
      const newMidY = (pts[0].y + pts[1].y) / 2;
      const prevPinch = prevPinchRef.current;

      if (prevPinch.distance > 0 && newDist > 0) {
        const zoomFactor = newDist / prevPinch.distance;
        const rect = canvas.getBoundingClientRect();
        const screenMidX = newMidX - rect.left;
        const screenMidY = newMidY - rect.top;

        setCamera((c) => {
          const nextZoom = Math.min(Math.max(c.zoom * zoomFactor, 0.1), 5.0);
          const dx = newMidX - prevPinch.midpoint.x;
          const dy = newMidY - prevPinch.midpoint.y;
          return {
            zoom: nextZoom,
            x: screenMidX - (screenMidX - c.x) * (nextZoom / c.zoom) + dx,
            y: screenMidY - (screenMidY - c.y) * (nextZoom / c.zoom) + dy,
          };
        });
      }
      prevPinchRef.current = { distance: newDist, midpoint: { x: newMidX, y: newMidY } };
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;
    const worldPos = screenToWorld(screenX, screenY, camera);

    // Update live cursor coordinates for rulers and telemetry HUD
    setCursorScreenPos({ x: screenX, y: screenY });
    setCursorWorldPos(worldPos);

    // Broadcast cursor position to peers via Yjs awareness
    if (storeRef.current) {
      storeRef.current.updateLocalCursor(worldPos, activePageId, camera, isPresenter);
    }

    // Spacebar / Middle mouse drag panning
    if (isInteractingRef.current && (spacebarHeldRef.current || e.buttons === 4)) {
      const dx = screenX - interactionStartRef.current.screenX;
      const dy = screenY - interactionStartRef.current.screenY;
      setCamera((c) => ({ ...c, x: c.x + dx, y: c.y + dy }));
      interactionStartRef.current.screenX = screenX;
      interactionStartRef.current.screenY = screenY;
      return;
    }

    // Middle segment drag
    if (isDraggingSegmentRef.current && storeRef.current) {
      const dragSeg = isDraggingSegmentRef.current;
      const dx = worldPos.x - interactionStartRef.current.worldX;
      const dy = worldPos.y - interactionStartRef.current.worldY;
      const offsetDelta = dragSeg.isVertical ? dx : dy;
      const edge = storeRef.current.getPageEdges(activePageId)[dragSeg.edgeId];
      if (edge) {
        storeRef.current.setEdge(activePageId, {
          ...edge,
          _ext: {
            ...edge._ext,
            segmentOffset: dragSeg.startOffset + offsetDelta,
          },
        });
      }
      return;
    }

    // Alt distance measurement
    if ((e.altKey || isAltKeyHeld) && selectedIds.size > 0 && !isInteractingRef.current && selectionBounds) {
      const hits = spatialIndexRef.current.hitTest(worldPos.x, worldPos.y, 8);
      const hitNode = hits.find((h) => h.kind === 'node' && !selectedIds.has(h.id));
      if (hitNode && storeRef.current) {
        const nodes = storeRef.current.getPageNodes(activePageId);
        const hoveredNode = nodes[hitNode.id];
        if (hoveredNode) {
          const hBox: BoundingBox = {
            minX: hoveredNode.x,
            minY: hoveredNode.y,
            maxX: hoveredNode.x + hoveredNode.width,
            maxY: hoveredNode.y + hoveredNode.height,
          };
          const dist = computeDistanceMeasurement(selectionBounds, hBox);
          setDistanceMeasurement(dist);
          triggerRender();
        }
      } else if (distanceMeasurement) {
        setDistanceMeasurement(null);
        triggerRender();
      }
    } else if (distanceMeasurement && !isInteractingRef.current) {
      setDistanceMeasurement(null);
      triggerRender();
    }

    if (!isInteractingRef.current) {
      // Hover detection for magnetic anchor ports
      if (activeTool === 'arrow' || activeTool === 'line') {
        const hits = spatialIndexRef.current.hitTest(worldPos.x, worldPos.y, 18);
        const nodeHit = hits.find((h) => h.kind === 'node');
        if (nodeHit && storeRef.current) {
          const node = storeRef.current.getPageNodes(activePageId)[nodeHit.id];
          if (node && node._ext?.shape) {
            const sides: ConnectionSide[] = ['top', 'right', 'bottom', 'left'];
            let closestSide: ConnectionSide = 'right';
            let minDist = Infinity;
            for (const s of sides) {
              const pt = getAnchorPoint(node, s);
              const dist = Math.hypot(pt.x - worldPos.x, pt.y - worldPos.y);
              if (dist < minDist) {
                minDist = dist;
                closestSide = s;
              }
            }
            setHoveredAnchor({ nodeId: node.id, side: closestSide });
            triggerRender();
            return;
          }
        }
        setHoveredAnchor(null);
      }
      return;
    }

    if (interactionLocked) return;

    // Laser pointer move
    if (activeTool === 'laser') {
      setLaserPoints((prev) => [...prev, { x: worldPos.x, y: worldPos.y, time: Date.now() }]);
      return;
    }

    // Freehand pen move
    if (activeTool === 'pen') {
      freehandPointsRef.current.push([worldPos.x, worldPos.y, e.pressure || 0.5]);
      triggerRender();
      return;
    }

    // Eraser drag
    if (activeTool === 'eraser' && storeRef.current) {
      const hits = spatialIndexRef.current.hitTest(worldPos.x, worldPos.y, 16);
      if (hits.length > 0) {
        const nodeIds = hits.filter((h) => h.kind === 'node').map((h) => h.id);
        const edgeIds = hits.filter((h) => h.kind === 'edge').map((h) => h.id);
        if (nodeIds.length > 0) storeRef.current.deleteNodes(activePageId, nodeIds);
        for (const eId of edgeIds) storeRef.current.deleteEdge(activePageId, eId);
      }
      return;
    }

    // Marquee box selection drag
    if (activeTool === 'select' && marqueeBox) {
      const minX = Math.min(interactionStartRef.current.worldX, worldPos.x);
      const minY = Math.min(interactionStartRef.current.worldY, worldPos.y);
      const maxX = Math.max(interactionStartRef.current.worldX, worldPos.x);
      const maxY = Math.max(interactionStartRef.current.worldY, worldPos.y);
      setMarqueeBox({ minX, minY, maxX, maxY });

      const hits = spatialIndexRef.current.queryBox({ minX, minY, maxX, maxY });
      const foundNodeIds = hits.filter((h) => h.kind === 'node').map((h) => h.id);
      setSelectedIds(new Set(foundNodeIds));
      return;
    }

    // Drag-to-move selected elements with Snapping & Frame Child Propagation
    if (activeTool === 'select' && selectedIds.size > 0 && storeRef.current && isInteractingRef.current) {
      let dx = worldPos.x - interactionStartRef.current.worldX;
      let dy = worldPos.y - interactionStartRef.current.worldY;
      const initial = initialNodesStateRef.current;

      // Calculate bounding box of primary moving selection to test snap
      let sMinX = Infinity, sMinY = Infinity, sMaxX = -Infinity, sMaxY = -Infinity;
      for (const id of selectedIds) {
        const orig = initial[id];
        if (orig) {
          sMinX = Math.min(sMinX, orig.x + dx);
          sMinY = Math.min(sMinY, orig.y + dy);
          sMaxX = Math.max(sMaxX, orig.x + orig.width + dx);
          sMaxY = Math.max(sMaxY, orig.y + orig.height + dy);
        }
      }

      if (sMinX !== Infinity) {
        const snap = computeSnap(
          { minX: sMinX, minY: sMinY, maxX: sMaxX, maxY: sMaxY },
          selectedIds,
          initial,
          spatialIndexRef.current
        );
        dx += snap.deltaX;
        dy += snap.deltaY;
        setSnapGuides(snap.guides);
      }

      const updatedNodes: CanvasNode[] = [];
      for (const id of selectedIds) {
        const orig = initial[id];
        if (orig) {
          if (orig._ext?.freehandPoints) {
            const shiftedPoints = orig._ext.freehandPoints.map((pt) => [
              pt[0] + dx,
              pt[1] + dy,
              pt[2] ?? 0.5,
            ]);
            updatedNodes.push({
              ...orig,
              x: orig.x + dx,
              y: orig.y + dy,
              _ext: { ...orig._ext, freehandPoints: shiftedPoints },
            });
          } else {
            updatedNodes.push({
              ...orig,
              x: orig.x + dx,
              y: orig.y + dy,
            });
          }
        }
      }

      // Also move enclosed frame children
      for (const [childId, childInit] of Object.entries(frameChildrenInitialPosRef.current)) {
        const origChild = initial[childId];
        if (origChild && !selectedIds.has(childId)) {
          updatedNodes.push({
            ...origChild,
            x: childInit.x + dx,
            y: childInit.y + dy,
          });
        }
      }

      if (updatedNodes.length > 0) {
        storeRef.current.setNodes(activePageId, updatedNodes);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (e.pointerType === 'pen') {
      hasActivePenRef.current = false;
    }
    if (activePointersRef.current.size < 2) {
      prevPinchRef.current = null;
    }

    isInteractingRef.current = false;
    setSnapGuides([]);
    isDraggingSegmentRef.current = null;
    frameChildrenInitialPosRef.current = {};

    const canvas = canvasRef.current;
    if (!canvas || !storeRef.current) return;

    const rect = canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;
    const worldPos = screenToWorld(screenX, screenY, camera);
    const startWorld = interactionStartRef.current;

    if (marqueeBox) {
      setMarqueeBox(null);
    }

    if (interactionLocked) return;

    // Freehand Pen completion
    if (activeTool === 'pen' && freehandPointsRef.current.length > 1) {
      const points = [...freehandPointsRef.current];
      freehandPointsRef.current = [];
      const newNode: CanvasNode = {
        id: generateHexId(),
        type: 'shape',
        x: points[0][0],
        y: points[0][1],
        width: 10,
        height: 10,
        color: strokeColor,
        _ext: {
          freehandPoints: points,
          strokeWidth,
          strokeColor,
          renderMode: globalRenderMode,
          createdAt: Date.now(),
        },
      };
      storeRef.current.setNode(activePageId, newNode);
      return;
    }

    // Array / table: placed where you click, then the first cell opens for typing
    if (activeTool === 'table') {
      const node = createTableNode(worldPos.x, worldPos.y, [['', '', '', '', '']]);
      storeRef.current.setNode(activePageId, node);
      setSelectedIds(new Set([node.id]));
      setActiveCell({ nodeId: node.id, row: 0, col: 0 });
      setCellEditor({ nodeId: node.id, row: 0, col: 0, value: '' });
      setActiveTool('select');
      return;
    }

    // Shape Creation Completion (Rectangle, Diamond, Ellipse, Frame, Text)
    if (['rectangle', 'diamond', 'ellipse', 'frame', 'text'].includes(activeTool)) {
      const w = Math.abs(worldPos.x - startWorld.worldX);
      const h = Math.abs(worldPos.y - startWorld.worldY);
      const minX = Math.min(startWorld.worldX, worldPos.x);
      const minY = Math.min(startWorld.worldY, worldPos.y);

      const isFrame = activeTool === 'frame';
      const width = Math.max(isFrame ? 220 : activeTool === 'text' ? 140 : 40, w);
      const height = Math.max(isFrame ? 150 : activeTool === 'text' ? 50 : 40, h);

      const allNodes = storeRef.current.getPageNodes(activePageId);
      const frameCount = Object.values(allNodes).filter(
        (n) => n.type === 'frame' || n._ext?.shape === 'frame'
      ).length;

      const newNode: CanvasNode = {
        id: generateHexId(),
        type: isFrame ? 'frame' : activeTool === 'text' ? 'text' : 'shape',
        x: minX,
        y: minY,
        width,
        height,
        color: isFrame ? '#10B981' : strokeColor,
        text: isFrame ? `Frame ${frameCount + 1}` : activeTool === 'text' ? 'Text label' : '',
        _ext: {
          shape: isFrame ? 'frame' : activeTool === 'text' ? 'rectangle' : (activeTool as any),
          strokeWidth,
          strokeColor,
          renderMode: globalRenderMode,
          seed: Math.floor(Math.random() * 100000),
          frameTitle: isFrame ? `Frame ${frameCount + 1}` : undefined,
          frameOrder: isFrame ? frameCount + 1 : undefined,
          createdAt: Date.now(),
        },
      };

      storeRef.current.setNode(activePageId, newNode);
      setSelectedIds(new Set([newNode.id]));

      if (activeTool === 'text') {
        setEditingNodeId(newNode.id);
        setEditingText('');
      }

      setActiveTool('select');
      return;
    }

    // Smart Magnetic Arrow / Line Creation
    if (activeTool === 'arrow' || activeTool === 'line') {
      const hitsStart = spatialIndexRef.current.hitTest(startWorld.worldX, startWorld.worldY, 20);
      const hitsEnd = spatialIndexRef.current.hitTest(worldPos.x, worldPos.y, 20);
      const fromNodeHit = hitsStart.find((h) => h.kind === 'node');
      const toNodeHit = hitsEnd.find((h) => h.kind === 'node');
      const pageNodes = storeRef.current.getPageNodes(activePageId);
      const fromNode = fromNodeHit ? pageNodes[fromNodeHit.id] : undefined;
      const toNode = toNodeHit ? pageNodes[toNodeHit.id] : undefined;
      const centre = (n: CanvasNode) => ({ x: n.x + n.width / 2, y: n.y + n.height / 2 });
      // Leave and enter on the sides facing each other, not always right → left.
      const sideToward = (n: CanvasNode, x: number, y: number): ConnectionSide => {
        let best: ConnectionSide = 'right';
        let bestDist = Infinity;
        for (const side of ['top', 'right', 'bottom', 'left'] as ConnectionSide[]) {
          const p = getAnchorPoint(n, side);
          const d = Math.hypot(p.x - x, p.y - y);
          if (d < bestDist) {
            bestDist = d;
            best = side;
          }
        }
        return best;
      };

      if (fromNode && toNode && fromNode.id !== toNode.id) {
        const newEdge: CanvasEdge = {
          id: generateHexId(),
          fromNode: fromNode.id,
          fromSide: sideToward(fromNode, centre(toNode).x, centre(toNode).y),
          toNode: toNode.id,
          toSide: sideToward(toNode, centre(fromNode).x, centre(fromNode).y),
          toEnd: activeTool === 'arrow' ? 'arrow' : 'none',
          color: strokeColor,
          label: '',
          _ext: {
            renderMode: globalRenderMode,
            strokeWidth,
          },
        };
        storeRef.current.setEdge(activePageId, newEdge);
      } else if (Math.hypot(worldPos.x - startWorld.worldX, worldPos.y - startWorld.worldY) > 4) {
        const newEdge: CanvasEdge = {
          id: generateHexId(),
          fromNode: fromNode?.id || 'origin',
          toNode: toNode && toNode.id !== fromNode?.id ? toNode.id : 'target',
          ...(fromNode ? { fromSide: sideToward(fromNode, worldPos.x, worldPos.y) } : {}),
          ...(toNode && toNode.id !== fromNode?.id ? { toSide: sideToward(toNode, startWorld.worldX, startWorld.worldY) } : {}),
          toEnd: activeTool === 'arrow' ? 'arrow' : 'none',
          color: strokeColor,
          routing: 'straight',
          _ext: {
            renderMode: globalRenderMode,
            strokeWidth,
            routing: 'straight',
            points: [
              [startWorld.worldX, startWorld.worldY],
              [worldPos.x, worldPos.y],
            ],
            createdAt: Date.now(),
          },
        };
        storeRef.current.setEdge(activePageId, newEdge);
      }

      setActiveTool('select');
    }
  };

  // 4. Double Click for Inline Text Editing
  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (interactionLocked) return;
    const canvas = canvasRef.current;
    if (!canvas || !storeRef.current) return;
    const rect = canvas.getBoundingClientRect();
    const screenX = e.clientX - rect.left;
    const screenY = e.clientY - rect.top;
    const worldPos = screenToWorld(screenX, screenY, camera);

    const hits = spatialIndexRef.current.hitTest(worldPos.x, worldPos.y, 8);
    const nodeHit = hits.find((h) => h.kind === 'node');
    if (nodeHit) {
      const node = storeRef.current.getPageNodes(activePageId)[nodeHit.id];
      if (node && isTable(node)) {
        const cell = tableCellAt(node, worldPos.x, worldPos.y);
        if (cell) openCellEditor(node.id, cell.row, cell.col);
        return;
      }
      if (node?._ext?.shape === 'image' || node?._ext?.freehandPoints) return;
      if (node) {
        setEditingNodeId(node.id);
        setEditingText(node.text || '');
        return;
      }
    }

    const edgeHit = hits.find((h) => h.kind === 'edge');
    if (edgeHit) {
      const edge = storeRef.current.getPageEdges(activePageId)[edgeHit.id];
      if (edge) {
        const newLabel = window.prompt('Edit Connector Label:', edge.label || '');
        if (newLabel !== null) {
          storeRef.current.setEdge(activePageId, { ...edge, label: newLabel });
        }
      }
    }
  };

  const handleSaveText = () => {
    if (editingNodeId && storeRef.current) {
      const node = storeRef.current.getPageNodes(activePageId)[editingNodeId];
      if (node) {
        storeRef.current.setNode(activePageId, {
          ...node,
          text: editingText,
        });
      }
    }
    setEditingNodeId(null);
  };

  // ---- Tables ----

  const updateTable = (nodeId: string, next: TableData) => {
    const store = storeRef.current;
    const node = store?.getPageNodes(activePageId)[nodeId];
    if (!store || !node || isReadOnly) return;
    store.setNode(activePageId, withTable(node, next));
    if (activeCell?.nodeId === nodeId) {
      const { rows, cols } = tableSize(next);
      setActiveCell({ nodeId, row: Math.min(activeCell.row, rows - 1), col: Math.min(activeCell.col, cols - 1) });
    }
  };

  const openCellEditor = (nodeId: string, row: number, col: number, initial?: string) => {
    const node = storeRef.current?.getPageNodes(activePageId)[nodeId];
    if (!node || !isTable(node)) return;
    setSelectedIds(new Set([nodeId]));
    setActiveCell({ nodeId, row, col });
    setCellEditor({ nodeId, row, col, value: initial ?? getTable(node).cells[row]?.[col] ?? '' });
  };

  /** Saves the cell being typed in, then optionally moves to the next one. */
  const commitCellEditor = (move: 'next' | 'prev' | 'down' | null) => {
    const editor = cellEditor;
    if (!editor) return;
    const node = storeRef.current?.getPageNodes(activePageId)[editor.nodeId];
    setCellEditor(null);
    if (!node || !isTable(node)) return;
    const table = getTable(node);
    if ((table.cells[editor.row]?.[editor.col] ?? '') !== editor.value) {
      updateTable(editor.nodeId, setCell(table, editor.row, editor.col, editor.value));
    }
    if (!move) return;
    const { rows, cols } = tableSize(table);
    let { row, col } = editor;
    if (move === 'next') {
      col += 1;
      if (col >= cols) {
        col = 0;
        row += 1;
      }
    } else if (move === 'prev') {
      col -= 1;
      if (col < 0) {
        col = cols - 1;
        row -= 1;
      }
    } else {
      row += 1;
    }
    if (row >= 0 && row < rows) openCellEditor(editor.nodeId, row, col);
    else setActiveCell({ nodeId: editor.nodeId, row: editor.row, col: editor.col });
  };

  // ---- Inserting things at the middle of the view ----

  const viewportCenter = () => {
    const canvas = canvasRef.current;
    const w = canvas?.clientWidth ?? window.innerWidth;
    const h = canvas?.clientHeight ?? window.innerHeight;
    return screenToWorld(w / 2, h / 2, camera);
  };

  const insertImageFile = async (file: File, at?: { x: number; y: number }) => {
    const store = storeRef.current;
    if (!store || isReadOnly) return;
    if (!file.type.startsWith('image/')) {
      setNotice({ text: 'That file is not an image.', tone: 'error' });
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setNotice({ text: 'Images can be up to 8 MB.', tone: 'error' });
      return;
    }
    try {
      const size = await readImageSize(file);
      let src: string;
      if (lecture) {
        setNotice({ text: 'Uploading image…', tone: 'info' });
        src = await lecture.io.uploadImage(file);
        setNotice(null);
      } else {
        src = await readAsDataUrl(file);
      }
      const scale = Math.min(1, 480 / size.width, 360 / size.height);
      const width = Math.max(24, Math.round(size.width * scale));
      const height = Math.max(24, Math.round(size.height * scale));
      const centre = at ?? viewportCenter();
      const node: CanvasNode = {
        id: generateHexId(),
        type: 'shape',
        x: centre.x - width / 2,
        y: centre.y - height / 2,
        width,
        height,
        _ext: { shape: 'image', imageSrc: src, createdAt: Date.now() },
      };
      store.setNode(activePageId, node);
      setSelectedIds(new Set([node.id]));
      setActiveTool('select');
    } catch (err) {
      setNotice({ text: describeError(err, (err as Error)?.message || 'The image could not be added.'), tone: 'error' });
    }
  };

  /**
   * Nearest offset from the middle of the view where new shapes don't land on
   * existing ones (frames don't count: dropping into a frame is fine).
   */
  const findFreeOffset = (nodes: CanvasNode[]): [number, number] => {
    const pageNodes = storeRef.current?.getPageNodes(activePageId) ?? {};
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y - 28);
      maxX = Math.max(maxX, n.x + n.width);
      maxY = Math.max(maxY, n.y + n.height + 44);
    }
    const pad = 32;
    const isFree = (dx: number, dy: number) =>
      !spatialIndexRef.current
        .queryBox({ minX: minX + dx - pad, minY: minY + dy - pad, maxX: maxX + dx + pad, maxY: maxY + dy + pad })
        .some((hit) => hit.kind === 'node' && pageNodes[hit.id] && pageNodes[hit.id].type !== 'frame');
    const step = 80;
    for (let ring = 0; ring <= 14; ring++) {
      const candidates: [number, number][] = [];
      for (let i = -ring; i <= ring; i++) {
        for (let j = -ring; j <= ring; j++) {
          if (Math.max(Math.abs(i), Math.abs(j)) === ring) candidates.push([i * step, j * step]);
        }
      }
      candidates.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
      const free = candidates.find(([dx, dy]) => isFree(dx, dy));
      if (free) return free;
    }
    return [0, 0];
  };

  const insertFromText = (text: string, kind: DiagramKind) => {
    const store = storeRef.current;
    if (!store || isReadOnly) return;
    const result = buildDiagram(text, kind, viewportCenter());
    if ('error' in result) {
      setNotice({ text: result.error, tone: 'error' });
      return;
    }
    const [dx, dy] = findFreeOffset(result.nodes);
    const placed = result.nodes.map((n) => ({ ...n, x: n.x + dx, y: n.y + dy }));
    store.doc.transact(() => {
      store.setNodes(activePageId, placed);
      for (const edge of result.edges) store.setEdge(activePageId, edge);
    });
    setSelectedIds(new Set(result.nodes.map((n) => n.id)));
    setActiveCell(null);
    setFromTextOpen(false);
  };

  const handleWheelSelect = (id: string) => {
    if (id === 'image') imageInputRef.current?.click();
    else if (id === 'from-text') setFromTextOpen(true);
    else setActiveTool(id as ToolType);
  };

  // ---- Walkthrough steps (stored per page in the board) ----

  const walkthroughSteps: WalkthroughStep[] = storeInstance ? storeInstance.getWalkthrough(activePageId).steps : [];

  const setSteps = (steps: WalkthroughStep[]) => {
    storeRef.current?.setWalkthrough(activePageId, { steps });
  };

  const currentScene = (): Scene => ({
    nodes: storeRef.current?.getPageNodes(activePageId) ?? {},
    edges: storeRef.current?.getPageEdges(activePageId) ?? {},
  });

  const captureNewStep = () => {
    if (walkthroughSteps.length >= MAX_WALKTHROUGH_STEPS) return;
    if (Object.keys(currentScene().nodes).length === 0) {
      setNotice({ text: 'Draw something first: a step is a snapshot of the board.', tone: 'info' });
      return;
    }
    setSteps([...walkthroughSteps, captureStep(currentScene(), `Step ${walkthroughSteps.length + 1}`)]);
  };

  const walkthroughHandlers = {
    onCapture: captureNewStep,
    onRecapture: (index: number) => {
      const fresh = captureStep(currentScene(), walkthroughSteps[index].title);
      setSteps(walkthroughSteps.map((s, i) => (i === index ? { ...fresh, id: s.id, note: s.note } : s)));
      if (playback) stopPlayback();
    },
    onPreview: (index: number) => startPlayback(walkthroughSteps, false, index, false),
    onPlay: () => startPlayback(walkthroughSteps, false, 0, true),
    onRestore: (index: number) => {
      const step = walkthroughSteps[index];
      stopPlayback();
      storeRef.current?.importFromJSONCanvas(activePageId, {
        nodes: Object.values(step.nodes),
        edges: Object.values(step.edges),
      });
      setSelectedIds(new Set());
      setNotice({ text: `Board reset to “${step.title}”. Undo (⌘/Ctrl+Z) brings your edits back.`, tone: 'info' });
    },
    onMove: (index: number, delta: -1 | 1) => {
      const next = [...walkthroughSteps];
      const [step] = next.splice(index, 1);
      next.splice(index + delta, 0, step);
      setSteps(next);
      if (playback) stopPlayback();
    },
    onDelete: (index: number) => {
      if (!window.confirm(`Delete “${walkthroughSteps[index].title}”?`)) return;
      setSteps(walkthroughSteps.filter((_, i) => i !== index));
      if (playback) stopPlayback();
    },
    onRename: (index: number, title: string) =>
      setSteps(walkthroughSteps.map((s, i) => (i === index ? { ...s, title } : s))),
    onNote: (index: number, note: string) =>
      setSteps(walkthroughSteps.map((s, i) => (i === index ? { ...s, note } : s))),
  };

  const startReplay = () => {
    const steps = drawingOrderSteps(currentScene());
    if (steps.length === 0) {
      setNotice({ text: 'This page is empty.', tone: 'info' });
      return;
    }
    startPlayback(steps, true, 0, true);
    setPlayback((pb) => (pb ? { ...pb, playing: true } : pb));
  };

  // 5. Trackpad Pinch-to-Zoom & Wheel Zoom
  // Registered natively: React's onWheel is passive, so preventDefault was
  // ignored and a trackpad pinch zoomed the whole page instead of the canvas.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const screenX = e.clientX - rect.left;
      const screenY = e.clientY - rect.top;

      if (e.ctrlKey || e.metaKey) {
        const zoomFactor = Math.pow(0.992, e.deltaY);
        setCamera((c) => zoomAtScreenPoint(c, screenX, screenY, zoomFactor));
      } else {
        setCamera((c) => ({
          ...c,
          x: c.x - e.deltaX,
          y: c.y - e.deltaY,
        }));
      }
    };
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, []);

  // 6. Presentation Mode & Slide Camera Animation
  const getOrderedFrames = useCallback(() => {
    if (!storeRef.current) return [];
    const nodes = storeRef.current.getPageNodes(activePageId);
    const frames = Object.values(nodes).filter(
      (n) => n.type === 'frame' || n._ext?.shape === 'frame'
    );
    frames.sort((a, b) => {
      const orderA = a._ext?.frameOrder ?? a.y * 10000 + a.x;
      const orderB = b._ext?.frameOrder ?? b.y * 10000 + b.x;
      return orderA - orderB;
    });
    return frames;
  }, [activePageId]);

  const animateCameraToFrame = useCallback(
    (frame: CanvasNode) => {
      if (!canvasRef.current) return;
      const canvasW = canvasRef.current.clientWidth;
      const canvasH = canvasRef.current.clientHeight;

      const pad = 60;
      const scale = Math.min((canvasW - pad * 2) / frame.width, (canvasH - pad * 2) / frame.height);
      const targetZoom = Math.min(2.5, Math.max(0.2, scale));

      const cx = canvasW / 2;
      const cy = canvasH / 2;
      const frameCenterX = frame.x + frame.width / 2;
      const frameCenterY = frame.y + frame.height / 2;

      const targetX = cx - frameCenterX * targetZoom;
      const targetY = cy - frameCenterY * targetZoom;

      const startCamera = { ...camera };
      const startTime = performance.now();
      const duration = 350;

      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }

      const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

      const step = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / duration);
        const eased = easeOutCubic(progress);

        const nextCam: Camera = {
          x: startCamera.x + (targetX - startCamera.x) * eased,
          y: startCamera.y + (targetY - startCamera.y) * eased,
          zoom: startCamera.zoom + (targetZoom - startCamera.zoom) * eased,
        };

        setCamera(nextCam);

        if (storeRef.current) {
          storeRef.current.updateLocalCursor(null, activePageId, nextCam, true);
        }

        if (progress < 1) {
          animationFrameRef.current = requestAnimationFrame(step);
        }
      };

      animationFrameRef.current = requestAnimationFrame(step);
    },
    [camera, activePageId]
  );

  const handleStartPresentation = useCallback(() => {
    const frames = getOrderedFrames();
    if (frames.length === 0) {
      alert('No Frames found. Create one or more frames using the Frame tool (S) to start presentation mode.');
      return;
    }
    setIsPresentationMode(true);
    setActiveSlideIndex(0);
    animateCameraToFrame(frames[0]);
  }, [getOrderedFrames, animateCameraToFrame]);

  const handleNextSlide = useCallback(() => {
    const frames = getOrderedFrames();
    if (frames.length === 0) return;
    const nextIdx = Math.min(frames.length - 1, activeSlideIndex + 1);
    setActiveSlideIndex(nextIdx);
    animateCameraToFrame(frames[nextIdx]);
  }, [getOrderedFrames, activeSlideIndex, animateCameraToFrame]);

  const handlePrevSlide = useCallback(() => {
    const frames = getOrderedFrames();
    if (frames.length === 0) return;
    const prevIdx = Math.max(0, activeSlideIndex - 1);
    setActiveSlideIndex(prevIdx);
    animateCameraToFrame(frames[prevIdx]);
  }, [getOrderedFrames, activeSlideIndex, animateCameraToFrame]);

  // 7. Clipboard Copy & Paste
  const handleCopy = useCallback(() => {
    if (!storeRef.current || selectedIds.size === 0) return;
    const nodes = storeRef.current.getPageNodes(activePageId);
    const edges = storeRef.current.getPageEdges(activePageId);

    const copiedNodes: CanvasNode[] = [];
    selectedIds.forEach((id) => {
      if (nodes[id]) copiedNodes.push({ ...nodes[id] });
    });

    const copiedEdges: CanvasEdge[] = [];
    Object.values(edges).forEach((e) => {
      if (selectedIds.has(e.fromNode) && selectedIds.has(e.toNode)) {
        copiedEdges.push({ ...e });
      }
    });

    internalClipboardRef.current = { nodes: copiedNodes, edges: copiedEdges };
  }, [selectedIds, activePageId]);

  const handlePaste = useCallback(() => {
    if (!storeRef.current || !internalClipboardRef.current) return;
    const { nodes: clipNodes, edges: clipEdges } = internalClipboardRef.current;
    if (clipNodes.length === 0) return;

    const idMap: Record<string, string> = {};
    const newNodes: CanvasNode[] = [];
    const newSelectedIds = new Set<string>();

    for (const node of clipNodes) {
      const newId = generateHexId();
      idMap[node.id] = newId;
      newSelectedIds.add(newId);

      const shiftedNode: CanvasNode = {
        ...node,
        id: newId,
        x: node.x + 24,
        y: node.y + 24,
      };

      if (shiftedNode._ext?.freehandPoints) {
        shiftedNode._ext = {
          ...shiftedNode._ext,
          freehandPoints: shiftedNode._ext.freehandPoints.map((pt) => [
            pt[0] + 24,
            pt[1] + 24,
            pt[2] ?? 0.5,
          ]),
        };
      }

      newNodes.push(shiftedNode);
    }

    const newEdges: CanvasEdge[] = [];
    for (const edge of clipEdges) {
      const newFrom = idMap[edge.fromNode];
      const newTo = idMap[edge.toNode];
      if (newFrom && newTo) {
        newEdges.push({
          ...edge,
          id: generateHexId(),
          fromNode: newFrom,
          toNode: newTo,
        });
      }
    }

    storeRef.current.doc.transact(() => {
      storeRef.current?.setNodes(activePageId, newNodes);
      for (const e of newEdges) {
        storeRef.current?.setEdge(activePageId, e);
      }
    });

    setSelectedIds(newSelectedIds);
    internalClipboardRef.current = {
      nodes: newNodes,
      edges: newEdges,
    };
  }, [activePageId]);

  // 8. Alignment & Distribution
  const handleAlign = useCallback(
    (alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => {
      if (!storeRef.current || selectedIds.size < 2) return;
      const nodes = storeRef.current.getPageNodes(activePageId);
      const selectedList = Array.from(selectedIds)
        .map((id) => nodes[id])
        .filter(Boolean);
      if (selectedList.length < 2) return;

      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;

      for (const n of selectedList) {
        minX = Math.min(minX, n.x);
        maxX = Math.max(maxX, n.x + n.width);
        minY = Math.min(minY, n.y);
        maxY = Math.max(maxY, n.y + n.height);
      }

      const updated: CanvasNode[] = [];
      for (const n of selectedList) {
        let nx = n.x;
        let ny = n.y;
        if (alignment === 'left') nx = minX;
        else if (alignment === 'center') nx = (minX + maxX) / 2 - n.width / 2;
        else if (alignment === 'right') nx = maxX - n.width;
        else if (alignment === 'top') ny = minY;
        else if (alignment === 'middle') ny = (minY + maxY) / 2 - n.height / 2;
        else if (alignment === 'bottom') ny = maxY - n.height;

        updated.push({ ...n, x: nx, y: ny });
      }

      storeRef.current.setNodes(activePageId, updated);
    },
    [selectedIds, activePageId]
  );

  const handleDistribute = useCallback(
    (axis: 'horizontal' | 'vertical') => {
      if (!storeRef.current || selectedIds.size < 3) return;
      const nodes = storeRef.current.getPageNodes(activePageId);
      const selectedList = Array.from(selectedIds)
        .map((id) => nodes[id])
        .filter(Boolean);
      if (selectedList.length < 3) return;

      if (axis === 'horizontal') {
        selectedList.sort((a, b) => a.x - b.x);
        const first = selectedList[0];
        const last = selectedList[selectedList.length - 1];
        const totalWidth = selectedList.reduce((acc, n) => acc + n.width, 0);
        const span = last.x + last.width - first.x;
        const gap = (span - totalWidth) / (selectedList.length - 1);

        let currentX = first.x;
        const updated: CanvasNode[] = [];
        for (const n of selectedList) {
          updated.push({ ...n, x: currentX });
          currentX += n.width + gap;
        }
        storeRef.current.setNodes(activePageId, updated);
      } else {
        selectedList.sort((a, b) => a.y - b.y);
        const first = selectedList[0];
        const last = selectedList[selectedList.length - 1];
        const totalHeight = selectedList.reduce((acc, n) => acc + n.height, 0);
        const span = last.y + last.height - first.y;
        const gap = (span - totalHeight) / (selectedList.length - 1);

        let currentY = first.y;
        const updated: CanvasNode[] = [];
        for (const n of selectedList) {
          updated.push({ ...n, y: currentY });
          currentY += n.height + gap;
        }
        storeRef.current.setNodes(activePageId, updated);
      }
    },
    [selectedIds, activePageId]
  );

  const handleBringToFront = useCallback(() => {
    if (!storeRef.current || selectedIds.size === 0) return;
    const nodes = storeRef.current.getPageNodes(activePageId);
    let maxZ = 0;
    Object.values(nodes).forEach((n) => {
      maxZ = Math.max(maxZ, n._ext?.zIndex || 0);
    });
    const updated: CanvasNode[] = [];
    selectedIds.forEach((id) => {
      const n = nodes[id];
      if (n) {
        updated.push({ ...n, _ext: { ...n._ext, zIndex: maxZ + 1 } });
      }
    });
    storeRef.current.setNodes(activePageId, updated);
  }, [selectedIds, activePageId]);

  const handleSendToBack = useCallback(() => {
    if (!storeRef.current || selectedIds.size === 0) return;
    const nodes = storeRef.current.getPageNodes(activePageId);
    let minZ = 0;
    Object.values(nodes).forEach((n) => {
      minZ = Math.min(minZ, n._ext?.zIndex || 0);
    });
    const updated: CanvasNode[] = [];
    selectedIds.forEach((id) => {
      const n = nodes[id];
      if (n) {
        updated.push({ ...n, _ext: { ...n._ext, zIndex: minZ - 1 } });
      }
    });
    storeRef.current.setNodes(activePageId, updated);
  }, [selectedIds, activePageId]);

  // 9. Keyboard Shortcuts
  // Re-attached every render (no dependency list) so the handlers always see
  // the current selection, table cell and playback state.
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        editingNodeId ||
        cellEditor ||
        fromTextOpen ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      const mod = e.ctrlKey || e.metaKey;

      if (playback) {
        if (e.key === 'ArrowRight' || e.key === 'PageDown') {
          e.preventDefault();
          goToStep(playback.index + 1);
        } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
          e.preventDefault();
          goToStep(playback.index - 1);
        } else if (e.key === 'Home') {
          goToStep(0);
        } else if (e.key === 'End') {
          goToStep(playback.steps.length - 1);
        } else if (e.key === ' ') {
          e.preventDefault();
          togglePlaying();
        } else if (e.key === 'Escape') {
          stopPlayback();
        }
        return;
      }

      if (e.code === 'Space') {
        spacebarHeldRef.current = true;
      }

      if (e.key === 'Alt') {
        setIsAltKeyHeld(true);
      }

      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (isLecture && !isReadOnly) void autosave.saveNow();
        return;
      }

      // Quick Command Palette: Cmd+K / Ctrl+K
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }

      // Start / Toggle Presentation Mode: Cmd+Enter / Ctrl+Enter
      if (mod && e.key === 'Enter') {
        e.preventDefault();
        if (isPresentationMode) {
          setIsPresentationMode(false);
        } else {
          handleStartPresentation();
        }
        return;
      }

      // Copy: Cmd+C / Ctrl+C (pasting is handled by the paste event, which
      // also brings in images from the system clipboard)
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        handleCopy();
        return;
      }

      // Layer ordering: ] for front, [ for back
      if (e.key === ']') {
        e.preventDefault();
        handleBringToFront();
        return;
      }
      if (e.key === '[') {
        e.preventDefault();
        handleSendToBack();
        return;
      }

      // Zoom to Fit: Shift + 1
      if (e.shiftKey && e.key === '!') {
        e.preventDefault();
        handleZoomToFit();
        return;
      }

      // Undo: Ctrl+Z / Cmd+Z
      if (mod && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        storeRef.current?.undo();
        return;
      }

      // Redo: Ctrl+Y / Cmd+Shift+Z
      if ((mod && e.key.toLowerCase() === 'y') || (mod && e.shiftKey && e.key.toLowerCase() === 'z')) {
        e.preventDefault();
        storeRef.current?.redo();
        return;
      }

      // Duplicate: Ctrl+D
      if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateSelected();
        return;
      }

      // Delete selected: Backspace / Delete
      if ((e.key === 'Backspace' || e.key === 'Delete') && selectedIds.size > 0) {
        e.preventDefault();
        handleDeleteSelected();
        return;
      }

      if (mod || e.altKey) return;

      // A selected table: arrows move between cells, Enter edits, and typing
      // a number starts editing (letters stay tool shortcuts).
      const tableNode = activeCell && selectedIds.has(activeCell.nodeId) ? activeNodes[activeCell.nodeId] : undefined;
      if (activeCell && tableNode && isTable(tableNode) && !isReadOnly) {
        const { rows, cols } = tableSize(getTable(tableNode));
        const step: Record<string, [number, number]> = {
          ArrowLeft: [0, -1],
          ArrowRight: [0, 1],
          ArrowUp: [-1, 0],
          ArrowDown: [1, 0],
        };
        if (step[e.key]) {
          e.preventDefault();
          const [dr, dc] = step[e.key];
          setActiveCell({
            nodeId: activeCell.nodeId,
            row: Math.max(0, Math.min(rows - 1, activeCell.row + dr)),
            col: Math.max(0, Math.min(cols - 1, activeCell.col + dc)),
          });
          return;
        }
        if (e.key === 'Enter' || e.key === 'F2') {
          e.preventDefault();
          openCellEditor(activeCell.nodeId, activeCell.row, activeCell.col);
          return;
        }
        if (/^[0-9.-]$/.test(e.key)) {
          e.preventDefault();
          openCellEditor(activeCell.nodeId, activeCell.row, activeCell.col, e.key);
          return;
        }
      }

      if (e.key === 'Escape') {
        setSelectedIds(new Set());
        setActiveCell(null);
        return;
      }

      // Tool shortcuts. F opens the tool wheel (RadialToolMenu).
      const tools: Record<string, ToolType> = {
        v: 'select',
        r: 'rectangle',
        d: 'diamond',
        o: 'ellipse',
        s: 'frame',
        a: 'arrow',
        l: 'line',
        p: 'pen',
        e: 'eraser',
        t: 'text',
        k: 'laser',
        g: 'table',
      };
      const key = e.key.toLowerCase();
      if (tools[key]) {
        setActiveTool(tools[key]);
      } else if (key === 'i' && !isReadOnly) {
        imageInputRef.current?.click();
      } else if (key === 'x' && !isReadOnly) {
        e.preventDefault();
        setFromTextOpen(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spacebarHeldRef.current = false;
      }
      if (e.key === 'Alt') {
        setIsAltKeyHeld(false);
        setDistanceMeasurement(null);
      }
    };

    const handlePasteEvent = (e: ClipboardEvent) => {
      if (isReadOnly || playback || editingNodeId || cellEditor || fromTextOpen) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const image = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'));
      if (image) {
        e.preventDefault();
        void insertImageFile(image, cursorWorldPos ?? undefined);
        return;
      }
      if (internalClipboardRef.current) {
        e.preventDefault();
        handlePaste();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('paste', handlePasteEvent);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('paste', handlePasteEvent);
    };
  });

  // Contextual Selection Operations
  const handleDuplicateSelected = () => {
    if (!storeRef.current || selectedIds.size === 0 || isReadOnly) return;
    const nodes = storeRef.current.getPageNodes(activePageId);
    const newSelected = new Set<string>();
    const clonedNodes: CanvasNode[] = [];

    for (const id of selectedIds) {
      const orig = nodes[id];
      if (orig) {
        const newId = generateHexId();
        newSelected.add(newId);
        clonedNodes.push({
          ...orig,
          id: newId,
          x: orig.x + 24,
          y: orig.y + 24,
          _ext: orig._ext ? { ...orig._ext, seed: Math.floor(Math.random() * 100000) } : undefined,
        });
      }
    }

    if (clonedNodes.length > 0) {
      storeRef.current.setNodes(activePageId, clonedNodes);
      setSelectedIds(newSelected);
    }
  };

  const handleDeleteSelected = () => {
    if (!storeRef.current || selectedIds.size === 0 || isReadOnly) return;
    storeRef.current.deleteNodes(activePageId, Array.from(selectedIds));
    setSelectedIds(new Set());
  };

  const handleChangeSelectedColor = (color: string) => {
    if (!storeRef.current || selectedIds.size === 0 || isReadOnly) return;
    const nodes = storeRef.current.getPageNodes(activePageId);
    const updated: CanvasNode[] = [];
    for (const id of selectedIds) {
      const n = nodes[id];
      if (n) {
        updated.push({
          ...n,
          color,
          _ext: { ...n._ext, strokeColor: color },
        });
      }
    }
    if (updated.length > 0) storeRef.current.setNodes(activePageId, updated);
  };

  const handleChangeSelectedStrokeWidth = (strokeWidth: number) => {
    if (!storeRef.current || selectedIds.size === 0 || isReadOnly) return;
    const nodes = storeRef.current.getPageNodes(activePageId);
    const updated: CanvasNode[] = [];
    for (const id of selectedIds) {
      const n = nodes[id];
      if (n) {
        updated.push({
          ...n,
          _ext: { ...n._ext, strokeWidth },
        });
      }
    }
    if (updated.length > 0) storeRef.current.setNodes(activePageId, updated);
  };

  const handleChangeSelectedFillStyle = (fillStyle: FillStyle) => {
    if (!storeRef.current || selectedIds.size === 0 || isReadOnly) return;
    const nodes = storeRef.current.getPageNodes(activePageId);
    const updated: CanvasNode[] = [];
    for (const id of selectedIds) {
      const n = nodes[id];
      if (n) {
        updated.push({
          ...n,
          _ext: {
            ...n._ext,
            fillStyle,
            backgroundColor: fillStyle === 'none' ? 'transparent' : (n.color || strokeColor),
          },
        });
      }
    }
    if (updated.length > 0) storeRef.current.setNodes(activePageId, updated);
  };

  const handleChangeSelectedRenderMode = (renderMode: RenderMode) => {
    if (!storeRef.current || selectedIds.size === 0 || isReadOnly) return;
    const nodes = storeRef.current.getPageNodes(activePageId);
    const updated: CanvasNode[] = [];
    for (const id of selectedIds) {
      const n = nodes[id];
      if (n) {
        updated.push({
          ...n,
          _ext: { ...n._ext, renderMode },
        });
      }
    }
    if (updated.length > 0) storeRef.current.setNodes(activePageId, updated);
  };

  const handleChangeSelectedRoutingMode = (mode: RoutingMode) => {
    if (!storeRef.current || selectedIds.size === 0 || isReadOnly) return;
    const edges = storeRef.current.getPageEdges(activePageId);
    for (const id of selectedIds) {
      const e = edges[id];
      if (e) {
        storeRef.current.setEdge(activePageId, {
          ...e,
          routing: mode,
          _ext: { ...e._ext, routing: mode },
        });
      }
    }
  };

  const handleChangeSelectedEndpoint = (end: 'from' | 'to', marker: EndpointMarker) => {
    if (!storeRef.current || selectedIds.size === 0 || isReadOnly) return;
    const edges = storeRef.current.getPageEdges(activePageId);
    for (const id of selectedIds) {
      const e = edges[id];
      if (e) {
        storeRef.current.setEdge(activePageId, {
          ...e,
          ...(end === 'from' ? { fromEnd: marker } : { toEnd: marker }),
        });
      }
    }
  };

  // Zoom Helpers
  const handleZoomIn = () => {
    if (!canvasRef.current) return;
    const cx = canvasRef.current.clientWidth / 2;
    const cy = canvasRef.current.clientHeight / 2;
    setCamera((c) => zoomAtScreenPoint(c, cx, cy, 1.25));
  };

  const handleZoomOut = () => {
    if (!canvasRef.current) return;
    const cx = canvasRef.current.clientWidth / 2;
    const cy = canvasRef.current.clientHeight / 2;
    setCamera((c) => zoomAtScreenPoint(c, cx, cy, 0.8));
  };

  const handleZoomToFit = () => {
    if (storeRef.current && canvasRef.current) {
      const nodes = storeRef.current.getPageNodes(activePageId);
      const bounds = getAllNodesBounds(nodes);
      setCamera(
        getZoomToFitCamera(
          bounds,
          canvasRef.current.clientWidth,
          canvasRef.current.clientHeight
        )
      );
    }
  };

  const handleResetZoom = () => {
    if (!canvasRef.current) return;
    const cx = canvasRef.current.clientWidth / 2;
    const cy = canvasRef.current.clientHeight / 2;
    setCamera((c) => ({
      x: cx - (cx - c.x) / c.zoom,
      y: cy - (cy - c.y) / c.zoom,
      zoom: 1,
    }));
  };

  // Calculate Selection Bounding Box for Contextual Inspector
  const activeNodes = storeRef.current ? storeRef.current.getPageNodes(activePageId) : {};
  const activeEdges = storeRef.current ? storeRef.current.getPageEdges(activePageId) : {};
  const selectedNodesList: CanvasNode[] = [];
  const selectedEdgesList: CanvasEdge[] = [];
  let selectionBounds: BoundingBox | null = null;

  if (selectedIds.size > 0) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const id of selectedIds) {
      const n = activeNodes[id];
      if (n) {
        selectedNodesList.push(n);
        const b = getNodeBoundingBox(n);
        minX = Math.min(minX, b.minX);
        minY = Math.min(minY, b.minY);
        maxX = Math.max(maxX, b.maxX);
        maxY = Math.max(maxY, b.maxY);
      }
      const e = activeEdges[id];
      if (e) {
        selectedEdgesList.push(e);
        const b = getEdgeBoundingBox(e, activeNodes);
        if (b) {
          minX = Math.min(minX, b.minX);
          minY = Math.min(minY, b.minY);
          maxX = Math.max(maxX, b.maxX);
          maxY = Math.max(maxY, b.maxY);
        }
      }
    }

    if (minX !== Infinity) {
      selectionBounds = { minX, minY, maxX, maxY };
    }
  }

  // Active editing node screen position for inline text
  const activeEditingNode = editingNodeId ? activeNodes[editingNodeId] : null;
  const editingScreenPos = activeEditingNode
    ? worldToScreen(activeEditingNode.x, activeEditingNode.y, camera)
    : null;

  const fileStem = boardTitle.toLowerCase().replace(/\s+/g, '-');
  const exportPNG = async () => {
    if (canvasRef.current && storeRef.current) {
      const rawBlob = await exportCanvasToPNG(canvasRef.current, false);
      const smartBlob = await embedSceneInPng(rawBlob, storeRef.current.exportToJSONCanvas(activePageId));
      downloadFile(smartBlob, `${fileStem}.png`, 'image/png');
    }
  };
  const exportSVG = () => {
    if (!storeRef.current) return;
    const rawSvg = exportPageToSVG(activeNodes, activeEdges, theme, false);
    downloadFile(embedSceneInSvg(rawSvg, storeRef.current.exportToJSONCanvas(activePageId)), `${fileStem}.svg`, 'image/svg+xml');
  };
  const exportPDF = () => exportFramesToPdf(activeNodes, activeEdges, theme, fileStem);
  const exportCanvas = () => {
    if (storeRef.current) exportCanvasFile(storeRef.current.exportToJSONCanvas(activePageId), fileStem);
  };
  const importCanvasFile = async (file: File) => {
    if (!storeRef.current) return;
    try {
      const doc = (await extractSceneFromFile(file)) ?? (await parseCanvasFile(file));
      storeRef.current.importFromJSONCanvas(activePageId, doc);
    } catch (err) {
      setNotice({ text: `Couldn’t import that file: ${(err as Error).message}`, tone: 'error' });
    }
  };

  const handleBack = async () => {
    if (autosave.hasUnsavedChanges()) await autosave.saveNow();
    if (autosave.hasUnsavedChanges() && !window.confirm('Some changes aren’t saved yet. Leave anyway?')) return;
    await thumbnail.flush();
    lecture?.onBack?.();
  };

  const handleTogglePublic = async (next: boolean) => {
    if (!lecture) return;
    setIsPublic(next);
    try {
      await lecture.io.setPublic(next);
    } catch (err) {
      setIsPublic(!next);
      setNotice({ text: describeError(err, 'Couldn’t change the student link.'), tone: 'error' });
    }
  };

  const selectedTable =
    !playback && activeCell && selectedIds.size === 1 && selectedIds.has(activeCell.nodeId) && isTable(activeNodes[activeCell.nodeId])
      ? activeNodes[activeCell.nodeId]
      : null;
  const canvasBox = canvasRef.current?.getBoundingClientRect();
  const tableBarPos =
    selectedTable && canvasBox
      ? (() => {
          const bottom = worldToScreen(selectedTable.x + selectedTable.width / 2, selectedTable.y + selectedTable.height, camera);
          const pointerRoom = getTable(selectedTable).pointers.length > 0 && tableSize(getTable(selectedTable)).rows === 1 ? 52 : 14;
          return { left: canvasBox.left + bottom.x, top: canvasBox.top + bottom.y + pointerRoom * camera.zoom + 8 };
        })()
      : null;
  const cellEditorNode = cellEditor ? activeNodes[cellEditor.nodeId] : undefined;
  const cellEditorBox =
    cellEditor && cellEditorNode
      ? (() => {
          const r = cellRect(cellEditorNode, cellEditor.row, cellEditor.col);
          const p = worldToScreen(r.x, r.y, camera);
          return { left: p.x, top: p.y, width: r.w * camera.zoom, height: r.h * camera.zoom };
        })()
      : null;

  return (
    <div
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className={`relative w-screen h-screen overflow-hidden select-none font-sans ${
        theme === 'dark' ? 'dark bg-[var(--ui-canvas)] text-[var(--ui-text)]' : 'bg-[var(--ui-canvas)] text-[var(--ui-text)]'
      }`}
    >
      {/* 1. Header: the lecture header for server boards, the studio header for local canvases */}
      {!isPresentationMode && lecture && (
        <LectureHeader
          theme={theme}
          title={boardTitle}
          onChangeTitle={setBoardTitle}
          readOnly={isReadOnly}
          saveState={isReadOnly ? undefined : autosave.state}
          saveMessage={autosave.message}
          onRetrySave={() => void autosave.saveNow()}
          onBack={lecture.onBack && !isReadOnly ? handleBack : undefined}
          isPublic={isPublic}
          onTogglePublic={handleTogglePublic}
          studentLink={`${window.location.origin}/view/${lecture.boardId}`}
          stepCount={walkthroughSteps.length}
          stepsOpen={stepsOpen}
          onToggleSteps={() => setStepsOpen((o) => !o)}
          onPlayWalkthrough={() => startPlayback(walkthroughSteps, false, 0, true)}
          onReplayDrawing={startReplay}
          onOpenFromText={() => setFromTextOpen(true)}
          onStartPresentation={handleStartPresentation}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          onToggleCodeDrawer={() => setIsCodeDrawerOpen((c) => !c)}
          onToggleDocs={() => setIsDocsOpen((d) => !d)}
          onOpenAiAssistant={() => setIsAiAssistantOpen(true)}
          onExportPNG={exportPNG}
          onExportSVG={exportSVG}
          onExportPDF={exportPDF}
          onExportCanvas={exportCanvas}
          onImportCanvasFile={importCanvasFile}
        />
      )}
      {!isPresentationMode && !lecture && (
        <StudioHeader
          documentTitle={boardTitle}
          onChangeDocumentTitle={setBoardTitle}
          remoteUsers={remoteUsers}
          isFollowingPresenter={isFollowingPresenter}
          onToggleFollowPresenter={() => setIsFollowingPresenter((f) => !f)}
          isPresenter={isPresenter}
          onTogglePresenter={() => setIsPresenter((p) => !p)}
          role={role}
          onOpenShare={() => setShareOpen(true)}
          onStartPresentation={handleStartPresentation}
          onOpenWorkspace={() => setIsWorkspaceOpen(true)}
          onToggleDocs={() => setIsDocsOpen((d) => !d)}
          isDocsOpen={isDocsOpen}
          onToggleCodeDrawer={() => setIsCodeDrawerOpen((c) => !c)}
          isCodeDrawerOpen={isCodeDrawerOpen}
          onOpenMcpModal={() => setIsMcpModalOpen(true)}
          onOpenAiAssistant={() => setIsAiAssistantOpen(true)}
          onToggleHistory={() => setIsHistoryOpen((h) => !h)}
          isHistoryOpen={isHistoryOpen}
          isEncrypted={isEncrypted}
          onExportCanvas={() => {
            if (storeRef.current) {
              const doc = storeRef.current.exportToJSONCanvas(activePageId);
              exportCanvasFile(doc, boardTitle.toLowerCase().replace(/\s+/g, '-'));
            }
          }}
          onExportPNG={async () => {
            if (canvasRef.current && storeRef.current) {
              const rawBlob = await exportCanvasToPNG(canvasRef.current, false);
              const doc = storeRef.current.exportToJSONCanvas(activePageId);
              const smartBlob = await embedSceneInPng(rawBlob, doc);
              downloadFile(smartBlob, `${boardTitle.toLowerCase().replace(/\s+/g, '-')}.png`, 'image/png');
            }
          }}
          onExportSVG={() => {
            if (storeRef.current) {
              const nodes = storeRef.current.getPageNodes(activePageId);
              const edges = storeRef.current.getPageEdges(activePageId);
              const doc = storeRef.current.exportToJSONCanvas(activePageId);
              const rawSvg = exportPageToSVG(nodes, edges, theme, false);
              const smartSvg = embedSceneInSvg(rawSvg, doc);
              downloadFile(smartSvg, `${boardTitle.toLowerCase().replace(/\s+/g, '-')}.svg`, 'image/svg+xml');
            }
          }}
          onExportPDF={() => {
            if (storeRef.current) {
              const nodes = storeRef.current.getPageNodes(activePageId);
              const edges = storeRef.current.getPageEdges(activePageId);
              exportFramesToPdf(nodes, edges, theme, boardTitle.toLowerCase().replace(/\s+/g, '-'));
            }
          }}
          onCustomExport={async (exporter) => {
            if (storeRef.current) {
              const nodes = storeRef.current.getPageNodes(activePageId);
              const edges = storeRef.current.getPageEdges(activePageId);
              const res = await exporter.export(nodes, edges);
              downloadFile(
                res,
                `${boardTitle.toLowerCase().replace(/\s+/g, '-')}.${exporter.extension}`,
                exporter.mimeType
              );
            }
          }}
          onImportCanvasFile={async (file) => {
            if (!storeRef.current) return;
            try {
              const doc = await extractSceneFromFile(file);
              if (doc) {
                storeRef.current.importFromJSONCanvas(activePageId, doc);
              } else {
                const fallbackDoc = await parseCanvasFile(file);
                storeRef.current.importFromJSONCanvas(activePageId, fallbackDoc);
              }
            } catch (err) {
              alert(`Error importing file: ${(err as Error).message}`);
            }
          }}
          onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          theme={theme}
        />
      )}

      {/* 2. Floating Top-Centre Tool Island (Hidden in Presentation Mode) */}
      {!isPresentationMode && (
        <Toolbar
          activeTool={activeTool}
          onSelectTool={setActiveTool}
          canUndo={storeRef.current?.canUndo() ?? false}
          canRedo={storeRef.current?.canRedo() ?? false}
          onUndo={() => storeRef.current?.undo()}
          onRedo={() => storeRef.current?.redo()}
          readOnly={isReadOnly}
          theme={theme}
          onToggleKits={() => setIsSmartKitsOpen((k) => !k)}
          isKitsOpen={isSmartKitsOpen}
          onInsertImage={() => imageInputRef.current?.click()}
          onOpenFromText={() => setFromTextOpen(true)}
        />
      )}

      {/* 3. Live Viewport Rulers (Hidden in Presentation Mode) */}
      {!isPresentationMode && (
        <RulerOverlay
          camera={camera}
          cursorScreenPos={cursorScreenPos}
          theme={theme}
        />
      )}

      {/* 4. Main Canvas Viewport (docked edge-to-edge between chrome, or full-bleed in presentation) */}
      <div
        className={`absolute overflow-hidden ${isPresentationMode ? 'inset-0' : 'right-0'}`}
        style={
          isPresentationMode
            ? undefined
            : { top: STUDIO_CANVAS_TOP, left: STUDIO_CANVAS_LEFT, bottom: STUDIO_FOOTER_H }
        }
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={(e) => {
            activePointersRef.current.delete(e.pointerId);
            if (e.pointerType === 'pen') hasActivePenRef.current = false;
            if (activePointersRef.current.size < 2) prevPinchRef.current = null;
          }}
          onPointerLeave={(e) => {
            activePointersRef.current.delete(e.pointerId);
            if (e.pointerType === 'pen') hasActivePenRef.current = false;
            if (activePointersRef.current.size < 2) prevPinchRef.current = null;
            setCursorScreenPos(null);
            setCursorWorldPos(null);
            setDistanceMeasurement(null);
          }}
          onDoubleClick={handleDoubleClick}
          className="w-full h-full block cursor-crosshair touch-none"
        />

        {/* Inline Text Editor Overlay */}
        {editingNodeId && activeEditingNode && editingScreenPos && (
          <div
            className="absolute z-50 transform -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${editingScreenPos.x + (activeEditingNode.width * camera.zoom) / 2}px`,
              top: `${editingScreenPos.y + (activeEditingNode.height * camera.zoom) / 2}px`,
            }}
          >
            <textarea
              autoFocus
              value={editingText}
              onChange={(e) => setEditingText(e.target.value)}
              onBlur={handleSaveText}
              onKeyDown={(e) => {
                if (e.key === 'Escape') handleSaveText();
              }}
              placeholder="Type text..."
              className="p-2.5 text-center text-sm font-sans rounded-lg border outline-none resize-none min-w-[160px] min-h-[52px] bg-[var(--ui-surface)] text-[var(--ui-text)] border-[var(--ui-accent)] shadow-[0_0_0_3px_var(--ui-ring),var(--ui-shadow-lg)]"
              style={{
                fontSize: `${Math.max(12, 16 * camera.zoom)}px`,
              }}
            />
          </div>
        )}

        {/* Table cell editor: Enter/Tab move on, Esc closes */}
        {cellEditor && cellEditorBox && (
          <input
            autoFocus
            aria-label={`Cell ${cellEditor.row},${cellEditor.col}`}
            value={cellEditor.value}
            maxLength={40}
            onChange={(e) => setCellEditor((c) => (c ? { ...c, value: e.target.value } : c))}
            onBlur={() => commitCellEditor(null)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                commitCellEditor(e.shiftKey ? 'down' : 'next');
              } else if (e.key === 'Tab') {
                e.preventDefault();
                commitCellEditor(e.shiftKey ? 'prev' : 'next');
              } else if (e.key === 'Escape') {
                e.preventDefault();
                commitCellEditor(null);
              }
            }}
            className={`absolute z-50 text-center font-mono font-semibold outline-none border-2 border-emerald-500 rounded-sm ${
              theme === 'dark' ? 'bg-[#161B22] text-[#F3F4F6]' : 'bg-white text-[#111827]'
            }`}
            style={{
              left: cellEditorBox.left,
              top: cellEditorBox.top,
              width: cellEditorBox.width,
              height: cellEditorBox.height,
              fontSize: `${Math.max(11, Math.min(20, (cellEditorBox.height / camera.zoom) * 0.42)) * camera.zoom}px`,
            }}
          />
        )}
      </div>

      {/* 5. Contextual Floating Inspector (Rendered 10px above selection top) */}
      {selectionBounds && (selectedNodesList.length > 0 || selectedEdgesList.length > 0) && !isReadOnly && !isPresentationMode && !playback && (
        <SelectionInspector
          selectedNodes={selectedNodesList}
          selectedEdges={selectedEdgesList}
          bounds={selectionBounds}
          camera={camera}
          theme={theme}
          onChangeColor={handleChangeSelectedColor}
          onChangeStrokeWidth={handleChangeSelectedStrokeWidth}
          onChangeFillStyle={handleChangeSelectedFillStyle}
          onChangeRenderMode={handleChangeSelectedRenderMode}
          onChangeRoutingMode={handleChangeSelectedRoutingMode}
          onChangeEndpoint={handleChangeSelectedEndpoint}
          onDelete={handleDeleteSelected}
          onDuplicate={handleDuplicateSelected}
        />
      )}

      {/* 6. Bottom Telemetry & Multi-Page Bar (Hidden in Presentation Mode) */}
      {!isPresentationMode && (
        <BottomTelemetryBar
          pages={pages}
          activePageId={activePageId}
          onSelectPage={(id) => {
            setActivePageId(id);
            setSelectedIds(new Set());
            storeRef.current?.setupUndoManager(id);
          }}
          onCreatePage={() => {
            if (storeRef.current) {
              const newId = storeRef.current.createPage();
              setActivePageId(newId);
            }
          }}
          onRenamePage={(id, name) => {
            storeRef.current?.renamePage(id, name);
          }}
          onDeletePage={(id) => {
            if (storeRef.current) {
              const nextActive = storeRef.current.deletePage(id);
              if (nextActive) setActivePageId(nextActive);
            }
          }}
          cursorWorldPos={cursorWorldPos}
          selectedBounds={selectionBounds}
          camera={camera}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onResetZoom={handleResetZoom}
          onZoomToFit={handleZoomToFit}
          showGrid={showGrid}
          onToggleGrid={() => setShowGrid((g) => !g)}
          theme={theme}
          onToggleTheme={toggleLocalTheme}
          readOnly={isReadOnly}
        />
      )}

      {/* 7. Slide Presentation Mode Stage Overlay */}
      {isPresentationMode && (
        <PresentationOverlay
          frames={getOrderedFrames()}
          activeSlideIndex={activeSlideIndex}
          onNextSlide={handleNextSlide}
          onPrevSlide={handlePrevSlide}
          onGoToSlide={(idx) => {
            setActiveSlideIndex(idx);
            animateCameraToFrame(getOrderedFrames()[idx]);
          }}
          onExit={() => setIsPresentationMode(false)}
          theme={theme}
        />
      )}

      {/* 8. Functional ⌘K Command Palette Modal */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        theme={theme}
        onSelectTool={setActiveTool}
        onSelectRenderMode={setGlobalRenderMode}
        onToggleGrid={() => setShowGrid((g) => !g)}
        onToggleTheme={toggleLocalTheme}
        onZoomToFit={handleZoomToFit}
        onStartPresentation={handleStartPresentation}
        onAlign={handleAlign}
        onDistribute={handleDistribute}
        onBringToFront={handleBringToFront}
        onSendToBack={handleSendToBack}
        onDuplicate={handleDuplicateSelected}
        onCopy={handleCopy}
        onPaste={handlePaste}
        onDelete={handleDeleteSelected}
        onCreatePage={() => {
          if (storeRef.current) {
            const newId = storeRef.current.createPage();
            setActivePageId(newId);
          }
        }}
        onExportCanvas={() => {
          if (storeRef.current) {
            const doc = storeRef.current.exportToJSONCanvas(activePageId);
            exportCanvasFile(doc, boardTitle.toLowerCase().replace(/\s+/g, '-'));
          }
        }}
        onExportPNG={async () => {
          if (canvasRef.current) {
            const blob = await exportCanvasToPNG(canvasRef.current, false);
            downloadFile(blob, `${boardTitle.toLowerCase().replace(/\s+/g, '-')}.png`, 'image/png');
          }
        }}
        onExportSVG={() => {
          if (storeRef.current) {
            const nodes = storeRef.current.getPageNodes(activePageId);
            const edges = storeRef.current.getPageEdges(activePageId);
            const svg = exportPageToSVG(nodes, edges, theme, false);
            downloadFile(svg, `${boardTitle.toLowerCase().replace(/\s+/g, '-')}.svg`, 'image/svg+xml');
          }
        }}
        onExportPDF={() => {
          if (storeRef.current) {
            const nodes = storeRef.current.getPageNodes(activePageId);
            const edges = storeRef.current.getPageEdges(activePageId);
            exportFramesToPdf(nodes, edges, theme, boardTitle.toLowerCase().replace(/\s+/g, '-'));
          }
        }}
        hasSelection={selectedIds.size > 0}
      />

      {/* 9. Share Modal Dialog */}
      <ShareModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        roomId={currentRoomId}
        onExportCanvas={() => {
          if (storeRef.current) {
            const doc = storeRef.current.exportToJSONCanvas(activePageId);
            exportCanvasFile(doc, boardTitle.toLowerCase().replace(/\s+/g, '-'));
          }
        }}
        onExportPNG={async () => {
          if (canvasRef.current && storeRef.current) {
            const rawBlob = await exportCanvasToPNG(canvasRef.current, false);
            const doc = storeRef.current.exportToJSONCanvas(activePageId);
            const smartBlob = await embedSceneInPng(rawBlob, doc);
            downloadFile(smartBlob, `${boardTitle.toLowerCase().replace(/\s+/g, '-')}.png`, 'image/png');
          }
        }}
        onExportSVG={() => {
          if (storeRef.current) {
            const nodes = storeRef.current.getPageNodes(activePageId);
            const edges = storeRef.current.getPageEdges(activePageId);
            const doc = storeRef.current.exportToJSONCanvas(activePageId);
            const rawSvg = exportPageToSVG(nodes, edges, theme, false);
            const smartSvg = embedSceneInSvg(rawSvg, doc);
            downloadFile(smartSvg, `${boardTitle.toLowerCase().replace(/\s+/g, '-')}.svg`, 'image/svg+xml');
          }
        }}
      />

      {/* 10. Doc Spec Split-Pane */}
      {storeRef.current && (
        <DocSplitPane
          isOpen={isDocsOpen}
          onClose={() => setIsDocsOpen(false)}
          store={storeRef.current}
          activePageId={activePageId}
          selectedNodes={Array.from(selectedIds)}
          nodes={activeNodes}
          theme={theme}
          onNavigateToNode={handleNavigateToNode}
        />
      )}

      {/* 11. Diagram-as-Code Drawer */}
      {storeRef.current && (
        <CodeDrawer
          isOpen={isCodeDrawerOpen}
          onClose={() => setIsCodeDrawerOpen(false)}
          store={storeRef.current}
          activePageId={activePageId}
          nodes={activeNodes}
          edges={activeEdges}
          theme={theme}
        />
      )}

      {/* 12. Domain Smart Kits Drawer */}
      {storeRef.current && (
        <SmartKitsDrawer
          isOpen={isSmartKitsOpen}
          onClose={() => setIsSmartKitsOpen(false)}
          store={storeRef.current}
          activePageId={activePageId}
          camera={camera}
          theme={theme}
          onSelectNode={(nodeId) => setSelectedIds(new Set([nodeId]))}
        />
      )}

      {/* 13. BYOK AI Assistant Modal */}
      {storeRef.current && (
        <AiAssistantModal
          isOpen={isAiAssistantOpen}
          onClose={() => setIsAiAssistantOpen(false)}
          store={storeRef.current}
          activePageId={activePageId}
          nodes={activeNodes}
          edges={activeEdges}
          selectedNodes={Array.from(selectedIds)}
          theme={theme}
        />
      )}

      {/* 14. Connect AI Agent via MCP Modal */}
      <McpModal
        isOpen={isMcpModalOpen}
        onClose={() => setIsMcpModalOpen(false)}
        roomId={currentRoomId}
        theme={theme}
      />

      {/* 15. Multi-Board Workspace Modal */}
      <WorkspaceModal
        isOpen={isWorkspaceOpen}
        onClose={() => setIsWorkspaceOpen(false)}
        activeRoomId={currentRoomId}
        onSelectBoard={handleSwitchRoom}
        theme={theme}
      />

      {/* 16. Non-Destructive Version History Drawer */}
      {storeRef.current && (
        <HistoryDrawer
          isOpen={isHistoryOpen}
          onClose={() => setIsHistoryOpen(false)}
          store={storeRef.current}
          roomId={currentRoomId}
          theme={theme}
          onSwitchRoom={handleSwitchRoom}
        />
      )}

      {/* 17. Tool wheel (F) */}
      <RadialToolMenu
        tools={WHEEL_TOOLS}
        activeId={activeTool}
        onSelect={handleWheelSelect}
        enabled={!isReadOnly && !playback && !isPresentationMode && !fromTextOpen && !cellEditor && !editingNodeId && !commandPaletteOpen}
      />

      {/* 18. Table toolbar under the selected array / matrix */}
      {selectedTable && activeCell && tableBarPos && !isReadOnly && !cellEditor && (
        <TableToolbar
          theme={theme}
          table={getTable(selectedTable)}
          cell={{ row: activeCell.row, col: activeCell.col }}
          left={tableBarPos.left}
          top={tableBarPos.top}
          onChange={(next) => updateTable(selectedTable.id, next)}
          onEditCell={() => openCellEditor(selectedTable.id, activeCell.row, activeCell.col)}
        />
      )}

      {/* 19. Draw from text */}
      <DrawFromTextModal open={fromTextOpen} theme={theme} onClose={() => setFromTextOpen(false)} onInsert={insertFromText} />

      {/* 20. Walkthrough builder and player */}
      {stepsOpen && !isReadOnly && !isPresentationMode && (
        <WalkthroughPanel
          theme={theme}
          steps={walkthroughSteps}
          previewIndex={playback && !playback.isReplay ? playback.index : null}
          sizeBytes={stepBytes(walkthroughSteps)}
          onClose={() => {
            setStepsOpen(false);
            stopPlayback();
          }}
          {...walkthroughHandlers}
        />
      )}
      {playback && (
        <WalkthroughPlayer
          theme={theme}
          steps={playback.steps}
          index={playback.index}
          playing={playback.playing}
          speed={playback.speed}
          isReplay={playback.isReplay}
          exitLabel={isReadOnly ? 'Show full board' : 'Back to editing'}
          onGo={goToStep}
          onTogglePlay={togglePlaying}
          onToggleSpeed={() => setPlayback((pb) => (pb ? { ...pb, speed: pb.speed === 1 ? 2 : 1 } : pb))}
          onExit={stopPlayback}
        />
      )}

      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void insertImageFile(file);
        }}
      />

      {notice && (
        <div
          role={notice.tone === 'error' ? 'alert' : 'status'}
          className={`fixed left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg border shadow-lg text-xs font-medium ${
            notice.tone === 'error'
              ? 'bg-[var(--ui-danger)] text-white border-[var(--ui-danger-border)]'
              : 'bg-[var(--ui-surface)] text-[var(--ui-text)] border-[var(--ui-border)]'
          }`}
          style={{ bottom: STUDIO_FOOTER_H + (playback ? 96 : 14) }}
        >
          {notice.text}
        </div>
      )}
    </div>
  );
};

export default WhiteboardApp;
