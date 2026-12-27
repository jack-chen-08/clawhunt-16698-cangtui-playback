# 04_verifier 设计说明（DESIGN）

## 一、判分器边界（独立性声明）

- 判分器**不 import 候选实现来算期望值**：`oracle_model.mjs` 自带一份独立的 BFS（字符串键 + 朴素数组队列）与独立的「按方向序列重放」实现，走位/推箱/通关判定全部在 oracle 侧重写；
- 与候选的唯一耦合点是 `helpers.mjs` 的两处入口：`loadLib(name)`（动态 import 候选 `src/lib/*.js`）与 `TARGET` 环境变量（指哪个候选目录）；
- 判分不读候选的自评、不读候选的 `evidence/`，只看「候选模块的函数返回值」；
- 判分不联网、不写候选目录、不依赖候选的 `tools/`（录制/渲染管线不参与判分，避免「自己盘自己」）。

## 二、被测契约（题面 `task/TASK.md` 的机械版本）

候选必须提供 `src/lib/` 下的模块，导出以下函数且语义符合契约：

| 模块 | 导出 | 契约 |
|---|---|---|
| `generator.js` | `makeLevel(seed, index, opts)`、`levelToAscii(level)` | 同一 `(seed,index)` 必得同一关；`optimalLen/optimalDirs` 必须是最优（步=方向键）；ASCII 归档必须无损（玩家站目标写 `+`、箱子落位写 `*`） |
| `solver.js` | `shortest(state, {maxNodes})` | 返回 `{dist, dirs, nodes}`；`dist` = 最短步数；`dirs` 一条最优方向序列 |
| `rules.js` | `createState/tryMove/undoMove/legalDirs/isSolved` | 撤销须精确回到上一态（步数/推箱/坐标/通关位） |
| `playback.js` | `buildTimeline(traj)`、`decorateFrames(frames,traj)`、`frameToMs`、`levelScore`、`ANIM_FRAMES` | 逐帧 `state` 必须是**当时**状态的不可变快照；`t_ms = round(f×1000/60)`；相位 intro/play/outro 连续无洞；动作帧起连续 `ANIM_FRAMES=8` 帧带 `anim`；`score` 每关通关只计一次 |

## 三、用例与断言（39 条，文件 → 断言对象）

| 文件 | 条数 | 断言对象 | 能抓住什么 |
|---|---|---|---|
| `test_01_generator_oracle.mjs` | 16 | 4 个隐藏关卡各 3 条（最短步数、最优序列重放、ASCII 无损）+ 3 个合成例 ASCII 目标点 + 1 条三态字符 | **F1**（ASCII 丢目标）、求解器非最优、生成器不确定 |
| `test_02_solver_chain.mjs` | 6 | 4 个隐藏关卡逐个的剩余步数链（每步 −1）、撤销精确回滚、tinyLevel=1 步 | 求解器非最优、撤销栈错、剩余标注错 |
| `test_03_playback_snapshot.mjs` | 8 | 首帧 steps=0、末帧通关、逐帧 steps/pushes、逐帧玩家/箱子坐标、帧间不串味、t_ms 三段（intro/play/outro） | **F2**（共享可变状态引用）、时间基混用 |
| `test_04_layout_phases.mjs` | 5 | 2 关逐关相位与归属、块首尾相接、块铺满全片、动画窗 8 帧 | 块重叠/留洞、动画窗失效 |
| `test_05_scoring.mjs` | 4 | `levelScore` 公式与边界、score 单调不减、末帧累计 2000、solvedLevels=2 | 计分错、重复计分 |

合计 **39 条**（TAP 里 `ok N -` 计数）。按隐藏夹具逐条拆开（不是把一条断言拆成几份凑数：每个夹具、每个相位段、每个计分性质各一条，失败时报出的用例名直接指到夹具/性质）。

## 四、隐藏夹具（`hidden_fixtures.json`，不在 starter 里）

| 夹具 | 用途 |
|---|---|
| HF-1 `0xH1D1:2` | 常规两箱关（27 步） |
| HF-2 `0xH1D3:1` | **玩家初始站在目标点上** —— ASCII 必须是 `+`，直接打 F1 |
| HF-3 `0xH1D5:3` | 长解（31 步），验剩余步数链 |
| HF-4 `0xH1D8:1` | 短解（20 步），验边界 |
| SYN-1 | 6×5 一手通关（1 步）——验「最短=1」不被写成别的值 |
| SYN-2 | 玩家站目标的最小例子（期望 `(2,2)` 为 `+`） |
| SYN-3 | 箱子初始就在目标上（期望 `(3,1)` 为 `*`） |

夹具与 `tests/solve.py`（Python 独立复算）互不重叠：前者走 JS oracle，后者是 Python 侧另一份实现。

## 五、假阳性控制（variants）

| 变体 | 改了什么 | 期望 |
|---|---|---|
| `variants/alt_1` | `solver.js` 换写法（字符串键 + 数组队列 BFS + 扩展顺序 left/up/right/down）＋ `generator.js` 的 `levelToAscii` 改坐标集合查表 ＋ `playback.js` 快照改 `freezeState` 逐 key 复制 | 39/39 全绿（最优距离与扩展顺序无关） |
| `variants/alt_2` | `generator.js` 的 `levelToAscii` 改字符表谓词 ＋ `playback.js` 的 `snapOf` 改 JSON 往返深拷贝（快照语义不变） | 39/39 全绿 |

两者都从 `03_reference` 全量拷贝后叠加 `scripts/overlays/variant_*`（见 `add_four_states.py` 的 `--alts` 机制、`scripts/make_overlays.py` 的生成逻辑）。
等价实现的覆盖面刻意覆盖两条缺陷的修复点（F1 的 ASCII 三态、F2 的逐帧快照）＋求解器写法，避免「只认一种写法」的假阳性。

## 六、变异体（`mutants/`，单点回退，必须被抓住）

| 变异体 | 回退点 | 期望 |
|---|---|---|
| `m1_ascii_loses_target` | 仅把 `src/lib/generator.js` 换回 `02_starter` 版（旧 `levelToAscii`） | `test_01` 的 ASCII 类断言挂（实测 3 条 FAIL） |
| `m2_frame_state_shared` | 仅把 `src/lib/playback.js` 换回 `02_starter` 版（帧里存可变状态引用） | `test_03` 的快照类断言挂（实测 4 条 FAIL） |

期望与实测见 `evidence/four_state_summary.txt`（由 `~/.clawhunt/tools/add_four_states.py` 生成）与 `evidence/mutants_summary.json`。

## 七、跑法与退出码

```bash
cd 04_verifier
python3 run_verifier.py 03_reference          # 0 = 全绿
python3 run_verifier.py 02_starter            # 1 = 有挂（预期）
python3 run_verifier.py --json out.json       # 缺省 TARGET=03_reference
TARGET=variants/alt_1 node --test test_*.mjs  # 直接跑 node --test
python3 test_package.py                       # 四态断言（test_package.py 同时是 pytest 可跑的验收自检）
```

`run_verifier.py` 只认 TAP 的 `ok N - / not ok N -` 行，**不看 node 的退出码**（避免 node 版本差异导致误判）。

## 八、已知不覆盖（诚实边界）

- 不验渲染像素（画面是不是「好看」、HUD 排版是否重叠）——那属于素材包侧 `tools/align_verify.py` 的 12 锚点解码帧比对与 `tests/check_video.py` 的规格断言；
- 不验 `tools/record.mjs` 的证据文件产出（录制管线在素材包侧，由 `tests/check_evidence.py` 覆盖）；
- 不含人类试玩主观评价（见素材包 `PLAYTEST_REVIEW.md`，标注为自评审）。
