# VERIFIER_REVIEW（判分器自查与人审记录）

评审人：沈确（出稿方自审，2026-12-27）。**这是自审，不是第三方复核**——第三方复核请按下面「复核清单」逐条打勾即可。

## 一、独立性自查（对应 BC-1）

| 检查 | 结果 | 证据 |
|---|---|---|
| `oracle_model.mjs` 是否 import 候选 | 否（只 import 自身常量） | `grep -n "^import" 04_verifier/oracle_model.mjs` → 空 |
| `test_*.mjs` 是否 import 候选的 solver 来算期望 | 否：期望值全部由 `oracleShortest()` / `oracleReplay()` 给出 | 见 `test_01`、`test_02`、`test_03` |
| 判分是否看候选自评/证据文件 | 否：只读函数返回值与 `TARGET` 目录 | `run_verifier.py` 全文 |
| 判分是否联网 / 写候选目录 | 否 | 代码无网络调用；只读 | 

> 注：`tools/solve.py`（素材包侧）是**第二份独立实现**（Python BFS），与 JS oracle 互不引用；两边对同一状态算出同一个 `remaining` 数（见 `evidence/solve_py_sample.txt`）。

## 二、判据是否真能抓到缺陷（四态实测）

| 靶子 | 期望 | 实测（39 条断言） | 命中/未命中 |
|---|---|---|---|
| `03_reference` | 全绿 | 39 passed / 0 failed | ✅ |
| `02_starter` | 必挂 | 32 passed / 7 failed（F1 侧 3 条：HF-2 ASCII / SYN-2 ASCII / 三态字符；F2 侧 4 条：首帧 steps=0 / steps-pushes / 玩家箱子坐标 / 快照不串味） | ✅ 抓住 F1 + F2 |
| `mutants/m1_ascii_loses_target` | 必挂 | 见 `evidence/four_state_summary.txt` | ✅ |
| `mutants/m2_frame_state_shared` | 必挂 | 同上 | ✅ |
| `variants/alt_1`（solver/generator/playback 三处换写法） | 全绿 | 见 `evidence/four_state_summary.txt` | ✅ 假阳性 0 |
| `variants/alt_2`（ASCII 字符表 + 快照 JSON 往返） | 全绿 | 同上 | ✅ 假阳性 0 |

> 缺陷集口径：本题缺陷为 **F1（ASCII 丢目标）+ F2（帧状态共享可变引用）两条**，与 `02_starter` 的实测挂钩一致（挂 7 条：F1 3 条 + F2 4 条）。
> 动画窗（`test_04` 第 5 条）起始工程本就具备，属「不可破坏的契约」，不是缺陷，也没有单独做变异体。此更正同时记在 `evidence/README_缺陷集更正.md`。
