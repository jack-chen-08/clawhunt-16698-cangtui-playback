# SOURCES_AND_LICENSES（来源与授权）

## 一、代码与素材来源

| 类别 | 内容 | 来源 | 许可 |
|---|---|---|---|
| 游戏工程 | `src/lib/*.js`（prng / rules / solver / generator / layout / playback / render / app）、`src/*.html`、`src/main.js`、`src/record.js` | 出稿方自写（零第三方运行时依赖） | MIT（见 `05_license/licenses/self-code-MIT.txt`） |
| 录制与核验工具 | `tools/record.mjs`、`make_video.py`、`align_verify.py`、`verify_state_parity.py`、`ffprobe_lite.py`、`bundle.mjs`、`smoke_play_html.py` | 出稿方自写 | MIT |
| 判分器与夹具 | `04_verifier/*.mjs`、`oracle_model.mjs`、`hidden_fixtures.json`、`test_package.py`、`run_verifier.py` | 出稿方自写 | MIT（见 `05_license/licenses/verifier-cases-MIT.txt`） |
| 美术 | 全部 Canvas 2D 矢量绘制（墙/地板/目标/箱子/玩家/光标/版式），无位图、无图标库 | 代码绘制 | MIT |
| 字体 | Noto Sans CJK SC（**系统字体，未随包分发**） | 本机已装 | SIL OFL 1.1（仅在渲染时使用，不打包） |
| 关卡数据 | 全部由 `generator.js` 用 `segments.json` 的两个种子确定性生成，无人工棋谱 | 程序生成 | MIT |
| 音轨 | 无（`-an` 编码） | — | — |

## 二、明确没有引入的东西

- 无 npm 运行时依赖（`package.json` 只有 scripts，无 dependencies）；无 pip 运行时依赖（python 侧只用标准库 + Pillow/numpy 供 `align_verify.py` 比对像素）；
- 无 CDN / 外链请求（`play.html` 与 `src/*.html` 都不发网络请求）；
- 无第三方付费素材、无爬取数据、无真实用户数据、无个人信息、无有效凭据。

## 三、授权范围

- 许可：MIT（`05_license/licenses/self-code-MIT.txt`、`verifier-cases-MIT.txt`）；
- 授权范围补充（与投标书第五条一致）：覆盖 AI 模型训练与评测；允许改写、加工、再发布；著作权归我方，不额外主张署名；
- 详细授权说明：`05_license/授权说明.md`。

## 四、可追溯

- 版本 ↔ commit：`cangtui_playback/CHANGELOG.md`（v0.1.0 `7f21356` / v0.2.0 `79351af` / v1.0.0 `a53c9a9`）与 `cangtui_playback/history.bundle`；
- 种子 ↔ commit：`cangtui_playback/scene.json` 的 `segments[].seed_introduced_in_commit`；
- 文件 ↔ 哈希：`cangtui_playback/evidence/sha256_manifest.txt`、`source-manifest.json`。
