# evidence/INDEX · 证据索引（文件 ↔ 证明什么 ↔ 关键数值 ↔ 复跑命令）

- 生成方式：`python3 scripts/run_evidence.py`（一键重算本目录下 01–13 号证据；四态 6 份由 `~/.clawhunt/tools/add_four_states.py` 写）
- 格式：每份证据都是「`# date` / `# cmd` / `---` / 输出 / `--- exit`」，`exit` 是该命令的真实退出码

## 一、基线证据（三基线 + 四态）

| 文件 | 证明什么 | 关键数值 | 复跑命令 |
|---|---|---|---|
| `01_initial_starter.txt` | 初始工程必须挂（题有难度、不是空题） | 10 passed / 4 failed，score 71.43，exit 1；挂在 `test_01` 3/4（ASCII 两条）与 `test_03` 1/2（逐帧快照两条） | `python3 04_verifier/run_verifier.py 02_starter` |
| `02_reference.txt` | 参考解必须全绿 | 14 passed / 0 failed，score 100.0，resolved=True，exit 0 | `python3 04_verifier/run_verifier.py 03_reference` |
| `03_alt_1.txt` | 等价实现 alt_1 假阳性 = 0 | 14 / 0，exit 0 | `python3 04_verifier/run_verifier.py variants/alt_1` |
| `04_alt_2.txt` | 等价实现 alt_2 假阳性 = 0 | 14 / 0，exit 0 | `python3 04_verifier/run_verifier.py variants/alt_2` |
| `05_mutant_m1_ascii_loses_target.txt` | 变异体 1（F1 回退）必须被抓 | 12 passed / 2 failed，exit 1 | `python3 04_verifier/run_verifier.py mutants/m1_ascii_loses_target` |
| `06_mutant_m2_frame_state_shared.txt` | 变异体 2（F2 回退）必须被抓 | 12 passed / 2 failed，exit 1 | `python3 04_verifier/run_verifier.py mutants/m2_frame_state_shared` |
| `07_empty_submission.txt` | 空提交拿 0 分（判据不恒真） | 0 passed / 14 failed，score 0.0，exit 1 | `python3 04_verifier/run_verifier.py evidence/_empty_submission` |
| `08_mutants_summary.txt` | 上表 7 个目标的 passed/failed 一览 | 同 `mutants_summary.json` 的 `targets` | `cat evidence/mutants_summary.json` |

## 二、合规与可复算证据

| 文件 | 证明什么 | 关键数值 | 复跑命令 |
|---|---|---|---|
| `four_state_summary.txt` | 四态六靶子（starter / reference / alt_1 / alt_2 / m1 / m2）逐行带 exit 码 | 6 行：1 / 0 / 0 / 0 / 1 / 1 | `python3 ~/.clawhunt/tools/add_four_states.py ~/桌面/交付_16698 mutant:m1_ascii_loses_target:generator.js mutant:m2_frame_state_shared:playback.js --alts variant_1,variant_2` |
| `mutants.json` | 变异体规格（回退哪个文件、属哪条缺陷） | 2 条：`src/lib/generator.js`（F1）、`src/lib/playback.js`（F2） | 同上 |
| `mutants_summary.json` | 每个靶子的实测 passed/failed/score/exit/被哪几条抓住 | m1 被抓 2 条、m2 被抓 2 条、alt 假阳性 0 | 同上 |
| `09_clean_clone.txt` | 整包复制到包外仍能跑出同一结论（不依赖本机路径） | 14 / 0，exit 0 | `python3 scripts/run_evidence.py`（第 3 步） |
| `10_sizes.txt` | 字节/行数对账（README 引用的数字来自这里） | tests 14；starter 28 文件 106608 B；reference 28 文件 107063 B；verifier 11 文件 33205 B；diff 101 行；video 6165182 B | 同上（第 4 步） |
| `11_mirror_parity.txt` | 双轨目录逐字节同源 | 3 对镜像 only_a=0 / only_b=0 / differ=0，exit 0 | 同上（第 5 步） |
| `12_manifest_sha256.txt` | 契约件 + 判分器指纹（`sha256sum -c` 可对） | 16 条 | `cd ~/桌面/交付_16698 && sha256sum -c evidence/12_manifest_sha256.txt` |
| `13_cangtui_light_tests.txt` | 素材包轻闸：证据自检 + 独立复算 + 视频 8 项规格 | 全 PASS，exit 0（3/3 MATCH；7200 帧 / 120.000s / h264 / 60fps） | `cd cangtui_playback && bash tests/run_tests.sh` |
| `verifier_02_starter.txt` 等 6 份 | `add_four_states.py` 落盘的 node --test 原文（TAP 逐条） | 与上表同值，含每条断言名 | 见各文件 `# cmd` 行 |
| `README_缺陷集更正.md` | 为什么只有 F1 + F2 两个缺陷（F3 动画窗不成立、贪心求解器已弃） | 24 样本 0/24 差异 | 阅件 |

## 三、没有放进 evidence/ 的两份索引（在素材包内）

| 位置 | 内容 |
|---|---|
| `cangtui_playback/evidence/sha256_manifest.txt` | 素材包 53 个文件的 sha256（57 行 = 53 + 4 行注释），`sha256sum -c` 全 OK，未列入的只有 4 个自指/忽略文件 |
| `cangtui_playback/evidence/sha256_history_bundle.txt` | `history.bundle` 自身的 sha256（避免自指） |

## 四、判据口径

`score = 100 × passed / 14`；`resolved = (failed == 0 and tests == 14)`。**放行线是全绿 14/14**（85.0 只是内部预警线）。
