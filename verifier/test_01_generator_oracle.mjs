// test_01 —— 生成器 / ASCII 归档：候选必须与独立 oracle 同口径（F1 缺陷在此暴露）
// 断言按隐藏夹具逐条拆开（每个关卡 / 每个合成例各一条），便于定位到具体夹具。
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLib, loadFixtures, viewOf } from './helpers.mjs';
import { oracleShortest, oracleReplay, parseAscii } from './oracle_model.mjs';

const fx = loadFixtures();
const key = (a) => a.map((p) => p.join(',')).sort().join(' ');

for (const f of fx.levels) {
  test(`隐藏关卡 ${f.id}：候选 shortest 的最短步数 == oracle BFS`, async () => {
    const { makeLevel } = await loadLib('generator');
    const { shortest } = await loadLib('solver');
    const lv = makeLevel(f.seed, f.index, fx.opts);
    const v = viewOf(lv);
    const o = oracleShortest(v);
    const c = shortest(v);
    assert.equal(c.dist, o.dist, `${f.id}: candidate ${c.dist} != oracle ${o.dist}`);
    assert.equal(lv.optimalLen, o.dist, `${f.id}: optimalLen ${lv.optimalLen} != oracle ${o.dist}`);
  });

  test(`隐藏关卡 ${f.id}：最优方向序列按 oracle 规则重放能通关且步数等于最优`, async () => {
    const { makeLevel } = await loadLib('generator');
    const lv = makeLevel(f.seed, f.index, fx.opts);
    const o = oracleShortest(viewOf(lv));
    assert.equal(lv.optimalDirs.length, o.dist, `${f.id}: 方向序列长度 != 最优`);
    // 用 oracle 的重放核验（不依赖候选的 rules）
    const rep = oracleReplay(viewOf(lv), lv.optimalDirs);
    assert.equal(rep.solved[rep.solved.length - 1], true, `${f.id}: 按候选方向走完未通关`);
  });

  test(`隐藏关卡 ${f.id}：ASCII 归档不丢信息（目标点 / 箱子 / 玩家）`, async () => {
    const { makeLevel, levelToAscii } = await loadLib('generator');
    const lv = makeLevel(f.seed, f.index, fx.opts);
    const p = parseAscii(levelToAscii(lv));
    assert.equal(key(p.targets), key(lv.targets), `${f.id}: ascii 目标点与关卡数据不一致`);
    assert.equal(key(p.boxes), key(lv.boxes), `${f.id}: ascii 箱子与关卡数据不一致`);
    assert.deepEqual(p.player, lv.player, `${f.id}: ascii 玩家位置不一致`);
  });
}

for (const s of fx.synthetic) {
  test(`合成例 ${s.id}：ASCII 归档目标点不丢`, async () => {
    const { levelToAscii } = await loadLib('generator');
    const p = parseAscii(levelToAscii(s));
    assert.equal(key(p.targets), key(s.targets), `${s.id}: ascii 目标点丢失`);
  });
}

test('ASCII 三态字符：玩家站目标写 +，箱子落位写 *', async () => {
  const { levelToAscii } = await loadLib('generator');
  const s2 = fx.synthetic.find((x) => x.id === 'SYN-2');
  const rows2 = levelToAscii(s2).split('\n');
  assert.equal(rows2[2][2], '+', '玩家站在目标点 (2,2) 上应写成 +（不能只写 @ 把目标吃掉）');
  const s3 = fx.synthetic.find((x) => x.id === 'SYN-3');
  const rows3 = levelToAscii(s3).split('\n');
  assert.equal(rows3[1][3], '*', '箱子初始就在目标点 (3,1) 上应写成 *');
});
