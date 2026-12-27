// oracle_model.mjs —— 独立 oracle（判分参考模型）：**不 import 任何候选代码**。
// 与候选实现的两处刻意区别：① 用字符串键 + 数组队列的朴素 BFS（不复用候选的编码/分层写法）；
// ② 走位/推箱/通关判定全部在本文件重写，避免「候选自己判自己对」。
// 只被 04_verifier/test_*.mjs 引用。

export const ORACLE_DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

function keyOf(p, boxes) {
  const bs = boxes.map((b) => `${b[0]},${b[1]}`).sort().join(';');
  return `${p[0]},${p[1]}|${bs}`;
}

export function oracleWallAt(level, x, y) {
  if (y < 0 || y >= level.rows || x < 0 || x >= level.cols) return true;
  return level.walls[y][x] === '#';
}

export function oracleSolved(level, boxes) {
  return boxes.every((b) => level.targets.some((t) => t[0] === b[0] && t[1] === b[1]));
}

/** 最短步数（步 = 一次方向键，含走位与推箱），返回 { dist, dirs, nodes }；解不出返回 dist=null */
export function oracleShortest(level, { maxNodes = 300000 } = {}) {
  const p0 = level.player.slice();
  const b0 = level.boxes.map((b) => b.slice());
  if (oracleSolved(level, b0)) return { dist: 0, dirs: [], nodes: 0 };

  const prev = new Map();
  const dist = new Map();
  const startKey = keyOf(p0, b0);
  dist.set(startKey, 0);
  prev.set(startKey, null);
  const queue = [{ p: p0, boxes: b0, key: startKey }];
  let head = 0;
  let nodes = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    const d = dist.get(cur.key);
    for (const name of ['up', 'down', 'left', 'right']) {
      const [dx, dy] = ORACLE_DIRS[name];
      const nx = cur.p[0] + dx;
      const ny = cur.p[1] + dy;
      if (oracleWallAt(level, nx, ny)) continue;
      let boxes = cur.boxes;
      const hit = boxes.findIndex((b) => b[0] === nx && b[1] === ny);
      if (hit >= 0) {
        const bx = nx + dx;
        const by = ny + dy;
        if (oracleWallAt(level, bx, by)) continue;
        if (boxes.some((b) => b[0] === bx && b[1] === by)) continue;
        boxes = boxes.map((b, i) => (i === hit ? [bx, by] : b));
      }
      const k = keyOf([nx, ny], boxes);
      if (dist.has(k)) continue;
      dist.set(k, d + 1);
      prev.set(k, { from: cur.key, dir: name });
      nodes += 1;
      if (nodes > maxNodes) return { dist: null, dirs: null, nodes, truncated: true };
      if (oracleSolved(level, boxes)) {
        const dirs = [];
        let kk = k;
        while (prev.get(kk)) {
          dirs.push(prev.get(kk).dir);
          kk = prev.get(kk).from;
        }
        dirs.reverse();
        return { dist: dirs.length, dirs, nodes };
      }
      queue.push({ p: [nx, ny], boxes, key: k });
    }
  }
  return { dist: null, dirs: null, nodes };
}

/** 按方向序列重放（oracle 自己的规则），返回逐步结果，用于和候选的逐帧状态对照 */
export function oracleReplay(level, dirs) {
  let p = level.player.slice();
  let boxes = level.boxes.map((b) => b.slice());
  const steps = [0];
  const pushes = [0];
  const solved = [oracleSolved(level, boxes)];
  const positions = [[p.slice(), boxes.map((b) => b.slice())]];
  let nSteps = 0;
  let nPush = 0;

  for (const name of dirs) {
    const [dx, dy] = ORACLE_DIRS[name];
    const nx = p[0] + dx;
    const ny = p[1] + dy;
    if (!oracleWallAt(level, nx, ny)) {
      const hit = boxes.findIndex((b) => b[0] === nx && b[1] === ny);
      let moved = true;
      if (hit >= 0) {
        const bx = nx + dx;
        const by = ny + dy;
        if (oracleWallAt(level, bx, by) || boxes.some((b) => b[0] === bx && b[1] === by)) {
          moved = false;
        } else {
          boxes = boxes.map((b, i) => (i === hit ? [bx, by] : b));
          nPush += 1;
        }
      }
      if (moved) {
        p = [nx, ny];
        nSteps += 1;
      }
    }
    steps.push(nSteps);
    pushes.push(nPush);
    solved.push(oracleSolved(level, boxes));
    positions.push([p.slice(), boxes.map((b) => b.slice())]);
  }
  return { steps, pushes, solved, positions };
}

/** 候选的 ASCII 关卡文本 → { targets, boxes, player }（判分侧自己的解析，用来验 ascii 没丢信息） */
export function parseAscii(ascii) {
  const rows = ascii.split('\n');
  const targets = [];
  const boxes = [];
  let player = null;
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch === '.' || ch === '*' || ch === '+') targets.push([x, y]);
      if (ch === '$' || ch === '*') boxes.push([x, y]);
      if (ch === '@' || ch === '+') player = [x, y];
    });
  });
  return { targets, boxes, player, rows };
}
