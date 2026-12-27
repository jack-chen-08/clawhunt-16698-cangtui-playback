// 时间线回放引擎：把 trajectory.json（关卡定义 + 输入动作表）按帧展开成逐帧描述。
// Node（tools/record.mjs 产出 jsonl 证据）与浏览器（record.html 渲染视频）共用这一份，
// 保证「证据文件里的状态」与「画面里的状态」来自同一段代码、同一条输入序列。

import { createState, tryMove, undoMove } from './rules.js';

export const ANIM_FRAMES = 8; // 一次移动的滑动动画帧数

export function frameToMs(f, fps = 60) {
  return Math.round((f * 1000) / fps);
}

// 逐帧状态必须是快照：状态推进是就地改写的，直接引用会让所有早期帧都显示末态
function snapOf(state) {
  return {
    levelId: state.levelId,
    player: state.player.slice(),
    boxes: state.boxes.map((b) => b.slice()),
    steps: state.steps,
    pushes: state.pushes,
    undoDepth: state.undoDepth,
    solved: state.solved,
  };
}

export function levelScore(steps, optimalLen) {
  return Math.max(200, 1000 - 10 * Math.max(0, steps - optimalLen));
}

export function buildTimeline(traj) {
  const fps = traj.meta.fps;
  const total = traj.meta.total_frames;
  const actionsByFrame = new Map();
  for (const a of traj.actions) actionsByFrame.set(a.frame, a);

  const blocks = [];
  for (const seg of traj.segments) {
    for (const blk of seg.levels) {
      blocks.push({ ...blk, seg: seg.name, segIdx: seg.index });
    }
  }

  const frames = new Array(total);
  let bi = -1;
  let state = null;
  let score = 0;
  let solvedLevels = 0;
  let lastAction = null;
  let cursor = null;
  let snap = null;
  let animState = null; // 当前正在播的滑动动画（跨帧存活到 ANIM_FRAMES 帧）

  for (let f = 0; f < total; f++) {
    while (bi + 1 < blocks.length && f >= blocks[bi + 1].start) bi += 1;
    const blk = bi >= 0 ? blocks[bi] : null;
    const seg = traj.segments.find((s) => s.start_frame <= f && f < s.end_frame);
    const inTransition = !!seg && seg.transition_frames > 0 && f < seg.start_frame + seg.transition_frames;

    if (blk && blk._owned === undefined) blk._owned = bi;
    // 进入新关卡块（含第二段第一个关卡块）：重置状态
    if (blk && !inTransition && state && state.levelId !== blk.def.id) {
      state = createState(blk.def);
      snap = snapOf(state);
    } else if (blk && !inTransition && state === null) {
      state = createState(blk.def);
      snap = snapOf(state);
    }

    let phase;
    if (inTransition) phase = 'transition';
    else if (!blk) phase = 'final';
    else if (f < blk.intro_end) phase = 'intro';
    else if (f >= blk.outro_start) phase = 'outro';
    else phase = 'play';

    const a = actionsByFrame.get(f) || null;
    let anim = null;

    if (a) {
      const seqBefore = state.steps;
      if (a.type === 'key') {
        const dirMap = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
        const [dx, dy] = dirMap[a.dir];
        const prevPlayer = state.player.slice();
        const prevBoxIdx = state.boxes.findIndex(
          (b) => b[0] === state.player[0] + dx && b[1] === state.player[1] + dy,
        );
        const prevBoxPos = prevBoxIdx >= 0 ? state.boxes[prevBoxIdx].slice() : null;
        const res = tryMove(state, a.dir);
        a.result = res.ok ? 'ok' : 'blocked';
        a.pushed = !!res.pushed;
        if (res.ok) {
          anim = {
            kind: 'move',
            playerFrom: prevPlayer,
            boxIdx: res.pushed ? prevBoxIdx : -1,
            boxFrom: prevBoxPos,
          };
        }
      } else if (a.type === 'mouse') {
        const res = undoMove(state);
        a.result = res.ok ? 'undone:' + res.undone : 'empty';
        cursor = { x: a.x, y: a.y, frame: f };
        anim = { kind: 'undo' };
      }
      a.state_after = {
        levelId: state.levelId,
        player: state.player.slice(),
        boxes: state.boxes.map((b) => b.slice()),
        steps: state.steps,
        pushes: state.pushes,
        undoDepth: state.undoDepth,
        solved: state.solved,
        seqBefore,
      };
      a.score_after = score;
      a.solved_levels_after = solvedLevels;
      lastAction = a;
      snap = snapOf(state);
      if (anim) animState = { ...anim, frame: f };
    }
    // 动画窗：动作帧起连续 ANIM_FRAMES 帧带 anim（t=0..ANIM_FRAMES-1），之后清掉
    if (animState) {
      const t = f - animState.frame;
      if (t >= ANIM_FRAMES) animState = null;
    }
    const animOut = animState
      ? { ...animState, t: f - animState.frame, k: (f - animState.frame) / ANIM_FRAMES }
      : null;

    if (state && state.solved && !state.__scored) {
      state.__scored = true;
      score += levelScore(state.steps, blk.def.optimalLen);
      solvedLevels += 1;
    }

    frames[f] = {
      f,
      t_ms: frameToMs(f, fps),
      seg: seg ? seg.name : null,
      segIdx: seg ? seg.index : null,
      levelIdx: blk && !inTransition ? blk.levelIdx : null,
      levelDef: blk && !inTransition ? blk.def : null,
      phase,
      state: snap,
      anim: animOut,
      lastAction,
      cursor: cursor && f - cursor.frame < 24 ? { x: cursor.x, y: cursor.y, age: f - cursor.frame } : null,
      score,
      solvedLevels,
    };
  }

  return frames;
}

// 逐帧装饰：seed 标签、剩余最优步数、本关得分增益、总帧数。
// 录制器与浏览器渲染器都调这一份，避免两端口径漂移。
export function decorateFrames(frames, traj) {
  const totalFrames = traj.meta.total_frames;
  const segBy = new Map(traj.segments.map((s) => [s.name, s]));
  for (const fr of frames) {
    fr.totalFrames = totalFrames;
    const seg = segBy.get(fr.seg);
    fr.seedLabel = seg ? seg.seed : '';
    if (fr.phase === 'transition' || fr.phase === 'final') {
      fr.remaining = null;
      fr.levelScoreGain = 0;
      continue;
    }
    const def = fr.levelDef;
    if (fr.phase === 'intro') fr.remaining = def.optimalLen;
    else if (fr.lastAction && fr.lastAction.levelId === def.id) fr.remaining = fr.lastAction.remaining_after;
    else fr.remaining = def.optimalLen;
    fr.levelScoreGain = fr.state && fr.state.solved ? levelScore(fr.state.steps, def.optimalLen) : 0;
  }
  return frames;
}
