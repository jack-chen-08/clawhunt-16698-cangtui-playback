// test_04 —— 相位 / 动作槽 / 动画窗：块首尾相接，动作落在 intro_end + i*12
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLib, smallTrajectory, loadFixtures } from './helpers.mjs';

const fx = loadFixtures();

test('相位序列与动作槽一致（intro → play → outro，无洞无重叠）', async () => {
  const { makeLevel } = await loadLib('generator');
  const { buildTimeline } = await loadLib('playback');
  const lvs = fx.levels.slice(0, 2).map((f) => makeLevel(f.seed, f.index, fx.opts));
  const defs = lvs.map((lv, i) => ({
    id: `X-L${i}`, cols: lv.cols, rows: lv.rows, walls: lv.walls,
    boxes: lv.boxes, targets: lv.targets, player: lv.player, optimalLen: lv.optimalLen,
  }));
  const traj = smallTrajectory(defs, lvs.map((lv) => lv.optimalDirs));
  const frames = buildTimeline(traj);

  // 每个块：start..intro_end 是 intro；outro_start..end 是 outro；中间全是 play
  for (const lvBlk of traj.segments[0].levels) {
    for (let f = lvBlk.start; f < lvBlk.end; f++) {
      const want = f < lvBlk.intro_end ? 'intro' : f >= lvBlk.outro_start ? 'outro' : 'play';
      assert.equal(frames[f].phase, want, `帧 ${f} 相位应为 ${want}，实际 ${frames[f].phase}`);
      assert.equal(frames[f].levelDef.id, lvBlk.def.id, `帧 ${f} 关卡归属错`);
    }
  }
  // 块首尾相接 + 覆盖全片
  let prevEnd = 0;
  for (const b of traj.segments[0].levels) {
    assert.equal(b.start, prevEnd, `块 ${b.def.id} 起点未与上一块末相接`);
    prevEnd = b.end;
  }
  assert.equal(prevEnd, traj.meta.total_frames, '块未铺满全片帧区间');
});

test('动画窗：每个动作帧起，连续 8 帧带 anim，第 9 帧起消失', async () => {
  const { makeLevel } = await loadLib('generator');
  const { buildTimeline, ANIM_FRAMES } = await loadLib('playback');
  const lv = makeLevel(fx.levels[0].seed, fx.levels[0].index, fx.opts);
  const def = {
    id: 'X-L0', cols: lv.cols, rows: lv.rows, walls: lv.walls,
    boxes: lv.boxes, targets: lv.targets, player: lv.player, optimalLen: lv.optimalLen,
  };
  const traj = smallTrajectory([def], [lv.optimalDirs]);
  const frames = buildTimeline(traj);
  assert.equal(ANIM_FRAMES, 8, 'ANIM_FRAMES 应为 8');
  for (const a of traj.actions) {
    for (let t = 0; t < ANIM_FRAMES; t++) {
      assert.ok(frames[a.frame + t].anim, `动作帧 ${a.frame} 之后第 ${t} 帧应有 anim`);
    }
    assert.equal(frames[a.frame + ANIM_FRAMES].anim, null, `动作帧 ${a.frame} 之后第 9 帧应停动画`);
  }
});
