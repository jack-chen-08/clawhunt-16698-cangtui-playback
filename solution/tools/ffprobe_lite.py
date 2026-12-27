#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ffprobe 替代（本机未装 ffprobe，只有 ffmpeg 二进制）：直接解析 mp4 box，输出与
`ffprobe -show_streams/-show_format` 同口径的字段：codec_name / width / height /
avg_frame_rate / nb_frames / duration。

用法：python3 tools/ffprobe_lite.py video.mp4
"""
import json
import math
import struct
import sys
from pathlib import Path

CONTAINERS = {b"moov", b"trak", b"mdia", b"minf", b"stbl", b"edts", b"dinf"}


def boxes(buf: bytes, start: int, end: int):
    off = start
    while off + 8 <= end:
        size, typ = struct.unpack(">I4s", buf[off:off + 8])
        hdr = 8
        if size == 1:
            size = struct.unpack(">Q", buf[off + 8:off + 16])[0]
            hdr = 16
        elif size == 0:
            size = end - off
        if size < hdr or off + size > end:
            break
        yield typ, off + hdr, off + size
        off += size


def find(buf, start, end, path):
    """按 path（如 [b'moov', b'trak']）深度优先找第一个匹配盒，返回 (payload_start, payload_end)。"""
    for typ, ps, pe in boxes(buf, start, end):
        if typ == path[0]:
            if len(path) == 1:
                return ps, pe
            got = find(buf, ps, pe, path[1:])
            if got:
                return got
    return None


def find_all(buf, start, end, typ_want):
    return [(ps, pe) for typ, ps, pe in boxes(buf, start, end) if typ == typ_want]


def mdhd(buf, ps, pe=None):
    ver = buf[ps]
    if ver == 1:
        timescale, duration = struct.unpack(">IQ", buf[ps + 20:ps + 32])
    else:
        timescale, duration = struct.unpack(">II", buf[ps + 12:ps + 20])
    return timescale, duration


def stts(buf, ps, pe=None):
    n = struct.unpack(">I", buf[ps + 4:ps + 8])[0]
    total, deltas = 0, set()
    off = ps + 8
    for _ in range(n):
        cnt, delta = struct.unpack(">II", buf[off:off + 8])
        total += cnt
        deltas.add(delta)
        off += 8
    return total, sorted(deltas)


def tkhd_wh(buf, ps, pe=None):
    # version 0: payload 84 字节，width 在 +76；version 1: 96 字节，width 在 +88（均为 16.16 定点）
    ver = buf[ps]
    off = ps + (76 if ver == 0 else 88)
    if pe is not None and pe - off >= 8:
        w, h = struct.unpack(">II", buf[off:off + 8])
        return w >> 16, h >> 16
    return None, None


def _frac(num, den):
    if not num or not den:
        return None
    g = math.gcd(num, den)
    return f"{num // g}/{den // g}"


def probe(path: Path):
    buf = path.read_bytes()
    out = {"file": path.name, "size_bytes": len(buf)}
    moov = find(buf, 0, len(buf), [b"moov"])
    if not moov:
        raise SystemExit("no moov box")
    traks = find_all(buf, moov[0], moov[1], b"trak")
    for ps, pe in traks:
        hdlr = find(buf, ps, pe, [b"mdia", b"hdlr"])
        if not hdlr or buf[hdlr[0] + 8:hdlr[0] + 12] != b"vide":
            continue
        mdhd_box = find(buf, ps, pe, [b"mdia", b"mdhd"])
        timescale, duration = mdhd(buf, mdhd_box[0], mdhd_box[1]) if mdhd_box else (None, None)
        tkhd_box = find(buf, ps, pe, [b"tkhd"])
        w, h = tkhd_wh(buf, tkhd_box[0], tkhd_box[1]) if tkhd_box else (None, None)
        stts_box = find(buf, ps, pe, [b"mdia", b"minf", b"stbl", b"stts"])
        nb, deltas = stts(buf, stts_box[0], stts_box[1]) if stts_box else (None, [])
        stsd_box = find(buf, ps, pe, [b"mdia", b"minf", b"stbl", b"stsd"])
        codec = None
        if stsd_box:
            # stsd: version/flags(4) + entry_count(4) 之后是第一个 sample entry: size(4)+fourcc(4)
            codec = buf[stsd_box[0] + 12:stsd_box[0] + 16].decode("ascii", "replace").strip()
        out.update({
            "codec_name": {"avc1": "h264", "hvc1": "hevc", "mp4v": "mpeg4"}.get(codec, codec),
            "codec_tag_string": codec,
            "width": w, "height": h,
            "time_base": f"1/{timescale}" if timescale else None,
            "nb_frames": nb,
            "frame_deltas_ticks": deltas,
            "avg_frame_rate": _frac(timescale, deltas[0] if deltas else 0),
            "r_frame_rate": _frac(timescale, deltas[0] if deltas else 0),
            "duration_seconds": round(duration / timescale, 6) if (timescale and duration) else None,
            "constant_frame_delta": len(deltas) == 1,
        })
        break
    return out


if __name__ == "__main__":
    target = Path(sys.argv[1] if len(sys.argv) > 1 else "video.mp4")
    print(json.dumps(probe(target), ensure_ascii=False, indent=1))
