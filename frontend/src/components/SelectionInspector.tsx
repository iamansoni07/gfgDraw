import React from 'react';
import {
  Trash2,
  Copy,
  CornerDownRight,
  Spline,
  Minus,
  Circle,
  Diamond,
  ArrowRight,
} from 'lucide-react';
import {
  CanvasNode,
  CanvasEdge,
  Camera,
  BoundingBox,
  RenderMode,
  FillStyle,
  RoutingMode,
  EndpointMarker,
} from '../types/canvas';
import { worldToScreen } from '../engine/camera';
import { STUDIO_CANVAS_LEFT, STUDIO_CANVAS_TOP, STUDIO_TOOLBAR_GAP, STUDIO_TOOLBAR_H } from '../ui/layout';

interface SelectionInspectorProps {
  selectedNodes: CanvasNode[];
  selectedEdges: CanvasEdge[];
  bounds: BoundingBox;
  camera: Camera;
  theme: 'light' | 'dark';
  onChangeColor: (color: string) => void;
  onChangeStrokeWidth: (width: number) => void;
  onChangeFillStyle: (fillStyle: FillStyle) => void;
  onChangeRenderMode: (mode: RenderMode) => void;
  onChangeRoutingMode?: (mode: RoutingMode) => void;
  onChangeEndpoint?: (end: 'from' | 'to', marker: EndpointMarker) => void;
  onDelete: () => void;
  onDuplicate: () => void;
}

const SWATCHES = [
  '#111827', // Slate / Primary Ink
  '#059669', // Emerald Accent
  '#2563EB', // Blueprint / Sapphire
  '#7C3AED', // Amethyst
  '#DC2626', // Crimson
  '#D97706', // Amber
];

export const SelectionInspector: React.FC<SelectionInspectorProps> = ({
  selectedNodes,
  selectedEdges,
  bounds,
  camera,
  theme,
  onChangeColor,
  onChangeStrokeWidth,
  onChangeFillStyle,
  onChangeRenderMode,
  onChangeRoutingMode,
  onChangeEndpoint,
  onDelete,
  onDuplicate,
}) => {
  const primaryNode = selectedNodes[0];
  const primaryEdge = selectedEdges[0];

  const currentColor =
    primaryNode?.color || primaryNode?._ext?.strokeColor || primaryEdge?.color || '#059669';
  const currentWidth =
    primaryNode?._ext?.strokeWidth || primaryEdge?._ext?.strokeWidth || 2;
  const currentRenderMode: RenderMode =
    primaryNode?._ext?.renderMode || primaryEdge?._ext?.renderMode || 'precision';
  const currentFill = primaryNode?._ext?.fillStyle || 'none';
  const currentRouting: RoutingMode =
    primaryEdge?.routing || primaryEdge?._ext?.routing || 'elbow';
  const currentToEnd: EndpointMarker = primaryEdge?.toEnd || 'arrow';

  // Calculate screen position: 10px above top bounding box center (accounting for left rail + header + rulers)
  const canvasOffsetX = STUDIO_CANVAS_LEFT;
  const canvasOffsetY = STUDIO_CANVAS_TOP;
  const topLeftScreen = worldToScreen(bounds.minX, bounds.minY, camera);
  const bottomRightScreen = worldToScreen(bounds.maxX, bounds.maxY, camera);

  const screenCenterX = (topLeftScreen.x + bottomRightScreen.x) / 2 + canvasOffsetX;
  const screenTopY = topLeftScreen.y + canvasOffsetY;

  // Clamp within viewport so inspector doesn't clip offscreen
  const posX = Math.max(220, Math.min(window.innerWidth - 200, screenCenterX));
  const posY = Math.max(STUDIO_CANVAS_TOP + STUDIO_TOOLBAR_GAP + STUDIO_TOOLBAR_H + 8, screenTopY - 12);

  return (
    <div
      className="ui-floating fixed z-50 transform -translate-x-1/2 -translate-y-full flex items-center gap-1.5 h-11 px-2 !rounded-xl select-none animate-[ui-pop_160ms_cubic-bezier(0.16,1,0.3,1)]"
      style={{
        left: `${posX}px`,
        top: `${posY}px`,
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Color Swatches */}
      <div className="flex items-center gap-1.5 px-1 pr-2.5 border-r border-[var(--ui-border)]">
        {SWATCHES.map((color) => {
          const isSelected = currentColor.toLowerCase() === color.toLowerCase();
          return (
            <button
              key={color}
              type="button"
              onClick={() => onChangeColor(color)}
              style={{ backgroundColor: color }}
              title={`Color ${color}`}
              className={`w-[18px] h-[18px] rounded-full border transition-all ${
                isSelected
                  ? 'ring-2 ring-[var(--ui-accent)] ring-offset-2 ring-offset-[var(--ui-surface)] border-transparent'
                  : 'border-black/10 dark:border-white/15 hover:scale-110'
              }`}
            />
          );
        })}
      </div>

      {/* Stroke Width Selector (1px, 2px, 4px) */}
      <div className="flex items-center gap-0.5 pr-2 border-r border-[var(--ui-border)]">
        {[
          { label: 'Hairline', width: 1, height: 'h-[1px]' },
          { label: 'Medium', width: 2, height: 'h-[2px]' },
          { label: 'Bold', width: 4, height: 'h-[3px]' },
        ].map((item) => {
          const isActive = Math.abs(currentWidth - item.width) < 0.6;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onChangeStrokeWidth(item.width)}
              title={`${item.label} (${item.width}px)`}
              className={`ui-icon-btn ui-icon-btn-sm ${isActive ? 'is-active' : ''}`}
            >
              <span className={`w-3 bg-current ${item.height}`} />
            </button>
          );
        })}
      </div>

      {/* Style Mode: Precision | Blueprint | Ink */}
      <div className="ui-segmented">
        {(['precision', 'blueprint', 'ink'] as RenderMode[]).map((mode) => {
          const isActive = currentRenderMode === mode;
          return (
            <button
              key={mode}
              type="button"
              onClick={() => onChangeRenderMode(mode)}
              title={`Render Style: ${mode.toUpperCase()}`}
              className={`ui-segment !h-6 capitalize ${isActive ? 'is-active is-accent' : ''}`}
            >
              {mode}
            </button>
          );
        })}
      </div>

      {/* Edge Connector Controls (Routing Mode & Endpoints) */}
      {selectedEdges.length > 0 && onChangeRoutingMode && (
        <div className="flex items-center gap-1 pl-2 border-l border-[var(--ui-border)]">
          {/* Routing Mode */}
          <div className="ui-segmented">
            {[
              { id: 'elbow', label: 'Elbow', icon: <CornerDownRight className="w-3 h-3" /> },
              { id: 'curved', label: 'Curved', icon: <Spline className="w-3 h-3" /> },
              { id: 'straight', label: 'Straight', icon: <Minus className="w-3 h-3" /> },
            ].map((r) => {
              const isActive = currentRouting === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onChangeRoutingMode(r.id as RoutingMode)}
                  title={`Routing: ${r.label}`}
                  className={`ui-segment !h-6 !min-w-6 !px-1 ${isActive ? 'is-active is-accent' : ''}`}
                >
                  {r.icon}
                </button>
              );
            })}
          </div>

          {/* Endpoints Marker */}
          {onChangeEndpoint && (
            <div className="flex items-center gap-0.5 pl-1">
              {[
                { id: 'arrow', label: 'Arrow', icon: <ArrowRight className="w-3 h-3" /> },
                { id: 'diamond', label: 'Diamond', icon: <Diamond className="w-3 h-3" /> },
                { id: 'circle', label: 'Circle', icon: <Circle className="w-3 h-3" /> },
                { id: 'none', label: 'None', icon: <Minus className="w-3 h-3" /> },
              ].map((m) => {
                const isActive = currentToEnd === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeEndpoint('to', m.id as EndpointMarker)}
                    title={`End: ${m.label}`}
                    className={`ui-icon-btn ui-icon-btn-sm ${isActive ? 'is-active' : ''}`}
                  >
                    {m.icon}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Fill Style Toggle (Shapes only) */}
      {selectedNodes.some((n) => n._ext?.shape && n._ext.shape !== 'frame') && (
        <div className="flex items-center pl-2 border-l border-[var(--ui-border)]"><div className="ui-segmented">
          {(['none', 'solid', 'hachure'] as FillStyle[]).map((f) => {
            const isActive = currentFill === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => onChangeFillStyle(f)}
                title={`Fill: ${f}`}
                className={`ui-segment !h-6 ${isActive ? 'is-active is-accent' : ''}`}
              >
                {f === 'none' ? 'Empty' : f === 'solid' ? 'Fill' : 'Hatch'}
              </button>
            );
          })}
          </div>
        </div>
      )}

      <span className="ui-divider-v mx-0.5" />

      {/* Duplicate */}
      <button
        type="button"
        onClick={onDuplicate}
        title="Duplicate (Ctrl+D)"
        className="ui-icon-btn ui-icon-btn-sm"
      >
        <Copy className="w-3.5 h-3.5" />
      </button>

      {/* Delete */}
      <button
        type="button"
        onClick={onDelete}
        title="Delete Selection (Delete / Backspace)"
        className="ui-icon-btn ui-icon-btn-sm !text-[var(--ui-danger)] hover:!bg-[var(--ui-danger-soft)]"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

