#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""客户验收自检（pytest / 直接 python3 都能跑）：把「四态」当断言。

    python3 test_package.py        # 或 pytest -q test_package.py

断言口径（期望值写死，不读任何候选自评）：
  · 03_reference / solution        0 failed, 14 passed
  · variants/alt_1、alt_2          0 failed
  · mutants/m1_*、m2_*             must fail（至少 1 条挂）
  · 02_starter、starter            必须挂（≥1 条）
"""
import sys
import pathlib

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from run_verifier import run  # noqa: E402

PKG = HERE.parent


def _mutants():
    d = PKG / "mutants"
    return sorted(p.name for p in d.iterdir() if p.is_dir()) if d.is_dir() else []


def test_reference_all_green():
    r = run("03_reference")
    assert r["failed"] == 0 and r["tests"] == 14, r


def test_solution_mirror_all_green():
    r = run("solution")
    assert r["failed"] == 0 and r["tests"] == 14, r


def test_variants_green():
    for name in ("alt_1", "alt_2"):
        r = run(f"variants/{name}")
        assert r["failed"] == 0, (name, r)


def test_mutants_must_fail():
    names = _mutants()
    assert len(names) >= 2, f"至少需要 2 个变异体，实际 {names}"
    for name in names:
        r = run(f"mutants/{name}")
        assert r["failed"] >= 1, f"变异体 {name} 竟然全绿：{r}"


def test_starter_must_fail():
    for name in ("02_starter", "starter"):
        r = run(name)
        assert r["failed"] >= 1, f"{name} 竟然全绿：{r}"


if __name__ == "__main__":
    fails = 0
    for fn in [test_reference_all_green, test_solution_mirror_all_green, test_variants_green,
               test_mutants_must_fail, test_starter_must_fail]:
        try:
            fn()
            print("PASS", fn.__name__)
        except AssertionError as e:
            fails += 1
            print("FAIL", fn.__name__, "->", str(e)[:400])
    print("RESULT:", "PASS" if fails == 0 else f"FAIL({fails})")
    sys.exit(1 if fails else 0)
