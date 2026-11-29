import { CanvasEdge, CanvasNode } from '../types/canvas';
import { getCanvasBgColor, renderEdge, renderNode } from './renderer';
import { getNodeBoundingBox } from './spatialIndex';
import { waitForImages } from './imageCache';

// Matches the dashboard tile's shape; drawn at 2x so it stays sharp on retina screens.
export const THUMBNAIL_WIDTH = 840;
export const THUMBNAIL_HEIGHT = 340;
const PADDING = 28;
// The tile overlays its badges and buttons along the top, so keep the drawing below them.
const PADDING_TOP = 100;
const MAX_SCALE = 1.6;

function contentBounds(nodes: CanvasNode[], edges: CanvasEdge[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const node of nodes) {
    const b = getNodeBoundingBox(node);
    // Room for array index labels above and pointer labels below.
    const extraTop = node._ext?.shape === 'dsa-table' ? 20 : 0;
    const extraBottom = node._ext?.shape === 'dsa-table' && node._ext.table?.pointers.length ? 50 : 0;
    minX = Math.min(minX, b.minX - (node._ext?.table?.name ? 70 : 0));
    minY = Math.min(minY, b.minY - extraTop);
    maxX = Math.max(maxX, b.maxX);
    maxY = Math.max(maxY, b.maxY + extraBottom);
  }
  for (const edge of edges) {
    for (const [x, y] of edge._ext?.points ?? []) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  return minX === Infinity ? null : { minX, minY, maxX, maxY };
}

/**
 * Draws a page into a small image for the dashboard. Always the light "paper"
 * look, like document thumbnails, so it reads the same in either theme.
 */
export async function renderThumbnail(
  nodeMap: Record<string, CanvasNode>,
  edgeMap: Record<string, CanvasEdge>,
): Promise<Blob | null> {
  const nodes = Object.values(nodeMap);
  const edges = Object.values(edgeMap);
  const images = nodes.map((n) => n._ext?.imageSrc).filter((src): src is string => Boolean(src));
  await waitForImages(images);

  const canvas = document.createElement('canvas');
  canvas.width = THUMBNAIL_WIDTH;
  canvas.height = THUMBNAIL_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = getCanvasBgColor('light');
  ctx.fillRect(0, 0, THUMBNAIL_WIDTH, THUMBNAIL_HEIGHT);

  const bounds = contentBounds(nodes, edges);
  if (bounds) {
    const width = Math.max(1, bounds.maxX - bounds.minX);
    const height = Math.max(1, bounds.maxY - bounds.minY);
    const areaHeight = THUMBNAIL_HEIGHT - PADDING_TOP - PADDING;
    const zoom = Math.min((THUMBNAIL_WIDTH - PADDING * 2) / width, areaHeight / height, MAX_SCALE);
    const camera = {
      zoom,
      x: THUMBNAIL_WIDTH / 2 - ((bounds.minX + bounds.maxX) / 2) * zoom,
      y: PADDING_TOP + areaHeight / 2 - ((bounds.minY + bounds.maxY) / 2) * zoom,
    };
    const renderCtx = {
      ctx,
      camera,
      theme: 'light' as const,
      globalRenderMode: 'precision' as const,
      selectedIds: new Set<string>(),
      currentPageId: 'thumbnail',
      dpr: 1,
    };
    ctx.save();
    ctx.translate(camera.x, camera.y);
    ctx.scale(zoom, zoom);
    for (const edge of edges) renderEdge(edge, nodeMap, null, renderCtx);
    for (const node of nodes) renderNode(node, null, renderCtx);
    ctx.restore();
  }

  // WebP where the browser can encode it (much smaller); others fall back to PNG.
  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/webp', 0.82));
}
