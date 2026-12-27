// 《仓推》规则核心：状态推进、撤销、通关判定。纯函数式、无渲染依赖。
// 轨迹录制（tools/record.mjs）与浏览器游戏（src/main.js）共用这一份代码。

export const DIRS = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

export const KEY_TO_DIR = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

export function createState(level) {
  return {
    levelId: level.id,
    cols: level.cols,
    rows: level.rows,
    walls: level.walls.slice(), // ['#  # ', ...] 每行一个字符串
    player: level.player.slice(),
    boxes: level.boxes.map((b) => b.slice()),
    targets: level.targets.map((t) => t.slice()),
    steps: 0,
    pushes: 0,
    undoDepth: 0,
    undoStack: [],
    solved: false,
  };
}

export function isWall(state, x, y) {
  if (x < 0 || y < 0 || x >= state.cols || y >= state.rows) return true;
  return state.walls[y][x] === '#';
}

export function boxIndexAt(state, x, y) {
  for (let i = 0; i < state.boxes.length; i++) {
    if (state.boxes[i][0] === x && state.boxes[i][1] === y) return i;
  }
  return -1;
}

export function isSolved(state) {
  return state.boxes.every((b) => state.targets.some((t) => t[0] === b[0] && t[1] === b[1]));
}

// 返回 {ok, pushed, block}。ok=false 表示撞墙/撞箱，状态不变（日志仍记一次按键）。
export function tryMove(state, dirName) {
  const d = DIRS[dirName];
  if (!d) return { ok: false, reason: 'unknown_dir' };
  const [dx, dy] = d;
  const nx = state.player[0] + dx;
  const ny = state.player[1] + dy;
  if (isWall(state, nx, ny)) return { ok: false, reason: 'wall' };
  const bi = boxIndexAt(state, nx, ny);
  if (bi >= 0) {
    const bx = nx + dx;
    const by = ny + dy;
    if (isWall(state, bx, by) || boxIndexAt(state, bx, by) >= 0) {
      return { ok: false, reason: 'box_blocked' };
    }
    state.undoStack.push({
      player: state.player.slice(),
      boxIndex: bi,
      boxPos: state.boxes[bi].slice(),
      steps: state.steps,
      pushes: state.pushes,
    });
    state.boxes[bi] = [bx, by];
    state.player = [nx, ny];
    state.steps += 1;
    state.pushes += 1;
    state.undoDepth = state.undoStack.length;
    state.solved = isSolved(state);
    return { ok: true, pushed: true, boxIndex: bi };
  }
  state.undoStack.push({
    player: state.player.slice(),
    boxIndex: -1,
    boxPos: null,
    steps: state.steps,
    pushes: state.pushes,
  });
  state.player = [nx, ny];
  state.steps += 1;
  state.undoDepth = state.undoStack.length;
  state.solved = isSolved(state);
  return { ok: true, pushed: false };
}

export function undoMove(state) {
  const rec = state.undoStack.pop();
  if (!rec) return { ok: false, reason: 'empty' };
  if (rec.boxIndex >= 0) state.boxes[rec.boxIndex] = rec.boxPos.slice();
  state.player = rec.player.slice();
  state.steps = rec.steps;
  state.pushes = rec.pushes;
  state.undoDepth = state.undoStack.length;
  state.solved = isSolved(state);
  return { ok: true, undone: rec.boxIndex >= 0 ? 'push' : 'walk' };
}

// 合法方向列表（用于录制器挑一个「非最优但合法」的走法来演示撤销）
export function legalDirs(state) {
  const out = [];
  for (const name of Object.keys(DIRS)) {
    const [dx, dy] = DIRS[name];
    const nx = state.player[0] + dx;
    const ny = state.player[1] + dy;
    if (isWall(state, nx, ny)) continue;
    const bi = boxIndexAt(state, nx, ny);
    if (bi >= 0) {
      const bx = nx + dx;
      const by = ny + dy;
      if (isWall(state, bx, by) || boxIndexAt(state, bx, by) >= 0) continue;
    }
    out.push(name);
  }
  return out;
}

export function snapshot(state) {
  return {
    levelId: state.levelId,
    player: state.player.slice(),
    boxes: state.boxes.map((b) => b.slice()).sort((a, b) => (a[1] - b[1]) || (a[0] - b[0])),
    steps: state.steps,
    pushes: state.pushes,
    undoDepth: state.undoDepth,
    solved: state.solved,
  };
}
