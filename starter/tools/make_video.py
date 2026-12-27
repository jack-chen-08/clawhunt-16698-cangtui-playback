#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""逐帧渲染 → H.264 编码 → video.mp4（1280x720 / 60fps / 7200 帧 / 120.000s）

流程：起本地静态服务 → Playwright(Chromium) 打 src/record.html → 批量取 PNG dataURL
     → 直接喂 ffmpeg stdin（image2pipe，不落 7200 张中间图）→ 顺带存 12 个锚点 PNG。

用法：
    python3 tools/make_video.py            # 全量 7200 帧
    FRAMES_LIMIT=120 python3 tools/make_video.py   # 冒烟：只渲染前 120 帧
"""
import base64
import functools
import json
import os
import socket
import subprocess
import sys
import threading
import http.server
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FPS = 60
TOTAL = 7200
BATCH = 30


def free_port() -> int:
    s = socket.socket()
    s.bind(("127.0.0.1", 0))
    p = s.getsockname()[1]
    s.close()
    return p


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve(port: int):
    h = functools.partial(Handler, directory=str(ROOT))
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", port), h)
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv


def png_bytes(data_url: str) -> bytes:
    assert data_url.startswith("data:image/png;base64,"), data_url[:40]
    return base64.b64decode(data_url.split(",", 1)[1])


def main():
    from playwright.sync_api import sync_playwright

    # 本机 Playwright 版本与已装浏览器号不一致（缺 chromium_headless_shell-1259），
    # 直接用 CHROMIUM 环境变量或自动探测已装的 chromium 可执行文件，避免卡在「下载浏览器」。
    exe = os.environ.get("CHROMIUM", "").strip() or None

    anchor_only = os.environ.get("ANCHOR_ONLY", "") == "1"

    limit = int(os.environ.get("FRAMES_LIMIT", "0") or 0)
    total = limit or TOTAL
    port = free_port()
    srv = serve(port)

    anchors = json.loads((ROOT / "build" / "anchors.json").read_text(encoding="utf-8"))
    anchor_by_frame = {a["frame"]: a for a in anchors}
    anchor_dir = ROOT / "evidence" / "anchors"
    anchor_dir.mkdir(parents=True, exist_ok=True)

    out_mp4 = ROOT / "video.mp4"
    if anchor_only:
        for old in anchor_dir.glob("*.png"):
            old.unlink()
    ff = None if anchor_only else subprocess.Popen(
        [
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-f", "image2pipe", "-vcodec", "png", "-framerate", str(FPS), "-i", "-",
            "-c:v", "libx264", "-preset", "medium", "-crf", "18",
            "-pix_fmt", "yuv420p", "-r", str(FPS),
            "-movflags", "+faststart",
            "-metadata", "title=《仓推》CANGTUI 游玩轨迹回放",
            str(out_mp4),
        ],
        stdin=subprocess.PIPE,
    )

    state_fingerprints = []
    with sync_playwright() as pw:
        launch_kw = dict(args=["--force-device-scale-factor=1", "--hide-scrollbars", "--font-render-hinting=none"])
        if exe:
            launch_kw["executable_path"] = exe
        browser = pw.chromium.launch(**launch_kw)
        page = browser.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
        page.goto(f"http://127.0.0.1:{port}/src/record.html", wait_until="load")
        page.wait_for_function("window.__ready === true || window.__error", timeout=120000)
        err = page.evaluate("window.__error || null")
        if err:
            raise RuntimeError("页面初始化失败：" + err)

        f = 0
        if anchor_only:
            # 只出锚点图（不重编码视频，秒级）；换锚点帧号后用这个模式补图
            for a in sorted(anchors, key=lambda x: x["frame"]):
                fr = a["frame"]
                du = page.evaluate("f => window.__frameAt(f)", fr)
                png = png_bytes(du)
                (anchor_dir / f"{a['id']}_{a['kind']}_f{fr:04d}.png").write_bytes(png)
                state_fingerprints.append(page.evaluate("f => window.__stateAt(f)", fr))
                print(f"  anchor {a['id']} f{fr}", flush=True)
            total = 0
        while f < total:
            n = min(BATCH, total - f)
            data = page.evaluate("([s, n]) => window.__frames(s, n)", [f, n])
            assert len(data) == n, (len(data), n)
            for i, du in enumerate(data):
                fr = f + i
                png = png_bytes(du)
                ff.stdin.write(png)
                if fr in anchor_by_frame:
                    a = anchor_by_frame[fr]
                    (anchor_dir / f"{a['id']}_{a['kind']}_f{fr:04d}.png").write_bytes(png)
                    fp = page.evaluate("f => window.__stateAt(f)", fr)
                    state_fingerprints.append(fp)
            f += n
            if f % 600 == 0 or f == total:
                print(f"  rendered {f}/{total}", flush=True)

        browser.close()

    if ff is not None:
        ff.stdin.close()
        rc = ff.wait()
        if rc != 0:
            raise SystemExit(f"ffmpeg 退出码 {rc}")
    srv.shutdown()

    (ROOT / "build" / "anchor_state_fingerprints.json").write_text(
        json.dumps(state_fingerprints, ensure_ascii=False, indent=1), encoding="utf-8"
    )
    if anchor_only:
        print(f"OK 锚点重出完成：{len(anchors)} 张（未重编码 video.mp4）")
    else:
        size = out_mp4.stat().st_size
        print(f"OK video.mp4 {size/1e6:.2f} MB, frames={total}")


if __name__ == "__main__":
    sys.exit(main())
