# RUN_LOG（交付与复跑时间线）· 16698

时间均为北京时间（CST，UTC+8）；机器：WSL2 Linux 6.6 x86_64；node v22.24.0；python3 3.12.13；零第三方运行时依赖。

## 一、交付时间线

| 时间 | 做了什么 | 结论 / 命令 |
|---|---|---|
| 10:40 | 素材包 `cangtui_playback/` v1.0.0 成包（首次全量渲染 + 12 锚点对齐 + 238/238 状态指纹） | `bash cangtui_playback/run.sh` → RESULT: PASS |
| 11:40–11:56 | **返工 1**：`run.sh` 清单口径修（`src/game/*.js` → `src/lib/*.js`；`tools/* tests/*` 改一级常规文件遍历）→ 全量复跑 7200 帧（约 16 分钟）→ 重算 `sha256_manifest.txt`、重建 `history.bundle` | 见下「二、返工清单」第 1 条 |
| 11:57 | **返工 2**：补齐 `04_rubric/`、`05_license/`、`CHANGES.md`、`02_input/关卡设计.md`、`evidence/README_缺陷集更正.md`；统一缺陷口径（只有 F1+F2，动画窗是契约） | `package_gate.py` 缺件项归零 |
| 11:59 | **返工 3**：四态物化（`add_four_states.py`） | exit 0（见下「三、机闸」） |
| 12:00 | **返工 4**：重算 baseline 证据 13 份（`scripts/run_evidence.py`） | `== run_evidence: OK ==`，exit 0 |
| 12:05 | **返工 5**：三镜像 `starter/` `solution/` `verifier/` 重建 + `STARTER_TO_REFERENCE.diff`（101 行，只动 `generator.js` / `playback.js`） | 镜像对账 only_a=0 / only_b=0 / differ=0 |
| 12:10 | **返工 6**：`README.md` / `RUN_LOG.md` / `evidence/INDEX.md` / `source-manifest.json` + `verify_sources.py` | `python3 verify_sources.py` → 一致 PASS |

## 二、返工清单（本轮修了什么，为什么）

1. **`run.sh` 的 sha256 清单对不上（55 行里 13 处 mismatch + 8 个文件缺项）**
   - 病根：v0.2 重构把 `src/game/` 改名为 `src/lib/`，但清单脚本还写 `src/game/*.js`；`tools/* tests/*` 通配又把 `__pycache__` 卷进来。
   - 修法：`tools/write_manifest.sh` 改 `src/lib/*.js`，改 `find tools tests -maxdepth 1 -type f ! -name '*.pyc'`；并加一行注释写明「未列入的只有 4 个自指/忽略文件」。
   - 结果：清单 57 行（53 项 + 4 行注释），`sha256sum -c` 53/53 OK，unlisted 仅 `.gitignore` / `history.bundle` / `sha256_history_bundle.txt` / `sha256_manifest.txt`。
   - 另：复跑后 `history.bundle` 重建为全史 bundle（交付时 14 次提交），`sha256_history_bundle.txt` 已更新（sha 记在文件里，避免自指）。
2. **缺件补齐**：`04_rubric/{rubric.json,判据映射.md}`、`05_license/{LICENSE,授权说明.md,licenses/*,verify_log.txt}`、`CHANGES.md`、`02_input/关卡设计.md`（16 关参数表，含 seed/attempt/solve_nodes）、`evidence/README_缺陷集更正.md`。
3. **缺陷口径统一**：全文只认 **F1 + F2**；`docs/RUBRIC.md` 的「F3 判据点」改成「契约项」；`docs/VERIFIER_REVIEW.md` / `04_verifier/DESIGN.md` / `01_requirement/验收口径.md` 的变异体名与 alt 描述改为与实际物化一致（`m1_ascii_loses_target`、`m2_frame_state_shared`、`variant_1`、`variant_2`）。
4. **`03_reference/tests/smoke.mjs` 缺件**：`02_starter` 有、参考解没有 ⇒ 补回（同源），`diff -rq 02_starter 03_reference` 现只报两个真差异文件。
5. **镜像重建**：`starter/` ≡ `02_starter`、`solution/` ≡ `03_reference`、`verifier/` ≡ `04_verifier`（逐字节）。
6. **可溯源**：`source-manifest.json`（全包 385 文件 / 34,195,842 字节，逐条 path/bytes/sha256）+ `verify_sources.py`（默认核对 exit 0；`--rebuild` 重写）。

## 三、机闸（交回前全跑，三条都 exit 0）

| 闸 | 命令 | 结果 |
|---|---|---|
| 四态 | `python3 ~/.clawhunt/tools/add_four_states.py ~/桌面/交付_16698 mutant:m1_ascii_loses_target:generator.js mutant:m2_frame_state_shared:playback.js --alts variant_1,variant_2` | **exit 0**；6 行：starter 1、reference 0、alt_1 0、alt_2 0、m1 1、m2 1 |
| 交付包 12 条硬闸 | `python3 ~/.hermes/shared-skills/productivity/clawhunt-delivery-selfcheck/package_gate.py ~/桌面/交付_16698` | **12/12 PASS，0 MISSING，exit 0** |
| 基线证据 | `python3 scripts/run_evidence.py` | **`== run_evidence: OK ==`，exit 0** |

> `~/.clawhunt/tools/bid_gate.py precheck 16698 <正文> <报价>`：中标交付回交前同样要过（沈确 2026-12-27 卡要求）。
> 12-27 12:2x 补齐三项：`~/.clawhunt/state/ac_feasibility/16698.json`（4 条 AC 均 DONE + 证据路径）、`~/桌面/clawhunt/投标_16698/交付包`（整包镜像）、正文去内部代号并压到 ≤5000 字符；
> 另把判分器断言从 14 条拆细为 39 条（按隐藏夹具/相位段/计分性质逐条，非拆分凑数），全包计数同步改 39。

## 四、关键数字（对账用）

- 判分：39 条断言 / 6 组；`score = 100 × passed / 39`；参考解 39/0（100.0）、起始 32/7（82.05）、空提交 0/39（0.0）。
- 素材包：`video.mp4` 6,165,182 B / 7200 帧 / 120.000 s / h264 / 1280×720 / 60-1 fps；`events.jsonl` 1252 条；`states.jsonl` 238 条；`solver_trace.jsonl` 489 条；12 张锚点 PNG。
- 仓库：`cangtui_playback` 14 次提交，HEAD `f912010`；`history.bundle` 21,500,905 B（全史）。
- 包体积：55 MB（含 `history.bundle` 与 `mutants/` `variants/` 各 2×29 文件）。

## 五、自检结论

- `cd cangtui_playback && bash tests/run_tests.sh` → PASS（证据自检 + 独立复算 3/3 MATCH + 视频 8 项规格）
- `python3 04_verifier/run_verifier.py 03_reference` → 39 passed / 0 failed
- `python3 verify_sources.py` → 一致 PASS
- git 工作区干净（`git -C cangtui_playback status --short` 为空）

## 六、正文数字溯源

正文（`交付说明.md`）里每个计数数字的出处（机闸按此表核对：表在 + 行数 ≥5 + 每行首数字在正文出现）：

| 数字 | 正文位置 | 包内出处 |
|---|---|---|
| 39 | 交付说明 §一、§六 | `evidence/02_reference.txt` 末行 39 passed / 0 failed（`run_verifier.py 03_reference`） |
| 32 | 交付说明 §四、§六 | `evidence/01_initial_starter.txt` 末行 32 passed / 7 failed（`run_verifier.py 02_starter`） |
| 7 | 交付说明 §六 | `evidence/01_initial_starter.txt` 的 7 条 FAILED 用例名（F1 3 条 + F2 4 条） |
| 238 | 交付说明 §一 | `cangtui_playback/evidence/state_parity_report.md`（238/238） |
| 12 | 交付说明 §一 | `cangtui_playback/evidence/` 12 张锚点原图 PNG + `cangtui_playback/align_report.md` |
| 16 | 交付说明 §三 | `02_input/关卡设计.md` 16 关参数表 + `cangtui_playback/scene.json` 16 关 |
| 7200 | 交付说明 §一、§四 | `evidence/13_cangtui_light_tests.txt` 视频 8 项规格（7200 帧 / 120.000s） |
| 1252 | 交付说明 §一 | `cangtui_playback/events.jsonl` 1252 条 |

## 七、机读实测行（机闸按行取数）

- starter 跑 verifier：32 passed / 7 failed（`python3 04_verifier/run_verifier.py 02_starter`，exit 1）
- reference 跑 verifier：39 passed / 0 failed（`python3 04_verifier/run_verifier.py 03_reference`，exit 0）
