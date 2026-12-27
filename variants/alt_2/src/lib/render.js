// 渲染器：纯函数 drawFrame(ctx, frame, traj)。不读时钟、不读随机数，同一帧号必得同一画面。
// 交互版（src/main.js）与录制版（src/record.js）共用这份渲染。

import { W, H, TILE, BOARD, HUD, UNDO_BTN, COLORS, FOOTER, HEADER } from './layout.js';

const FONT = '"Noto Sans CJK SC", "Noto Sans SC", "DejaVu Sans", sans-serif';

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function timecode(ms) {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const frac = Math.floor(ms % 1000);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}.${String(frac).padStart(3, '0')}`;
}

const DIR_GLYPH = { up: '↑', down: '↓', left: '←', right: '→' };

function lerp(a, b, k) {
  return a + (b - a) * k;
}

function drawBoard(ctx, fr) {
  const st = fr.state;
  const an = fr.anim;
  const def = fr.levelDef;

  // 棋盘底板
  ctx.fillStyle = COLORS.floorB;
  rr(ctx, BOARD.x - 12, BOARD.y - 12, BOARD.w + 24, BOARD.h + 24, 18);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 3;
  ctx.stroke();

  for (let y = 0; y < def.rows; y++) {
    for (let x = 0; x < def.cols; x++) {
      const px = BOARD.x + x * TILE;
      const py = BOARD.y + y * TILE;
      const wall = def.walls[y][x] === '#';
      if (wall) {
        ctx.fillStyle = COLORS.wall;
        rr(ctx, px + 2, py + 2, TILE - 4, TILE - 4, 8);
        ctx.fill();
        ctx.strokeStyle = COLORS.wallEdge;
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.fillStyle = (x + y) % 2 === 0 ? COLORS.floorA : COLORS.floorB;
        rr(ctx, px + 2, py + 2, TILE - 4, TILE - 4, 6);
        ctx.fill();
      }
    }
  }

  // 目标点
  for (const [tx, ty] of def.targets) {
    const cxp = BOARD.x + tx * TILE + TILE / 2;
    const cyp = BOARD.y + ty * TILE + TILE / 2;
    ctx.beginPath();
    ctx.arc(cxp, cyp, TILE * 0.2, 0, Math.PI * 2);
    ctx.strokeStyle = COLORS.target;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cxp, cyp, TILE * 0.07, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.target;
    ctx.fill();
  }

  // 箱子（含推箱插值）
  st.boxes.forEach((b, i) => {
    let bx = b[0];
    let by = b[1];
    if (an && an.kind === 'move' && an.boxIdx === i && an.boxFrom) {
      bx = lerp(an.boxFrom[0], b[0], an.k);
      by = lerp(an.boxFrom[1], b[1], an.k);
    }
    const px = BOARD.x + bx * TILE;
    const py = BOARD.y + by * TILE;
    const onTarget = def.targets.some((t) => t[0] === b[0] && t[1] === b[1]);
    ctx.fillStyle = onTarget ? COLORS.boxDone : COLORS.box;
    rr(ctx, px + 9, py + 9, TILE - 18, TILE - 18, 8);
    ctx.fill();
    ctx.strokeStyle = onTarget ? COLORS.boxDoneEdge : COLORS.boxEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
    // 箱面十字
    ctx.strokeStyle = onTarget ? COLORS.boxDoneEdge : COLORS.boxEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 16, py + TILE / 2);
    ctx.lineTo(px + TILE - 16, py + TILE / 2);
    ctx.moveTo(px + TILE / 2, py + 16);
    ctx.lineTo(px + TILE / 2, py + TILE - 16);
    ctx.stroke();
  });

  // 玩家（含走位插值）
  let pxx = st.player[0];
  let pyy = st.player[1];
  if (an && an.kind === 'move' && an.playerFrom) {
    pxx = lerp(an.playerFrom[0], st.player[0], an.k);
    pyy = lerp(an.playerFrom[1], st.player[1], an.k);
  }
  const pcx = BOARD.x + pxx * TILE + TILE / 2;
  const pcy = BOARD.y + pyy * TILE + TILE / 2;
  ctx.beginPath();
  ctx.arc(pcx, pcy, TILE * 0.31, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.player;
  ctx.fill();
  ctx.strokeStyle = COLORS.playerEdge;
  ctx.lineWidth = 3;
  ctx.stroke();
  // 眼睛
  ctx.fillStyle = '#fffdf7';
  ctx.beginPath();
  ctx.arc(pcx - 6, pcy - 4, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(pcx + 6, pcy - 4, 3.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawHud(ctx, fr) {
  const st = fr.state;
  const def = fr.levelDef;

  ctx.fillStyle = COLORS.panel;
  rr(ctx, HUD.x, HUD.y, HUD.w, HUD.h, 18);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 3;
  ctx.stroke();

  let y = HUD.y + 52;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COLORS.inkSoft;
  ctx.font = `600 22px ${FONT}`;
  ctx.fillText('当前关卡', HUD.x + 28, y);
  ctx.fillStyle = COLORS.ink;
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(`${fr.seg}-L${fr.levelIdx}`, HUD.x + 150, y + 4);

  // 通关徽标
  if (st.solved) {
    ctx.fillStyle = COLORS.boxDone;
    rr(ctx, HUD.x + HUD.w - 190, HUD.y + 24, 162, 44, 22);
    ctx.fill();
    ctx.fillStyle = '#fdfdf7';
    ctx.font = `bold 24px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('已通关 CLEAR', HUD.x + HUD.w - 109, HUD.y + 54);
    ctx.textAlign = 'left';
  }

  y += 70;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(HUD.x + 24, y - 22);
  ctx.lineTo(HUD.x + HUD.w - 24, y - 22);
  ctx.stroke();

  const remaining = fr.remaining;
  const rows = [
    ['步数 steps', String(st.steps)],
    ['推箱 pushes', String(st.pushes)],
    ['撤销栈 undo', String(st.undoDepth)],
    ['最短剩余 remaining', String(remaining)],
    ['本关最优 optimal', String(def.optimalLen)],
    ['累计得分 score', String(fr.score)],
    ['已通关关卡', `${fr.solvedLevels} / 8`],
  ];
  for (const [k, v] of rows) {
    ctx.fillStyle = COLORS.inkSoft;
    ctx.font = `600 22px ${FONT}`;
    ctx.fillText(k, HUD.x + 28, y);
    ctx.fillStyle = COLORS.ink;
    ctx.font = `bold 28px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(v, HUD.x + HUD.w - 28, y + 2);
    ctx.textAlign = 'left';
    y += 46;
  }

  // 步数进度条（steps vs optimal）
  const frac = Math.min(1, st.steps / Math.max(1, def.optimalLen));
  const bx = HUD.x + 28;
  const bw = HUD.w - 56;
  ctx.fillStyle = COLORS.floorB;
  rr(ctx, bx, y - 6, bw, 14, 7);
  ctx.fill();
  ctx.fillStyle = COLORS.accent;
  rr(ctx, bx, y - 6, Math.max(14, bw * frac), 14, 7);
  ctx.fill();

  // 撤销按钮
  const hovered = fr.cursor && fr.cursor.x >= UNDO_BTN.x && fr.cursor.x <= UNDO_BTN.x + UNDO_BTN.w
    && fr.cursor.y >= UNDO_BTN.y && fr.cursor.y <= UNDO_BTN.y + UNDO_BTN.h;
  ctx.fillStyle = hovered ? COLORS.accent : COLORS.panel;
  rr(ctx, UNDO_BTN.x, UNDO_BTN.y, UNDO_BTN.w, UNDO_BTN.h, 14);
  ctx.fill();
  ctx.strokeStyle = COLORS.accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = hovered ? '#fffdf7' : COLORS.accent;
  ctx.font = `bold 28px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('↩ 撤销 Undo', UNDO_BTN.x + UNDO_BTN.w / 2, UNDO_BTN.y + 38);
  ctx.textAlign = 'left';

  // 图例
  ctx.fillStyle = COLORS.inkSoft;
  ctx.font = `600 19px ${FONT}`;
  ctx.fillText('seed ' + fr.seedLabel, HUD.x + 300, UNDO_BTN.y + 30);
  ctx.fillText('60fps · 1280×720', HUD.x + 300, UNDO_BTN.y + 56);
}

function drawHeader(ctx, fr) {
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(0, 0, W, HEADER.h);
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillRect(0, HEADER.h - 2, W, 2);

  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.ink;
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillText('《仓推》CANGTUI · 游玩轨迹回放', 40, 43);

  ctx.textAlign = 'right';
  ctx.fillStyle = COLORS.accent;
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(`SEG ${fr.seg || '-'}`, W - 300, 42);

  ctx.fillStyle = COLORS.ink;
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText(`t=${timecode(fr.t_ms)}  f=${String(fr.f).padStart(4, '0')}`, W - 32, 42);
  ctx.textAlign = 'left';
}

function drawFooter(ctx, fr) {
  ctx.fillStyle = COLORS.panel;
  rr(ctx, FOOTER.x, FOOTER.y, FOOTER.w, FOOTER.h, 14);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  const a = fr.lastAction;
  let act = '（无输入）';
  if (a) {
    if (a.type === 'key') {
      const g = DIR_GLYPH[a.dir] || '?';
      act = `按键 ${g} ${a.key}  →  ${a.result}${a.pushed ? ' · 推箱' : ''}  [${a.kind}]`;
    } else {
      act = `鼠标 click (${a.x},${a.y})  →  ${a.result}  [${a.kind}]`;
    }
  }
  ctx.fillStyle = COLORS.ink;
  ctx.font = `600 24px ${FONT}`;
  ctx.fillText('最近动作: ' + act, FOOTER.x + 22, FOOTER.y + 37);

  // 全局时间线进度
  const total = fr.totalFrames;
  const bx = FOOTER.x + 720;
  const bw = FOOTER.w - 760;
  ctx.fillStyle = COLORS.floorB;
  rr(ctx, bx, FOOTER.y + 20, bw, 16, 8);
  ctx.fill();
  ctx.fillStyle = COLORS.accent;
  rr(ctx, bx, FOOTER.y + 20, Math.max(16, bw * (fr.f / (total - 1))), 16, 8);
  ctx.fill();
}

function drawBanner(ctx, fr) {
  const def = fr.levelDef;
  const cx = BOARD.x + BOARD.w / 2;
  const cy = BOARD.y + BOARD.h / 2;
  ctx.fillStyle = 'rgba(251,246,234,0.93)';
  rr(ctx, cx - 250, cy - 84, 500, 168, 24);
  ctx.fill();
  ctx.strokeStyle = COLORS.accent;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.textAlign = 'center';
  if (fr.phase === 'intro') {
    ctx.fillStyle = COLORS.ink;
    ctx.font = `bold 46px ${FONT}`;
    ctx.fillText(`关卡 ${fr.seg}-L${fr.levelIdx}`, cx, cy - 8);
    ctx.fillStyle = COLORS.inkSoft;
    ctx.font = `600 28px ${FONT}`;
    ctx.fillText(`最优解 ${def.optimalLen} 步 · 困难档`, cx, cy + 44);
  } else {
    ctx.fillStyle = COLORS.boxDone;
    ctx.font = `bold 48px ${FONT}`;
    ctx.fillText('通关 CLEAR', cx, cy - 6);
    ctx.fillStyle = COLORS.inkSoft;
    ctx.font = `600 28px ${FONT}`;
    ctx.fillText(`步数 ${fr.state.steps} · 最优 ${def.optimalLen} · 得分 +${fr.levelScoreGain}`, cx, cy + 44);
  }
  ctx.textAlign = 'left';
}

function drawTransitionCard(ctx, fr) {
  ctx.fillStyle = COLORS.cardBg;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.accent;
  ctx.font = `bold 76px ${FONT}`;
  ctx.fillText('SEGMENT B', W / 2, 300);
  ctx.fillStyle = COLORS.ink;
  ctx.font = `bold 44px ${FONT}`;
  ctx.fillText('切换录制段 · 新随机种子 · 新关卡序列', W / 2, 384);
  ctx.fillStyle = COLORS.inkSoft;
  ctx.font = `600 32px ${FONT}`;
  ctx.fillText(`seed ${fr.seedLabel} · 录制参数 60fps / 1280×720 / H.264`, W / 2, 452);
  ctx.fillText('转场标注 1 秒（frames 3600–3659）', W / 2, 512);

  // 进度细线
  const seg = fr.seg;
  ctx.fillStyle = COLORS.panelEdge;
  ctx.fillRect(340, 580, 600, 4);
  ctx.fillStyle = COLORS.accent;
  ctx.fillRect(340, 580, 600 * ((fr.f - 3600 + 1) / 60), 4);
  ctx.fillText('', 0, 0);
  ctx.textAlign = 'left';
  void seg;
}

function drawFinalCard(ctx, fr) {
  ctx.fillStyle = COLORS.cardBg;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.ink;
  ctx.font = `bold 60px ${FONT}`;
  ctx.fillText('录制结束', W / 2, 300);
  ctx.fillStyle = COLORS.inkSoft;
  ctx.font = `600 34px ${FONT}`;
  ctx.fillText(`累计通关 ${fr.solvedLevels} 关 · 得分 ${fr.score}`, W / 2, 380);
  ctx.fillText(`总帧数 7200 · 120.000 秒`, W / 2, 440);
  ctx.textAlign = 'left';
}

function drawCursor(ctx, cur) {
  const { x, y, age } = cur;
  ctx.beginPath();
  ctx.arc(x, y, 10 + age * 1.6, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(217,119,6,0.75)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + 4, y + 26);
  ctx.lineTo(x + 11, y + 18);
  ctx.lineTo(x + 20, y + 24);
  ctx.closePath();
  ctx.fillStyle = '#2f2418';
  ctx.fill();
  ctx.strokeStyle = '#fffdf7';
  ctx.lineWidth = 2;
  ctx.stroke();
}

// 主入口：fr 为 playback.buildTimeline 产出的逐帧描述（已带 remaining / seedLabel 等字段）
export function drawFrame(ctx, fr) {
  ctx.save();
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);

  if (fr.phase === 'transition') {
    drawTransitionCard(ctx, fr);
    drawHeader(ctx, fr);
    ctx.restore();
    return;
  }
  if (fr.phase === 'final') {
    drawFinalCard(ctx, fr);
    drawHeader(ctx, fr);
    ctx.restore();
    return;
  }

  drawHeader(ctx, fr);
  drawBoard(ctx, fr);
  drawHud(ctx, fr);
  if (fr.phase === 'intro' || fr.phase === 'outro') drawBanner(ctx, fr);
  drawFooter(ctx, fr);
  if (fr.cursor) drawCursor(ctx, fr.cursor);
  ctx.restore();
}
