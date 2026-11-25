/**
 * Studio chrome geometry — single source of truth for the fixed header,
 * rulers and footer so every overlay stays aligned.
 *
 * Tools live in a floating island at the top-centre of the canvas (same
 * pattern as the lecture board), so there is no docked left rail.
 */
export const STUDIO_HEADER_H = 52;
export const STUDIO_RAIL_W = 0;
export const STUDIO_RULER = 20;
export const STUDIO_FOOTER_H = 36;

/** Top-left of the drawable canvas viewport (after header + rulers). */
export const STUDIO_CANVAS_TOP = STUDIO_HEADER_H + STUDIO_RULER;
export const STUDIO_CANVAS_LEFT = STUDIO_RAIL_W + STUDIO_RULER;

/** Floating tool island: offset from canvas top and its height. */
export const STUDIO_TOOLBAR_GAP = 12;
export const STUDIO_TOOLBAR_H = 48;
