# 对齐核验报告（align_report.md）

四列时间轴各自独立取值，互不引用：

- **视频帧**：`ffmpeg -vf select=eq(n\,F)` 从 `video.mp4` 解码出的第 F 帧，时间 `t=frame×1000/60`；
- **事件**：`events.jsonl` 中 `frame` 等于该帧号的事件（多条时取帧内顺序第一条）；
- **状态**：`states.jsonl`（每 500ms 一条）中时间最近的快照，误差列给出量化偏移；
- **求解器**：`solver_trace.jsonl` 中该帧的动作条目（非动作帧退化为最近动作并给出偏移）。

画面一致性列：解码帧 vs 渲染期锚点 PNG（H.264 有损，PSNR 无限大表示逐像素相同，实测不现实，仅作参考）。

| 锚点 | 类型 | 帧号 | ① 视频时间(ms) | ② 事件时间(ms) | ③ 状态快照(ms) | ④ 求解器时间(ms) | 误差①-② | 误差①-③ | 误差①-④ | 解码MAE | 解码PSNR(dB) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| A01 | boot | 0 | 0.0 | 0 | 0 | 1100 | +0 | +0 | +1100 | 2.177 | 35.57 |
| A02 | intro_mid | 33 | 550.0 | — | 500 | 1100 | - | -50 | +550 | 2.171 | 35.62 |
| A03 | move_anim | 70 | 1166.7 | — | 1000 | 1100 | - | -167 | -67 | 2.143 | 35.58 |
| A04 | undo_click | 114 | 1900.0 | 1900 | 2000 | 1900 | +0 | +100 | +0 | 2.134 | 35.60 |
| A05 | clear | 350 | 5833.3 | — | 6000 | 5700 | - | +167 | -133 | 2.103 | 35.72 |
| A06 | level_intro_mid | 1725 | 28750.0 | — | 28500 | 29300 | - | -250 | +550 | 2.195 | 35.40 |
| A07 | transition | 3610 | 60166.7 | — | 59500 | 59300 | - | -667 | -867 | 2.441 | 36.09 |
| A08 | seg_b_intro_mid | 3676 | 61266.7 | — | 61500 | 61550 | - | +233 | +283 | 2.178 | 35.46 |
| A09 | move_anim | 4180 | 69666.7 | — | 69500 | 69600 | - | -167 | -67 | 2.078 | 35.87 |
| A10 | undo_click | 3741 | 62350.0 | 62350 | 62500 | 62350 | +0 | +150 | +0 | 2.092 | 35.74 |
| A11 | clear | 4544 | 75733.3 | — | 75500 | 75600 | - | -233 | -133 | 2.115 | 35.71 |
| A12 | last_frame | 7199 | 119983.3 | 119983 | 119500 | 119300 | -0 | -483 | -683 | 2.231 | 35.31 |

## 汇总判定

- 事件轴 vs 视频轴最大偏差：**0 ms**（阈值 16.7ms = 1 帧，达标）
- 状态轴量化偏差：10/12 个锚点 ≤ 250ms（500ms 采样 ⇒ 理论上界 250ms），其中最大 **250 ms**，达标
- 超出 250ms 的 2 个锚点（逐条给原因，属设计使然而非抖动）：
  - A07 帧 3610（transition）：最近快照 59500ms，偏移 -667 ms —— 落在 1 秒转场区（3600~3660 帧），转场期间不产生状态样本，前后样本在 3570 帧 / 3660 帧
  - A12 帧 7199（last_frame）：最近快照 119500ms，偏移 -483 ms —— 末帧（7199）之后无采样，states.jsonl 采样到 7170 帧（119500ms）为止
- 解码帧 vs 锚点 PNG：MAE 最大 **2.441**，PSNR 最低 **35.31 dB**（H.264 crf18 正常水平）

## 逐锚点说明

- **A01／boot／帧 0**（第 0 帧：录制起点（SEG A 首关入场））
  - 事件类型：level,state；状态快照对齐：+0 ms；求解器：最近动作 A-L0 slot0 ArrowDown:down；解码帧文件 `build/decoded_anchors/dec_01.png`
- **A02／intro_mid／帧 33**（SEG A 首关入场横幅中段）
  - 事件类型：-；状态快照对齐：-50 ms；求解器：最近动作 A-L0 slot0 ArrowDown:down；解码帧文件 `build/decoded_anchors/dec_02.png`
- **A03／move_anim／帧 70**（首关第一次推/走动作的滑动动画中段（t=+4 帧））
  - 事件类型：-；状态快照对齐：-167 ms；求解器：最近动作 A-L0 slot0 ArrowDown:down；解码帧文件 `build/decoded_anchors/dec_03.png`
- **A04／undo_click／帧 114**（鼠标点击「撤销」按钮的那一帧（鼠标事件坐标同名））
  - 事件类型：mouse；状态快照对齐：+100 ms；求解器：A-L0 slot4 mouse:undo(870,565) rem 20→19；解码帧文件 `build/decoded_anchors/dec_04.png`
- **A05／clear／帧 350**（SEG A 首关通关定格帧：逻辑通关事件帧为 342（该帧末步动画 k=0，箱体还画在旧格），+8 帧落位后取帧）
  - 事件类型：-；状态快照对齐：+167 ms；求解器：最近动作 A-L0 slot23 ArrowLeft:left；解码帧文件 `build/decoded_anchors/dec_05.png`
- **A06／level_intro_mid／帧 1725**（SEG A 第 5 关入场横幅中段）
  - 事件类型：-；状态快照对齐：-250 ms；求解器：最近动作 A-L4 slot0 ArrowRight:right；解码帧文件 `build/decoded_anchors/dec_06.png`
- **A07／transition／帧 3610**（两段之间的 1 秒转场标注卡（frames 3600–3659））
  - 事件类型：-；状态快照对齐：-667 ms；求解器：最近动作 A-L7 slot31 ArrowLeft:left；解码帧文件 `build/decoded_anchors/dec_07.png`
- **A08／seg_b_intro_mid／帧 3676**（SEG B 首关入场横幅中段）
  - 事件类型：-；状态快照对齐：+233 ms；求解器：最近动作 B-L0 slot0 ArrowDown:down；解码帧文件 `build/decoded_anchors/dec_08.png`
- **A09／move_anim／帧 4180**（SEG B 第 2 关垫步动作的滑动动画中段）
  - 事件类型：-；状态快照对齐：-167 ms；求解器：最近动作 B-L1 slot2 ArrowRight:right；解码帧文件 `build/decoded_anchors/dec_10.png`
- **A10／undo_click／帧 3741**（SEG B 第一次鼠标点击「撤销」按钮的那一帧）
  - 事件类型：mouse；状态快照对齐：+150 ms；求解器：B-L0 slot4 mouse:undo(870,565) rem 29→28；解码帧文件 `build/decoded_anchors/dec_09.png`
- **A11／clear／帧 4544**（SEG B 第 2 关通关定格帧：逻辑通关事件帧为 4536，+8 帧落位后取帧）
  - 事件类型：-；状态快照对齐：-233 ms；求解器：最近动作 B-L1 slot32 ArrowDown:down；解码帧文件 `build/decoded_anchors/dec_11.png`
- **A12／last_frame／帧 7199**（最后一帧（帧 7199，t=119983ms））
  - 事件类型：level；状态快照对齐：-483 ms；求解器：最近动作 B-L7 slot34 ArrowLeft:left；解码帧文件 `build/decoded_anchors/dec_12.png`

## 浏览器侧状态指纹核对（帧号对齐的快照）

- 参与核对锚点 1 个，字段全等 1 个
- 比对字段：steps / pushes / undo_depth / solved / player / boxes（排序后）

