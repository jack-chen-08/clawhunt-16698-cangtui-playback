#!/usr/bin/env bash
# 写出 evidence/sha256_manifest.txt（交付物 + 源文件 + 锚点图的文件内容哈希）。
# 单独可跑：文档改动后重算清单用（run.sh 第 6 步也调它）。
set -uo pipefail
cd "$(dirname "$0")/.."

{
  echo "# sha256 manifest — 《仓推》游玩轨迹素材包（cangtui_playback）"
  echo "# 口径：文件内容哈希，不含时间戳（可重复复算）"
  echo "# 注：history.bundle 自身的 sha256 记在 evidence/sha256_history_bundle.txt（bundle 最后生成，避免自指）"
  echo "# 未列入本清单的仅 4 个：.gitignore / history.bundle / evidence/sha256_history_bundle.txt / evidence/sha256_manifest.txt（自指）"
  sha256sum video.mp4 events.jsonl states.jsonl solver_trace.jsonl align_report.md scene.json play.html
  sha256sum CHANGELOG.md GAPS.md README.md PROVENANCE.md LICENSE PLAYTEST_REVIEW.md
  sha256sum evidence/anchors/*.png evidence/state_parity_report.md
  sha256sum src/lib/*.js src/*.html src/*.js run.sh segments.json package.json
  # tools/ 与 tests/ 只取一级常规文件（排除 __pycache__ / *.pyc）
  find tools tests -maxdepth 1 -type f ! -name '*.pyc' -print0 | sort -z | xargs -0 sha256sum
} > evidence/sha256_manifest.txt
echo "写出 evidence/sha256_manifest.txt（$(wc -l < evidence/sha256_manifest.txt) 行）"
