# RUBRIC（评分细则）

## 一、分值结构

| 项 | 权重 | 说明 |
|---|---|---|
| 隐藏关卡最短步数与最优序列（`test_01` 逐关卡 8 条） | 8/39 | 求解器必须给最短步数；非最优即挂 |
| ASCII 无损与三态字符（`test_01` 逐夹具 8 条） | 8/39 | **F1 判据点**：玩家站目标写 `+`、箱子落位写 `*` |
| 剩余步数链与撤销（`test_02` 6 条） | 6/39 | 每步剩余最优 −1；撤销精确回滚；tinyLevel 最短=1 |
| 逐帧状态快照（`test_03` 8 条） | 8/39 | **F2 判据点**：帧状态=当时状态；帧间不串味；`t_ms` 口径 |
| 相位/动作槽/动画窗（`test_04` 5 条） | 5/39 | **契约项**：8 帧动画窗在起始工程已具备，不是缺陷、不设变异体（详见 `docs/VERIFIER_REVIEW.md` 的缺陷集更正） |
| 计分（`test_05` 4 条） | 4/39 | 公式 + 每关一次 |

`score = 100 × passed / 39`；`resolved = (failed == 0 and tests == 39)`。

## 二、通过线

- **resolved（放行）**：39/39，0 failed；
- **部分分**：按上式折算，最低 0 分；`02_starter` 起始工程实测 32/39 = 82.05（不通过）；
- 门限 85.0 仅用于内部预警，**放行线是全绿**（`resolved`），不接受「85 分也算过」。

## 三、判分口径（怎么算「对」）

1. 只比对**函数返回值**：`shortest().dist/dirs`、`levelToAscii()` 文本、`buildTimeline()` 的帧对象、`levelScore()`；
2. 期望值一律来自 `04_verifier/oracle_model.mjs`（独立实现），不引用候选的任何中间结果；
3. 比较用集合/排序后的等价比较（如坐标用 `x,y` 排序拼接），避免「顺序不同即判错」的假阳性；
4. 任一断言挂了，该条 0 分，其余照常记分（不连坐）。

## 四、复算

```bash
cd 04_verifier && python3 run_verifier.py 03_reference --json /tmp/ref.json   # 39/39
cd 04_verifier && python3 run_verifier.py 02_starter  --json /tmp/st.json    # 32/39（不通过）
```
