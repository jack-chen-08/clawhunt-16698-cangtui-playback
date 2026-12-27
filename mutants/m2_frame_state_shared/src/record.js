// 浏览器侧逐帧渲染入口：读 build/trajectory.json → 与录制器同一份 playback/render → 导出 PNG。
// 不跑真实时钟：帧号由外部（tools/make_video.py）指定，做到「帧号 ↔ 画面」函数式对应。

import { buildTimeline, decorateFrames } from './lib/playback.js';
import { drawFrame } from './lib/render.js';

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d', { alpha: false });

let frames = null;

async function init() {
  const traj = await (await fetch('../build/trajectory.json', { cache: 'no-store' })).json();
  frames = decorateFrames(buildTimeline(traj), traj);
  window.__totalFrames = frames.length;
  window.__ready = true;
}

// 批量出帧：返回 count 个 dataURL(png)，一次跨进程调用拿一批，省掉 7200 次往返
window.__frames = (start, count) => {
  const out = [];
  for (let f = start; f < start + count && f < frames.length; f++) {
    drawFrame(ctx, frames[f]);
    out.push(canvas.toDataURL('image/png'));
  }
  return out;
};

// 单帧出图（锚点取证用）
window.__frameAt = (f) => {
  drawFrame(ctx, frames[f]);
  return canvas.toDataURL('image/png');
};

// 状态指纹：让 Python 侧能核对「浏览器算出来的状态」与「states.jsonl 里的状态」同源
window.__stateAt = (f) => {
  const fr = frames[f];
  return {
    f,
    phase: fr.phase,
    level: fr.levelDef ? fr.levelDef.id : null,
    steps: fr.state ? fr.state.steps : null,
    pushes: fr.state ? fr.state.pushes : null,
    undo_depth: fr.state ? fr.state.undoDepth : null,
    solved: fr.state ? fr.state.solved : null,
    player: fr.state ? fr.state.player : null,
    boxes: fr.state ? fr.state.boxes : null,
    remaining: fr.remaining,
  };
};

init().catch((e) => {
  window.__error = String(e && e.stack ? e.stack : e);
});
