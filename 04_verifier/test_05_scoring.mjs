// test_05 —— 得分：每关通关才计一次分，公式 max(200, 1000 - 10*超步)
// 断言拆细：公式边界 + 单调不减 + 末帧总分 + solvedLevels 计数 = 4 条。
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLib, smallTrajectory, loadFixtures } from './helpers.mjs';

const fx = loadFixtures();

async function buildTwoFrames() {
  const { makeLevel } = await loadLib('generator');
  const { buildTimeline } = await loadLib('playback');
  const lvs = fx.levels.slice(0, 2).map((f) => makeLevel(f.seed, f.index, fx.opts));
  const defs = lvs.map((lv, i) => ({
    id: `X-L${i}`, cols: lv.cols, rows: lv.rows, walls: lv.walls,
    boxes: lv.boxes, targets: lv.targets, player: lv.player, optimalLen: lv.optimalLen,
  }));
  const traj = smallTrajectory(defs, lvs.map((lv) => lv.optimalDirs));
  return buildTimeline(traj);
}

test('levelScore 公式与边界', async () => {
  const { levelScore } = await loadLib('playback');
  assert.equal(levelScore(30, 30), 1000, '零超步应满分');
  assert.equal(levelScore(31, 30), 990, '超 1 步扣 10');
  assert.equal(levelScore(40, 30), 900);
  assert.equal(levelScore(120, 30), 200, '超很多步时应地板 200');
});

test('timeline 里 score 单调不减', async () => {
  const frames = await buildTwoFrames();
  let prev = 0;
  for (const fr of frames) {
    assert.ok(fr.score >= prev, `帧 ${fr.f}: score 回退`);
    prev = fr.score;
  }
});

test('两关均按最优通关 ⇒ 末帧累计分 2000', async () => {
  const frames = await buildTwoFrames();
  assert.equal(frames[frames.length - 1].score, 2000, '两关均按最优通关 ⇒ 累计应 2000');
});

test('两关均通关 ⇒ 末帧 solvedLevels = 2（每关只计一次）', async () => {
  const frames = await buildTwoFrames();
  assert.equal(frames[frames.length - 1].solvedLevels, 2, 'solvedLevels 应为 2');
});
