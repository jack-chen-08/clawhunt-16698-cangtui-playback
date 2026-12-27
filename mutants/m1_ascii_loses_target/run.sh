#!/usr/bin/env bash
# 一键复现：录制证据 → 自检/独立复算 → 单文件可玩版 → 逐帧渲染编码 → 对齐核验 → 规格断言 → sha256 清单
# 用法：
#   bash run.sh                # 全量（含 7200 帧渲染，约 4~8 分钟）
#   SKIP_VIDEO=1 bash run.sh   # 跳过渲染，只复算证据与核验（约 1 分钟）
set -uo pipefail
cd "$(dirname "$0")"

# 本机 Playwright 与已装 chromium 版本号不一致时，用 CHROMIUM 指定可执行文件
if [ -z "${CHROMIUM:-}" ]; then
  for c in \
    "$HOME/.cache/ms-playwright/"chromium-*/chrome-linux*/chrome \
    /usr/bin/chromium /usr/bin/chromium-browser /usr/bin/google-chrome; do
    if [ -x "$c" ]; then CHROMIUM="$c"; break; fi
  done
fi
export CHROMIUM="${CHROMIUM:-}"
echo "== 环境 =="
echo "node    : $(node -v)"
echo "python3 : $(python3 -V 2>&1)"
echo "ffmpeg  : $(ffmpeg -version 2>/dev/null | head -1)"
echo "chromium: ${CHROMIUM:-<未找到，video 步骤会失败>}"

echo
echo "== 1/6 录制：关卡生成 + 求解器标注 + 四个证据文件 =="
node tools/record.mjs || exit 1

echo
echo "== 2/6 证据自检 + 独立复算 =="
python3 tests/check_evidence.py || exit 1
python3 tests/solve.py --sample 3 || exit 1

echo
echo "== 3/6 单文件可玩版 play.html + 真机冒烟 =="
node tools/bundle.mjs || exit 1
python3 tools/smoke_play_html.py || exit 1

echo
echo "== 4/6 逐帧渲染 + H.264 编码（7200 帧） =="
if [ "${SKIP_VIDEO:-0}" = "1" ]; then
  echo "  SKIP_VIDEO=1，跳过"
else
  python3 tools/make_video.py || exit 1
fi

echo
echo "== 5/6 对齐核验（12 锚点 × 4 时间轴）+ 状态指纹全量核对 =="
python3 tools/align_verify.py || exit 1
python3 tools/verify_state_parity.py || exit 1

echo
echo "== 6/6 视频规格断言 + sha256 清单 =="
python3 tests/check_video.py || exit 1
{
  echo "# sha256 manifest — 《仓推》游玩轨迹素材包（cangtui_playback）"
  echo "# 口径：文件内容哈希，不含时间戳（可重复复算）"
  echo "# 注：history.bundle 自身的 sha256 记在 evidence/sha256_history_bundle.txt（bundle 最后生成，避免自指）"
  sha256sum video.mp4 events.jsonl states.jsonl solver_trace.jsonl align_report.md scene.json play.html
  sha256sum CHANGELOG.md GAPS.md README.md PROVENANCE.md LICENSE PLAYTEST_REVIEW.md
  sha256sum evidence/anchors/*.png evidence/state_parity_report.md
  sha256sum src/game/*.js src/*.html src/*.js tools/* tests/* run.sh segments.json package.json
} > evidence/sha256_manifest.txt
echo "写出 evidence/sha256_manifest.txt（$(wc -l < evidence/sha256_manifest.txt) 行）"
echo
echo "RESULT: PASS"
