// 关卡生成器：种子 → 关卡（保证可解，且最短解长度落在困难档区间）。
// 全部随机性来自 mulberry32(seed + index)，同一 (seed, index) 必得同一张图。

import { mulberry32, hash32 } from './prng.js';
import { shortest } from './solver.js';

function randInt(rng, n) {
  return Math.floor(rng() * n);
}

function buildLevel(seed, index, opts) {
  const { cols, rows, nBoxes, nWalls, minLen, maxLen, maxNodes } = opts;
  const rng = mulberry32(hash32(seed + ':' + index));

  // 1. 外框墙 + 内障碍
  const grid = [];
  for (let y = 0; y < rows; y++) {
    let row = '';
    for (let x = 0; x < cols; x++) {
      const border = x === 0 || y === 0 || x === cols - 1 || y === rows - 1;
      row += border ? '#' : ' ';
    }
    grid.push(row.split(''));
  }
  const inner = [];
  for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) inner.push([x, y]);
  // 洗牌（同源 rng）
  for (let i = inner.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [inner[i], inner[j]] = [inner[j], inner[i]];
  }
  for (let i = 0; i < nWalls; i++) grid[inner[i][1]][inner[i][0]] = '#';
  const free = inner.slice(nWalls);

  // 2. 目标点 / 箱子 / 玩家
  const targets = [];
  const boxes = [];
  const used = new Set();
  for (let i = 0; i < nBoxes; i++) {
    const c = free[randInt(rng, free.length)];
    const k = c[0] + ',' + c[1];
    if (used.has(k)) { i--; continue; }
    used.add(k); targets.push([c[0], c[1]]); boxes.push([c[0], c[1]]);
  }
  // 把箱子挪到非目标格（推回去才算解）；至少隔一格，避免开局即通关
  for (let i = 0; i < nBoxes; i++) {
    for (let t = 0; t < 200; t++) {
      const c = free[randInt(rng, free.length)];
      const k = c[0] + ',' + c[1];
      if (used.has(k)) continue;
      const isTarget = targets.some((tt) => tt[0] === c[0] && tt[1] === c[1]);
      if (isTarget) continue;
      boxes[i] = [c[0], c[1]];
      used.add(k);
      break;
    }
  }
  // 玩家位置：空余格（非墙、非箱）
  let player = null;
  for (let t = 0; t < 400; t++) {
    const c = free[randInt(rng, free.length)];
    if (boxes.some((b) => b[0] === c[0] && b[1] === c[1])) continue;
    player = [c[0], c[1]];
    break;
  }
  if (!player) return null;

  const walls = grid.map((r) => r.join(''));
  return {
    id: null,
    cols, rows, walls, boxes, targets, player,
    // 供求解器直接用
    _solverView: {
      cols, rows, walls, boxes, targets, player,
    },
  };
}

// 生成一个关卡：反复抽样直到最短解长度落在 [minLen, maxLen]
export function makeLevel(seed, index, opts = {}) {
  const conf = {
    cols: 11, rows: 9,
    nBoxes: 2,
    nWalls: 12,
    minLen: 20,
    maxLen: 40,
    maxNodes: 250000,
    maxAttempts: 400,
    ...opts,
  };
  for (let attempt = 0; attempt < conf.maxAttempts; attempt++) {
    // 每一轮尝试都用 (seed, index, attempt) 做种子，保证整条抽样链可复算
    const raw = buildLevel(seed, index + '#' + attempt, conf);
    if (!raw) continue;
    const res = shortest(raw._solverView, { maxNodes: conf.maxNodes });
    if (res.dist === null) continue;
    if (res.dist < conf.minLen || res.dist > conf.maxLen) continue;
    return {
      id: index,
      cols: raw.cols, rows: raw.rows, walls: raw.walls,
      boxes: raw.boxes, targets: raw.targets, player: raw.player,
      optimalLen: res.dist,
      optimalDirs: res.dirs,
      solveNodes: res.nodes,
      genAttempt: attempt,
      seedUsed: seed + ':' + index + '#' + attempt,
    };
  }
  throw new Error('level generation failed for seed=' + seed + ' index=' + index);
}

// 关卡导出为 ASCII（等价实现 2：逐格字符表 + 布尔谓词）
export function levelToAscii(level) {
  const CH = { wall: '#', empty: ' ', box: '$', target: '.', both: '*', player: '@', playerOnTarget: '+' };
  const has = (arr, x, y) => (arr || []).some((p) => p[0] === x && p[1] === y);
  const at = (x, y) => {
    if (level.walls[y][x] === CH.wall) return CH.wall;
    const b = has(level.boxes, x, y);
    const t = has(level.targets, x, y);
    if (level.player[0] === x && level.player[1] === y) return t ? CH.playerOnTarget : CH.player;
    if (b && t) return CH.both;
    if (b) return CH.box;
    if (t) return CH.target;
    return CH.empty;
  };
  const out = [];
  for (let y = 0; y < level.rows; y++) {
    const chars = [];
    for (let x = 0; x < level.cols; x++) chars.push(at(x, y));
    out.push(chars.join(''));
  }
  return out.join('\n');
}
