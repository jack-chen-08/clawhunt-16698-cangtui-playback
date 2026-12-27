#!/usr/bin/env bash
# 测试闸门：证据文件自检 + 独立复算 + 视频规格断言（不含重新录制/重渲染）
set -uo pipefail
cd "$(dirname "$0")/.."

rc=0
echo "########## 1/3 check_evidence.py ##########"
python3 tests/check_evidence.py || rc=1
echo
echo "########## 2/3 solve.py --sample 3（独立 Python 复算） ##########"
python3 tests/solve.py --sample 3 || rc=1
echo
echo "########## 3/3 check_video.py ##########"
python3 tests/check_video.py || rc=1
echo
if [ "$rc" -eq 0 ]; then echo "RESULT: PASS"; else echo "RESULT: FAIL"; fi
exit "$rc"
