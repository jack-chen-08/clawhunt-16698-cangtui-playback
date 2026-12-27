// helpers.mjs —— 定位候选目录（TARGET 环境变量）并按需动态载入候选模块。
// 判分器只从这里碰候选代码；oracle 侧一律走 oracle_model.mjs（不 import 候选）。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const VERIFIER_DIR = path.dirname(fileURLToPath(import.meta.url));
export const PKG_ROOT = path.resolve(VERIFIER_DIR, '..');

export function targetDir() {
  const t = process.env.TARGET || '03_reference';
  const abs = path.isAbsolute(t) ? t : path.resolve(PKG_ROOT, t);
  if (!fs.existsSync(path.join(abs, 'src', 'lib', 'solver.js'))) {
    throw new Error(`TARGET 目录缺 src/lib/solver.js：${abs}`);
  }
  return abs;
}

export async function loadLib(name) {
  const p = path.join(targetDir(), 'src', 'lib', `${name}.js`);
  return import(pathToFileURL(p).href);
}

export function loadFixtures() {
  return JSON.parse(fs.readFileSync(path.join(VERIFIER_DIR, 'hidden_fixtures.json'), 'utf8'));
}

// 候选关卡对象 → oracle 需要的纯数据视图
export function viewOf(lv) {
  return {
    cols: lv.cols, rows: lv.rows, walls: lv.walls,
    boxes: lv.boxes.map((b) => b.slice()),
    targets: lv.targets.map((t) => t.slice()),
    player: lv.player.slice(),
  };
}

// 造一条「极小 trajectory」（供 playback 类断言用）：块首尾相接，动作每 12 帧一个槽。
// 与 tools/record.mjs 的排版口径一致（INTRO/OUTRO/MOVE 用同一组常数），但规模缩到几十帧。
export function smallTrajectory(levelDefs, dirsPerLevel, { intro = 6, outro = 6, move = 12 } = {}) {
  const segments = [];
  const actions = [];
  let cursor = 0;
  const levels = [];
  levelDefs.forEach((def, li) => {
    const levelId = def.id;
    const dirs = dirsPerLevel[li];
    const start = cursor;
    const introEnd = start + intro;
    dirs.forEach((dir, i) => {
      actions.push({
        frame: introEnd + i * move,
        seg: 'X',
        levelId,
        levelIdx: li,
        slot: i,
        type: 'key',
        dir,
        key: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[dir],
        kind: 'optimal',
      });
    });
    const outroStart = introEnd + dirs.length * move;
    const end = outroStart + outro;
    levels.push({
      levelIdx: li, levelId, start, intro_end: introEnd, outro_start: outroStart, end, def,
    });
    cursor = end;
  });
  segments.push({
    index: 0, name: 'X', seed: '0xTEST', start_frame: 0, end_frame: cursor,
    transition_frames: 0, levels,
  });
  return {
    meta: {
      title: 'small', fps: 60, width: 1280, height: 720,
      total_frames: cursor, duration_ms: Math.round((cursor * 1000) / 60),
      anim_frames: 8, move_slot_frames: move, code_commit: null,
    },
    segments,
    actions,
  };
}

// 手搭一个小关卡（不依赖候选的生成器），用于确定性断言
export function tinyLevel() {
  return {
    id: 'TINY',
    cols: 6, rows: 5,
    walls: [
      '######',
      '#    #',
      '#    #',
      '#    #',
      '######',
    ],
    boxes: [[3, 2]],
    targets: [[2, 2]],
    player: [4, 2],
  };
}
