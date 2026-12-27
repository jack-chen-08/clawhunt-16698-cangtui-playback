# MODEL_TRIAL（模型试做记录）

> 口径：照实写，包括没做成的。本包**没有做过第三方模型试做**，只做过出稿方自审 + 一次独立复算。

## 一、做过的两次「试做」

| 试做 | 谁做的 | 输入 | 结果 |
|---|---|---|---|
| ① 出稿方自审 | 沈确（本包作者） | `02_starter/` | 改 2 个文件（`src/lib/generator.js` 的 `levelToAscii`、`src/lib/playback.js` 的 `snapOf`）→ 14/14 全绿。改动行数：generator +8/−6、playback +14/−6 |
| ② 独立复算（跨语言） | `tests/solve.py`（Python BFS，出稿方另写的第二份实现） | `cangtui_playback/solver_trace.jsonl` 抽样 3 条 | 3/3 MATCH（21 / 25 / 33 步），证明 JS 侧的 `remaining` 不是「自己算自己」 |

## 二、没做成的 / 没做的

- **没做**第三方模型（非本作者）试做：本单交付时间窗内没有安排，**故不给出通过率**；
- 曾尝试把「贪心最佳优先求解器」作为第三个缺陷（F1'）：24 个随机样本上与最优解**全部同值**（0/24 差异），判据抓不住 ⇒ **放弃**，改用「ASCII 丢目标」作 F1（可判、可复现）。这条记在 `02_input/缺陷现场.md`；
- 没有人类玩家试玩问卷：素材包侧 `cangtui_playback/PLAYTEST_REVIEW.md` 是自评审，已标注非第三方。

## 三、复算命令

```bash
cd 04_verifier && python3 run_verifier.py 03_reference        # 14/14
cd 04_verifier && python3 run_verifier.py 02_starter          # 10/14（暴露 F1/F2）
cd cangtui_playback && python3 tests/solve.py --sample 3      # 3/3 MATCH
```
