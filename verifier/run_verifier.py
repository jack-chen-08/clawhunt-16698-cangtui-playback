#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""04_verifier 判分入口：把 04_verifier/test_*.mjs 拿 node --test 跑在指定目标上。

用法：
    python3 run_verifier.py [TARGET] [--json OUT]     # TARGET 缺省 03_reference（相对包根或绝对路径）
退出码：0 = 全绿；1 = 有失败；2 = 用法/环境错。
说明：node --test 在非 TTY 下输出 TAP，本脚本按 TAP 统计 ok / not ok，不依赖 node 的退出码语义。
"""
import json
import os
import pathlib
import re
import subprocess
import sys

HERE = pathlib.Path(__file__).resolve().parent
PKG_ROOT = HERE.parent


def run(target="03_reference", timeout=1800):
    t = target if os.path.isabs(target) else str(PKG_ROOT / target)
    tests = sorted(p.name for p in HERE.glob("test_*.mjs"))
    env = {**os.environ, "TARGET": t, "PYTHONDONTWRITEBYTECODE": "1"}
    p = subprocess.run(["node", "--test"] + tests, cwd=str(HERE), env=env,
                       capture_output=True, text=True, timeout=timeout)
    out = p.stdout + p.stderr
    oks, bads = [], []
    for line in out.splitlines():
        m = re.match(r"^(ok|not ok)\s+(\d+)\s+-\s+(.*)$", line)
        if m:
            (oks if m.group(1) == "ok" else bads).append(m.group(3).strip())
    passed, failed = len(oks), len(bads)
    total = passed + failed
    score = round(100.0 * passed / total, 2) if total else 0.0
    resolved = (failed == 0 and total > 0)
    return {
        "target": target, "abs_target": t,
        "tests": total, "passed": passed, "failed": failed,
        "score": score, "resolved": resolved,
        "failed_names": bads, "raw_exit_code": p.returncode,
    }


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    target = args[0] if args else "03_reference"
    jout = None
    if "--json" in sys.argv:
        jout = sys.argv[sys.argv.index("--json") + 1]
    try:
        r = run(target)
    except FileNotFoundError as e:
        print("环境缺 node：", e)
        return 2
    except subprocess.TimeoutExpired:
        print(f"FAIL: {target} 判分超时")
        return 2
    if jout:
        pathlib.Path(jout).write_text(json.dumps(r, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"TARGET {r['target']}: {r['passed']} passed / {r['failed']} failed "
          f"(tests={r['tests']}, score={r['score']}, resolved={r['resolved']})")
    for n in r["failed_names"]:
        print("  FAILED:", n)
    print("RESULT:", "PASS" if r["resolved"] else "FAIL")
    return 0 if r["resolved"] else 1


if __name__ == "__main__":
    sys.exit(main())
