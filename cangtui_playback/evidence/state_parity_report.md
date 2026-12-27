# 状态指纹全量核对（verify_state_parity.py）

做法：登录 `src/record.html`，对 `states.jsonl` 的每个快照帧号调用 `window.__stateAt(f)`，
把浏览器按同一份 `src/lib/playback.js` 算出的状态与落盘快照逐字段比对。

- 参与核对快照：**238 条**（`states.jsonl` 全量，覆盖 7200 帧里每 500ms 一条）
- 比对字段：level / player / boxes（排序后）/ steps / pushes / undo_depth / solved
- 全等：**238/238**

