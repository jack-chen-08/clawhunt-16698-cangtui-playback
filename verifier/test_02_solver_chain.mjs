// test_02 —— 求解器标注链：每步后的最短剩余步数必须与 oracle 一致，且沿最优路径每步 -1
// 断言按隐藏夹具逐条拆开：4 条关卡链 + 1 条撤销 + 1 条 tinyLevel = 6 条。
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLib, loadFixtures, viewOf, tinyLevel } from './helpers.mjs';
import { oracleShortest } from './oracle_model.mjs';

const fx = loadFixtures();

for (const f of fx.levels) {
  test(`隐藏关卡 ${f.id}：从初态沿最优路径推进，剩余最短步数每步 -1，末态 0`, async () => {
    const { makeLevel } = await loadLib('generator');
    const { createState, tryMove } = await loadLib('rules');
    const { shortest } = await loadLib('solver');
    const lv = makeLevel(f.seed, f.index, fx.opts);
    const st = createState(lv);
    let expect = oracleShortest(viewOf(lv)).dist;
    for (let i = 0; i < lv.optimalDirs.length; i++) {
      const d = lv.optimalDirs[i];
      const before = shortest({
        cols: lv.cols, rows: lv.rows, walls: lv.walls,
        boxes: st.boxes.map((b) => b.slice()), targets: lv.targets, player: st.player.slice(),
      }).dist;
      assert.equal(before, expect, `${f.id} step${i}: 标注 ${before} != oracle ${expect}`);
      const r = tryMove(st, d);
      assert.equal(r.ok, true, `${f.id} step${i}: 最优方向被拒 ${d}`);
      expect -= 1;
    }
    assert.equal(st.solved, true, `${f.id}: 走完最优序列未通关`);
    assert.equal(st.steps, oracleShortest(viewOf(lv)).dist, `${f.id}: 步数 != 最优`);
  });
}

test('撤销：走错一步再撤销，状态精确回到上一步（步数/推箱/坐标/通关位）', async () => {
  const { createState, tryMove, undoMove, legalDirs } = await loadLib('rules');
  const lv = tinyLevel();
  const st = createState(lv);
  assert.equal(st.solved, false);
  const before = JSON.stringify({ p: st.player, b: st.boxes, s: st.steps, u: st.pushes });
  const cands = legalDirs(st).filter((d) => d !== 'left');
  assert.ok(cands.length > 0, 'tinyLevel 应当有非最优可行方向');
  const r = tryMove(st, cands[0]);
  assert.equal(r.ok, true);
  assert.equal(st.steps, 1);
  const u = undoMove(st);
  assert.equal(u.ok, true, '撤销应成功');
  assert.equal(JSON.stringify({ p: st.player, b: st.boxes, s: st.steps, u: st.pushes }), before,
    '撤销后状态未精确回到上一态');
});

test('tinyLevel：最短解 = 1 步（左推），与 oracle 一致', async () => {
  const lv = tinyLevel();
  const { shortest } = await loadLib('solver');
  const c = shortest({ ...lv });
  const o = oracleShortest(lv);
  assert.equal(o.dist, 1, 'oracle 自己算错了？');
  assert.equal(c.dist, 1, '候选 shortest 对 tinyLevel 应得 1');
  assert.deepEqual(c.dirs, ['left']);
});
