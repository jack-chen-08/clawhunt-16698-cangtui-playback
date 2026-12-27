#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""独立复算裁判（纯 Python，不 import 任何 JS 侧代码）。

用途：拿 solver_trace.jsonl 里任意一条的 state_before，用独立的 BFS 重新算最短剩余步数，
      与 trace 里记录的 remaining_before 比对。用来排除「生成器与求解器共用一份代码自证自洽」。

用法：
    python3 tests/solve.py --sample 3                 # 自动抽 3 条（首/中/末）复算
    python3 tests/solve.py --slot A-L0:3              # 指定 level:slot
    python3 tests/solve.py --all-counts               # 只打印每关最优长度与解路径长度（含撤销演示）
"""
import argparse
import json
import sys
from collections import deque
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIRS = {"ArrowUp": (0, -1), "ArrowDown": (0, 1), "ArrowLeft": (-1, 0), "ArrowRight": (1, 0)}


def load_scene():
    return json.loads((ROOT / "scene.json").read_text(encoding="utf-8"))


def parse_level(scene, level_id):
    for seg in scene["segments"]:
        for lv in seg["levels"]:
            if lv["level_id"] == level_id:
                walls = lv["walls"]
                rows, cols = len(walls), len(walls[0])
                block = set()
                for y, row in enumerate(walls):
                    for x, ch in enumerate(row):
                        if ch == "#":
                            block.add((x, y))
                ascii_lines = lv["ascii"].split("\n")
                targets, boxes, player = set(), [], None
                for y, row in enumerate(ascii_lines):
                    for x, ch in enumerate(row):
                        if ch in ".*$@+":
                            if ch in ".*+":
                                targets.add((x, y))
                        if ch in "$*":
                            boxes.append((x, y))
                        if ch in "@+":
                            player = (x, y)
                return {"cols": cols, "rows": rows, "block": block, "targets": targets,
                        "boxes": boxes, "player": player, "optimal_len": lv["optimal_len"], "lv": lv}
    raise KeyError(level_id)


def bfs(block, targets, player, boxes, cols, rows, max_nodes=400000):
    """最短步数（步 = 一次方向键，含走位与推箱）。返回 (dist, nodes)。"""
    start = (player, tuple(sorted(boxes)))
    if all(b in targets for b in start[1]):
        return 0, 1
    dist = {start: 0}
    q = deque([start])
    nodes = 1
    while q:
        (px, py), bs = q.popleft()
        d = dist[((px, py), bs)]
        for dx, dy in DIRS.values():
            nx, ny = px + dx, py + dy
            if (nx, ny) in block or not (0 <= nx < cols and 0 <= ny < rows):
                continue
            if (nx, ny) in bs:
                bx, by = nx + dx, ny + dy
                if (bx, by) in block or not (0 <= bx < cols and 0 <= by < rows) or (bx, by) in bs:
                    continue
                nbs = tuple(sorted((bx, by) if b == (nx, ny) else b for b in bs))
            else:
                nbs = bs
            st = ((nx, ny), nbs)
            if st in dist:
                continue
            dist[st] = d + 1
            nodes += 1
            if all(b in targets for b in nbs):
                return d + 1, nodes
            if nodes > max_nodes:
                return None, nodes
            q.append(st)
    return None, nodes


def check_one(scene, trace, idx):
    t = trace[idx]
    lv = parse_level(scene, t["level"])
    sb = t["state_before"]
    player = tuple(sb["player"])
    boxes = [tuple(b) for b in sb["boxes"]]
    dist, nodes = bfs(lv["block"], lv["targets"], player, boxes, lv["cols"], lv["rows"])
    ok = dist == t["remaining_before"]
    print(f"[{t['level']} slot {t['slot']}] frame={t['frame']} t_ms={t['t_ms']} action={t['action']}")
    print(f"    trace remaining_before={t['remaining_before']}  python BFS={dist}  nodes={nodes}  -> {'MATCH' if ok else 'MISMATCH'}")
    return ok


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sample", type=int, default=0)
    ap.add_argument("--slot", action="append", default=[])
    ap.add_argument("--all-counts", action="store_true")
    a = ap.parse_args()

    scene = load_scene()
    trace = [json.loads(l) for l in (ROOT / "solver_trace.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]

    if a.all_counts:
        for seg in scene["segments"]:
            for lv in seg["levels"]:
                print(f"{lv['level_id']}: optimal_len={lv['optimal_len']} boxes={lv['boxes']} attempts={lv['gen_attempt']} nodes={lv['solve_nodes']}")
        return 0

    picks = []
    if a.slot:
        for spec in a.slot:
            lid, slot = spec.split(":")
            for i, t in enumerate(trace):
                if t["level"] == lid and t["slot"] == int(slot):
                    picks.append(i)
    if a.sample:
        n = len(trace)
        picks += [n // 4, n // 2, (3 * n) // 4][: a.sample]
    if not picks:
        picks = [0]
    ok = all(check_one(scene, trace, i) for i in picks)
    print("\nRESULT:", "PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
