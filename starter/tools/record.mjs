// 轨迹录制器：种子 → 关卡 → 输入动作表 → 逐帧时间线 → 四个证据文件。
// 输出：
//   build/trajectory.json   回放输入（关卡定义 + 动作表），浏览器渲染器吃这一份
//   events.jsonl            按键/鼠标/关卡/得分/步数/状态 六类事件，单一毫秒时间轴
//   states.jsonl            每 500ms（30 帧）一条状态快照
//   solver_trace.jsonl      每个动作前后的「最短剩余步数」，含 BFS 访问节点数
//   build/anchors.json      12 个对齐锚点（帧号 + 类型 + 说明）
// 运行：node tools/record.mjs

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { makeLevel, levelToAscii } from '../src/lib/generator.js';
import { createState, tryMove, undoMove, legalDirs } from '../src/lib/rules.js';
import { shortest } from '../src/lib/solver.js';
import { buildTimeline, decorateFrames, frameToMs, ANIM_FRAMES, levelScore } from '../src/lib/playback.js';
import { UNDO_CENTER } from '../src/lib/layout.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FPS = 60;
const TOTAL_FRAMES = 7200;
const INTRO = 30;
const OUTRO = 30;
const MOVE = 12; // 动作槽 12 帧（200ms），其中前 8 帧播放滑动动画

const KEY_OF = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };

// 两段配置放在 segments.json 里：改种子/加段落不必动代码，git log -S 也能定位某段是哪次提交引入的
const SEGMENT_FILE = path.join(ROOT, 'segments.json');
const SEGMENTS = JSON.parse(fs.readFileSync(SEGMENT_FILE, 'utf8')).segments;

// 某个 seed 最早是在哪次提交被写进 segments.json 的（版本—关卡—种子—轨迹互查的锚）
function commitForSeed(seed) {
  try {
    const out = execSync(`git log --format=%H -S ${seed} -- segments.json`, {
      cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'],
    }).toString().trim().split('\n').filter(Boolean);
    return out.length ? out[out.length - 1] : null;
  } catch {
    return null;
  }
}

const HARD = { nBoxes: 3, nWalls: 8, minLen: 22, maxLen: 32, maxNodes: 200000, maxAttempts: 60 };
const NORMAL = { nBoxes: 2, nWalls: 12, minLen: 22, maxLen: 36, maxNodes: 200000, maxAttempts: 400 };

function levelOptsFor(idx) {
  return idx === 0 ? HARD : NORMAL;
}

function sha256(str) {
  return crypto.createHash('sha256').update(str).digest('hex');
}

// 一个关卡的输入动作表：最优解路径 + 一次「走错再撤销」演示
function buildActions(lv, levelId, segName) {
  const st = createState(lv);
  const dirs = lv.optimalDirs.slice();
  const out = [];
  let demoDone = false;
  const demoAt = Math.min(3, Math.max(0, dirs.length - 3));

  for (let i = 0; i < dirs.length; i++) {
    if (!demoDone && i === demoAt) {
      // 挑一个「合法、非最优、且没把局面走死」的错误方向，用于演示撤销
      const legal = legalDirs(st).filter((d) => d !== dirs[i]);
      let wrong = null;
      for (const cand of legal) {
        const probe = cloneForProbe(st);
        if (!tryMove(probe, cand).ok) continue;
        const pr = shortest(probe, { maxNodes: 400000 });
        if (pr.dist === null) continue; // 走死了：撤销回来仍可解释，但轨迹就不再「操作→结果可推演」
        wrong = cand;
        break;
      }
      if (wrong) {
        out.push({ type: 'key', dir: wrong, key: KEY_OF[wrong], kind: 'wrong' });
        const r1 = tryMove(st, wrong);
        if (!r1.ok) throw new Error('wrong move rejected: ' + levelId);
        out.push({
          type: 'mouse', x: UNDO_CENTER.x, y: UNDO_CENTER.y, target: 'undo', kind: 'undo',
        });
        const r2 = undoMove(st);
        if (!r2.ok) throw new Error('undo failed: ' + levelId);
        demoDone = true;
      }
    }
    out.push({ type: 'key', dir: dirs[i], key: KEY_OF[dirs[i]], kind: 'optimal' });
    const r = tryMove(st, dirs[i]);
    if (!r.ok) throw new Error('optimal move rejected: ' + levelId);
  }
  if (!st.solved) throw new Error('actions do not solve level ' + levelId);
  if (st.steps !== lv.optimalLen) {
    throw new Error(`steps mismatch ${levelId}: ${st.steps} vs ${lv.optimalLen}`);
  }
  for (const a of out) {
    a.levelId = levelId;
    a.seg = segName;
  }
  return { actions: out, demoDone };
}

// 探测用浅拷贝：不动登记中的状态与撤销栈
function cloneForProbe(st) {
  return {
    levelId: st.levelId, cols: st.cols, rows: st.rows, walls: st.walls,
    player: st.player.slice(),
    boxes: st.boxes.map((b) => b.slice()),
    targets: st.targets,
    steps: st.steps, pushes: st.pushes, undoDepth: st.undoDepth,
    undoStack: [], solved: st.solved,
  };
}

function defOf(lv) {
  return {
    id: lv.id,
    cols: lv.cols,
    rows: lv.rows,
    walls: lv.walls,
    boxes: lv.boxes,
    targets: lv.targets,
    player: lv.player,
    optimalLen: lv.optimalLen,
  };
}

function main() {
  const t0 = Date.now();
  const log = (m) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s] ${m}`);

  let codeCommit = null;
  try {
    codeCommit = execSync('git rev-parse HEAD', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString().trim();
  } catch { /* 首次运行还没有 commit */ }

  const segmentsOut = [];
  const allBlocks = [];

  for (const seg of SEGMENTS) {
    seg._commit = commitForSeed(seg.seed);
    const segStart = seg.start_frame + seg.transition_frames;
    const segEnd = seg.end_frame;
    let cursor = segStart;
    const blocks = [];
    let idx = 0;

    while (true) {
      const levelId = `${seg.name}-L${idx}`;
      let lv = null;
      let fallback = false;
      try {
        lv = makeLevel(seg.seed, idx, levelOptsFor(idx));
      } catch (e) {
        if (idx === 0) {
          log(`HARD 档生成失败，退回 2 箱：${e.message}`);
          lv = makeLevel(seg.seed, idx, NORMAL);
          fallback = true;
        } else {
          log(`第 ${idx} 关生成失败，停止排布：${e.message}`);
          break;
        }
      }
      lv.id = levelId;
      const { actions, demoDone } = buildActions(lv, levelId, seg.name);
      const cost = INTRO + actions.length * MOVE + OUTRO;
      if (cursor + cost > segEnd) {
        log(`${seg.name}: 第 ${idx} 关放不下（需 ${cost} 帧，余 ${segEnd - cursor}），停排`);
        break;
      }
      blocks.push({
        levelIdx: idx, levelId, lv, actions, demoDone, fallback,
        start: cursor, intro_frames: INTRO, outro_frames: OUTRO, pad: 0,
      });
      cursor += cost;
      idx += 1;
      log(`${seg.name}-L${idx - 1} opt=${lv.optimalLen} boxes=${lv.optimalDirs ? lv.boxes.length : '?'} actions=${actions.length} gen_attempt=${lv.genAttempt} nodes=${lv.solveNodes}`);
    }

    if (!blocks.length) throw new Error('no blocks for segment ' + seg.name);

    // 余帧摊到各关卡的 intro（上限 60 帧/块），剩下的给最后一关的 outro
    let leftover = segEnd - cursor;
    const pad = Math.min(60, Math.floor(leftover / blocks.length));
    const rest = leftover - pad * blocks.length;
    for (const b of blocks) { b.pad = pad; b.extraOutro = 0; }
    blocks[blocks.length - 1].extraOutro = rest;
    log(`${seg.name}: ${blocks.length} 关，余 ${leftover} 帧 → 每块 intro +${pad}，末块 outro +${rest}`);

    // 摊完余帧后重新顺序排版：块与块首尾相接，末块刚好落在 segEnd
    let c2 = segStart;
    for (const b of blocks) {
      b.start = c2;
      b.intro_frames = INTRO + b.pad;
      b.intro_end = c2 + b.intro_frames;
      b.actions.forEach((a, i) => { a.frame = b.intro_end + i * MOVE; a.slot = i; });
      b.outro_start = b.intro_end + b.actions.length * MOVE;
      b.outro_frames = OUTRO + (b.extraOutro || 0);
      b.end = b.outro_start + b.outro_frames;
      c2 = b.end;
    }
    if (c2 !== segEnd) throw new Error(`segment ${seg.name} 排版不闭合：${c2} != ${segEnd}`);

    for (const b of blocks) allBlocks.push(b);
    segmentsOut.push({ seg, blocks });
  }

  // ---- 标注：对每个动作算「最短剩余步数」（BFS） ----
  for (const b of allBlocks) {
    const st = createState(b.lv);
    let remBefore = b.lv.optimalLen;
    for (const a of b.actions) {
      a.remaining_before = remBefore;
      const r = a.type === 'key' ? tryMove(st, a.dir) : undoMove(st);
      if (!r.ok) throw new Error('replay failed at ' + b.levelId);
      const aft = shortest(st, { maxNodes: 400000 });
      if (aft.dist === null) throw new Error('post-state unsolvable at ' + b.levelId);
      a.remaining_after = aft.dist;
      a.bfs_nodes = aft.nodes;
      a.solved_after = st.solved;
      a.steps_after = st.steps;
      a.pushes_after = st.pushes;
      a.undo_depth_after = st.undoDepth;
      remBefore = aft.dist;
      // 最优步必须让剩余最优步数 −1
      if (a.kind === 'optimal' && a.remaining_after !== a.remaining_before - 1) {
        throw new Error(`optimality chain broken at ${b.levelId} slot=${a.slot}`);
      }
      if (a.kind === 'wrong' && a.remaining_after < a.remaining_before - 1) {
        throw new Error(`wrong move dropped distance by >1 at ${b.levelId} slot=${a.slot}`);
      }
    }
    log(`标注 ${b.levelId}: ${b.actions.length} 动作，末态 rem=${b.actions[b.actions.length - 1].remaining_after} solved=${b.actions[b.actions.length - 1].solved_after}`);
  }

  // ---- 组装 trajectory.json ----
  const traj = {
    meta: {
      title: '《仓推》CANGTUI 游玩轨迹回放',
      fps: FPS, width: 1280, height: 720,
      total_frames: TOTAL_FRAMES,
      duration_ms: frameToMs(TOTAL_FRAMES, FPS),
      anim_frames: ANIM_FRAMES, move_slot_frames: MOVE,
      code_commit: codeCommit,
    },
    segments: segmentsOut.map(({ seg, blocks }) => ({
      index: seg.index,
      name: seg.name,
      seed: seg.seed,
      seed_introduced_in_commit: seg._commit || null,
      start_frame: seg.start_frame,
      end_frame: seg.end_frame,
      transition_frames: seg.transition_frames,
      levels: blocks.map((b) => ({
        levelIdx: b.levelIdx,
        levelId: b.levelId,
        start: b.start,
        intro_end: b.intro_end,
        outro_start: b.outro_start,
        end: b.end,
        def: defOf(b.lv),
      })),
    })),
    actions: allBlocks.flatMap((b) => b.actions),
  };

  fs.mkdirSync(path.join(ROOT, 'build'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'build', 'trajectory.json'), JSON.stringify(traj, null, 1));
  log('写出 build/trajectory.json');

  // ---- 逐帧时间线（与浏览器渲染器同一份代码） ----
  const frames = buildTimeline(traj);
  log('buildTimeline 完成 ' + frames.length + ' 帧');

  // ---- 装饰 + 一致性断言 ----
  const actsByFrame = new Map(traj.actions.map((a) => [a.frame, a]));
  decorateFrames(frames, traj);

  // 断言 1：每个动作帧必有动效记录；动作帧上的帧状态等于动作后状态
  for (const a of traj.actions) {
    const fr = frames[a.frame];
    if (!fr.anim) throw new Error('missing anim at action frame ' + a.frame);
    if (fr.state.steps !== a.state_after.steps) {
      throw new Error(`frame state mismatch at ${a.frame}: ${fr.state.steps} vs ${a.state_after.steps}`);
    }
  }

  // 断言 2：每一关最后一帧都是通关态
  for (const { seg, blocks } of segmentsOut) {
    for (const b of blocks) {
      const last = frames[b.outro_start];
      if (!last.state.solved) throw new Error(`level ${b.levelId} not solved at outro_start=${b.outro_start}`);
    }
    void seg;
  }

  // ---- events.jsonl ----
  const events = [];
  const pushEv = (fr, type, detail, extra = {}) => {
    events.push({ t_ms: fr.t_ms, frame: fr.f, seg: fr.seg, type, detail, ...extra });
  };

  for (const seg of SEGMENTS) {
    const sfr = frames[seg.start_frame];
    pushEv(sfr, 'level', {
      event: 'segment_start', seg: seg.name, seed: seg.seed,
      transition_frames: seg.transition_frames, start_frame: seg.start_frame,
      end_frame: seg.end_frame,
    });
    const efr = frames[seg.end_frame - 1];
    pushEv(efr, 'level', { event: 'segment_end', seg: seg.name, end_frame: seg.end_frame - 1 });
  }

  const clearedLevels = new Set();
  for (const fr of frames) {
    if (fr.phase === 'transition' || fr.phase === 'final') continue;
    const a = actsByFrame.get(fr.f);
    if (a) {
      if (a.type === 'key') {
        pushEv(fr, 'key', {
          key: a.key, dir: a.dir, kind: a.kind, result: a.result, pushed: !!a.pushed,
          level: a.levelId, steps_after: a.state_after.steps,
        });
        if (a.result === 'ok') {
          pushEv(fr, 'step', {
            level: a.levelId, steps: a.state_after.steps, pushes: a.state_after.pushes,
            remaining_after: a.remaining_after, solved: a.state_after.solved,
          });
        }
      } else {
        pushEv(fr, 'mouse', {
          action: 'click', target: a.target, x: a.x, y: a.y, kind: a.kind,
          result: a.result, level: a.levelId, undo_depth_after: a.state_after.undoDepth,
        });
      }
      if (fr.state.solved && !clearedLevels.has(fr.levelDef.id)) {
        clearedLevels.add(fr.levelDef.id);
        pushEv(fr, 'level', {
          event: 'clear', level: fr.levelDef.id, steps: fr.state.steps, pushes: fr.state.pushes,
          optimal_len: fr.levelDef.optimalLen,
        });
        pushEv(fr, 'score', {
          level: fr.levelDef.id, gain: levelScore(fr.state.steps, fr.levelDef.optimalLen),
          total: fr.score, solved_levels: fr.solvedLevels,
        });
      }
    }
    // 每 500ms 一条 state 事件（与 states.jsonl 同源同帧）
    if (fr.f % 30 === 0) {
      pushEv(fr, 'state', {
        level: fr.levelDef.id, sample: fr.f / 30,
        player: fr.state.player, boxes: fr.state.boxes,
        steps: fr.state.steps, pushes: fr.state.pushes,
        undo_depth: fr.state.undoDepth, solved: fr.state.solved,
        score: fr.score, solved_levels: fr.solvedLevels,
      });
    }
  }
  // 关卡 load 事件补发（放在数组最后再排序前插入，避免与 intro 首帧顺序纠缠）
  const loadEvents = [];
  for (const { seg, blocks } of segmentsOut) {
    for (const b of blocks) {
      const fr = frames[b.start];
      loadEvents.push({
        t_ms: fr.t_ms, frame: fr.f, seg: seg.name, type: 'level',
        detail: {
          event: 'load', level: b.levelId, level_idx: b.levelIdx,
          optimal_len: b.lv.optimalLen, boxes: b.lv.boxes.length,
          gen_attempt: b.lv.genAttempt, seed_used: b.lv.seedUsed,
          ascii_sha256: sha256(levelToAscii(b.lv)),
        },
      });
    }
  }
  const allEvents = events.concat(loadEvents).sort((x, y) => (x.frame - y.frame) || (typeOrder(x.type) - typeOrder(y.type)));
  fs.writeFileSync(
    path.join(ROOT, 'events.jsonl'),
    allEvents.map((e) => JSON.stringify(e)).join('\n') + '\n',
  );
  log(`写出 events.jsonl（${allEvents.length} 条）`);

  // ---- states.jsonl ----
  const startOf = new Map(
    traj.segments.flatMap((s) => s.levels.map((l) => [l.def.id, l.start])),
  );
  const stateLines = [];
  for (const fr of frames) {
    if (fr.phase === 'transition' || fr.phase === 'final') continue;
    if (fr.f % 30 !== 0) continue;
    stateLines.push({
      t_ms: fr.t_ms,
      frame: fr.f,
      seg: fr.seg,
      level: fr.levelDef.id,
      sample: fr.f / 30,
      sample_in_level: Math.round((fr.f - startOf.get(fr.levelDef.id)) / 30),
      player: fr.state.player,
      boxes: fr.state.boxes.map((b) => b.slice()).sort((a, b) => (a[1] - b[1]) || (a[0] - b[0])),
      steps: fr.state.steps,
      pushes: fr.state.pushes,
      undo_depth: fr.state.undoDepth,
      solved: fr.state.solved,
      score: fr.score,
      solved_levels: fr.solvedLevels,
      remaining_optimal: fr.remaining,
    });
  }
  fs.writeFileSync(
    path.join(ROOT, 'states.jsonl'),
    stateLines.map((s) => JSON.stringify(s)).join('\n') + '\n',
  );
  log(`写出 states.jsonl（${stateLines.length} 条）`);

  // ---- solver_trace.jsonl ----
  const traceLines = allBlocks.flatMap((b) => b.actions.map((a, i) => ({
    t_ms: frameToMs(a.frame, FPS),
    frame: a.frame,
    seg: b.levelId.split('-')[0],
    level: b.levelId,
    slot: i,
    kind: a.kind,
    action: a.type === 'key' ? `${a.key}:${a.dir}` : `mouse:${a.target}(${a.x},${a.y})`,
    steps_before: a.state_after.seqBefore,
    steps_after: a.state_after.steps,
    state_before: stateBeforeOf(b, i),
    remaining_before: a.remaining_before,
    remaining_after: a.remaining_after,
    solved_after: a.solved_after,
    bfs_nodes: a.bfs_nodes,
  })));
  fs.writeFileSync(
    path.join(ROOT, 'solver_trace.jsonl'),
    traceLines.map((t) => JSON.stringify(t)).join('\n') + '\n',
  );
  log(`写出 solver_trace.jsonl（${traceLines.length} 条）`);

  // ---- 锚点 ----
  const anchors = pickAnchors(frames, segmentsOut);
  fs.writeFileSync(path.join(ROOT, 'build', 'anchors.json'), JSON.stringify(anchors, null, 1));
  log(`锚点 ${anchors.length} 个：${anchors.map((a) => a.frame).join(',')}`);

  // ---- scene.json ----
  const scene = {
    dataset: 'cangtui_playback',
    title: '《仓推》CANGTUI · 独立中型项目 · 游玩轨迹',
    tier: '独立中型项目 / 困难',
    fps: FPS, width: 1280, height: 720,
    total_frames: TOTAL_FRAMES, duration_ms: frameToMs(TOTAL_FRAMES, FPS),
    codec: 'H.264 (libx264) / yuv420p / crf 18 / preset medium / 60fps',
    clock: '单一单调时钟：t_ms = round(frame * 1000 / 60)，全程不读系统时钟',
    timing: {
      intro_frames: INTRO, outro_frames: OUTRO, move_slot_frames: MOVE,
      anim_frames: ANIM_FRAMES, state_sample_every_frames: 30,
      transition_frames_seg_b: 60,
    },
    code_commit: codeCommit,
    node_version: process.version,
    segments: segmentsOut.map(({ seg, blocks }) => ({
      name: seg.name,
      seed: seg.seed,
      seed_introduced_in_commit: seg._commit || null,
      start_frame: seg.start_frame,
      end_frame: seg.end_frame,
      transition_frames: seg.transition_frames,
      levels: blocks.map((b) => ({
        level_id: b.levelId,
        level_idx: b.levelIdx,
        start_frame: b.start,
        intro_end_frame: b.intro_end,
        outro_start_frame: b.outro_start,
        end_frame_exclusive: b.end,
        optimal_len: b.lv.optimalLen,
        optimal_dirs: b.lv.optimalDirs,
        boxes: b.lv.boxes.length,
        walls: b.lv.walls,
        gen_attempt: b.lv.genAttempt,
        seed_used: b.lv.seedUsed,
        solve_nodes: b.lv.solveNodes,
        ascii: levelToAscii(b.lv),
        ascii_sha256: sha256(levelToAscii(b.lv)),
        undo_demo: b.demoDone,
        hard_fallback_to_2box: !!b.fallback,
      })),
    })),
  };
  fs.writeFileSync(path.join(ROOT, 'scene.json'), JSON.stringify(scene, null, 1));
  log('写出 scene.json');
  log('done');
}

function typeOrder(t) {
  return { level: 0, key: 1, mouse: 2, step: 3, score: 4, state: 5 }[t] ?? 9;
}

// 某动作执行前的状态（供 tests/solve.py 独立复算）
function stateBeforeOf(b, i) {
  // 从关卡初态重放 i 步
  const st = createState(b.lv);
  for (let k = 0; k < i; k++) {
    const a = b.actions[k];
    if (a.type === 'key') tryMove(st, a.dir); else undoMove(st);
  }
  return {
    player: st.player.slice(),
    boxes: st.boxes.map((x) => x.slice()).sort((p, q) => (p[1] - q[1]) || (p[0] - q[0])),
    steps: st.steps,
  };
}

function pickAnchors(frames, segmentsOut) {
  const out = [];
  const add = (id, kind, frame, note) => {
    const fr = frames[frame];
    out.push({
      id, kind, frame, t_ms: frameToMs(frame, 60),
      seg: fr.seg, phase: fr.phase,
      level: fr.levelDef ? fr.levelDef.id : null,
      note,
    });
  };
  const segA = segmentsOut[0].blocks;
  const segB = segmentsOut[1].blocks;

  add('A01', 'boot', 0, '第 0 帧：录制起点（SEG A 首关入场）');
  add('A02', 'intro_mid', Math.floor((segA[0].start + segA[0].intro_end) / 2), 'SEG A 首关入场横幅中段');
  const aAct = segA[0].actions.filter((a) => a.type === 'key' && a.result === 'ok');
  add('A03', 'move_anim', aAct[0].frame + 4, '首关第一次推/走动作的滑动动画中段（t=+4 帧）');
  const aMouse = segA[0].actions.find((a) => a.type === 'mouse') || segA.flatMap((b) => b.actions).find((a) => a.type === 'mouse');
  add('A04', 'undo_click', aMouse.frame, '鼠标点击「撤销」按钮的那一帧（鼠标事件坐标同名）');
  const fSolvedA = findSolvedFrame(frames, segA[0]);
  add('A05', 'clear', settle(fSolvedA), `SEG A 首关通关定格帧：逻辑通关事件帧为 ${fSolvedA}（该帧末步动画 k=0，箱体还画在旧格），+8 帧落位后取帧`);
  const blkA5 = segA[Math.min(4, segA.length - 1)];
  add('A06', 'level_intro_mid', Math.floor((blkA5.start + blkA5.intro_end) / 2), `SEG A 第 ${blkA5.levelIdx + 1} 关入场横幅中段`);
  add('A07', 'transition', 3610, '两段之间的 1 秒转场标注卡（frames 3600–3659）');
  add('A08', 'seg_b_intro_mid', Math.floor((segB[0].start + segB[0].intro_end) / 2), 'SEG B 首关入场横幅中段');
  const blkB2 = segB[Math.min(1, segB.length - 1)];
  const bAct = blkB2.actions.filter((a) => a.type === 'key' && a.result === 'ok');
  add('A09', 'move_anim', bAct[Math.min(2, bAct.length - 1)].frame + 4, `SEG B 第 ${blkB2.levelIdx + 1} 关垫步动作的滑动动画中段`);
  const bMouse = segB.flatMap((b) => b.actions).find((a) => a.type === 'mouse');
  add('A10', 'undo_click', bMouse.frame, 'SEG B 第一次鼠标点击「撤销」按钮的那一帧');
  const fSolvedB = findSolvedFrame(frames, blkB2);
  add('A11', 'clear', settle(fSolvedB), `SEG B 第 ${blkB2.levelIdx + 1} 关通关定格帧：逻辑通关事件帧为 ${fSolvedB}，+8 帧落位后取帧`);
  add('A12', 'last_frame', 7199, '最后一帧（帧 7199，t=119983ms）');
  return out;
}

// 逻辑通关发生在关键帧上，此时末步滑动动画刚好 k=0（箱子还画在旧格）。
// 取 +ANIM_FRAMES 帧作为「通关定格帧」，画面上最后一箱才真正落在目标点上。
function settle(f) {
  return f + ANIM_FRAMES;
}

function findSolvedFrame(frames, block) {
  for (let f = block.intro_end; f < block.outro_start + 1; f++) {
    if (frames[f].state && frames[f].state.solved) return f;
  }
  throw new Error('no solved frame for ' + block.levelId);
}

main();
