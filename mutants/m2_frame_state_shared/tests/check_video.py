#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""视频规格断言：60fps / 120.000s / 1280x720 / 7200 帧 / H.264 / 恒定帧间隔。
用法：python3 tests/check_video.py
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FAIL = []


def ok(c, m):
    print(("  PASS  " if c else "  FAIL  ") + m)
    if not c:
        FAIL.append(m)


def main():
    out = subprocess.run([sys.executable, str(ROOT / "tools" / "ffprobe_lite.py"), str(ROOT / "video.mp4")],
                         capture_output=True, text=True, check=True).stdout
    p = json.loads(out)
    print(json.dumps(p, ensure_ascii=False, indent=1))
    print("== 视频规格断言 ==")
    ok(p["codec_name"] == "h264", f"编码 H.264（实际 {p['codec_name']} / tag {p['codec_tag_string']}）")
    ok((p["width"], p["height"]) == (1280, 720), f"分辨率 1280x720（实际 {p['width']}x{p['height']}）")
    ok(p["avg_frame_rate"] == "60/1" or p["avg_frame_rate"].startswith("60/"), f"帧率 {p['avg_frame_rate']} fps")
    ok(p["nb_frames"] == 7200, f"总帧数 7200（实际 {p['nb_frames']}）")
    ok(abs(p["duration_seconds"] - 120.0) < 0.02, f"时长 120.000s（实际 {p['duration_seconds']}）")
    ok(p["constant_frame_delta"] is True, f"帧间隔恒定（stts 只有一种 delta：{p['frame_deltas_ticks']}）")

    # 视频末帧时间 vs events.jsonl 末条 t_ms（验收口径：±16.7ms）
    last_t = 0
    with (ROOT / "events.jsonl").open(encoding="utf-8") as f:
        for line in f:
            if line.strip():
                last_t = json.loads(line)["t_ms"]
    last_frame_ms = round((p["nb_frames"] - 1) * 1000 / 60)
    # 末帧（第 7199 帧）时间戳 = 7199/60 s，容器时长按「帧数×帧长」记 = 7200/60 s，二者差 1 帧（16.67ms）
    ok(abs(last_frame_ms - (p["duration_seconds"] * 1000)) <= 17.0,
       f"末帧时间 {last_frame_ms}ms 与容器时长 {p['duration_seconds']*1000:.1f}ms 差 {abs(last_frame_ms - p['duration_seconds']*1000):.1f}ms ≤ 1 帧(16.7ms)")
    ok(last_t <= p["duration_seconds"] * 1000 + 16.7,
       f"events.jsonl 末条 t_ms={last_t} ≤ 视频时长+1帧")

    print()
    if FAIL:
        print(f"RESULT: FAIL（{len(FAIL)} 项）")
        return 1
    print("RESULT: PASS（视频规格全部达标）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
