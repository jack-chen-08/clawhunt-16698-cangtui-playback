// 等价实现 alt_1：BFS 换写法（字符串键 + 朴素队列 + 不同扩展顺序），语义同口径：
// 步 = 一次方向键（含走位与推箱），dist = 最短步数，dirs = 一条最优方向序列。
// 目的：验证 04_verifier 不会因为「写法不同」误判（假阳性 = 0）。

import { DIRS, isWall, boxIndexAt } from './rules.js';

const SEQ = ['left', 'up', 'right', 'down'];

function keyOf(player, boxes) {
  const bs = boxes.map((b) => `${b[0]}-${b[1]}`).sort().join('.');
  return `${player[0]}@${player[1]}#${bs}`;
}

export function shortest(state, { maxNodes = 400000 } = {}) {
  const isGoal = (boxes) => boxes.every((b) => state.targets.some((t) => t[0] === b[0] && t[1] === b[1]));
  const startPlayer = state.player.slice();
  const startBoxes = state.boxes.map((b) => b.slice());
  if (isGoal(startBoxes)) return { dist: 0, dirs: [], nodes: 0 };

  const k0 = keyOf(startPlayer, startBoxes);
  const seen = new Map([[k0, { from: null, dir: null, d: 0 }]]);
  const queue = [{ player: startPlayer, boxes: startBoxes, key: k0 }];
  let head = 0;
  let nodes = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    const depth = seen.get(cur.key).d;
    const neig = [];
    for (const name of SEQ) {
      const [dx, dy] = DIRS[name];
      const nx = cur.player[0] + dx;
      const ny = cur.player[1] + dy;
      if (isWall(state, nx, ny)) continue;
      let boxes = cur.boxes;
      const bi = boxIndexAt(state, nx, ny) >= 0
        ? boxes.findIndex((b) => b[0] === nx && b[1] === ny)
        : -1;
      if (bi >= 0) {
        const bx = nx + dx;
        const by = ny + dy;
        if (isWall(state, bx, by)) continue;
        if (boxes.some((b) => b[0] === bx && b[1] === by)) continue;
        boxes = boxes.map((b, i) => (i === bi ? [bx, by] : b));
      }
      neig.push([name, [nx, ny], boxes]);
    }
    for (const [name, np, nb] of neig) {
      const k = keyOf(np, nb);
      if (seen.has(k)) continue;
      seen.set(k, { from: cur.key, dir: name, d: depth + 1 });
      nodes += 1;
      if (nodes > maxNodes) return { dist: null, dirs: null, nodes, truncated: true };
      if (isGoal(nb)) {
        const dirs = [];
        let kk = k;
        let node = seen.get(kk);
        while (node && node.from) {
          dirs.unshift(node.dir);
          kk = node.from;
          node = seen.get(kk);
        }
        return { dist: dirs.length, dirs, nodes };
      }
      queue.push({ player: np, boxes: nb, key: k });
    }
  }
  return { dist: null, dirs: null, nodes };
}

export { boxIndexAt };
