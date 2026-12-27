// 离线求解器（等价实现 1：字符串键 + 数组队列 BFS，扩展顺序 left/up/right/down）。
// 语义与 03_reference/src/lib/solver.js 相同：从任意状态 BFS 出最短剩余步数与一条最优方向序列。
// 与参考版唯一的差别是写法（键的编码方式、队列结构、扩展顺序），最短距离与扩展顺序无关。

import { DIRS, isWall, boxIndexAt } from './rules.js';

const ORDER = ['left', 'up', 'right', 'down'];

function keyOf(player, boxes) {
  const parts = boxes.map((b) => b[0] + ',' + b[1]).sort();
  return player[0] + ',' + player[1] + '|' + parts.join(';');
}

export function shortest(state, { maxNodes = 400000 } = {}) {
  const tset = new Set(state.targets.map((t) => t[0] + ',' + t[1]));
  const solved = (boxes) => boxes.every((b) => tset.has(b[0] + ',' + b[1]));
  const startBoxes = state.boxes.map((b) => b.slice());
  const startPlayer = state.player.slice();
  if (solved(startBoxes)) return { dist: 0, dirs: [], nodes: 0 };

  const depth = new Map();
  const back = new Map();
  const startKey = keyOf(startPlayer, startBoxes);
  depth.set(startKey, 0);
  const queue = [[startPlayer, startBoxes]];
  let head = 0;
  let nodes = 0;

  while (head < queue.length) {
    const [player, boxes] = queue[head++];
    const curKey = keyOf(player, boxes);
    const d = depth.get(curKey);
    for (const name of ORDER) {
      const [dx, dy] = DIRS[name];
      const nx = player[0] + dx;
      const ny = player[1] + dy;
      if (isWall(state, nx, ny)) continue;
      let nb = boxes;
      const bi = boxes.findIndex((b) => b[0] === nx && b[1] === ny);
      if (bi >= 0) {
        const bx = nx + dx;
        const by = ny + dy;
        if (isWall(state, bx, by)) continue;
        if (boxes.some((b) => b[0] === bx && b[1] === by)) continue;
        nb = boxes.map((b, i) => (i === bi ? [bx, by] : b));
      }
      const nKey = keyOf([nx, ny], nb);
      if (depth.has(nKey)) continue;
      nodes += 1;
      if (nodes > maxNodes) return { dist: null, dirs: null, nodes, truncated: true };
      depth.set(nKey, d + 1);
      back.set(nKey, { from: curKey, dir: name });
      if (solved(nb)) {
        const dirs = [];
        let k = nKey;
        while (back.has(k)) {
          dirs.push(back.get(k).dir);
          k = back.get(k).from;
        }
        dirs.reverse();
        return { dist: dirs.length, dirs, nodes };
      }
      queue.push([[nx, ny], nb]);
    }
  }
  return { dist: null, dirs: null, nodes };
}

export { boxIndexAt };
