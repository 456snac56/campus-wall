/* ==========================================================================
   学校表白墙 — 截图分享海报渲染器 (HTML5 Canvas)
   根据当前主题（手账风 / 落日玻璃 / 星夜极光）渲染适合朋友圈/小红书分享的高清卡片
   ========================================================================== */

import { CATEGORIES } from './data.js';

function drawRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const paragraphs = text.split('\n');
  const lines = [];
  for (const para of paragraphs) {
    if (!para) {
      lines.push('');
      continue;
    }
    let line = '';
    for (const ch of para) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        lines.push(line);
        line = ch;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

export function renderSharePoster(canvas, post, theme = 'zine') {
  const ctx = canvas.getContext('2d');
  const W = canvas.width;
  const H = canvas.height;
  const cat = CATEGORIES[post.category] || CATEGORIES.confession;

  ctx.clearRect(0, 0, W, H);

  // === 1. 背景层 ===
  if (theme === 'sunset') {
    ctx.fillStyle = '#FFF9FB';
    ctx.fillRect(0, 0, W, H);

    const g1 = ctx.createRadialGradient(120, 120, 20, 120, 120, 380);
    g1.addColorStop(0, 'rgba(255, 214, 224, 0.78)');
    g1.addColorStop(1, 'rgba(255, 214, 224, 0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(W - 100, 280, 20, W - 100, 280, 360);
    g2.addColorStop(0, 'rgba(228, 217, 255, 0.72)');
    g2.addColorStop(1, 'rgba(228, 217, 255, 0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    const g3 = ctx.createRadialGradient(340, H - 120, 20, 340, H - 120, 340);
    g3.addColorStop(0, 'rgba(255, 232, 214, 0.8)');
    g3.addColorStop(1, 'rgba(255, 232, 214, 0)');
    ctx.fillStyle = g3;
    ctx.fillRect(0, 0, W, H);
  } else if (theme === 'aurora') {
    ctx.fillStyle = '#0B1020';
    ctx.fillRect(0, 0, W, H);

    const a1 = ctx.createRadialGradient(130, 110, 10, 130, 110, 420);
    a1.addColorStop(0, 'rgba(124, 92, 255, 0.32)');
    a1.addColorStop(1, 'rgba(124, 92, 255, 0)');
    ctx.fillStyle = a1;
    ctx.fillRect(0, 0, W, H);

    const a2 = ctx.createRadialGradient(W - 90, 260, 10, W - 90, 260, 360);
    a2.addColorStop(0, 'rgba(255, 79, 139, 0.25)');
    a2.addColorStop(1, 'rgba(255, 79, 139, 0)');
    ctx.fillStyle = a2;
    ctx.fillRect(0, 0, W, H);
  } else {
    // 方案二：暖米白 + 20px 圆点阵
    ctx.fillStyle = '#FFFBF2';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#DFD5C3';
    for (let x = 20; x < W; x += 28) {
      for (let y = 20; y < H; y += 28) {
        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // === 2. 顶部品牌抬头 ===
  const primaryInk = theme === 'aurora' ? '#F4F6FF' : theme === 'sunset' ? '#2B2433' : '#1E1E24';
  const bodyInk = theme === 'aurora' ? '#C7CFE6' : theme === 'sunset' ? '#4A4154' : '#3A3A44';
  const mutedInk = theme === 'aurora' ? '#7E8BB0' : theme === 'sunset' ? '#8E849B' : '#767684';

  ctx.fillStyle = primaryInk;
  ctx.font = '800 32px "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
  ctx.fillText('星海表白墙', 56, 84);

  ctx.fillStyle = mutedInk;
  ctx.font = '700 18px "Space Grotesk", "Inter", monospace';
  ctx.fillText(`CAMPUS CONFESSION WALL · #${post.id}`, 56, 114);

  // === 3. 主内容便签卡片 ===
  const cardX = 52;
  const cardY = 152;
  const cardW = W - 104;
  const cardH = H - 290;

  if (theme === 'zine') {
    // 硬投影
    drawRoundRect(ctx, cardX + 10, cardY + 10, cardW, cardH, 24);
    ctx.fillStyle = '#1E1E24';
    ctx.fill();

    // 卡片本体
    drawRoundRect(ctx, cardX, cardY, cardW, cardH, 24);
    ctx.fillStyle = post.highlight ? '#FFF7D6' : '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1E1E24';
    ctx.stroke();

    // 顶部彩色色条
    ctx.save();
    drawRoundRect(ctx, cardX, cardY, cardW, cardH, 24);
    ctx.clip();
    ctx.fillStyle = cat.color;
    ctx.fillRect(cardX, cardY, cardW, 14);
    ctx.fillStyle = '#1E1E24';
    ctx.fillRect(cardX, cardY + 14, cardW, 3);
    ctx.restore();

    // 顶部半透明和纸胶带
    ctx.save();
    ctx.translate(W / 2, cardY + 2);
    ctx.rotate(-0.035);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.82)';
    ctx.fillRect(-58, -14, 116, 28);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(30, 30, 36, 0.75)';
    ctx.strokeRect(-58, -14, 116, 28);
    ctx.restore();
  } else if (theme === 'sunset') {
    ctx.save();
    ctx.shadowColor = 'rgba(139, 124, 255, 0.16)';
    ctx.shadowBlur = 36;
    ctx.shadowOffsetY = 14;
    drawRoundRect(ctx, cardX, cardY, cardW, cardH, 28);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.fill();
    ctx.restore();
    drawRoundRect(ctx, cardX, cardY, cardW, cardH, 28);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.stroke();
  } else {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 14;
    drawRoundRect(ctx, cardX, cardY, cardW, cardH, 26);
    ctx.fillStyle = 'rgba(21, 28, 50, 0.86)';
    ctx.fill();
    ctx.restore();
    drawRoundRect(ctx, cardX, cardY, cardW, cardH, 26);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.stroke();
  }

  // === 4. 分类贴纸徽章 ===
  const innerX = cardX + 40;
  let cursorY = cardY + 62;

  ctx.font = '700 20px "PingFang SC", "Noto Sans SC", sans-serif';
  const chipText = `${cat.emoji} ${cat.label}`;
  const chipW = ctx.measureText(chipText).width + 34;

  ctx.save();
  if (theme === 'zine') {
    ctx.translate(innerX + chipW / 2, cursorY + 18);
    ctx.rotate(-0.028);
    drawRoundRect(ctx, -chipW / 2 + 3, -18 + 3, chipW, 38, 10);
    ctx.fillStyle = '#1E1E24';
    ctx.fill();
    drawRoundRect(ctx, -chipW / 2, -18, chipW, 38, 10);
    ctx.fillStyle = cat.color;
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#1E1E24';
    ctx.stroke();
    ctx.fillStyle = cat.textColor;
    ctx.textBaseline = 'middle';
    ctx.fillText(chipText, -chipW / 2 + 16, 1);
  } else {
    drawRoundRect(ctx, innerX, cursorY, chipW, 38, 19);
    ctx.fillStyle = theme === 'aurora' ? 'rgba(124, 92, 255, 0.24)' : 'rgba(255, 92, 138, 0.14)';
    ctx.fill();
    ctx.fillStyle = theme === 'aurora' ? '#C4B5FD' : '#E64574';
    ctx.textBaseline = 'middle';
    ctx.fillText(chipText, innerX + 16, cursorY + 20);
  }
  ctx.restore();
  ctx.textBaseline = 'alphabetic';

  cursorY += 68;

  // === 5. 标题 ===
  if (post.title) {
    ctx.font = '800 30px "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillStyle = primaryInk;
    const titleLines = wrapText(ctx, post.title, cardW - 80).slice(0, 2);
    for (const line of titleLines) {
      ctx.fillText(line, innerX, cursorY);
      cursorY += 42;
    }
    cursorY += 12;
  }

  // === 6. 正文 ===
  ctx.font = '400 24px "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
  ctx.fillStyle = bodyInk;
  const bodyLines = wrapText(ctx, post.body, cardW - 80);
  const maxBodyLines = 10;
  const visibleLines = bodyLines.slice(0, maxBodyLines);
  for (let i = 0; i < visibleLines.length; i++) {
    let line = visibleLines[i];
    if (i === maxBodyLines - 1 && bodyLines.length > maxBodyLines) {
      line = line.slice(0, -1) + '…';
    }
    ctx.fillText(line, innerX, cursorY);
    cursorY += 40;
  }

  // === 7. 卡片底部作者 & 心动数 ===
  const cardBottomY = cardY + cardH - 42;
  ctx.strokeStyle = theme === 'aurora' ? 'rgba(255,255,255,0.12)' : 'rgba(30,30,36,0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(innerX, cardBottomY - 38);
  ctx.lineTo(cardX + cardW - 40, cardBottomY - 38);
  ctx.stroke();

  ctx.font = '600 20px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillStyle = mutedInk;
  ctx.fillText(`${post.avatar || '📝'} ${post.author}`, innerX, cardBottomY);

  const likesText = `♥ ${post.likes} 次心动`;
  ctx.fillStyle = theme === 'aurora' ? '#FF4F8B' : '#FF4D6D';
  const likesW = ctx.measureText(likesText).width;
  ctx.fillText(likesText, cardX + cardW - 40 - likesW, cardBottomY);

  // === 8. 海报页脚 ===
  ctx.fillStyle = mutedInk;
  ctx.font = '600 18px "PingFang SC", "Noto Sans SC", sans-serif';
  ctx.fillText('把没敢当面说的话，贴在教学楼下的公告栏', 56, H - 64);

  const badgeLabel = theme === 'zine' ? 'DOPAMINE ZINE' : theme === 'sunset' ? 'SUNSET GLASS' : 'MIDNIGHT AURORA';
  ctx.font = '700 16px "Space Grotesk", monospace';
  const badgeW = ctx.measureText(badgeLabel).width;
  ctx.fillText(badgeLabel, W - 56 - badgeW, H - 64);
}
