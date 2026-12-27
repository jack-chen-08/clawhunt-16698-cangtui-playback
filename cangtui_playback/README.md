# 《仓推》CANGTUI · 游玩轨迹素材包（cangtui_playback）

独立中型项目 / 困难档。**120 秒游玩轨迹视频 + 四条同源证据文件 + 12 锚点对齐报告 + 全量状态指纹核对**。
全部自有代码、零第三方素材、零网络请求，`bash run.sh` 一次复现。

> 一句话：一份 7200 帧（60fps / 1280×720）的推箱子游戏游玩轨迹，**画面、按键/鼠标事件、状态快照、求解器最优步数**四条轴由同一份代码、同一条输入序列、同一个单调时钟推出；12 个锚点把四条时间轴摆在逐条误差，可机械核验。

---

## 一、交付结构

```
cangtui_playback/
├── README.md                    本文件：采集口径 / 时基统一方式 / 两段结构 / 逐项验收路径
├── video.mp4                    H.264 / 60fps / 7200 帧 / 120.000s / 1280×720（两段间 1 秒转场标注）
├── events.jsonl                 1252 条：key|mouse|state|level|score|step 六类事件，单一毫秒时间轴
├── states.jsonl                 238 条：每 500ms 一条快照（关卡/坐标/撤销栈深度/步数/是否通关/得分）
├── solver_trace.jsonl           489 条：每次输入动作的最短剩余步数（离线 BFS，含 before/after）
├── align_report.md              12 锚点 × 4 列时间（画面/事件/状态/求解器）+ 误差 + 解码帧像素比对
├── scene.json                   两段各自：种子、引入该种子的 commit、关卡表（ascii/最优长度/求解节点数）、录制参数、全局 code_commit
├── GAPS.md                      失效段 / 抖动的逐条说明（含「未见失效段」的判据）
├── PLAYTEST_REVIEW.md           试玩评审（自评审）：玩家评价 / 问题 / Bug 复现，逐条关联版本与场景
├── PROVENANCE.md                素材与代码逐件来源（全部程序绘制 / 自写）
├── CHANGELOG.md                 版本号 ↔ commit 一一对应，并给出复算命令
├── LICENSE                      MIT + 授权范围补充（覆盖 AI 训练评测、允许改写再发布）
├── history.bundle               git bundle：v0.1.0 → v1.0.0 逐次 commit 的完整 diff
├── play.html                    单文件可玩版（file:// 双击即玩；tools/bundle.mjs 内联生成）
├── run.sh                       一键复现（录制 → 自检 → 渲染 → 核验 → 清单）
├── segments.json                两段配置（种子 / 帧区间 / 转场帧数）
├── src/                         游戏工程（ES Module，无依赖）：lib/{prng,rules,solver,generator,layout,playback,render,app}.js + index.html/main.js（交互版）+ record.html/record.js（录制入口）
├── tools/                       record.mjs（录制）/ make_video.py（逐帧渲染+编码）/ align_verify.py / verify_state_parity.py / ffprobe_lite.py / bundle.mjs
├── tests/                       solve.py（独立 Python 复算）/ check_evidence.py / check_video.py / run_tests.sh
└── evidence/
    ├── anchors/A01…A12.png      12 个锚点的**渲染期原图**（无损 PNG，用于与视频解码帧比对）
    ├── state_parity_report.md   238/238 条状态快照与浏览器侧状态指纹全量一致
    ├── sha256_manifest.txt      全部交付物 + 源文件 + 锚点图的 sha256 清单
    └── (tools/ 即「对齐脚本」，随包提供)
```

## 二、采集口径

| 项 | 取值 / 说明 |
|---|---|
| 游戏 | 《仓推》——11×9 网格推箱子（自研 HTML5 Canvas 2D，原生 ES Module，无第三方运行时） |
| 难度档 | 困难：每关最短解 22–35 步（实测 16 关区间，逐关值见 `scene.json`）；16 关中 2 关为 **3 箱**（A-L0、B-L0），其余 2 箱；生成器用「可解性 + 最短解区间」双过滤 |
| 时长 | **整片 7200 帧 @60fps = 120.000 s**（帧 0…7199） |
| 分辨率 / 编码 | 1280×720；libx264 / yuv420p / crf 18 / preset medium / `-movflags +faststart`；无音轨（`-an`） |
| 两段结构 | **SEG A**：帧 0–3599（60s，种子 `0x1A2B3C4D`，8 关 A-L0…A-L7）<br>**转场**：帧 3600–3659（1s，60 帧标注卡：SEG B / 种子 / 关卡数 / 录制参数）<br>**SEG B**：帧 3660–7199（59s 游玩，种子 `0x9F3A7C11`，8 关 B-L0…B-L7） |
| 关卡节奏 | 入场横幅 ~30–66 帧 → 每步一个 12 帧动作槽（200ms，其中前 8 帧滑动动画）→ 通关横幅 ~30–66 帧 |
| 输入 | 键盘 `↑↓←→` 走位/推箱（`events.jsonl` 里 key 事件带 dir / key / result / pushed）；**鼠标点击 HUD「撤销」按钮**做撤销（mouse 事件带点击坐标）；每关固定 1 次「走错一步 → 点撤销」演示，共 16 次 |
| 得分 | 每关通关 `max(200, 1000 − 10×超步数)`；本轨迹全部按最优解通关 ⇒ 每关 1000，累计 16000（`score` 事件 16 条） |
| 状态快照 | 每 30 帧（500ms）一条，共 238 条（1 秒转场区不产样本，故 240 减 2） |
| 求解器 | `src/lib/solver.js`：状态 =（玩家位置, 箱子集合）上的 BFS，返回**最短剩余步数**与最优方向序列；生成关卡时用同一函数判可解 + 分档；录制时每个动作前后各标注一次 |
| 锚点 | 12 个（BOOT / 入场 / 滑动中段 / 鼠标撤销 / 通关定格 / 转场 / SEG B 入场 / SEG B 滑动中段 / SEG B 撤销 / SEG B 通关定格 / 末帧），逐条说明见 `align_report.md` |

## 三、时基统一方式（为什么四轴能对齐）

1. **单一单调时钟**：全局只有 `t_ms = round(frame × 1000 / 60)` 一个换算，录制器、渲染器、核验器都调同一行（`src/lib/playback.js: frameToMs`）。
   **全程不读 `Date.now()`、不读 `performance.now()`**（交互版才用系统时钟，录制链路不用），所以任意两次复现得到的 `t_ms` 完全一致。
2. **帧号是唯一主键**：`events.jsonl` / `states.jsonl` / `solver_trace.jsonl` 每行都带 `frame` 与 `t_ms` 两列，`t_ms` 是 `frame` 的纯函数（可反算）。
3. **画面 = 帧号的纯函数**：`src/lib/render.js` 的 `drawFrame(ctx, fr)` 不读时钟、不读随机数；`record.html` 暴露 `window.__frames(start,count)`，`tools/make_video.py` 按帧号顺序取 PNG 喂 `ffmpeg -f image2pipe`，**不做任何时间戳注入**（用 `-framerate 60` 定义帧率）。
4. **状态是快照而非引用**：`playback.js` 每次状态推进都拍一次不可变快照，早期帧不会被后写覆盖（见 `GAPS.md` 里记的这条本包修过的真实坑）。
5. **动作槽对齐**：每个动作落在 12 帧槽的首帧，帧号 = 入场结束帧 + i×12；`solver_trace.jsonl` 与 `events.jsonl` 用同一个帧号登记。

## 四、逐项验收路径（对应标书第二条）

| # | 验收动作 | 命令 / 文件 | 期望结论 |
|---|---|---|---|
| 1 | 视频规格 | `python3 tests/check_video.py`（或 `python3 tools/ffprobe_lite.py video.mp4`，或验收方 `ffprobe video.mp4`） | H.264、1280×720、**60/1 fps**、`nb_frames=7200`、`duration=120.000`、stts 只有一种 delta |
| 1b | 总帧数 vs 末条事件 | `tests/check_video.py` 内含 | 末帧时间 119983ms 与容器时长 120000ms 差 16.7ms（= 1 帧，达标）；`events.jsonl` 末条 `t_ms=119983` |
| 2 | 12 锚点四列时间与误差 | `align_report.md`（由 `tools/align_verify.py` 生成） | 事件轴偏差 **0ms**；状态量化 10/12 ≤ 250ms（另 2 条为转场/末帧，逐条说明）；解码帧 vs 锚点 PNG：MAE ≈ 2.0–2.4，PSNR ≈ 35.7–36.5 dB |
| 3 | 任取 3 步独立复算 | `python3 tests/solve.py --sample 3`（另可 `--slot A-L0:3`） | 三条均 `MATCH`（纯 Python BFS 与 JS 求解器同值）。示例见下 |
| 4 | 失效段说明 | `GAPS.md` | 逐条列出：无掉帧/无抖动（判据是 stts 单 delta + 帧数与 stts 求和一致），并列出 3 处**设计性的非失效**偏差（转场区无状态样本、末帧无样本、逻辑通关帧 k=0） |
| 5 | 版本—关卡—种子—轨迹互查 | `scene.json` + `history.bundle` | `segments[].seed_introduced_in_commit` 给出 A=7f21356 / B=79351af；`git log -S <seed> -- segments.json` 可复现；16 关 `ascii_sha256` 与 `ascii` 对应 |
| 6 | 合规 | `PROVENANCE.md` / `LICENSE` / 画面 | 无个人信息、无第三方素材、无录制水印、无登录/广告/外链 |

`bash run.sh` 会把 1–6 全跑一遍，末行打印 `RESULT: PASS`；`SKIP_VIDEO=1 bash run.sh` 可跳过 7200 帧重渲染（约 1 分钟）。

### 复算示例（`tests/solve.py --sample 3` 实测输出）

```
[A-L4 slot 13] frame=1914 t_ms=31900 action=ArrowLeft:left
    trace remaining_before=21  python BFS=21  nodes=3842  -> MATCH
[B-L0 slot 8] frame=3789 t_ms=63150 action=ArrowUp:up
    trace remaining_before=25  python BFS=25  nodes=47079  -> MATCH
[B-L4 slot 4] frame=5505 t_ms=91750 action=mouse:undo(870,565)
    trace remaining_before=33  python BFS=33  nodes=23176  -> MATCH
```

## 五、关卡与种子（scene.json 摘要）

| 段 | 种子 | 引入 commit | 关卡（最短解步数 / 箱数） |
|---|---|---|---|
| A | `0x1A2B3C4D` | `7f21356` | A-L0 22/3 · A-L1 30/2 · A-L2 26/2 · A-L3 23/2 · A-L4 32/2 · A-L5 29/2 · A-L6 28/2 · A-L7 30/2 |
| B | `0x9F3A7C11` | `79351af` | B-L0 31/3 · B-L1 31/2 · B-L2 32/2 · B-L3 24/2 · B-L4 35/2 · B-L5 22/2 · B-L6 29/2 · B-L7 33/2 |

16 张棋面互不相同（`tests/check_evidence.py` 断言集合无交集）；生成器同一 `(seed, index)` 必得同一关。

## 六、可玩版（不只是视频）

- `play.html`：单文件，**双击即玩**（file:// 下 ES module 会被 CORS 拦，故用 `tools/bundle.mjs` 内联）。操作：`↑↓←→`/`WASD` 移动，鼠标点「撤销」或 `Z` 撤销，`N` 换一关。
- `src/index.html`（需 http 服务）：`python3 -m http.server 8000` 后开 `http://127.0.0.1:8000/src/index.html`，走同一份 `rules/generator/render`。
- 交互版与视频**共用同一套渲染**（`render.js: drawFrame`），所以「手玩看到的画面」与「视频里的画面」同一套画法。

## 七、环境与已知环境差异（不隐瞒）

- 录制/核验环境：WSL（Ubuntu）· Node v22.24.0 · Python 3.12 · ffmpeg 9.x · Chromium（Playwright 1260，`executable_path` 显式指定）。
- **本机没有 `ffprobe`**（只有 `ffmpeg` 可执行文件），因此包内提供 `tools/ffprobe_lite.py`：直接解析 mp4 的 `mdhd/stts/tkhd/stsd` box，输出同口径字段。验收方用标准 `ffprobe video.mp4` 应得同样结论（见 `tests/check_video.py` 的断言项）。这条差异写在 `PROVENANCE.md` 第四节的例外说明里。
- 本机 Playwright 的浏览器号与已装 Chromium 号不一致（缺 `chromium_headless_shell-1259`），`tools/make_video.py` 与 `tools/verify_state_parity.py` 都支持 `CHROMIUM=<可执行文件>` 覆盖并自动探测 `~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome`。
- 字体：中文用本机已装的 **Noto Sans CJK SC**（系统字体，不随包分发）。若在无 CJK 字体的机器重渲染，汉字会变豆腐块——`video.mp4` 已随包交付，不受此影响；重渲染时请先确认 `fc-list | grep -i cjk`。

## 八、许可与用途

MIT（见 `LICENSE`）+ 授权范围补充：覆盖 AI 模型训练与评测；允许改写、加工、再发布；著作权归我方，不额外主张署名。
