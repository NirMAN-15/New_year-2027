/* =====================================================================
   High-Resolution Downloadable Greeting Post Card & Standalone QR PNG
   Features mountain fireworks, matching characters looking up, custom wish
   message, Heart-shaped QR (Lover) / Classic QR (Family & Friends),
   and subtle vibesolution.tech mark
   ===================================================================== */

import { SKY_MOODS } from './scene.js';
import { OUTFIT_ACCENTS, drawCharacterFigure } from './characters.js';
import { renderHeartQR, renderSquareQR } from './qrcode.js';

function wrapLines(ctx, text, maxWidth, maxLines = 4) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines = [];
  let line = '';
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = words[i];
      if (lines.length === maxLines - 1) {
        // Append remainder neatly if still fits or ellipsis
        const rest = [line, ...words.slice(i + 1)].join(' ');
        let clipped = rest;
        while (ctx.measureText(clipped).width > maxWidth && clipped.length > 4) {
          clipped = clipped.slice(0, -2) + '…';
        }
        lines.push(clipped);
        return lines;
      }
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawStaticFirework(ctx, cx, cy, r, primary, secondary, isHeart = false) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.45);
  glow.addColorStop(0, `${primary}44`);
  glow.addColorStop(0.55, `${primary}14`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  if (isHeart) {
    const count = 48;
    for (let i = 0; i < count; i++) {
      const t = (i / count) * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      const px = cx + (hx / 16) * r;
      const py = cy + (hy / 16) * r;
      ctx.strokeStyle = i % 3 === 0 ? secondary : primary;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx + (hx / 16) * r * 0.62, cy + (hy / 16) * r * 0.62);
      ctx.lineTo(px, py);
      ctx.stroke();

      ctx.fillStyle = '#fff5f7';
      ctx.beginPath();
      ctx.arc(px, py, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    const rays = 34;
    for (let i = 0; i < rays; i++) {
      const a = (i / rays) * Math.PI * 2;
      const len = r * (i % 3 === 0 ? 1.05 : i % 2 === 0 ? 0.8 : 0.56);
      const ex = cx + Math.cos(a) * len;
      const ey = cy + Math.sin(a) * len + len * 0.08;
      ctx.strokeStyle = i % 3 === 0 ? secondary : primary;
      ctx.lineWidth = i % 3 === 0 ? 2.6 : 1.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * len * 0.25, cy + Math.sin(a) * len * 0.25);
      ctx.quadraticCurveTo(
        cx + Math.cos(a) * len * 0.65,
        cy + Math.sin(a) * len * 0.62,
        ex,
        ey
      );
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex, ey, i % 3 === 0 ? 2.8 : 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawStaticLantern(ctx, x, y, s = 1, tint = '#ffb86c') {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, 0, x, y, 28 * s);
  g.addColorStop(0, `${tint}66`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, 28 * s, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffd58a';
  ctx.beginPath();
  ctx.roundRect(x - 8 * s, y - 10 * s, 16 * s, 20 * s, 5 * s);
  ctx.fill();

  ctx.fillStyle = '#fffbeb';
  ctx.beginPath();
  ctx.ellipse(x, y + 2 * s, 4 * s, 5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function renderWishPostCard(canvas, wish, shareUrl) {
  const isSquare = wish.format === 'square';
  const W = 1080;
  const H = isSquare ? 1080 : 1350;
  canvas.width = W;
  canvas.height = H;

  const ctx = canvas.getContext('2d');
  const pal = SKY_MOODS[wish.mood] || SKY_MOODS.midnight;
  const accentObj = OUTFIT_ACCENTS[wish.outfit] || OUTFIT_ACCENTS.rose;

  const relationMeta = {
    lover: {
      eyebrow: 'WITH ALL MY LOVE · 2027',
      accent: '#fb7185',
      secondary: '#fda4af',
      qrLabel: 'Scan the heart to watch your fireworks',
      badge: '♥ FOR MY LOVER',
    },
    family: {
      eyebrow: 'HAPPY NEW YEAR 2027',
      accent: '#fbbf24',
      secondary: '#fef08a',
      qrLabel: 'Scan to open our mountain celebration',
      badge: '✦ FOR FAMILY',
    },
    friend: {
      eyebrow: 'CHEERS TO 2027',
      accent: '#38bdf8',
      secondary: '#fde68a',
      qrLabel: 'Scan to celebrate on the ridge',
      badge: '★ FOR A GREAT FRIEND',
    },
    general: {
      eyebrow: 'HAPPY NEW YEAR 2027',
      accent: '#34d399',
      secondary: '#fde68a',
      qrLabel: 'Scan to watch the 2027 mountain fireworks',
      badge: '✦ SEASON WISHES',
    },
  };
  const rm = relationMeta[wish.relation] || relationMeta.lover;

  // --- 1. Full Card Alpine Night Background ---
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, pal.skyTop);
  bgGrad.addColorStop(0.42, pal.skyMid);
  bgGrad.addColorStop(0.68, pal.skyLow);
  bgGrad.addColorStop(1, '#060a18');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Outer crisp hairline poster border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(28, 28, W - 56, H - 56, 36);
  ctx.stroke();

  // --- 2. Stars ---
  ctx.save();
  for (let i = 0; i < 110; i++) {
    const sx = ((Math.sin(i * 127.1) * 43758.5) % 1 + 1) % 1 * (W - 80) + 40;
    const sy = ((Math.sin(i * 311.7) * 29311.3) % 1 + 1) % 1 * (H * 0.44) + 32;
    const sr = 0.8 + (i % 4) * 0.55;
    ctx.globalAlpha = 0.35 + (i % 5) * 0.13;
    ctx.fillStyle = i % 7 === 0 ? '#fde68a' : '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Aurora hint on Aurora mood
  if (pal.aurora) {
    const ag = ctx.createLinearGradient(0, H * 0.1, W, H * 0.35);
    ag.addColorStop(0, 'rgba(52, 211, 153, 0)');
    ag.addColorStop(0.45, 'rgba(52, 211, 153, 0.18)');
    ag.addColorStop(0.75, 'rgba(56, 189, 248, 0.12)');
    ag.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = ag;
    ctx.fillRect(0, H * 0.08, W, H * 0.28);
  }

  // Moon
  const moonX = W * 0.83;
  const moonY = isSquare ? 155 : 185;
  const mg = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 128);
  mg.addColorStop(0, pal.moonHalo);
  mg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 128, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.moonColor;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 34, 0, Math.PI * 2);
  ctx.fill();

  // --- 3. Hero Fireworks over the mountains ---
  const skyCenterY = isSquare ? 235 : 295;
  if (wish.relation === 'lover') {
    drawStaticFirework(ctx, W * 0.5, skyCenterY - 12, 122, '#fb7185', '#ffe4e6', true);
    drawStaticFirework(ctx, W * 0.21, skyCenterY + 32, 74, '#fbbf24', '#fff5f7', false);
    drawStaticFirework(ctx, W * 0.78, skyCenterY + 46, 68, '#fda4af', '#fef08a', true);
  } else if (wish.relation === 'family') {
    drawStaticFirework(ctx, W * 0.5, skyCenterY - 8, 128, '#fbbf24', '#ffffff', false);
    drawStaticFirework(ctx, W * 0.22, skyCenterY + 26, 80, '#fde68a', '#fb923c', false);
    drawStaticFirework(ctx, W * 0.79, skyCenterY + 30, 74, '#f59e0b', '#e0f2fe', false);
  } else if (wish.relation === 'general') {
    drawStaticFirework(ctx, W * 0.5, skyCenterY - 8, 126, '#34d399', '#fef08a', false);
    drawStaticFirework(ctx, W * 0.21, skyCenterY + 30, 78, '#fbbf24', '#d1fae5', false);
    drawStaticFirework(ctx, W * 0.79, skyCenterY + 32, 78, '#38bdf8', '#fde68a', false);
  } else {
    drawStaticFirework(ctx, W * 0.5, skyCenterY - 8, 124, '#38bdf8', '#fde68a', false);
    drawStaticFirework(ctx, W * 0.2, skyCenterY + 30, 78, '#a78bfa', '#ffffff', false);
    drawStaticFirework(ctx, W * 0.79, skyCenterY + 34, 80, '#fbbf24', '#34d399', false);
  }

  // Soft floating lanterns
  drawStaticLantern(ctx, W * 0.14, skyCenterY + 105, 0.9, wish.relation === 'lover' ? '#ff9ebb' : '#ffb86c');
  drawStaticLantern(ctx, W * 0.87, skyCenterY + 95, 0.8, '#ffca7a');
  if (wish.activity === 'lantern') {
    drawStaticLantern(ctx, W * 0.34, skyCenterY + 90, 1.05, '#ffd58a');
    drawStaticLantern(ctx, W * 0.68, skyCenterY + 78, 0.75, '#ffb86c');
  }

  // --- 4. Scenic Mountains & Ridge ---
  const mtnBaseY = isSquare ? 535 : 640;
  const far = [
    [0, mtnBaseY - 70], [160, mtnBaseY - 190], [340, mtnBaseY - 105], [520, mtnBaseY - 210],
    [710, mtnBaseY - 120], [900, mtnBaseY - 195], [W, mtnBaseY - 95],
  ];
  ctx.beginPath();
  ctx.moveTo(0, H);
  far.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = pal.farMtn;
  ctx.fill();

  ctx.strokeStyle = `${rm.accent}55`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  far.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();

  const ridgeY = isSquare ? 518 : 620;
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, ridgeY + 26);
  ctx.quadraticCurveTo(W * 0.5, ridgeY - 36, W, ridgeY + 22);
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fillStyle = '#070b1a';
  ctx.fill();

  ctx.strokeStyle = `${rm.accent}66`;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, ridgeY + 26);
  ctx.quadraticCurveTo(W * 0.5, ridgeY - 36, W, ridgeY + 22);
  ctx.stroke();

  // --- 5. Matching Clean Characters Gazing Up at Fireworks! ---
  const charBaseY = ridgeY - 4;
  const charScale = isSquare ? 1.48 : 1.7;
  const rim = `${rm.accent}aa`;
  const others = ['gold', 'cyan', 'emerald', 'violet']
    .filter((k) => k !== wish.outfit)
    .map((k) => OUTFIT_ACCENTS[k]);

  if (wish.relation === 'lover') {
    drawCharacterFigure(ctx, {
      x: W * 0.5 - 30,
      y: charBaseY,
      scale: charScale * 1.03,
      coat: '#1a2340',
      accent: accentObj,
      hair: 'short',
      facing: 1,
      lookAngle: -0.5,
      activity: wish.activity || 'stargaze',
      rimColor: rim,
      armSide: -1,
    });
    drawCharacterFigure(ctx, {
      x: W * 0.5 + 30,
      y: charBaseY + 2,
      scale: charScale * 0.96,
      coat: '#2a1a38',
      accent: OUTFIT_ACCENTS.gold,
      hair: 'long',
      facing: -1,
      lookAngle: -0.5,
      activity: wish.activity || 'stargaze',
      rimColor: rim,
      armSide: 1,
    });
    // Tiny floating heart above the couple
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    const hx = W * 0.5, hy = charBaseY - 128;
    ctx.moveTo(hx, hy + 8);
    ctx.bezierCurveTo(hx - 14, hy - 5, hx - 12, hy - 18, hx, hy - 7);
    ctx.bezierCurveTo(hx + 12, hy - 18, hx + 14, hy - 5, hx, hy + 8);
    ctx.fill();
  } else {
    const count = Math.max(2, Math.min(4, Number(wish.groupCount) || 3));
    const spread = count === 2 ? 78 : count === 3 ? 80 : 72;
    const startX = W * 0.5 - ((count - 1) * spread) / 2;
    for (let i = 0; i < count; i++) {
      const isChild = wish.relation === 'family' && count >= 3 && i === 1;
      const isChild2 = wish.relation === 'family' && count === 4 && i === 2;
      const s = charScale * (isChild ? 0.76 : isChild2 ? 0.68 : i % 2 === 0 ? 1.02 : 0.96);
      drawCharacterFigure(ctx, {
        x: startX + i * spread,
        y: charBaseY + Math.abs(i - (count - 1) / 2) * 3,
        scale: s,
        coat: ['#1a2542', '#261e3c', '#182c3f', '#2a1f39'][i % 4],
        accent: i === 0 ? accentObj : others[(i - 1) % others.length],
        hair: isChild ? 'bob' : i % 2 === 1 ? 'long' : 'short',
        hat: isChild || i === 1,
        facing: i < count / 2 ? 1 : -1,
        lookAngle: -0.45,
        activity: wish.activity || 'stargaze',
        rimColor: rim,
        armSide: i % 2 === 0 ? -1 : 1,
      });
    }
  }

  // --- 6. Lower Greeting Card Panel ---
  const panelTop = isSquare ? 550 : 656;
  const panelGrad = ctx.createLinearGradient(0, panelTop, 0, H);
  panelGrad.addColorStop(0, 'rgba(7, 11, 26, 0.92)');
  panelGrad.addColorStop(1, 'rgba(4, 7, 18, 0.98)');
  ctx.fillStyle = panelGrad;
  ctx.fillRect(30, panelTop, W - 60, H - panelTop - 30);

  // Subtle decorative divider dot line
  ctx.strokeStyle = `${rm.accent}44`;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(110, panelTop + 2);
  ctx.lineTo(W - 110, panelTop + 2);
  ctx.stroke();

  // Top badge floating cleanly on top eyebrow
  ctx.textAlign = 'center';
  ctx.fillStyle = rm.accent;
  ctx.font = '600 22px "Outfit", system-ui, sans-serif';
  ctx.fillText(rm.eyebrow, W / 2, isSquare ? 78 : 96);

  // Recipient Hero Heading
  const titleY = panelTop + (isSquare ? 74 : 90);
  ctx.fillStyle = '#ffffff';
  ctx.font = `600 ${isSquare ? 52 : 60}px "Playfair Display", Georgia, serif`;
  ctx.fillText(`For ${wish.recipient || 'You'}`, W / 2, titleY);

  // Wrapped Wish Message
  ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
  ctx.font = `400 ${isSquare ? 26 : 30}px "Outfit", system-ui, sans-serif`;
  const lines = wrapLines(ctx, wish.message, W - 210, isSquare ? 3 : 4);
  const lineH = isSquare ? 38 : 44;
  const msgStartY = titleY + (isSquare ? 50 : 62);
  lines.forEach((line, i) => {
    ctx.fillText(line, W / 2, msgStartY + i * lineH);
  });

  // Sender signature
  const senderY = msgStartY + Math.max(1, lines.length) * lineH + (isSquare ? 18 : 24);
  ctx.fillStyle = rm.accent;
  ctx.font = `italic 500 ${isSquare ? 26 : 30}px "Playfair Display", Georgia, serif`;
  ctx.fillText(`— ${wish.sender || 'With warm wishes'}`, W / 2, senderY);

  // --- 7. QR Code Section (Heart-shaped for Lover, Clean Square for Family/Friends/General) ---
  const displayLink = String(shareUrl || '').replace(/^https?:\/\//i, '');
  const linkMaxW = W - 180;
  const formatPostLink = (ctxRef, raw, fontPx) => {
    ctxRef.font = `400 ${fontPx}px "JetBrains Mono", ui-monospace, monospace`;
    if (ctxRef.measureText(raw).width <= linkMaxW) return raw;
    let clipped = raw;
    while (ctxRef.measureText(`${clipped}…`).width > linkMaxW && clipped.length > 16) {
      clipped = clipped.slice(0, -1);
    }
    return `${clipped}…`;
  };

  const qrBottomRoom = H - 84 - senderY;
  if (wish.relation === 'lover') {
    const qrSize = Math.min(isSquare ? 242 : 346, Math.max(196, qrBottomRoom - 38));
    const qrCy = senderY + 20 + qrSize * 0.48;
    renderHeartQR(ctx, shareUrl, W / 2, qrCy, qrSize, {
      primary: '#3f0517',
      secondary: '#881337',
      decorA: '#fecdd3',
      decorB: '#fb7185',
      bg: '#ffffff',
      glow: 'rgba(251, 113, 133, 0.48)',
    });
    const capY = qrCy + qrSize * 0.5 + 10;
    ctx.fillStyle = 'rgba(241, 245, 249, 0.7)';
    ctx.font = `500 ${isSquare ? 17 : 20}px "Outfit", system-ui, sans-serif`;
    ctx.fillText(rm.qrLabel, W / 2, capY);
    ctx.fillStyle = `${rm.accent}dd`;
    const linkFont = isSquare ? 13 : 15;
    ctx.fillText(formatPostLink(ctx, displayLink, linkFont), W / 2, capY + (isSquare ? 22 : 26));
  } else {
    const qrSize = Math.min(isSquare ? 208 : 280, Math.max(172, qrBottomRoom - 54));
    const qrX = (W - qrSize) / 2;
    const qrY = senderY + (isSquare ? 18 : 28);
    renderSquareQR(ctx, shareUrl, qrX, qrY, qrSize, {
      dark: '#090e1c',
      accent: wish.relation === 'family' ? '#92400e' : wish.relation === 'general' ? '#047857' : '#0369a1',
      bg: '#ffffff',
      border: `${rm.accent}88`,
      radius: 22,
    });
    const capY = qrY + qrSize + (isSquare ? 28 : 32);
    ctx.fillStyle = 'rgba(241, 245, 249, 0.7)';
    ctx.font = `500 ${isSquare ? 17 : 20}px "Outfit", system-ui, sans-serif`;
    ctx.fillText(rm.qrLabel, W / 2, capY);
    ctx.fillStyle = `${rm.accent}dd`;
    const linkFont = isSquare ? 13 : 15;
    ctx.fillText(formatPostLink(ctx, displayLink, linkFont), W / 2, capY + (isSquare ? 22 : 26));
  }

  // --- 8. Subtle vibesolution.tech attribution ---
  ctx.fillStyle = 'rgba(241, 245, 249, 0.48)';
  ctx.font = '500 17px "Outfit", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('vibesolution.tech', W / 2, H - 44);
}

export function renderStandaloneQRCanvas(wish, shareUrl) {
  const c = document.createElement('canvas');
  const S = 1024;
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const displayLink = String(shareUrl || '').replace(/^https?:\/\//i, '');
  const fitLink = (raw) => {
    ctx.font = '400 18px "JetBrains Mono", ui-monospace, monospace';
    if (ctx.measureText(raw).width <= S - 120) return raw;
    let clipped = raw;
    while (ctx.measureText(`${clipped}…`).width > S - 120 && clipped.length > 16) {
      clipped = clipped.slice(0, -1);
    }
    return `${clipped}…`;
  };

  if (wish.relation === 'lover') {
    const bg = ctx.createRadialGradient(S / 2, S / 2, 120, S / 2, S / 2, S * 0.72);
    bg.addColorStop(0, '#36132b');
    bg.addColorStop(1, '#120714');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, S, S);

    renderHeartQR(ctx, shareUrl, S / 2, S / 2 - 28, 740, {
      primary: '#3f0517',
      secondary: '#881337',
      decorA: '#fecdd3',
      decorB: '#fb7185',
      bg: '#ffffff',
      glow: 'rgba(251, 113, 133, 0.5)',
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff1f2';
    ctx.font = '600 36px "Playfair Display", Georgia, serif';
    ctx.fillText(`For ${wish.recipient || 'My Love'} · 2027`, S / 2, 896);
    ctx.fillStyle = 'rgba(251, 113, 133, 0.88)';
    ctx.fillText(fitLink(displayLink), S / 2, 936);
    ctx.fillStyle = 'rgba(255, 241, 242, 0.48)';
    ctx.font = '500 19px "Outfit", system-ui, sans-serif';
    ctx.fillText('vibesolution.tech', S / 2, 976);
  } else {
    const isFam = wish.relation === 'family';
    const isGen = wish.relation === 'general';
    const linkCol = isFam ? 'rgba(251, 191, 36, 0.88)' : isGen ? 'rgba(52, 211, 153, 0.88)' : 'rgba(56, 189, 248, 0.88)';
    ctx.fillStyle = isFam ? '#121526' : isGen ? '#071b1c' : '#081226';
    ctx.fillRect(0, 0, S, S);

    renderSquareQR(ctx, shareUrl, 178, 124, 668, {
      dark: '#090e1c',
      accent: isFam ? '#92400e' : isGen ? '#047857' : '#0369a1',
      bg: '#ffffff',
      border: isFam ? '#fbbf24' : isGen ? '#34d399' : '#38bdf8',
      radius: 36,
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 36px "Playfair Display", Georgia, serif';
    ctx.fillText(`For ${wish.recipient || 'You'} · 2027`, S / 2, 868);
    ctx.fillStyle = linkCol;
    ctx.fillText(fitLink(displayLink), S / 2, 912);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.48)';
    ctx.font = '500 19px "Outfit", system-ui, sans-serif';
    ctx.fillText('vibesolution.tech', S / 2, 956);
  }
  return c;
}
