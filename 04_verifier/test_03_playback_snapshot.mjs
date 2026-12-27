// test_03 —— 逐帧状态必须是「当时」的快照（F2 缺陷在此暴露：帧里存可变状态引用 ⇒ 早期帧全变末态）
// 断言拆细：首帧 / 末帧 / 逐帧 steps-pushes / 逐帧 player-boxes / 快照不可变 / 三段 t_ms = 8 条。
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLib, smallTrajectory, viewOf, loadFixtures } from './helpers.mjs';
import { oracleReplay } from './oracle_model.mjs';

const fx = loadFixtures();

async function buildSmall() {
  const { makeLevel } = await loadLib('generator');
  const lv = makeLevel(fx.levels[0].seed, fx.levels[0].index, fx.opts);
  const def = {
    id: 'X-L0', cols: lv.cols, rows: lv.rows, walls: lv.walls,
    boxes: lv.boxes, targets: lv.targets, player: lv.player, optimalLen: lv.optimalLen,
  };
  const traj = smallTrajectory([def], [lv.optimalDirs]);
  const { buildTimeline, decorateFrames } = await loadLib('playback');
  const frames = decorateFrames(buildTimeline(traj), traj);
  return { lv, traj, frames };
}

test('第 0 帧为 intro 相位且 steps = 0（不是末态倒灌）', async () => {
  const { frames } = await buildSmall();
  assert.equal(frames[0].phase, 'intro', '第 0 帧应为 intro 相位');
  assert.equal(frames[0].state.steps, 0, '第 0 帧 steps 必须是 0（若等于最终步数，说明帧里存的是可变状态引用）');
});

test('末帧为通关态', async () => {
  const { frames } = await buildSmall();
  assert.equal(frames[frames.length - 1].state.solved, true, '末帧应为通关态');
});

test('逐帧 steps / pushes 与 oracle 重放一致', async () => {
  const { lv, frames } = await buildSmall();
  const rep = oracleReplay(viewOf(lv), lv.optimalDirs);
  let idx = 0;
  for (const a of frames.filter((f) => f.anim && f.anim.t === 0)) {
    idx += 1;
    const f = a.f + 1;
    assert.equal(frames[f].state.steps, rep.steps[idx], `帧 ${f}: steps ${frames[f].state.steps} != oracle ${rep.steps[idx]}`);
    assert.equal(frames[f].state.pushes, rep.pushes[idx], `帧 ${f}: pushes 不一致`);
  }
});

test('逐帧玩家坐标 / 箱子位置与 oracle 重放一致', async () => {
  const { lv, frames } = await buildSmall();
  const rep = oracleReplay(viewOf(lv), lv.optimalDirs);
  let idx = 0;
  for (const a of frames.filter((f) => f.anim && f.anim.t === 0)) {
    idx += 1;
    const f = a.f + 1;
    assert.deepEqual(frames[f].state.player, rep.positions[idx][0], `帧 ${f}: 玩家坐标不一致`);
    assert.deepEqual(
      frames[f].state.boxes.map((b) => b.join(',')).sort(),
      rep.positions[idx][1].map((b) => b.join(',')).sort(),
      `帧 ${f}: 箱子位置不一致`,
    );
  }
});

test('相邻动作之间的帧状态互不串味（快照不可变）', async () => {
  const { frames } = await buildSmall();
  const playFrames = frames.filter((f) => f.phase === 'play');
  const seen = new Set();
  let prev = -1;
  for (const fr of playFrames) {
    assert.ok(fr.state.steps >= prev, `帧 ${fr.f}: steps 回退（${fr.state.steps} < ${prev}）`);
    prev = fr.state.steps;
    seen.add(fr.state.steps);
  }
  assert.ok(seen.size >= 3, `play 段应能看到多个不同 steps（实际 ${seen.size} 个），否则说明状态被末态覆盖`);
});

test('t_ms 是帧号的纯函数（intro 段）', async () => {
  const { frames } = await buildSmall();
  const intro = frames.filter((f) => f.phase === 'intro');
  assert.ok(intro.length > 0, '应有 intro 帧');
  for (const fr of intro) {
    assert.equal(fr.t_ms, Math.round((fr.f * 1000) / 60), `帧 ${fr.f} t_ms 口径错`);
  }
});

test('t_ms 是帧号的纯函数（play 段）', async () => {
  const { frames } = await buildSmall();
  const play = frames.filter((f) => f.phase === 'play');
  assert.ok(play.length > 0, '应有 play 帧');
  for (const fr of play) {
    assert.equal(fr.t_ms, Math.round((fr.f * 1000) / 60), `帧 ${fr.f} t_ms 口径错`);
  }
});

test('t_ms 是帧号的纯函数（outro 段）', async () => {
  const { frames } = await buildSmall();
  const outro = frames.filter((f) => f.phase === 'outro');
  assert.ok(outro.length > 0, '应有 outro 帧');
  for (const fr of outro) {
    assert.equal(fr.t_ms, Math.round((fr.f * 1000) / 60), `帧 ${fr.f} t_ms 口径错`);
  }
});
