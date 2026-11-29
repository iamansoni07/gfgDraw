import { CanvasEdge, CanvasNode } from './canvas';

export interface WalkthroughStep {
  id: string;
  title: string;
  note?: string;
  nodes: Record<string, CanvasNode>;
  edges: Record<string, CanvasEdge>;
}

export interface Walkthrough {
  steps: WalkthroughStep[];
}

export interface BoardPage {
  id: string;
  name: string;
  createdAt: number;
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  notes?: string;
  walkthrough?: Walkthrough;
}

/** What a lecture board stores on the server (`Board.content`). */
export interface BoardContent {
  format: 'gfg-board';
  version: 1;
  pages: BoardPage[];
}

export const MAX_WALKTHROUGH_STEPS = 60;
