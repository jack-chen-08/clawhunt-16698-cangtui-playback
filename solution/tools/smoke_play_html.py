#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""play.html 单文件版真机冒烟：file:// 打开，确认能画、能用键盘驱动（画面哈希会变）。
用法：python3 tools/smoke_play_html.py
"""
import glob
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent


def chromium_exe():
    if os.environ.get("CHROMIUM", "").strip():
        return os.environ["CHROMIUM"].strip()
    for pat in ("~/.cache/ms-playwright/chromium-*/chrome-linux*/chrome",
                "/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome"):
        hits = sorted(glob.glob(os.path.expanduser(pat)))
        if hits:
            return hits[-1]
    return None


def main():
    url = "file://" + str(ROOT / "play.html")
    with sync_playwright() as pw:
        kw = {"args": ["--hide-scrollbars"]}
        exe = chromium_exe()
        if exe:
            kw["executable_path"] = exe
        b = pw.chromium.launch(**kw)
        page = b.new_page(viewport={"width": 1280, "height": 720})
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
        page.goto(url, wait_until="load")
        page.wait_for_timeout(1500)
        h0 = page.evaluate("(() => { const c = document.querySelector('canvas'); return c.toDataURL().length; })()")
        png0 = page.evaluate("document.querySelector('canvas').toDataURL()")
        page.keyboard.press("ArrowDown")
        page.wait_for_timeout(400)
        png1 = page.evaluate("document.querySelector('canvas').toDataURL()")
        page.keyboard.press("ArrowLeft")
        page.wait_for_timeout(400)
        png2 = page.evaluate("document.querySelector('canvas').toDataURL()")
        b.close()
    ok = (len(png0) > 50000) and (png0 != png1 != png2) and not errs
    print(f"canvas PNG 长度 {len(png0)} / 按键后画面是否变化：{png0 != png1}, {png1 != png2}")
    print("页面报错：", errs or "无")
    print("RESULT:", "PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
