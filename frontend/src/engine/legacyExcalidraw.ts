import { CanvasEdge, CanvasNode, ConnectionSide, EndpointMarker } from '../types/canvas';
import { BoardContent } from '../types/board';
import { generateHexId } from './camera';

/** The parts of an old Excalidraw element that the conversion reads. */
export interface ExcalidrawElement {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isDeleted?: boolean;
  strokeColor?: string;
  backgroundColor?: string;
  strokeWidth?: number;
  text?: string;
  originalText?: string;
  fontSize?: number;
  containerId?: string | null;
  points?: [number, number][];
  pressures?: number[];
  startBinding?: { elementId: string } | null;
  endBinding?: { elementId: string } | null;
  startArrowhead?: string | null;
  endArrowhead?: string | null;
  name?: string | null;
}

export interface LegacyConversion {
  content: BoardContent;
  converted: number;
  skipped: number;
}

const SHAPES = new Set(['rectangle', 'diamond', 'ellipse']);

function nearestSide(node: CanvasNode, x: number, y: number): ConnectionSide {
  const candidates: [ConnectionSide, number, number][] = [
    ['top', node.x + node.width / 2, node.y],
    ['right', node.x + node.width, node.y + node.height / 2],
    ['bottom', node.x + node.width / 2, node.y + node.height],
    ['left', node.x, node.y + node.height / 2],
  ];
  let best: ConnectionSide = 'right';
  let bestDist = Infinity;
  for (const [side, sx, sy] of candidates) {
    const d = Math.hypot(sx - x, sy - y);
    if (d < bestDist) {
      bestDist = d;
      best = side;
    }
  }
  return best;
}

const marker = (head: string | null | undefined): EndpointMarker =>
  !head ? 'none' : head === 'dot' || head === 'circle' || head === 'circle_outline' ? 'circle' : head.startsWith('diamond') ? 'diamond' : 'arrow';

const fill = (color?: string) => (color && color !== 'transparent' ? color : undefined);

// Excalidraw's default ink. Mapped to the editor's ink so it flips to light
// on the dark canvas instead of disappearing.
const ink = (color?: string) =>
  !color || ['#1e1e1e', '#000000', '#000'].includes(color.toLowerCase()) ? '#111827' : color;

/**
 * Converts a scene from the old Excalidraw editor. Images are skipped: their
 * pixel data was never saved, so there is nothing to bring across.
 */
export function convertExcalidrawElements(elements: ExcalidrawElement[]): LegacyConversion {
  const live = (elements || []).filter((el) => el && !el.isDeleted);
  const nodes: Record<string, CanvasNode> = {};
  const edges: CanvasEdge[] = [];
  let skipped = 0;

  for (const el of live) {
    const strokeColor = ink(el.strokeColor);
    if (SHAPES.has(el.type)) {
      const background = fill(el.backgroundColor);
      nodes[el.id] = {
        id: el.id,
        type: 'shape',
        x: el.x,
        y: el.y,
        width: Math.max(10, el.width),
        height: Math.max(10, el.height),
        color: strokeColor,
        text: '',
        _ext: {
          shape: el.type,
          strokeColor,
          strokeWidth: el.strokeWidth || 2,
          renderMode: 'precision',
          ...(background ? { backgroundColor: background, fillStyle: 'solid' as const } : {}),
        },
      };
    } else if (el.type === 'frame') {
      nodes[el.id] = {
        id: el.id,
        type: 'frame',
        x: el.x,
        y: el.y,
        width: el.width,
        height: el.height,
        text: el.name || 'Frame',
        _ext: { shape: 'frame', frameTitle: el.name || 'Frame' },
      };
    } else if (el.type === 'freedraw' && el.points?.length) {
      nodes[el.id] = {
        id: el.id,
        type: 'shape',
        x: el.x,
        y: el.y,
        width: Math.max(10, el.width),
        height: Math.max(10, el.height),
        color: strokeColor,
        _ext: {
          strokeColor,
          strokeWidth: el.strokeWidth || 2,
          freehandPoints: el.points.map(([px, py], i) => [el.x + px, el.y + py, el.pressures?.[i] ?? 0.5]),
        },
      };
    }
  }

  for (const el of live) {
    const strokeColor = ink(el.strokeColor);
    if (el.type === 'text') {
      const text = el.originalText ?? el.text ?? '';
      const container = el.containerId ? nodes[el.containerId] : undefined;
      if (container) {
        container.text = text;
        if (el.fontSize) container._ext = { ...container._ext, fontSize: el.fontSize };
      } else {
        nodes[el.id] = {
          id: el.id,
          type: 'text',
          x: el.x,
          y: el.y,
          width: Math.max(20, el.width),
          height: Math.max(16, el.height),
          color: strokeColor,
          text,
          _ext: { shape: 'label', strokeColor, fontSize: el.fontSize || 20 },
        };
      }
    } else if ((el.type === 'arrow' || el.type === 'line') && el.points && el.points.length >= 2) {
      const absolute = el.points.map(([px, py]) => [el.x + px, el.y + py]);
      const start = absolute[0];
      const end = absolute[absolute.length - 1];
      const from = el.startBinding ? nodes[el.startBinding.elementId] : undefined;
      const to = el.endBinding ? nodes[el.endBinding.elementId] : undefined;
      const isArrow = el.type === 'arrow';
      edges.push({
        id: el.id,
        fromNode: from ? from.id : 'origin',
        toNode: to ? to.id : 'target',
        ...(from ? { fromSide: nearestSide(from, start[0], start[1]) } : {}),
        ...(to ? { toSide: nearestSide(to, end[0], end[1]) } : {}),
        fromEnd: isArrow ? marker(el.startArrowhead) : 'none',
        toEnd: isArrow ? marker(el.endArrowhead ?? 'arrow') : 'none',
        color: strokeColor,
        routing: 'straight',
        _ext: { strokeWidth: el.strokeWidth || 2, points: absolute, routing: 'straight' },
      });
    } else if (!SHAPES.has(el.type) && el.type !== 'freedraw' && el.type !== 'frame') {
      skipped += 1;
    }
  }

  const nodeList = Object.values(nodes);
  return {
    content: {
      format: 'gfg-board',
      version: 1,
      pages: [{ id: generateHexId(), name: 'Page 1', createdAt: Date.now(), nodes: nodeList, edges }],
    },
    converted: nodeList.length + edges.length,
    skipped,
  };
}
