# TASK · 16698《仓推》游玩轨迹工程 · 两处缺陷定点修复（B3 游戏评测素材 · 独立中型 · 困难）

> 交付物：一套「独立中型项目 · 游玩轨迹」材料的可判分任务包。
> 你拿到的是**带缺陷的起始工程** `02_starter/`（= `starter/`，逐字节同源），
> 要做的是**按症状把两处缺陷修好**，让独立判分器 39/39 全绿。

## 一、你手上有什么

| 路径 | 是什么 |
|---|---|
| `02_starter/`（`starter/`） | 起始工程：`src/lib/*.js` 八个模块 + `src/*.html` + `src/main.js` + `src/record.js` + `tools/` + `tests/` + `segments.json`。**含 F1、F2 两处缺陷**，可独立运行，别改 `tools/` `tests/` 的断言口径 |
| `02_input/` | 输入素材：`种子与录制参数.md`（两个种子与全部常数）、`关卡设计.md`（生成算法 + 16 关参数表）、`缺陷现场.md`（两处缺陷的现场与复现命令）、`隐藏夹具口径.md`（判分夹具为什么选它） |
| `docs/SPEC.md` | 交付口径与已知边界（时空口径、7200 帧/120s 的分段、采样网格） |
| `docs/RUBRIC.md` | 39 条断言的分值与通过线 |
| `docs/BLOCKING_CRITERIA.md` | 8 条一票否决项 |

## 二、要做什么（两处缺陷，按症状定位，不给你行号）

### 症状 S1 · ASCII 归档会丢目标点

- 现象：把一关导出成 ASCII（`levelToAscii(level)`，`src/lib/generator.js`）后再读回来，**目标点比箱子少一个**；
  只在「玩家初始正站在目标点上」的关卡出现。
- 期望口径：ASCII 是关卡的无损归档 —— 墙 `#`、地板空格、目标 `.`、箱子 `$`、箱子落位 `*`、玩家 `@`、**玩家站目标 `+`**；
  同一份关卡数据导出的 ASCII 必须能完整还原 `walls / boxes / targets / player`。

### 症状 S2 · 逐帧画面「还没走就已经通关」

- 现象：`buildTimeline(traj)`（`src/lib/playback.js`）产出的逐帧描述里，**每一帧的 `state.steps` 都等于末态的步数**；
  前面几十帧显示的是最终局面（把所有帧画出来会看到「瞬间通关」）。
- 期望口径：每一帧的 `state` 必须是**该帧时刻**的不可变快照；相邻动作之间互不串味；
  `t_ms = round(frame × 1000 / 60)` 是帧号的纯函数。

### 不许破坏的契约（本来是对的，别改坏）

`shortest()` 必须给最短步数（步 = 方向键）；撤销须精确回滚；相位 `intro → play → outro` 连续无洞无重叠；
每个动作帧起连续 `ANIM_FRAMES=8` 帧带 `anim`，第 9 帧起消失；`levelScore` 公式与「每关通关只计一次」。

## 三、怎么判（唯一口径）

```bash
# 在包根（本目录的上一层）
python3 04_verifier/run_verifier.py 02_starter        # 起始态：32 passed / 7 failed，resolved=False
python3 04_verifier/run_verifier.py 03_reference      # 参考解：39 passed / 0 failed，resolved=True
python3 04_verifier/run_verifier.py <你的工程目录>     # 判你自己改完的
```

- 判分器 39 条断言（`04_verifier/test_01…test_05`），**只看你 `src/lib/` 的导出函数返回值**，
  期望值一律来自独立 oracle `04_verifier/oracle_model.mjs`（自有 BFS + 自有重放，不 import 你的实现）；
- 隐藏夹具 `04_verifier/hidden_fixtures.json`（4 个种子关 + 3 个手搭小图）不在起始工程里，不要去找、不要去猜；
- 评分：`score = 100 × passed / 39`；**放行线是全绿（`resolved=True`），不接受 85 分算过**；
- 一票否决 8 条见 `docs/BLOCKING_CRITERIA.md`：判分器不独立 / 变异体全绿 / 等价实现挂 / 参考解不绿 /
  起始工程竟然全绿 / 夹具泄漏进 starter / 四态证据缺 / 含真实个人信息或第三方付费素材。

## 四、约束

- 纯自写、零第三方运行时依赖；不联网（`src/` 与 `play.html` 都不发网络请求）；不外链、不引 CDN；
- 只改 `src/lib/` 的代码，不改 `04_verifier/`、不改夹具、不改 `segments.json`；
- 不得在 `src/lib/` 里硬编码隐藏夹具的种子（`0xH1D*`）；
- 语言/运行时：Node ≥ 20（本包实测 v22.24.0，原生 ES Module）+ Python 3.12（判分入口只用标准库）。

## 五、四个态（交付前必须都测过，证据落 `evidence/`）

| 态 | 期望 | 判据 |
|---|---|---|
| `03_reference`（参考解） | 39 passed / 0 failed | `run_verifier.py 03_reference` exit 0 |
| `02_starter`（起始态） | 32 passed / 7 failed | exit 1 |
| 变异体（`mutants/m1_*`、`m2_*`） | 每个至少挂 1 条 | `python3 04_verifier/test_package.py` |
| 等价实现（`variants/alt_1`、`alt_2`） | 39 passed / 0 failed | 同上 |
| 空提交（`evidence/_empty_submission/`） | 0 passed / 39 failed，score 0.0 | `run_verifier.py evidence/_empty_submission` |

## 六、交付结构与格式说明

见包根 `README.md` 的目录树；素材包（也是本单真正要交的「游玩轨迹」）在 `cangtui_playback/`：
`video.mp4`（H.264 / 60fps / 7200 帧 / 120.000s / 1280×720）+ `events.jsonl` / `states.jsonl` / `solver_trace.jsonl`
+ `align_report.md`（12 锚点 × 4 列时间 + 误差）+ `scene.json` + `GAPS.md` + `PLAYTEST_REVIEW.md` + `PROVENANCE.md`。
同类可供量：**每 5 个工作日 3 件（独立中型 2 件、小品 1 件）**。
