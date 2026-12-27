#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""verify_sources.py · 逐字节核对交付包与 source-manifest.json（零依赖，只用标准库）。

用法：
  python3 verify_sources.py              # 核对（默认），exit 0 = 全一致
  python3 verify_sources.py --rebuild    # 重写 source-manifest.json（改完交付件后跑）
  python3 verify_sources.py --list       # 只看不一致明细

口径：
  · 覆盖包内全部常规文件（跳过 __pycache__ / *.pyc / .git / source-manifest.json / verify_sources.py 自身）
  · 每条记 path / bytes / sha256；manifest 头部记 file_count / total_bytes / generated_at
  · 默认只验「manifest 里的文件是否逐字节一致」，另报 manifest 之外的新增文件（unlisted）与缺失文件（missing）
"""
import argparse
import datetime
import hashlib
import json
import os
import sys
from pathlib import Path

BASE = Path(__file__).resolve().parent
MF = BASE / "source-manifest.json"
SKIP_NAMES = {"source-manifest.json", "verify_sources.py"}


def sha256(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def walk() -> list:
    out = []
    for dp, dn, fn in os.walk(BASE):
        dn[:] = [d for d in dn if d not in ("__pycache__", ".git")]
        for name in fn:
            if name.endswith(".pyc"):
                continue
            full = Path(dp) / name
            rel = str(full.relative_to(BASE)).replace(os.sep, "/")
            if rel in SKIP_NAMES:
                continue
            out.append(full)
    return sorted(out, key=lambda p: str(p.relative_to(BASE)).replace(os.sep, "/"))


def build() -> dict:
    files = [{"path": str(p.relative_to(BASE)).replace(os.sep, "/"),
              "bytes": p.stat().st_size, "sha256": sha256(p)} for p in walk()]
    return {
        "package": "16698",
        "title": "《仓推》CANGTUI · B3 游玩轨迹 · 交付包",
        "note": "全量文件指纹：path/bytes/sha256。复算：python3 verify_sources.py（exit 0 = 一致）；--rebuild 重写本文件。"
                "跳过 __pycache__ / *.pyc / .git / 本文件 / verify_sources.py。",
        "generated_at": datetime.datetime.now().astimezone().isoformat(timespec="seconds"),
        "file_count": len(files),
        "total_bytes": sum(e["bytes"] for e in files),
        "files": files,
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--rebuild", action="store_true")
    ap.add_argument("--list", action="store_true")
    a = ap.parse_args()

    if a.rebuild or not MF.exists():
        mf = build()
        MF.write_text(json.dumps(mf, ensure_ascii=False, indent=2), encoding="utf-8")
        print("写出 source-manifest.json：%d 文件 / %d 字节" % (mf["file_count"], mf["total_bytes"]))
        if a.rebuild:
            return 0

    mf = json.loads(MF.read_text(encoding="utf-8"))
    listed = {e["path"]: e for e in mf["files"]}
    actual = {str(p.relative_to(BASE)).replace(os.sep, "/"): p for p in walk()}
    missing = sorted(set(listed) - set(actual))
    unlisted = sorted(set(actual) - set(listed))
    changed = sorted(k for k in set(listed) & set(actual)
                     if actual[k].stat().st_size != listed[k]["bytes"] or sha256(actual[k]) != listed[k]["sha256"])
    ok = not (missing or unlisted or changed)
    print("manifest : %d 文件 / %d 字节（generated_at %s）" % (mf["file_count"], mf["total_bytes"], mf.get("generated_at", "?")))
    print("实际     : %d 文件" % len(actual))
    print("一致     : %s" % ("PASS" if ok else "FAIL"))
    print("  缺失 missing=%d 新增 unlisted=%d 变更 changed=%d" % (len(missing), len(unlisted), len(changed)))
    if a.list or not ok:
        for k in changed[:20]:
            print("  CHANGED  " + k)
        for k in missing[:20]:
            print("  MISSING  " + k)
        for k in unlisted[:20]:
            print("  UNLISTED " + k)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
