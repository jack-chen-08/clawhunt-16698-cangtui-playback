// 版式常量：渲染器与录制器（鼠标坐标）共用，避免两处写死坐标漂移。

export const W = 1280;
export const H = 720;
export const FPS = 60;
export const TILE = 60;

export const HEADER = { x: 0, y: 0, w: W, h: 64 };
export const BOARD = { x: 40, y: 96, cols: 11, rows: 9, w: 11 * TILE, h: 9 * TILE };
export const HUD = { x: 724, y: 96, w: 516, h: 540 };
export const UNDO_BTN = { x: 760, y: 536, w: 220, h: 58 };
export const FOOTER = { x: 40, y: 652, w: 1200, h: 56 };

export const COLORS = {
  bg: '#f7f2e8',
  panel: '#fffdf7',
  panelEdge: '#e3d6bd',
  ink: '#4a3a2a',
  inkSoft: '#8a7761',
  accent: '#d97706',
  wall: '#b09a80',
  wallEdge: '#8a7455',
  floorA: '#f2ead9',
  floorB: '#ece2cf',
  target: '#d9a441',
  box: '#c98b4b',
  boxEdge: '#8b5a2b',
  boxDone: '#79a85f',
  boxDoneEdge: '#4f7a3c',
  player: '#e07a3f',
  playerEdge: '#a8501f',
  cardBg: '#fbf6ea',
};

export const UNDO_CENTER = { x: UNDO_BTN.x + UNDO_BTN.w / 2, y: UNDO_BTN.y + UNDO_BTN.h / 2 };
