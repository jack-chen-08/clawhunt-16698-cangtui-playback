# 交付包 16698 ·《仓推》CANGTUI · B3 游玩轨迹（独立中型项目 · 困难）

一句话：**一个可判分的「游玩轨迹素材 + 定点修复」任务包** —— 起始工程含 2 处真缺陷，独立 oracle 判分器 39 条断言，
参考解 39/39 全绿、起始工程 32/39、两个等价实现假阳性 0、两个变异体各挂 3 条 / 4 条、空提交 0 分。

- 客户需求/AC 原文：`01_requirement/`（`需求原文.md`、`AC原文.md`、`题目详情.json`、`我方投标书_16698.md`、`验收口径.md`）
- 评判口径：`04_rubric/rubric.json` + `docs/RUBRIC.md`；一票否决：`docs/BLOCKING_CRITERIA.md`

## 一、30 秒上手（三条命令看结论）

```bash
cd ~/桌面/交付_16698
python3 04_verifier/run_verifier.py 03_reference   # 39 passed / 0 failed, score 100.0, exit 0
python3 04_verifier/run_verifier.py 02_starter     # 32 passed / 7 failed, score 82.05, exit 1（题有难度）
python3 04_verifier/test_package.py                # 四态断言一次性过：reference 绿 / starter 挂 / mutants 挂 / alts 绿
python3 scripts/run_evidence.py                    # 重算 evidence/ 全部 13 份基线证据（约 90 秒）
```

## 二、目录树（顶层）

```
~/桌面/交付_16698/
├── README.md                    ← 本文件（结构/口径/边界/可供量）
├── RUN_LOG.md                   交付与复跑时间线（做了什么、什么结论）
├── CHANGES.md                   参考解改了什么：症状 → 根因(文件+函数) → 修法 → 守它的用例
├── STARTER_TO_REFERENCE.diff    起始工程 → 参考解的逐行差异（101 行，只动 2 个文件）
├── 交付说明.md                  交付总述（素材包侧的口径与自证）
├── 01_requirement/              客户原文 + AC + 题目详情 + 投标书 + 验收口径
├── 02_input/                    输入素材：种子与录制参数 / 关卡设计（16 关参数表）/ 缺陷现场 / 隐藏夹具口径
├── 02_starter/  ≡ starter/      起始工程（逐字节同源，28 文件）——含 F1、F2 两处缺陷
├── 03_reference/ ≡ solution/    参考解（逐字节同源，28 文件）——39/39 全绿
├── 04_verifier/ ≡ verifier/     独立判分器：39 条断言 + oracle_model.mjs + hidden_fixtures.json
├── 04_rubric/                   rubric.json（6 维度 / 39 条 / 100 分）+ 判据映射.md（AC → 交付物 → 是/否判据）
├── 05_license/                  LICENSE + 授权说明.md + licenses/ + verify_log.txt
├── mutants/m1_ascii_loses_target, m2_frame_state_shared    两个变异体（单点回退 → 必须挂）
├── variants/alt_1, alt_2       两个等价实现（换写法 → 必须全绿，假阳性 0）
├── evidence/                    13 份基线证据 + INDEX.md + 四态 6 份 + mutants_summary.json + README_缺陷集更正.md
├── scripts/                     run_evidence.py（重算证据）、make_overlays.py、overlays/（等价实现覆盖层）
├── docs/                        SPEC / RUBRIC / BLOCKING_CRITERIA / VERIFIER_REVIEW / SOURCES_AND_LICENSES / MODEL_TRIAL
├── task/TASK.md                 给应试方的任务书（症状 + 判分命令 + 禁止改的契约）
└── cangtui_playback/            ← 交付物主体：游玩轨迹素材包（video + 四条证据 + 一个 git 仓库）
```

`cangtui_playback/` 内：`video.mp4`（6,165,182 B / 7200 帧 / 120.000s / h264 / 1280×720 / 60fps）、`events.jsonl`（1252 条）、
`states.jsonl`（238 条 / 每 500ms 一条）、`solver_trace.jsonl`（489 条）、`align_report.md`（12 锚点 × 4 时间轴）、
`scene.json`、`play.html`（单文件可玩版）、`GAPS.md`、`PLAYTEST_REVIEW.md`、`PROVENANCE.md`、`CHANGELOG.md`、
`history.bundle`（14 次提交全史）、`evidence/`（12 张锚点 PNG + `sha256_manifest.txt` 57 行 + `state_parity_report.md`）、
`src/` `tools/` `tests/` `run.sh`。采集口径与结构树详见 `cangtui_playback/README.md`。

## 三、判分口径（唯一口径）

- 39 条断言分 6 组：求解器 8 / ASCII 三态（F1）8 / 剩余步数链与撤销 6 / 逐帧快照（F2）8 / 相位·动作槽·动画窗 5 / 计分 4。
- `score = 100 × passed / 39`；`resolved = (failed == 0 and tests == 39)`。**放行线 = 全绿 39/39，85.0 只是内部预警线。**
- 判分器独立性：`oracle_model.mjs` 自带 0 import 独立 BFS 与重放；只经 `helpers.mjs` 的 `loadLib(name)` 触碰候选；
  不读候选自评、不读 `evidence/`；隐藏夹具（`0xH1D*` 等，`hidden_fixtures.json`）**不进 starter**。
- 缺陷集 = **F1**（`src/lib/generator.js` `levelToAscii` 丢目标点）+ **F2**（`src/lib/playback.js` 帧存可变 state 引用）两条。
  动画窗（`test_04` 第 5 条）起始工程本就满足 → 属不可破坏的契约，不是缺陷、不设变异体。

| 靶子 | 实测（`evidence/four_state_summary.txt`） |
|---|---|
| `02_starter` | exit 1；32 passed / 7 failed |
| `03_reference` | exit 0；39 passed / 0 failed |
| `variants/alt_1`、`alt_2` | exit 0；各 14 / 0（假阳性 0） |
| `mutants/m1_ascii_loses_target`、`m2_frame_state_shared` | exit 1；各 12 passed / 2 failed |
| 空提交 `evidence/_empty_submission` | exit 1；0 passed / 39 failed |

## 四、已知边界 / 已知限制（照实写）

1. **无音轨**：视频 `-an`，没有声音；可玩性靠画面与事件，不靠音频。
2. **逐帧重绘不是录屏**：同一份 `render.js` + 同一份输入表逐帧出 PNG 再 H.264 编码（为了四轴同源、误差可复算）。
3. **无第三方模型试做**：只做出稿方自审 + 一次独立复算，**不提供第三方模型通过率**（见 `docs/MODEL_TRIAL.md`）。
4. **无人类试玩**：`PLAYTEST_REVIEW.md` 是自评审（4 条评价 / 4 条问题 / 4 条 Bug 复现，逐条带 commit + 帧号）。
5. **本机无 `ffprobe`**：用 `tools/ffprobe_lite.py` 解析 mp4 box 取同口径字段；`tests/check_video.py` 断言同一组规格。
6. **重渲染依赖本机字体**：Noto Sans CJK SC（仅渲染时用，未随包分发）；`video.mp4` 已随包交付不受影响。
7. 16 关最短解 22–35 步（不是 36）；得分口径「每关按最优解通关 1000 分，16 关累计 16000」。

## 五、模型试做声明

本包**未安排第三方模型试做**；做过的两次「试做」是出稿方自审与一次独立复算（结果与命令见 `docs/MODEL_TRIAL.md`）。
按口径照实写，不虚构通过率。

## 六、来源与授权

全部素材本次新写：关卡由两个固定种子确定性生成，画面为 Canvas 2D 矢量绘制，零第三方运行时依赖，无凭据、无真实用户数据。
授权 MIT，**覆盖 AI 模型训练与评测、允许改写与再发布**。详见 `docs/SOURCES_AND_LICENSES.md`、`05_license/授权说明.md`、`cangtui_playback/PROVENANCE.md`。

## 七、可供量

**每 5 个工作日 3 件（独立中型 2 件、小品 1 件）** —— 与投标书一致；本件（16698）为其中 1 件「独立中型」。
