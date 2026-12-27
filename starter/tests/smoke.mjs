// starter 自带冒烟：能生成一关、能按自己给的解走通（证明「工程能跑」，不代表达标）
import { makeLevel } from '../src/lib/generator.js';
import { createState, tryMove } from '../src/lib/rules.js';

const lv = makeLevel('0xSMOKE', 0, { nBoxes: 2, nWalls: 10, minLen: 12, maxLen: 46, maxNodes: 80000, maxAttempts: 200 });
const st = createState(lv);
for (const d of lv.optimalDirs) {
  const r = tryMove(st, d);
  if (!r.ok) { console.error('smoke: move rejected', d); process.exit(1); }
}
if (!st.solved) { console.error('smoke: not solved'); process.exit(1); }
console.log(`smoke OK: ${lv.id} optimalLen=${lv.optimalLen} steps=${st.steps} pulls=${st.pushes}`);
