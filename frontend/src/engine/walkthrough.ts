import { CanvasEdge, CanvasNode } from '../types/canvas';
import { WalkthroughStep } from '../types/board';
import { generateHexId } from './camera';

export interface Scene {
  nodes: Record<string, CanvasNode>;
  edges: Record<string, CanvasEdge>;
}

export interface DisplayScene extends Scene {
  /** Opacity per node/edge id while a step fades in or out; missing means 1. */
  alpha: Record<string, number>;
}

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

export function captureStep(scene: Scene, title: string): WalkthroughStep {
  return { id: generateHexId(), title, note: '', nodes: clone(scene.nodes), edges: clone(scene.edges) };
}

export function stepBytes(steps: WalkthroughStep[]): number {
  return new Blob([JSON.stringify(steps)]).size;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function moveNode(from: CanvasNode, to: CanvasNode, t: number): CanvasNode {
  const x = lerp(from.x, to.x, t);
  const y = lerp(from.y, to.y, t);
  const node: CanvasNode = { ...to, x, y, width: lerp(from.width, to.width, t), height: lerp(from.height, to.height, t) };
  const points = to._ext?.freehandPoints;
  if (points && (x !== to.x || y !== to.y)) {
    const dx = x - to.x;
    const dy = y - to.y;
    node._ext = { ...to._ext, freehandPoints: points.map(([px, py, p]) => [px + dx, py + dy, p ?? 0.5]) };
  }
  const fromTable = from._ext?.table;
  const toTable = to._ext?.table;
  if (fromTable && toTable && toTable.pointers.length) {
    // Pointers glide from cell to cell instead of jumping.
    const before = new Map(fromTable.pointers.map((p) => [p.id, p]));
    node._ext = {
      ...node._ext,
      table: {
        ...toTable,
        pointers: toTable.pointers.map((p) => {
          const prev = before.get(p.id);
          return prev ? { ...p, row: lerp(prev.row, p.row, t), col: lerp(prev.col, p.col, t) } : p;
        }),
      },
    };
  }
  return node;
}

/** The scene part-way (t from 0 to 1) between two steps. */
export function interpolateScene(from: Scene, to: Scene, rawT: number): DisplayScene {
  const t = easeInOut(Math.max(0, Math.min(1, rawT)));
  const nodes: Record<string, CanvasNode> = {};
  const edges: Record<string, CanvasEdge> = {};
  const alpha: Record<string, number> = {};

  for (const [id, node] of Object.entries(from.nodes)) {
    if (!to.nodes[id]) {
      nodes[id] = node;
      alpha[id] = 1 - t;
    }
  }
  for (const [id, node] of Object.entries(to.nodes)) {
    const prev = from.nodes[id];
    nodes[id] = prev ? moveNode(prev, node, t) : node;
    if (!prev) alpha[id] = t;
  }
  for (const [id, edge] of Object.entries(from.edges)) {
    if (!to.edges[id]) {
      edges[id] = edge;
      alpha[id] = 1 - t;
    }
  }
  for (const [id, edge] of Object.entries(to.edges)) {
    edges[id] = edge;
    if (!from.edges[id]) alpha[id] = t;
  }
  return { nodes, edges, alpha };
}

const MAX_REPLAY_STEPS = 60;

/**
 * Steps that rebuild the board in the order it was drawn, for boards without
 * a hand-made walkthrough (this replaces the old stroke playback).
 */
export function drawingOrderSteps(scene: Scene): WalkthroughStep[] {
  const nodeList = Object.values(scene.nodes);
  const freeEdges = Object.values(scene.edges).filter((e) => !scene.nodes[e.fromNode] && !scene.nodes[e.toNode]);
  type Item = { kind: 'node'; node: CanvasNode; order: number } | { kind: 'edge'; edge: CanvasEdge; order: number };
  const items: Item[] = [
    ...nodeList.map((node, i) => ({ kind: 'node' as const, node, order: node._ext?.createdAt ?? i })),
    ...freeEdges.map((edge, i) => ({ kind: 'edge' as const, edge, order: edge._ext?.createdAt ?? nodeList.length + i })),
  ];
  // Frames hold other shapes, so they appear first.
  items.sort((a, b) => {
    const frameA = a.kind === 'node' && a.node.type === 'frame' ? 0 : 1;
    const frameB = b.kind === 'node' && b.node.type === 'frame' ? 0 : 1;
    return frameA - frameB || a.order - b.order;
  });
  if (items.length === 0) return [];

  const perStep = Math.ceil(items.length / MAX_REPLAY_STEPS);
  const steps: WalkthroughStep[] = [];
  const shown: Scene = { nodes: {}, edges: {} };
  for (let start = 0; start < items.length; start += perStep) {
    for (const item of items.slice(start, start + perStep)) {
      if (item.kind === 'node') shown.nodes[item.node.id] = item.node;
      else shown.edges[item.edge.id] = item.edge;
    }
    for (const edge of Object.values(scene.edges)) {
      if (shown.nodes[edge.fromNode] && shown.nodes[edge.toNode]) shown.edges[edge.id] = edge;
      else if (shown.nodes[edge.fromNode] && !scene.nodes[edge.toNode]) shown.edges[edge.id] = edge;
      else if (shown.nodes[edge.toNode] && !scene.nodes[edge.fromNode]) shown.edges[edge.id] = edge;
    }
    steps.push({
      id: `replay-${steps.length}`,
      title: `Step ${steps.length + 1}`,
      nodes: { ...shown.nodes },
      edges: { ...shown.edges },
    });
  }
  return steps;
}

export function sceneBounds(scenes: Scene[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const scene of scenes) {
    for (const n of Object.values(scene.nodes)) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y - 20);
      maxX = Math.max(maxX, n.x + n.width);
      maxY = Math.max(maxY, n.y + n.height + 40);
    }
  }
  return minX === Infinity ? null : { minX, minY, maxX, maxY };
}
