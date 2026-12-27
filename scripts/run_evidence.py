#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""run_evidence.py · 一键复跑 16698 交付包的全部基线证据（零依赖，只用 Python 3 标准库 + node）。

跑完把每份证据写成「# date / # cmd / --- / 输出 / --- exit」格式落到 evidence/，
并重写 evidence/mutants_summary.json（变异体逐个是否被抓、被抓在哪些用例）。

用法：python3 scripts/run_evidence.py [--skip-video-checks]
退出码：0 = 全部符合预期；1 = 有不符合（逐条打印）。
"""
import datetime
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

BASE = Path(__file__).resolve().parent.parent
VER = BASE / "04_verifier"
EV = BASE / "evidence"
sys.path.insert(0, str(VER))
from run_verifier import run as vrun  # noqa: E402

MUTANTS = [
    ("m1_ascii_loses_target", "generator.js", "F1",
     "ASCII 归档回到起始版：玩家站目标点写 @（目标点被吃掉），箱子落位写 $ 而非 *"),
    ("m2_frame_state_shared", "playback.js", "F2",
     "逐帧状态回到起始版：帧里塞可变 state 引用，早期帧全被末态倒灌"),
]


def stamp():
    return datetime.datetime.now().astimezone().isoformat(timespec="seconds")


def sh(args, cwd=BASE, env_extra=None, timeout=1800):
    env = dict(os.environ)
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    env.update(env_extra or {})
    p = subprocess.run([str(a) for a in args], cwd=str(cwd), env=env,
                       capture_output=True, text=True, timeout=timeout)
    return p.returncode, (p.stdout or "") + (p.stderr or "")


def write_ev(name, cmd_desc, body, exit_code):
    text = "# date: %s\n# cmd : %s\n---\n%s\n--- exit: %s\n" % (
        stamp(), cmd_desc, body.rstrip("\n"), exit_code)
    (EV / name).write_text(text, encoding="utf-8")
    print("[ev] %-42s exit=%s" % (name, exit_code))


def fmt_target(r):
    """run_verifier.run() 的结构化结果 → 人读文本（与 run_verifier.py 的打印同口径）。"""
    out = ["TARGET %s: %d passed / %d failed (tests=%d, score=%s, resolved=%s)" % (
        r["target"], r["passed"], r["failed"], r["tests"], r["score"], r["resolved"])]
    for n in r["failed_names"]:
        out.append("  FAILED: " + n)
    out.append("RESULT: " + ("PASS" if r["resolved"] else "FAIL"))
    return "\n".join(out)


def sha256(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for c in iter(lambda: f.read(1 << 16), b""):
            h.update(c)
    return h.hexdigest()


def dir_files(d):
    out = []
    for dp, dn, fn in os.walk(d):
        dn[:] = [x for x in dn if x not in ("__pycache__", ".git", "node_modules")]
        for f in fn:
            if f.endswith(".pyc"):
                continue
            out.append(Path(dp) / f)
    return sorted(out)


def main():
    skip_video = "--skip-video-checks" in sys.argv
    EV.mkdir(parents=True, exist_ok=True)
    bad = []

    # 0) 空提交夹具：纯空目录（无 src/lib/solver.js，判分器必须 0 分）
    empty = EV / "_empty_submission"
    if empty.exists():
        shutil.rmtree(empty)
    empty.mkdir(parents=True)
    (empty / "README.txt").write_text(
        "空提交夹具：没有任何实现文件，判分器应当 0 passed / 14 failed。\n", encoding="utf-8")

    # 1) 七个目标逐个实跑
    plan = [
        ("01_initial_starter.txt", "02_starter", "must_fail"),
        ("02_reference.txt", "03_reference", "must_pass"),
        ("03_alt_1.txt", "variants/alt_1", "must_pass"),
        ("04_alt_2.txt", "variants/alt_2", "must_pass"),
        ("05_mutant_m1_ascii_loses_target.txt", "mutants/m1_ascii_loses_target", "must_fail"),
        ("06_mutant_m2_frame_state_shared.txt", "mutants/m2_frame_state_shared", "must_fail"),
        ("07_empty_submission.txt", "evidence/_empty_submission", "must_fail"),
    ]
    results = {}
    for name, target, kind in plan:
        r = vrun(target)
        results[target] = r
        write_ev(name, "python3 04_verifier/run_verifier.py %s" % target, fmt_target(r),
                 0 if r["resolved"] else 1)
        if kind == "must_pass" and not r["resolved"]:
            bad.append("%s 应全绿却 FAIL（%d failed）" % (target, r["failed"]))
        if kind == "must_fail" and r["resolved"]:
            bad.append("%s 应挂却全绿" % target)
        if target == "03_reference" and not (r["passed"] == 14 and r["failed"] == 0):
            bad.append("03_reference 应为 14 passed / 0 failed，实际 %d/%d" % (r["passed"], r["failed"]))

    # 2) 变异体规格与实跑汇总
    spec = {
        "note": "变异体 = 只把参考解的某一处修复回退成 02_starter 版（其余与 03_reference 逐字节相同）；必须被 14 条用例抓到。",
        "base": "03_reference", "starter": "02_starter", "generated_at": stamp(),
        "mutants": [
            {"id": m, "path": "mutants/%s" % m, "file_reverted_to_starter": "src/lib/" + f,
             "defect": d, "what": w}
            for m, f, d, w in MUTANTS
        ],
    }
    (EV / "mutants.json").write_text(json.dumps(spec, ensure_ascii=False, indent=2), encoding="utf-8")
    ms = {"note": "实跑结果：variants/alt_1·alt_2 须满分（假阳性=0），mutants/* 须至少 1 条挂。",
          "generated_at": stamp(), "targets": {}}
    for m, f, d, w in MUTANTS:
        r = results["mutants/" + m]
        ms["targets"]["mutants/" + m] = {
            "defect": d, "passed": r["passed"], "failed": r["failed"], "score": r["score"],
            "exit": 0 if r["resolved"] else 1, "caught": r["failed"] >= 1,
            "caught_by": r["failed_names"],
        }
        if r["failed"] < 1:
            bad.append("变异体 %s 没被抓（判据恒真）" % m)
    for alt in ("variants/alt_1", "variants/alt_2"):
        r = results[alt]
        ms["targets"][alt] = {"passed": r["passed"], "failed": r["failed"], "score": r["score"],
                              "exit": 0 if r["resolved"] else 1, "false_positive": r["failed"]}
    for t in ("02_starter", "03_reference", "evidence/_empty_submission"):
        r = results[t]
        ms["targets"][t] = {"passed": r["passed"], "failed": r["failed"], "score": r["score"],
                            "exit": 0 if r["resolved"] else 1}
    (EV / "mutants_summary.json").write_text(json.dumps(ms, ensure_ascii=False, indent=2), encoding="utf-8")
    write_ev("08_mutants_summary.txt", "json 汇总：evidence/mutants_summary.json",
             "\n".join("%s -> passed %d failed %d" % (k, v["passed"], v["failed"])
                       for k, v in ms["targets"].items()), 0)

    # 3) 干净副本：整包复制到包外再跑参考解（不依赖本机路径）
    tmp = Path(tempfile.mkdtemp(prefix="pkg16698_"))
    try:
        dst = tmp / "pkg"
        shutil.copytree(BASE, dst, ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
        code, out = sh([sys.executable, "04_verifier/run_verifier.py", "03_reference"], cwd=dst)
        write_ev("09_clean_clone.txt",
                 "cp 整包到包外临时目录后：python3 04_verifier/run_verifier.py 03_reference",
                 "\n".join(out.strip().splitlines()[-6:]), code)
        if code != 0:
            bad.append("干净副本复跑 03_reference 未全绿")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    # 4) 字节与行数对账（README / RUN_LOG 引用同一组数字）
    fx = json.loads((VER / "hidden_fixtures.json").read_text(encoding="utf-8"))
    diff = BASE / "STARTER_TO_REFERENCE.diff"
    lines = [
        "tests            14（04_verifier/test_0[1-5]*.mjs，node --test）",
        "hidden_fixtures  levels=%d synthetic=%d opts=%s" % (
            len(fx["levels"]), len(fx["synthetic"]), json.dumps(fx["opts"], ensure_ascii=False)),
        "02_starter       %d 文件 / %d 字节" % (len(dir_files(BASE / "02_starter")),
                                              sum(p.stat().st_size for p in dir_files(BASE / "02_starter"))),
        "03_reference     %d 文件 / %d 字节" % (len(dir_files(BASE / "03_reference")),
                                              sum(p.stat().st_size for p in dir_files(BASE / "03_reference"))),
        "04_verifier      %d 文件 / %d 字节" % (len(dir_files(VER)),
                                              sum(p.stat().st_size for p in dir_files(VER))),
        "STARTER_TO_REFERENCE.diff  %s 行" % (
            len(diff.read_text(encoding="utf-8").splitlines()) if diff.exists() else "（未生成）"),
        "cangtui_playback video.mp4  %d 字节" % (BASE / "cangtui_playback" / "video.mp4").stat().st_size,
    ]
    write_ev("10_sizes.txt", "python3 scripts/run_evidence.py（第 4 步）", "\n".join(lines), 0)

    # 5) 镜像同源对账：每对逐字节比较，任何差异都记 red
    pairs = [("02_starter", "starter"), ("03_reference", "solution"), ("04_verifier", "verifier")]
    rows, mismatch = [], 0
    for a, b in pairs:
        fa, fb = BASE / a, BASE / b
        if not fb.exists():
            rows.append("MISSING  %-14s 镜像目录 %s 不存在" % (a, b))
            mismatch += 1
            continue
        la = {str(p.relative_to(fa)): sha256(p) for p in dir_files(fa)}
        lb = {str(p.relative_to(fb)): sha256(p) for p in dir_files(fb)}
        only_a = sorted(set(la) - set(lb))
        only_b = sorted(set(lb) - set(la))
        diffn = sorted(k for k in set(la) & set(lb) if la[k] != lb[k])
        ok = not (only_a or only_b or diffn)
        rows.append("%-7s %-14s <- %-14s files=%d only_a=%d only_b=%d differ=%d %s" % (
            "SAME" if ok else "DIFF", a, b, len(la), len(only_a), len(only_b), len(diffn),
            (only_a + only_b + diffn)[:4]))
        if not ok:
            mismatch += 1
    for f in ("generator.js", "playback.js"):
        pa = BASE / "cangtui_playback" / "src" / "lib" / f
        pb = BASE / "03_reference" / "src" / "lib" / f
        same = pa.exists() and pb.exists() and sha256(pa) == sha256(pb)
        rows.append("%-7s cangtui_playback/src/lib/%s == 03_reference/src/lib/%s" % (
            "SAME" if same else "DIFF", f, f))
        if not same:
            mismatch += 1
    write_ev("11_mirror_parity.txt", "python3 scripts/run_evidence.py（第 5 步：镜像同源对账）",
             "\n".join(rows), 1 if mismatch else 0)
    if mismatch:
        bad.append("镜像同源对账有 %d 处不一致" % mismatch)

    # 6) 指纹清单：契约件 + 判分器
    keys = ["task/TASK.md", "docs/RUBRIC.md", "docs/BLOCKING_CRITERIA.md",
            "docs/SOURCES_AND_LICENSES.md", "docs/VERIFIER_REVIEW.md",
            "04_verifier/helpers.mjs", "04_verifier/oracle_model.mjs",
            "04_verifier/hidden_fixtures.json", "04_verifier/run_verifier.py",
            "04_verifier/test_package.py", "STARTER_TO_REFERENCE.diff"]
    keys += sorted(str(p.relative_to(BASE)) for p in VER.glob("test_0*.mjs"))
    man = []
    for k in keys:
        p = BASE / k
        man.append("%s  %s" % (sha256(p), k) if p.exists() else "MISSING  " + k)
    write_ev("12_manifest_sha256.txt",
             "python3 scripts/run_evidence.py（第 6 步：sha256 指纹，sha256sum -c 可对）",
             "\n".join(man), 0)

    # 7) 素材包轻闸（证据自检 / 独立复算抽样 / 视频规格），可 --skip-video-checks 跳过
    if not skip_video:
        code, out = sh(["bash", "tests/run_tests.sh"], cwd=BASE / "cangtui_playback", timeout=1800)
        write_ev("13_cangtui_light_tests.txt",
                 "cd cangtui_playback && bash tests/run_tests.sh", out, code)
        if code != 0:
            bad.append("cangtui_playback 轻闸未过")
    else:
        write_ev("13_cangtui_light_tests.txt", "（本轮 --skip-video-checks 跳过）", "SKIPPED", 0)

    print("\n== run_evidence: %s ==" % ("OK" if not bad else "有 %d 条不符" % len(bad)))
    for b in bad:
        print("  -", b)
    return 0 if not bad else 1


if __name__ == "__main__":
    sys.exit(main())

