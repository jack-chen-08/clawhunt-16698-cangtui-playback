# 版本记录（CHANGELOG）

版本号 ↔ git commit 一一对应；`history.bundle` 是 `git bundle create history.bundle --all` 的产物（含下列各次提交的完整 diff）。
校验方式：`git clone history.bundle cangtui_playback_verify && cd cangtui_playback_verify && git log --oneline`。

| 版本 | commit | 内容 |
|---|---|---|
| **v0.1.0** | `7f21356` | 核心引擎 + SEG A 轨迹流水线：`prng / rules / solver / generator / layout / playback / render / app` 八个模块；`tools/record.mjs`（录制 + 求解器标注 + 四个证据文件）、`tools/make_video.py`（逐帧渲染 → 编码）、`tools/align_verify.py`（12 锚点对齐）、`tools/ffprobe_lite.py`、`tools/bundle.mjs`、`tests/*`；`segments.json` 仅含 **SEG A（种子 `0x1A2B3C4D`，帧 0–3599）** |
| **v0.2.0** | `79351af` | 接入 **SEG B（种子 `0x9F3A7C11`，帧 3660–7199）** 与两段之间 **1 秒转场标注（帧 3600–3659）**；`segments.json` 增加第二段；`record.mjs` 的块排版按 `cursor` 重排以保证首尾相接（修复余帧分摊后块重叠） |
| **v1.0.0** | `a53c9a9` | 交付包落盘：`video.mp4`（H.264 / 60fps / 7200 帧 / 120.000s / 1280×720，6.02 MB）、`events.jsonl`(1252) / `states.jsonl`(238) / `solver_trace.jsonl`(489)、`align_report.md`（12 锚点 × 4 时间轴）、`evidence/anchors/A01…A12.png`、`evidence/state_parity_report.md`（238/238）、`scene.json`（两段各自 `seed_introduced_in_commit`）、`README / GAPS / PROVENANCE / LICENSE`、`play.html`、`run.sh` |

> `segments.json` 的引入提交可用 `git log -S 0x1A2B3C4D -- segments.json`（→ v0.1.0）与
> `git log -S 0x9F3A7C11 -- segments.json`（→ v0.2.0）复现，与 `scene.json` 的
> `segments[].seed_introduced_in_commit` 一致。

## 复算命令（任一版本）

```bash
git clone history.bundle cangtui_playback_verify
cd cangtui_playback_verify
git log --oneline                    # 看到 v0.1.0 / v0.2.0 / v1.0.0 三条
bash run.sh                          # 全量跑：录制 → 自检 → 渲染 → 对齐核验 → 规格断言 → sha256
# 或只核验不重渲染（约 1 分钟）：
SKIP_VIDEO=1 bash run.sh
```

## v1.0.0 复核记录（本包交付前实测）

| 检查 | 结果 |
|---|---|
| `tests/check_evidence.py` | 全部 PASS（时间轴 / 采样网格 / 求解链 / 事件分类 / 两段棋面无重复） |
| `tests/solve.py --sample 3` | 3/3 MATCH（A-L4 slot13 = 21、B-L0 slot8 = 25、B-L4 slot4 = 33） |
| `tests/check_video.py` | 全部 PASS（h264 / 1280×720 / 60/1 fps / 7200 帧 / 120.000s / stts 单 delta） |
| `tools/align_verify.py` | 事件轴最大偏差 0ms；状态量化 10/12 ≤ 250ms（界内最大 250ms，另 2 条单列说明）；解码帧 vs 锚点 PNG：MAE ≤ 2.410、PSNR ≥ 35.70 dB |
| `tools/verify_state_parity.py` | 238/238 状态指纹与浏览器侧逐字段全等 |
| `bash run.sh` 末行 | `RESULT: PASS` |

## 说明

- `history.bundle` 本身不入 git（bundle 无法包含自己的提交）；它在全部提交完成后由 `git bundle create history.bundle --all` 生成，含 v0.1.0 → 交付时的全部提交。
  v1.0.0 之后只有两类提交：① `docs:`/`chore:`（文档与 sha256 清单）；② `refactor:`/`fix:`/`chore:`（`src/game`→`src/lib` 改名、参考版 `playback.js` 补动画窗、`run.sh` 全量复跑）——
  第 ② 类里 **`fbcf832` 全量重跑重新渲染了 `video.mp4`（6.02 MB → 6.17 MB，7200 帧）并重算四条证据与 `sha256_manifest.txt`**，所以 `video.mp4` 在历史里有两个 blob，交付时以 HEAD 的 6,165,182 B 版本为准。
  bundle 自身的 sha256 记在 `evidence/sha256_history_bundle.txt`（避免自指循环）。
- 本包**无音轨**、**无第三方素材**、**无外部网络请求**，详见 `PROVENANCE.md`。
