import React, { useRef, useEffect } from 'react';
import { Camera } from '../types/canvas';
import { screenToWorld } from '../engine/camera';
import { STUDIO_HEADER_H, STUDIO_RAIL_W, STUDIO_RULER, STUDIO_FOOTER_H } from '../ui/layout';

interface RulerOverlayProps {
  camera: Camera;
  cursorScreenPos: { x: number; y: number } | null;
  theme: 'light' | 'dark';
}

export const RulerOverlay: React.FC<RulerOverlayProps> = ({
  camera,
  cursorScreenPos,
  theme,
}) => {
  const topCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const leftCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Draw Top & Left Rulers
  useEffect(() => {
    const topCanvas = topCanvasRef.current;
    const leftCanvas = leftCanvasRef.current;
    if (!topCanvas || !leftCanvas) return;

    const topCtx = topCanvas.getContext('2d');
    const leftCtx = leftCanvas.getContext('2d');
    if (!topCtx || !leftCtx) return;

    const dpr = window.devicePixelRatio || 1;
    const topRect = topCanvas.getBoundingClientRect();
    const leftRect = leftCanvas.getBoundingClientRect();

    if (topCanvas.width !== topRect.width * dpr || topCanvas.height !== topRect.height * dpr) {
      topCanvas.width = topRect.width * dpr;
      topCanvas.height = topRect.height * dpr;
    }

    if (leftCanvas.width !== leftRect.width * dpr || leftCanvas.height !== leftRect.height * dpr) {
      leftCanvas.width = leftRect.width * dpr;
      leftCanvas.height = leftRect.height * dpr;
    }

    const chromeBg = theme === 'dark' ? '#14161B' : '#FFFFFF';
    const borderColor = theme === 'dark' ? '#23262D' : '#E6E8EC';
    const textColor = theme === 'dark' ? '#6E7584' : '#8A919E';
    const tickColor = theme === 'dark' ? '#2C3039' : '#D5D9E0';
    const emerald = theme === 'dark' ? '#19A25E' : '#0F8A4E';

    // Calculate dynamic step interval based on camera zoom
    const rawStep = 100 / camera.zoom;
    let step = 100;
    if (rawStep < 40) step = 20;
    else if (rawStep < 80) step = 50;
    else if (rawStep > 300) step = 500;
    else if (rawStep > 150) step = 200;

    // --- DRAW TOP RULER ---
    topCtx.save();
    topCtx.scale(dpr, dpr);
    topCtx.fillStyle = chromeBg;
    topCtx.fillRect(0, 0, topRect.width, topRect.height);

    topCtx.strokeStyle = borderColor;
    topCtx.lineWidth = 1;
    topCtx.beginPath();
    topCtx.moveTo(0, topRect.height - 0.5);
    topCtx.lineTo(topRect.width, topRect.height - 0.5);
    topCtx.stroke();

    topCtx.font = "500 9px 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    topCtx.fillStyle = textColor;
    topCtx.strokeStyle = tickColor;

    // World X bounds visible in this ruler segment
    const startWorldX = Math.floor(screenToWorld(0, 0, camera).x / step) * step;
    const endWorldX = Math.ceil(screenToWorld(topRect.width, 0, camera).x / step) * step;

    for (let wx = startWorldX; wx <= endWorldX; wx += step) {
      const sx = wx * camera.zoom + camera.x;
      if (sx < 0 || sx > topRect.width) continue;

      // Major tick
      topCtx.beginPath();
      topCtx.moveTo(sx, topRect.height - 8);
      topCtx.lineTo(sx, topRect.height);
      topCtx.stroke();

      topCtx.fillText(String(wx), sx + 2, 10);

      // Minor tick halfway
      const midSx = (wx + step / 2) * camera.zoom + camera.x;
      if (midSx >= 0 && midSx <= topRect.width) {
        topCtx.beginPath();
        topCtx.moveTo(midSx, topRect.height - 4);
        topCtx.lineTo(midSx, topRect.height);
        topCtx.stroke();
      }
    }

    // Cursor indicator on top ruler
    if (cursorScreenPos && cursorScreenPos.x >= 0 && cursorScreenPos.x <= topRect.width) {
      topCtx.strokeStyle = emerald;
      topCtx.lineWidth = 1.5;
      topCtx.beginPath();
      topCtx.moveTo(cursorScreenPos.x, 0);
      topCtx.lineTo(cursorScreenPos.x, topRect.height);
      topCtx.stroke();
    }

    topCtx.restore();

    // --- DRAW LEFT RULER ---
    leftCtx.save();
    leftCtx.scale(dpr, dpr);
    leftCtx.fillStyle = chromeBg;
    leftCtx.fillRect(0, 0, leftRect.width, leftRect.height);

    leftCtx.strokeStyle = borderColor;
    leftCtx.lineWidth = 1;
    leftCtx.beginPath();
    leftCtx.moveTo(leftRect.width - 0.5, 0);
    leftCtx.lineTo(leftRect.width - 0.5, leftRect.height);
    leftCtx.stroke();

    leftCtx.font = "500 9px 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    leftCtx.fillStyle = textColor;
    leftCtx.strokeStyle = tickColor;

    const startWorldY = Math.floor(screenToWorld(0, 0, camera).y / step) * step;
    const endWorldY = Math.ceil(screenToWorld(0, leftRect.height, camera).y / step) * step;

    for (let wy = startWorldY; wy <= endWorldY; wy += step) {
      const sy = wy * camera.zoom + camera.y;
      if (sy < 0 || sy > leftRect.height) continue;

      // Major tick
      leftCtx.beginPath();
      leftCtx.moveTo(leftRect.width - 8, sy);
      leftCtx.lineTo(leftRect.width, sy);
      leftCtx.stroke();

      leftCtx.save();
      leftCtx.translate(9, sy - 2);
      leftCtx.rotate(-Math.PI / 2);
      leftCtx.fillText(String(wy), 0, 0);
      leftCtx.restore();

      // Minor tick halfway
      const midSy = (wy + step / 2) * camera.zoom + camera.y;
      if (midSy >= 0 && midSy <= leftRect.height) {
        leftCtx.beginPath();
        leftCtx.moveTo(leftRect.width - 4, midSy);
        leftCtx.lineTo(leftRect.width, midSy);
        leftCtx.stroke();
      }
    }

    // Cursor indicator on left ruler
    if (cursorScreenPos && cursorScreenPos.y >= 0 && cursorScreenPos.y <= leftRect.height) {
      leftCtx.strokeStyle = emerald;
      leftCtx.lineWidth = 1.5;
      leftCtx.beginPath();
      leftCtx.moveTo(0, cursorScreenPos.y);
      leftCtx.lineTo(leftRect.width, cursorScreenPos.y);
      leftCtx.stroke();
    }

    leftCtx.restore();
  }, [camera, cursorScreenPos, theme]);

  return (
    <>
      {/* Top ruler */}
      <div
        className="absolute right-0 z-30 pointer-events-none select-none"
        style={{ top: STUDIO_HEADER_H, left: STUDIO_RAIL_W + STUDIO_RULER, height: STUDIO_RULER }}
      >
        <canvas ref={topCanvasRef} className="w-full h-full block" />
      </div>

      {/* Left ruler */}
      <div
        className="absolute z-30 pointer-events-none select-none"
        style={{ top: STUDIO_HEADER_H + STUDIO_RULER, left: STUDIO_RAIL_W, bottom: STUDIO_FOOTER_H, width: STUDIO_RULER }}
      >
        <canvas ref={leftCanvasRef} className="w-full h-full block" />
      </div>

      {/* Origin block */}
      <div
        className="ui-chrome absolute z-30 border-r border-b pointer-events-none flex items-center justify-center select-none"
        style={{ top: STUDIO_HEADER_H, left: STUDIO_RAIL_W, width: STUDIO_RULER, height: STUDIO_RULER }}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[var(--ui-border-strong)]" />
      </div>
    </>
  );
};
