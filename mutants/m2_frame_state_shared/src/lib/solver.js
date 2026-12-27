// 离线求解器：从任意状态 BFS 出「最短剩余步数」（步=一次方向键，含走位与推箱）。
// 用途有三：① 生成关卡时判可解与难度分级；② 录制时给轨迹打 remaining 标注；
// ③ 与 tests/solve.py（独立 Python 实现）交叉复算，防止同一份代码自证自洽。

import { DIRS, isWall, boxIndexAt } from './rules.js';

const ORDER = ['up', 'left', 'right', 'down'];

function boxesKey(boxes) {
  const a = boxes.map((b) => b[1] * 100 + b[0]).sort((x, y) => x - y);
  return a.join(',');
}

function enc(player, boxes) {
  return player[1] * 100 + player[0] + '|' + boxesKey(boxes);
}

export function shortest(state, { maxNodes = 400000 } = {}) {
  const targets = state.targets;
  const goal = (boxes) => boxes.every((b) => targets.some((t) => t[0] === b[0] && t[1] === b[1]));
  const startBoxes = state.boxes.map((b) => b.slice());
  const startPlayer = state.player.slice();

  if (goal(startBoxes)) return { dist: 0, dirs: [], nodes: 0 };

  const startKey = enc(startPlayer, startBoxes);
  const dist = new Map([[startKey, 0]]);
  const parent = new Map([[startKey, null]]);
  let frontier = [{ player: startPlayer, boxes: startBoxes }];
  let nodes = 0;
  let depth = 0;

  while (frontier.length) {
    const next = [];
    depth += 1;
    for (const cur of frontier) {
      const curKey = enc(cur.player, cur.boxes);
      for (const name of ORDER) {
        const [dx, dy] = DIRS[name];
        const nx = cur.player[0] + dx;
        const ny = cur.player[1] + dy;
        if (isWall(state, nx, ny)) continue;
        let boxes = cur.boxes;
        const bi = boxes.findIndex((b) => b[0] === nx && b[1] === ny);
        if (bi >= 0) {
          const bx = nx + dx;
          const by = ny + dy;
          if (isWall(state, bx, by)) continue;
          if (boxes.some((b) => b[0] === bx && b[1] === by)) continue;
          boxes = boxes.map((b, i) => (i === bi ? [bx, by] : b));
        }
        const key = enc([nx, ny], boxes);
        if (dist.has(key)) continue;
        nodes += 1;
        if (nodes > maxNodes) return { dist: null, dirs: null, nodes, truncated: true };
        dist.set(key, depth);
        parent.set(key, { prev: curKey, dir: name });
        if (goal(boxes)) {
          // 回溯路径
          const dirs = [];
          let k = key;
          while (parent.get(k)) {
            dirs.push(parent.get(k).dir);
            k = parent.get(k).prev;
          }
          dirs.reverse();
          return { dist: dirs.length, dirs, nodes };
        }
        next.push({ player: [nx, ny], boxes });
      }
    }
    frontier = next;
  }
  return { dist: null, dirs: null, nodes };
}

export { boxIndexAt };
