#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""make_overlays.py —— 从 03_reference 派生两份「等价实现」覆盖层（scripts/overlays/variant_*）。

只改缺陷相关文件（F1: generator.js 的 levelToAscii、F2: playback.js 的逐帧快照），
用与参考解不同、但语义等价的写法，供 add_four_states.py 物化成 variants/alt_1、alt_2：
  · alt_1 = solver.js 换写法（本脚本不动，见同目录 variant_1/src/lib/solver.js）
           + generator.js 坐标集合查表 + playback.js freezeState 逐 key 复制
  · alt_2 = generator.js 字符表谓词 + playback.js JSON 往返深拷贝
  · 等价实现必须同样 39/39 全绿（假阳性 = 0）
本脚本可重跑（幂等）；产物已落盘，交付包里直接带着。
"""
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
REF = ROOT / "03_reference" / "src" / "lib"
OVL = ROOT / "scripts" / "overlays"

# --------------------------------------------------------------------------
# F1 的两种等价写法（替换 reference 的 levelToAscii 整段）
# --------------------------------------------------------------------------
GEN_V1 = '''// 关卡导出为 ASCII（等价实现 1：坐标集合 + 三态查表）
export function levelToAscii(level) {
  const keyOf = (p) => p[0] + ',' + p[1];
  const boxes = new Set(level.boxes.map(keyOf));
  const targets = new Set((level.targets || []).map(keyOf));
  const [px, py] = level.player;
  const rows = [];
  for (let y = 0; y < level.rows; y++) {
    let row = '';
    for (let x = 0; x < level.cols; x++) {
      if (level.walls[y][x] === '#') { row += '#'; continue; }
      const k = x + ',' + y;
      if (x === px && y === py) { row += targets.has(k) ? '+' : '@'; continue; }
      const b = boxes.has(k);
      const t = targets.has(k);
      row += b && t ? '*' : b ? '$' : t ? '.' : ' ';
    }
    rows.push(row);
  }
  return rows.join('\\n');
}
'''

GEN_V2 = '''// 关卡导出为 ASCII（等价实现 2：逐格字符表 + 布尔谓词）
export function levelToAscii(level) {
  const CH = { wall: '#', empty: ' ', box: '$', target: '.', both: '*', player: '@', playerOnTarget: '+' };
  const has = (arr, x, y) => (arr || []).some((p) => p[0] === x && p[1] === y);
  const at = (x, y) => {
    if (level.walls[y][x] === CH.wall) return CH.wall;
    const b = has(level.boxes, x, y);
    const t = has(level.targets, x, y);
    if (level.player[0] === x && level.player[1] === y) return t ? CH.playerOnTarget : CH.player;
    if (b && t) return CH.both;
    if (b) return CH.box;
    if (t) return CH.target;
    return CH.empty;
  };
  const out = [];
  for (let y = 0; y < level.rows; y++) {
    const chars = [];
    for (let x = 0; x < level.cols; x++) chars.push(at(x, y));
    out.push(chars.join(''));
  }
  return out.join('\\n');
}
'''

# --------------------------------------------------------------------------
# F2 的两种等价写法
# --------------------------------------------------------------------------
SNAP_REF = '''// 逐帧状态必须是快照：状态推进是就地改写的，直接引用会让所有早期帧都显示末态
function snapOf(state) {
  return {
    levelId: state.levelId,
    player: state.player.slice(),
    boxes: state.boxes.map((b) => b.slice()),
    steps: state.steps,
    pushes: state.pushes,
    undoDepth: state.undoDepth,
    solved: state.solved,
  };
}
'''

SNAP_V1 = '''// 逐帧状态必须是快照（等价实现 1：按 key 逐层复制，私有标记 __* 不进快照）
function freezeState(s) {
  const out = {};
  for (const k of Object.keys(s)) {
    if (k.startsWith('__')) continue;
    const v = s[k];
    out[k] = Array.isArray(v) ? v.map((item) => (Array.isArray(item) ? Array.from(item) : item)) : v;
  }
  return out;
}
'''

SNAP_V2 = '''// 逐帧状态必须是快照（等价实现 2：JSON 往返深拷贝后剔除私有标记）
function snapshotOf(s) {
  const copy = JSON.parse(JSON.stringify(s));
  delete copy.__scored;
  return copy;
}
'''


def sub_once(text, old, new, what):
    if text.count(old) != 1:
        sys.exit(f"make_overlays: {what} 命中 {text.count(old)} 次（应为 1）")
    return text.replace(old, new)


def main():
    gen = (REF / "generator.js").read_text(encoding="utf-8")
    pb = (REF / "playback.js").read_text(encoding="utf-8")

    head = gen.split("// 关卡导出为 ASCII")[0]
    if not head.strip():
        sys.exit("make_overlays: 找不到 generator.js 的 levelToAscii 段")
    if "levelToAscii" not in pb:
        pass

    (OVL / "variant_1" / "src" / "lib").mkdir(parents=True, exist_ok=True)
    (OVL / "variant_2" / "src" / "lib").mkdir(parents=True, exist_ok=True)

    (OVL / "variant_1" / "src" / "lib" / "generator.js").write_text(head + GEN_V1, encoding="utf-8")
    (OVL / "variant_2" / "src" / "lib" / "generator.js").write_text(head + GEN_V2, encoding="utf-8")

    for name, snap_new in (("variant_1", SNAP_V1), ("variant_2", SNAP_V2)):
        t = sub_once(pb, SNAP_REF, snap_new, name + " snapOf 段")
        fn = "freezeState" if name == "variant_1" else "snapshotOf"
        t = sub_once(t, "  let snap = null;\n", "", name + " let snap")
        t = t.replace("      snap = snapOf(state);\n", "")
        if "snap = snapOf" in t or "let snap" in t:
            sys.exit(f"make_overlays: {name} 仍残留 snap 变量")
        t = sub_once(t, "      state: snap,", f"      state: state ? {fn}(state) : null,", name + " 帧状态")
        (OVL / name / "src" / "lib" / "playback.js").write_text(t, encoding="utf-8")

    for name in ("variant_1", "variant_2"):
        n = len(list((OVL / name).rglob("*.*")))
        print(f"wrote scripts/overlays/{name} （{n} 个文件）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
