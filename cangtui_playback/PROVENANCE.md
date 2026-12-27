# 素材与代码来源逐件说明（PROVENANCE）

本包**不含**任何第三方素材：无网络图片、无音频文件、无字体文件、无图标库、无 CDN 外链、无 npm 运行时依赖。
所有像素都由 `src/lib/render.js` 在 `<canvas>` 上用 Canvas 2D 矢量 API 现画，颜色/线宽/圆角全部写在 `src/lib/layout.js` 的常量里。

## 一、代码

| 文件 | 作用 | 来源 | 许可 |
|---|---|---|---|
| `src/lib/prng.js` | 确定性 PRNG（mulberry32 + FNV 混合） | 自写（mulberry32 为公开算法，实现为本包原创代码） | 本包 LICENSE（MIT） |
| `src/lib/rules.js` | 规则核心：状态推进 / 撤销 / 通关判定 / 合法方向 | 自写 | 同上 |
| `src/lib/solver.js` | 离线 BFS 求解器（最短剩余步数，带节点上限） | 自写 | 同上 |
| `src/lib/generator.js` | 种子 → 关卡生成器（可解性 + 难度区间过滤）+ ASCII 导出 | 自写 | 同上 |
| `src/lib/layout.js` | 版式与配色常量（渲染器与录制器共用） | 自写 | 同上 |
| `src/lib/playback.js` | 时间线回放引擎（帧 → 状态快照 / 动画 / 光标） | 自写 | 同上 |
| `src/lib/render.js` | 逐帧绘制（纯函数，不读时钟/随机数） | 自写 | 同上 |
| `src/lib/app.js` | 交互版主循环（键盘 + 鼠标点击撤销） | 自写 | 同上 |
| `src/index.html` / `src/main.js` | 交互版入口（需 http 服务，ES module） | 自写 | 同上 |
| `src/record.html` / `src/record.js` | 录制渲染入口（对外暴露 `__frames` / `__frameAt` / `__stateAt`） | 自写 | 同上 |
| `play.html` | 单文件可玩版（`tools/bundle.mjs` 内联生成，file:// 双击可玩） | 自写 | 同上 |
| `tools/record.mjs` | 轨迹录制器（产出 4 个证据文件 + trajectory.json） | 自写 | 同上 |
| `tools/make_video.py` | 逐帧渲染 → 喂 ffmpeg stdin → video.mp4 | 自写 | 同上 |
| `tools/align_verify.py` | 12 锚点 × 4 时间轴对齐核验，产出 align_report.md | 自写 | 同上 |
| `tools/ffprobe_lite.py` | mp4 box 解析（本机无 ffprobe 的替代，同口径字段） | 自写 | 同上 |
| `tools/bundle.mjs` | 模块内联打包成 play.html | 自写 | 同上 |
| `tests/*.py` / `tests/run_tests.sh` | 独立复算器 + 证据/视频断言 | 自写 | 同上 |

## 二、美术（全部程序绘制）

| 画面元素 | 画法 | 来源 |
|---|---|---|
| 背景 / 面板 / 页眉 | `fillRect` + 圆角路径，暖色纸质感配色（`layout.js: COLORS`） | 代码绘制 |
| 墙体砖块 | 圆角矩形 + 内描边 + 顶部高光条 | 代码绘制 |
| 地板 | 棋盘式两色填充 | 代码绘制 |
| 目标点 | 半透明琥珀色圆环 + 圆心小点 | 代码绘制 |
| 箱子 | 圆角方块 + 木纹斜线 + 边框；落位（在目标点上）改绿并叠勾 | 代码绘制 |
| 玩家 | 圆形身体 + 两枚小圆眼 | 代码绘制 |
| 鼠标光标 | 指针路径 + 扩散圆环（点击后 24 帧内衰减） | 代码绘制 |
| 进度条 / 标签 / 汉字 | `fillText`，字体为本机已装的 **Noto Sans CJK SC**（系统字体，不随包分发） | 系统字体（未打包） |

**无音频轨**：`video.mp4` 用 `-an` 编码，无音轨（PPT/素材包场景不需要；如需音轨可自行叠加，不涉及版权）。

## 三、数据

- 关卡：全部由 `generator.js` 从 `segments.json` 里的两个种子（SEED A / SEED B）确定性生成，无人工棋谱、无外部关卡库。
- 求解：全部由 `solver.js`（JS BFS）离线算出，并由 `tests/solve.py`（独立 Python BFS）抽样复算。
- 无真实用户数据、无个人信息、无地理位置、无设备标识。

## 四、验证环境的例外说明

本机未安装 `ffprobe`（只有 `ffmpeg` 二进制），因此包内提供 `tools/ffprobe_lite.py` 作为同口径替代（直接解析 mp4 的 `mdhd`/`stts`/`tkhd`/`stsd` box）。
验收方若在其环境执行 `ffprobe video.mp4`，应得同等结论：H.264、1280×720、60fps、7200 帧、120.000s。`tests/check_video.py` 用替代器断言同样的字段。
