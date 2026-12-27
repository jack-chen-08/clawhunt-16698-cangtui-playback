#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""状态指纹全量核对（浏览器侧 ↔ states.jsonl）：
起 record.html，对 states.jsonl 的每一条快照帧号调用 window.__stateAt(f)，
把浏览器按同一份 playback.js 算出的状态与 states.jsonl 里落盘的快照逐字段比对。

意义：视频的每一帧画面就是浏览器用这套状态画的；这条核对把「画面里的状态」与「文件里的状态」
钉死在同一帧号上（不是抽样 12 个，而是 238 条全量）。

用法：python3 tools/verify_state_parity.py
"""
import functools
import glob
import http.server
import json
import os
import socket
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def chromium_exe():
    """本机 Playwright 与已装 chromium 版本号不一致，显式挑一个能用的可执行文件。"""
    if os.environ.get("CHROMIUM", "").strip():
        return os.environ["CHROMIUM"].strip()
    for pat in ("~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome",
                "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome"):
        hits = sorted(glob.glob(os.path.expanduser(pat)))
        if hits:
            return hits[-1]
    return None


def free_port():
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def main():
    from playwright.sync_api import sync_playwright

    port = free_port()
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(H, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()

    states = [json.loads(l) for l in (ROOT / "states.jsonl").read_text(encoding="utf-8").splitlines() if l.strip()]
    frames = [s["frame"] for s in states]

    with sync_playwright() as pw:
        exe = chromium_exe()
        kw = {"args": ["--hide-scrollbars"]}
        if exe:
            kw["executable_path"] = exe
        b = pw.chromium.launch(**kw)
        page = b.new_page(viewport={"width": 1280, "height": 720})
        page.goto(f"http://127.0.0.1:{port}/src/record.html", wait_until="load")
        page.wait_for_function("window.__ready === true || window.__error", timeout=120000)
        fps = page.evaluate("fs => fs.map(f => window.__stateAt(f))", frames)
        b.close()
    srv.shutdown()

    bad = []
    for s, fp in zip(states, fps):
        checks = {
            "steps": fp["steps"] == s["steps"],
            "pushes": fp["pushes"] == s["pushes"],
            "undo_depth": fp["undo_depth"] == s["undo_depth"],
            "solved": bool(fp["solved"]) == bool(s["solved"]),
            "player": fp["player"] == s["player"],
            "boxes": sorted(map(tuple, fp["boxes"] or [])) == sorted(map(tuple, s["boxes"])),
            "level": (fp["level"] == s["level"]) if s.get("level") else True,
        }
        if not all(checks.values()):
            bad.append({"frame": s["frame"], "fail": [k for k, v in checks.items() if not v],
                        "dbg": {"browser": fp, "states": s}})

    lines = []
    lines.append("# 状态指纹全量核对（verify_state_parity.py）\n")
    lines.append("做法：登录 `src/record.html`，对 `states.jsonl` 的每个快照帧号调用 `window.__stateAt(f)`，")
    lines.append("把浏览器按同一份 `src/lib/playback.js` 算出的状态与落盘快照逐字段比对。\n")
    lines.append(f"- 参与核对快照：**{len(states)} 条**（`states.jsonl` 全量，覆盖 7200 帧里每 500ms 一条）")
    lines.append(f"- 比对字段：level / player / boxes（排序后）/ steps / pushes / undo_depth / solved")
    lines.append(f"- 全等：**{len(states) - len(bad)}/{len(states)}**")
    if bad:
        lines.append("\n不一致明细：")
        for b_ in bad[:20]:
            lines.append(f"- 帧 {b_['frame']}：{b_['fail']}")
    lines.append("")
    (ROOT / "evidence" / "state_parity_report.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines))
    print("RESULT:", "PASS" if not bad else "FAIL")
    return 0 if not bad else 1


if __name__ == "__main__":
    raise SystemExit(main())
