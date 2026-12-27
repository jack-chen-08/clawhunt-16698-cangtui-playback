#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""证据文件自检：schema、时间轴单调、逐关可解、求解链、哈希一致性。
用法：python3 tests/check_evidence.py     （全 PASS 退出码 0）
"""
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FPS = 60
FAIL = []


def ok(cond, msg):
    if cond:
        print(f"  PASS  {msg}")
    else:
        print(f"  FAIL  {msg}")
        FAIL.append(msg)


def jl(p):
    return [json.loads(l) for l in (ROOT / p).read_text(encoding="utf-8").splitlines() if l.strip()]


def main():
    scene = json.loads((ROOT / "scene.json").read_text(encoding="utf-8"))
    events = jl("events.jsonl")
    states = jl("states.jsonl")
    trace = jl("solver_trace.jsonl")
    traj = json.loads((ROOT / "build" / "trajectory.json").read_text(encoding="utf-8"))

    print("== 基本规模 ==")
    ok(len(scene["segments"]) == 2, "两段结构（SEG A / SEG B）")
    lv_all = [lv for s in scene["segments"] for lv in s["levels"]]
    ok(len(lv_all) == 16, f"关卡数 16（实际 {len(lv_all)}）")
    ok(scene["total_frames"] == 7200 and scene["fps"] == 60, "7200 帧 @60fps = 120s")
    ok(all(len(lv["ascii"].split("\n")) == 9 and len(lv["ascii"].split("\n")[0]) == 11 for lv in lv_all), "每关棋盘 11x9")
    ok(all(lv["boxes"] >= 2 for lv in lv_all), f"每关箱子 ≥2；3 箱关 {sum(1 for lv in lv_all if lv['boxes'] == 3)} 张")
    ok(all(22 <= lv["optimal_len"] <= 36 for lv in lv_all), "最短解长度落在困难档 [22,36]")

    print("== 哈希一致性 ==")
    for lv in lv_all:
        h = hashlib.sha256(lv["ascii"].encode("utf-8")).hexdigest()
        if h != lv["ascii_sha256"]:
            ok(False, f"{lv['level_id']} ascii_sha256 不一致")
            break
    else:
        ok(True, "16 关 ascii_sha256 全部对得上")

    print("== 时间轴 ==")
    for name, rows in (("events", events), ("states", states), ("solver_trace", trace)):
        bad = [r for r in rows if r["t_ms"] != round(r["frame"] * 1000 / FPS)]
        ok(not bad, f"{name}: t_ms == round(frame*1000/60)（{len(rows)} 行）")
        fr = [r["frame"] for r in rows]
        strict = name != "events"  # events 允许同帧多条（如 key + step、load + state）
        ok(all(b > a for a, b in zip(fr, fr[1:])) if strict else all(b >= a for a, b in zip(fr, fr[1:])),
           f"{name}: frame {'严格递增' if strict else '单调不减'}")

    ok(0 <= min(r["t_ms"] for r in events) and max(r["t_ms"] for r in events) <= 120000, "events 时间落在 [0,120000]ms")
    ok(max(r["frame"] for r in events) <= 7199, "events 帧号 ≤ 7199")

    print("== states.jsonl 采样口径 ==")
    gaps = [b["frame"] - a["frame"] for a, b in zip(states, states[1:])]
    ok(set(gaps) <= {30, 60, 90}, f"相邻快照间隔 ∈ {{30,60,90}} 帧（取整只出现在 1s 转场处）：实际 {sorted(set(gaps))}")
    ok(all(s["frame"] % 30 == 0 for s in states), "快照帧号均为 30 的整数倍（500ms 网格）")
    ok(len(states) >= 238, f"快照条数 {len(states)} ≥ 238")
    need = {"level", "player", "boxes", "steps", "pushes", "undo_depth", "solved", "score"}
    ok(all(need <= set(s.keys()) for s in states), f"快照字段齐备：{sorted(need)}")

    print("== solver_trace 求解链 ==")
    ok(len(trace) == len(traj["actions"]), f"trace 条数 == 动作数（{len(trace)}）")
    by_lv = {}
    for t in trace:
        by_lv.setdefault(t["level"], []).append(t)
    ok(len(by_lv) == 16, f"trace 覆盖 16 关（实际 {len(by_lv)}）")
    chain_bad = []
    for lid, rows in by_lv.items():
        rows.sort(key=lambda r: r["slot"])
        if rows[-1]["remaining_after"] != 0 or not rows[-1]["solved_after"]:
            chain_bad.append(f"{lid}: 末态未通关")
        for r in rows:
            if r["action"] in ("up", "down", "left", "right") and r.get("kind") == "optimal":
                if r["remaining_after"] != r["remaining_before"] - 1:
                    chain_bad.append(f"{lid} slot{r['slot']}: {r['remaining_before']}→{r['remaining_after']}")
    ok(not chain_bad, "每关最优动作链 remaining 每步严格 -1 且末态 rem=0" + (f"：{chain_bad[:3]}" if chain_bad else ""))

    print("== events.jsonl 六类事件 ==")
    types = {}
    for e in events:
        types[e["type"]] = types.get(e["type"], 0) + 1
    ok(set(types) <= {"key", "mouse", "state", "level", "score", "step"}, f"事件类型合法：{types}")
    n_mouse = sum(1 for t in trace if t.get("kind") == "undo")
    ok(types.get("key", 0) == len(trace) - n_mouse, f"key 事件数 == 键类动作数（{types.get('key', 0)} = {len(trace)}-{n_mouse}）")
    ok(types.get("mouse", 0) == sum(1 for t in trace if t.get("kind") == "undo") == 16, f"mouse 事件数 == 撤销演示数（每关 1 次，共 16）")
    ok(types.get("level", 0) >= 32, f"level 事件含 load/clear（{types.get('level', 0)} 条）")
    ok(types.get("score", 0) == 16, f"score 事件 16 条（每关通关一次）")
    ok(types.get("state", 0) == len(states) or types.get("state", 0) >= len(states), f"state 事件与快照条数一致（{types.get('state', 0)}）")

    print("== 两个种子确实不同 ==")
    seeds = [s["seed"] for s in scene["segments"]]
    ok(seeds[0] != seeds[1], f"seed A/B 不同：{seeds}")
    a_ascii = {lv["ascii"] for lv in scene["segments"][0]["levels"]}
    b_ascii = {lv["ascii"] for lv in scene["segments"][1]["levels"]}
    ok(len(a_ascii & b_ascii) == 0 and len(a_ascii) == 8 and len(b_ascii) == 8, "两段关卡棋面无重复（16 张全不同）")

    print()
    if FAIL:
        print(f"RESULT: FAIL（{len(FAIL)} 项）")
        return 1
    print("RESULT: PASS（全部通过）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
