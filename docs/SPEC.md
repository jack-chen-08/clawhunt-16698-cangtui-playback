# SPEC（交付口径与已知边界）

## 一、本包交付两件

| 件 | 位置 | 内容 |
|---|---|---|
| ① B3 游玩轨迹素材包 | `cangtui_playback/`（等价于 `03_reference/` 的产物） | `video.mp4`（H.264 / 60fps / 7200 帧 / 120.000s / 1280×720）+ `events.jsonl`(1252) / `states.jsonl`(238) / `solver_trace.jsonl`(489) + `align_report.md`（12 锚点 × 4 时间轴）+ `scene.json` + `GAPS.md` + `PLAYTEST_REVIEW.md` + `PROVENANCE.md` + `CHANGELOG.md` + `history.bundle` + `evidence/` + `play.html` |
| ② 可判分的任务包（同一工程的缺陷版/参考版/判分器） | `02_starter/` `03_reference/` `04_verifier/` `mutants/` `variants/` `04_rubric/` `docs/` `evidence/` `scripts/` | 题面（`task/TASK.md`）、起始工程（含 F1+F2 两个真缺陷）、参考解、独立 oracle 判分器（39 条断言）、变异体 2 个、等价实现 2 个、四态实跑证据 |

## 二、时空口径（素材包侧，硬契约）

- 时间基：`t_ms = round(frame × 1000 / 60)`，全程不读系统时钟；
- 7200 帧 @60fps = 120.000s；SEG A 帧 0–3599（种子 `0x1A2B3C4D`）、转场帧 3600–3659（1 秒标注卡）、SEG B 帧 3660–7199（种子 `0x9F3A7C11`）；
- 每步一个 12 帧动作槽（动画 8 帧），15~35 步/关，16 关；
- 状态快照每 30 帧（500ms）一条，转场区不产样本（已在 `GAPS.md` 单列说明）。

## 三、已知边界 / 已知限制（照实写）

1. **画面是逐帧重绘，不是屏幕录制**：同一份 `render.js` + 同一份输入表逐帧出 PNG 再喂 ffmpeg。好处是四轴严格同源、误差可复算；代价是没有「录屏噪声」这类真实抖动样本。
2. **无音轨**（`-an`）。
3. **重渲染依赖本机 CJK 字体**（Noto Sans CJK SC）；`video.mp4` 已随包交付，不受影响。
4. **本机无 `ffprobe`**：包内用 `tools/ffprobe_lite.py` 解析 mp4 box 取同口径字段；验收方用标准 `ffprobe` 应得同一结论。
5. **判分器不覆盖像素/排版**（那属于素材包侧 12 锚点解码帧比对）；也不覆盖 `tools/record.mjs` 的证据产出。
6. **缺陷集为 F1 + F2 两条**（F3 动画窗已在起始工程里实现，不构成缺陷；详见 `docs/VERIFIER_REVIEW.md` 与 `evidence/README_缺陷集更正.md`）。
7. **无第三方模型试做记录**（见 `docs/MODEL_TRIAL.md`）。
