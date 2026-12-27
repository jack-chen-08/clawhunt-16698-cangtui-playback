// 交互版主循环（可直接玩）：键盘 ↑↓←→ 移动，鼠标点「撤销」按钮或按 Z 撤销，N 换一关。
// 与录制回放共用 rules/generator/render，所以「手玩看到的画面」和「视频里的画面」同一套管法。

import { createState, tryMove, undoMove } from './rules.js';
import { makeLevel } from './generator.js';
import { drawFrame } from './render.js';
import { UNDO_BTN } from './layout.js';
import { ANIM_FRAMES } from './playback.js';

const KEYMAP = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
};

export function startApp(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false });
  let seedIdx = 0;
  let levelIdx = 0;
  let level = makeLevel('LIVE', levelIdx, { nBoxes: 2, nWalls: 12, minLen: 12, maxLen: 40, maxNodes: 200000, maxAttempts: 400 });
  level.id = 'LIVE-L0';
  let state = createState(level);
  let score = 0;
  let solvedLevels = 0;
  let anim = null; // {kind, dx, dy, boxIdx, boxFrom, startFrame}
  let cursor = null;
  let frame = 0;
  let lastAction = null;
  let t0 = performance.now();

  function snap() {
    return {
      levelId: state.levelId, player: state.player.slice(),
      boxes: state.boxes.map((b) => b.slice()),
      steps: state.steps, pushes: state.pushes, undoDepth: state.undoDepth, solved: state.solved,
    };
  }

  function nextLevel() {
    levelIdx += 1;
    level = makeLevel('LIVE', levelIdx, { nBoxes: 2, nWalls: 12, minLen: 12, maxLen: 40, maxNodes: 200000, maxAttempts: 400 });
    level.id = 'LIVE-L' + levelIdx;
    state = createState(level);
    anim = null;
    lastAction = null;
  }

  function act(dir, key) {
    const before = snap();
    const r = tryMove(state, dir);
    const kind = r.ok ? 'optimal' : 'blocked';
    anim = r.ok ? {
      kind: 'move',
      dx: { up: 0, down: 0, left: -1, right: 1 }[dir],
      dy: { up: -1, down: 1, left: 0, right: 0 }[dir],
      boxIdx: r.pushed ? state.boxes.findIndex((b) => b[0] === before.player[0] + (dir === 'left' ? -1 : dir === 'right' ? 1 : 0) && b[1] === before.player[1] + (dir === 'up' ? -1 : dir === 'down' ? 1 : 0)) : -1,
      boxFrom: null,
      startFrame: frame,
    } : null;
    if (anim && anim.boxIdx >= 0) anim.boxFrom = before.boxes[anim.boxIdx].slice();
    lastAction = { levelId: state.levelId, key, dir, result: r.ok ? 'ok' : 'blocked', pushed: r.pushed, kind };
    if (state.solved && state.steps > 0) {
      const gain = Math.max(200, 1000 - 10 * Math.max(0, state.steps - level.optimalLen));
      if (!state.__scored) { state.__scored = true; score += gain; solvedLevels += 1; }
    }
  }

  function doUndo() {
    const r = undoMove(state);
    anim = null;
    lastAction = { levelId: state.levelId, type: 'mouse', target: 'undo', result: r.ok ? 'ok' : 'empty' };
  }

  addEventListener('keydown', (e) => {
    if (e.key === 'z' || e.key === 'Z') { doUndo(); return; }
    if (e.key === 'n' || e.key === 'N') { nextLevel(); return; }
    const d = KEYMAP[e.key];
    if (d) { e.preventDefault(); act(d, e.key); }
  });

  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    cursor = { x, y, frame };
    if (x >= UNDO_BTN.x && x <= UNDO_BTN.x + UNDO_BTN.w && y >= UNDO_BTN.y && y <= UNDO_BTN.y + UNDO_BTN.h) {
      doUndo();
    }
  });

  function loop() {
    const elapsed = performance.now() - t0;
    frame = Math.floor((elapsed * 60) / 1000);
    if (anim && frame - anim.startFrame >= ANIM_FRAMES) anim = null;
    const fr = {
      f: frame,
      t_ms: Math.round((frame * 1000) / 60),
      seg: 'LIVE',
      phase: state.solved ? 'clear' : 'play',
      levelIdx,
      levelDef: level,
      state: snap(),
      anim: anim ? { ...anim, frame } : null,
      lastAction,
      cursor: cursor && frame - cursor.frame < 24 ? { x: cursor.x, y: cursor.y, age: frame - cursor.frame } : null,
      remaining: level.optimalLen - state.steps > 0 ? Math.max(0, level.optimalLen - state.steps) : 0,
      score,
      solvedLevels,
      totalFrames: 0,
      seedLabel: 'LIVE',
      levelScoreGain: state.solved ? 1000 : 0,
    };
    drawFrame(ctx, fr);
    requestAnimationFrame(loop);
  }
  loop();
}
