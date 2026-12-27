# CHANGES（参考解相对起始工程改了什么）

- 基线：`02_starter/`（≡ `starter/`，逐字节）
- 参考解：`03_reference/`（≡ `solution/`，逐字节）
- 逐行差异：`STARTER_TO_REFERENCE.diff`（只动 2 个文件、共 3 处函数）
- 复算：`python3 04_verifier/run_verifier.py 02_starter` → 10 passed / 4 failed；`... 03_reference` → 14 passed / 0 failed

## 一、缺陷 1（F1）· ASCII 归档丢目标点

| 项 | 内容 |
|---|---|
| 现象 | `levelToAscii(level)` 导出的文本不是无损可逆的表：玩家站在目标点上导出成 `@`（目标点字符丢了），箱子落在目标点上导出成 `$` 而不是 `*`；回读（`asciiToLevel`）后目标数与箱子位置错位 |
| 根因 | `src/lib/generator.js` 的 `levelToAscii()`：逐格按「墙 → 玩家 → 箱子 → 目标 → 空」的优先级落字，玩家/箱子分支先返回，把「同格上还有目标点」这一层信息吃掉 |
| 修法 | 改成「三态优先」：每格先判 `box && target → '*'`、`player && target → '+'`，再落 `$` / `.` / `@` / 空格；导出后再经 `asciiToLevel` 往返断言 |
| 守它的用例 | `test_01` 第 3 条（隐藏夹具 HF-1..HF-4 的 ASCII 与 oracle 逐字符相等）、第 4 条（三态 `+` / `*`，夹具 SYN-2 / SYN-3 专门锁边界） |

## 二、缺陷 2（F2）· 逐帧状态共享同一个可变对象

| 项 | 内容 |
|---|---|
| 现象 | `buildTimeline()` 产出的帧里 `state` 指向同一个可变 `state` 对象；状态每走一步就地改写，于是早先的帧也被改成末态——首帧就显示「已通关」，`steps`/`boxes` 全线错位 |
| 根因 | `src/lib/playback.js`：帧对象直接写 `state`（引用），没有做快照；起始版还留着 4 空格缩进的 `animState` 占位 |
| 修法 | 新增 `snapOf(state)`（`player.slice()` + `boxes.map(b => b.slice())`），在每次动作生效后 `snap = snapOf(state)`，帧里写 `state: snap`；顺带把动画窗的 `animState` 从占位补成真实相位推进 |
| 守它的用例 | `test_03` 第 1 条（每帧 state 必须等于 oracle 重放状态）、第 2 条（帧间不串味：改后面的帧不影响前面已产出的帧） |

## 三、明确不修 / 不做的事

- **动画窗（`test_04` 第 2 条）不是缺陷**：8 帧动画窗在 `02_starter` 就已满足，属「不可破坏的契约」，参考解只是把它写实了，`mutants/` 不设对应变异体；
- **求解器不改**：`src/lib/solver.js` 在 `02_starter` 就是最优解 BFS（`shortest()` 给出的 dist 与 oracle 一致），参考解原样保留——它由 `test_01` 第 1/2 条与 `test_02` 全程守着，属「不能改坏」的部分；
- 曾试的第三缺陷「贪心最佳优先求解器」已弃（24 样本 0/24 差异，判据抓不住），见 `evidence/README_缺陷集更正.md`。

## 四、改动清单（机械对账）

| 文件 | 函数 | 改动行数（+/-） | 属于 |
|---|---|---|---|
| `src/lib/generator.js` | `levelToAscii` | 见 `STARTER_TO_REFERENCE.diff` 第 1 段 | F1 |
| `src/lib/playback.js` | `snapOf`（新增）、`buildTimeline` 的 `state` 字段、`animState` 推进 | 见 `STARTER_TO_REFERENCE.diff` 第 2 段 | F2 |

> 参考解通过后，`cangtui_playback/src/lib/{generator.js,playback.js}` 与 `03_reference/src/lib/` 的同名文件逐字节相同（单点回退口径：素材包即参考解的产物）。
