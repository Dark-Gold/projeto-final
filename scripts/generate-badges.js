const { createCanvas, loadImage } = require('canvas');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const BADGES_DIR = path.join(__dirname, '../assets/badges');

// Render at 2x for quality, output at 64x64
const RENDER_SIZE = 128;
const OUTPUT_SIZE = 64;

const BADGES = {
  badge_verificado: {
    name: 'Verificado',
    colors: { primary: '#3B82F6', secondary: '#60A5FA', dark: '#1D4ED8', glow: 'rgba(59,130,246,0.8)' },
    draw: drawVerificado
  },
  badge_vip: {
    name: 'VIP',
    colors: { primary: '#FFD700', secondary: '#FFF176', dark: '#B8860B', glow: 'rgba(255,215,0,0.9)' },
    draw: drawVip
  },
  badge_premium: {
    name: 'Premium',
    colors: { primary: '#A855F7', secondary: '#D8B4FE', dark: '#6B21A8', glow: 'rgba(168,85,247,0.8)' },
    draw: drawPremium
  },
  badge_legend: {
    name: 'Lendário',
    colors: { primary: '#FF6B6B', secondary: '#FFA07A', dark: '#B22222', glow: 'rgba(255,107,107,0.8)' },
    draw: drawLegend
  },
  badge_og: {
    name: 'OG',
    colors: { primary: '#22C55E', secondary: '#86EFAC', dark: '#15803D', glow: 'rgba(34,197,94,0.8)' },
    draw: drawOG
  },
  badge_gamer: {
    name: 'Gamer',
    colors: { primary: '#EC4899', secondary: '#F9A8D4', dark: '#9D174D', glow: 'rgba(236,72,153,0.8)' },
    draw: drawGamer
  },
  badge_music: {
    name: 'Músico',
    colors: { primary: '#F97316', secondary: '#FED7AA', dark: '#C2410C', glow: 'rgba(249,115,22,0.8)' },
    draw: drawMusic
  },
  badge_artist: {
    name: 'Artista',
    colors: { primary: '#F472B6', secondary: '#FBCFE8', dark: '#9D174D', glow: 'rgba(244,114,182,0.8)' },
    draw: drawArtist
  },
  badge_coder: {
    name: 'Dev',
    colors: { primary: '#06B6D4', secondary: '#A5F3FC', dark: '#0E7490', glow: 'rgba(6,182,212,0.8)' },
    draw: drawCoder
  },
  badge_star: {
    name: 'Estrela',
    colors: { primary: '#FBBF24', secondary: '#FDE68A', dark: '#92400E', glow: 'rgba(251,191,36,0.9)' },
    draw: drawStar6
  },
  badge_fire: {
    name: 'Fogo',
    colors: { primary: '#FF4500', secondary: '#FF8C00', dark: '#8B1A00', glow: 'rgba(255,69,0,0.9)' },
    draw: drawFire
  },
  badge_heart: {
    name: 'Coração',
    colors: { primary: '#EF4444', secondary: '#FCA5A5', dark: '#7F1D1D', glow: 'rgba(239,68,68,0.8)' },
    draw: drawHeart
  },
  badge_diamond: {
    name: 'Diamante',
    colors: { primary: '#00BFFF', secondary: '#B0E0FF', dark: '#005F8F', glow: 'rgba(0,191,255,0.9)' },
    draw: drawDiamondBadge
  },
  badge_subscriber: {
    name: 'Assinante',
    colors: { primary: '#F59E0B', secondary: '#FDE68A', dark: '#92400E', glow: 'rgba(245,158,11,0.9)' },
    draw: drawSubscriber
  },
  badge_luck: {
    name: 'Sorte',
    colors: { primary: '#4ADE80', secondary: '#BBF7D0', dark: '#14532D', glow: 'rgba(74,222,128,0.8)' },
    draw: drawLuck
  }
};

// ─── Shared helpers ────────────────────────────────────────────────────────────

function star(ctx, cx, cy, spikes, outer, inner) {
  let angle = -Math.PI / 2;
  const step = Math.PI / spikes;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    ctx.lineTo(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r);
    angle += step;
  }
  ctx.closePath();
}

function heart(ctx, cx, cy, size) {
  const s = size / 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.8);
  ctx.bezierCurveTo(cx - s * 1.1, cy + s * 0.1, cx - s * 1.1, cy - s * 0.8, cx, cy - s * 0.15);
  ctx.bezierCurveTo(cx + s * 1.1, cy - s * 0.8, cx + s * 1.1, cy + s * 0.1, cx, cy + s * 0.8);
  ctx.closePath();
}

function roundRect(ctx, x, y, w, h, r) {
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

// ─── Icon drawers (ctx, cx, cy, s = unit size ~40 at 128px) ──────────────────

function drawVerificado(ctx, cx, cy, s, colors) {
  // Shield shape
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.58);
  ctx.bezierCurveTo(cx - s * 0.48, cy - s * 0.48, cx - s * 0.48, cy - s * 0.1, cx - s * 0.48, cy + s * 0.05);
  ctx.bezierCurveTo(cx - s * 0.48, cy + s * 0.38, cx, cy + s * 0.6, cx, cy + s * 0.6);
  ctx.bezierCurveTo(cx + s * 0.48, cy + s * 0.38, cx + s * 0.48, cy + s * 0.05, cx + s * 0.48, cy + s * 0.05);
  ctx.bezierCurveTo(cx + s * 0.48, cy - s * 0.1, cx + s * 0.48, cy - s * 0.48, cx, cy - s * 0.58);

  const shieldGrad = ctx.createLinearGradient(cx - s * 0.5, cy - s * 0.6, cx + s * 0.5, cy + s * 0.6);
  shieldGrad.addColorStop(0, colors.secondary);
  shieldGrad.addColorStop(0.5, colors.primary);
  shieldGrad.addColorStop(1, colors.dark);
  ctx.fillStyle = shieldGrad;
  ctx.fill();

  // Shield border
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = s * 0.06;
  ctx.stroke();

  // Check mark
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = s * 0.13;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.25, cy + s * 0.06);
  ctx.lineTo(cx - s * 0.04, cy + s * 0.28);
  ctx.lineTo(cx + s * 0.3, cy - s * 0.2);
  ctx.stroke();
}

function drawVip(ctx, cx, cy, s, colors) {
  // Crown base with metallic gold gradient
  const cGrad = ctx.createLinearGradient(cx - s * 0.5, cy - s * 0.4, cx + s * 0.5, cy + s * 0.3);
  cGrad.addColorStop(0, '#FFF9C4');
  cGrad.addColorStop(0.3, colors.primary);
  cGrad.addColorStop(0.7, colors.dark);
  cGrad.addColorStop(1, '#B8860B');

  // Crown body
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.5, cy + s * 0.3);
  ctx.lineTo(cx - s * 0.5, cy - s * 0.08);
  ctx.lineTo(cx - s * 0.22, cy - s * 0.45);
  ctx.lineTo(cx, cy - s * 0.15);
  ctx.lineTo(cx + s * 0.22, cy - s * 0.45);
  ctx.lineTo(cx + s * 0.5, cy - s * 0.08);
  ctx.lineTo(cx + s * 0.5, cy + s * 0.3);
  ctx.closePath();
  ctx.fillStyle = cGrad;
  ctx.fill();

  // Crown base band
  ctx.fillStyle = colors.dark;
  ctx.fillRect(cx - s * 0.5, cy + s * 0.18, s, s * 0.18);

  // Gems on crown tips
  const gemPositions = [
    [cx - s * 0.22, cy - s * 0.45],
    [cx, cy - s * 0.15],
    [cx + s * 0.22, cy - s * 0.45]
  ];
  const gemColors = ['#FF6B6B', '#4FC3F7', '#FF6B6B'];
  gemPositions.forEach(([gx, gy], i) => {
    ctx.beginPath();
    ctx.arc(gx, gy, s * 0.09, 0, Math.PI * 2);
    ctx.fillStyle = gemColors[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = s * 0.04;
    ctx.stroke();
  });

  // Shine on crown
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.45, cy - s * 0.06);
  ctx.lineTo(cx - s * 0.18, cy - s * 0.43);
  ctx.lineTo(cx - s * 0.04, cy - s * 0.28);
  ctx.lineTo(cx - s * 0.4, cy + s * 0.02);
  ctx.closePath();
  ctx.fill();

  // VIP text
  ctx.fillStyle = '#FFF9C4';
  ctx.font = `bold ${Math.round(s * 0.28)}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = colors.dark;
  ctx.shadowBlur = 4;
  ctx.fillText('VIP', cx, cy + s * 0.27);
  ctx.shadowBlur = 0;
}

function drawPremium(ctx, cx, cy, s, colors) {
  // Multi-facet diamond
  const facets = [
    // Top center triangle
    { pts: [[cx, cy - s * 0.55], [cx - s * 0.32, cy - s * 0.08], [cx + s * 0.32, cy - s * 0.08]], fill: colors.secondary },
    // Left upper
    { pts: [[cx, cy - s * 0.55], [cx - s * 0.55, cy + s * 0.08], [cx - s * 0.32, cy - s * 0.08]], fill: colors.primary },
    // Right upper
    { pts: [[cx, cy - s * 0.55], [cx + s * 0.32, cy - s * 0.08], [cx + s * 0.55, cy + s * 0.08]], fill: colors.dark },
    // Center band
    { pts: [[cx - s * 0.32, cy - s * 0.08], [cx - s * 0.55, cy + s * 0.08], [cx + s * 0.55, cy + s * 0.08], [cx + s * 0.32, cy - s * 0.08]], fill: colors.primary },
    // Bottom left
    { pts: [[cx - s * 0.55, cy + s * 0.08], [cx, cy + s * 0.55], [cx, cy + s * 0.08]], fill: colors.secondary },
    // Bottom right
    { pts: [[cx + s * 0.55, cy + s * 0.08], [cx, cy + s * 0.55], [cx, cy + s * 0.08]], fill: colors.dark },
    // Bottom center
    { pts: [[cx - s * 0.55, cy + s * 0.08], [cx, cy + s * 0.55], [cx + s * 0.55, cy + s * 0.08]], fill: 'rgba(168,85,247,0.6)' }
  ];

  facets.forEach(f => {
    ctx.beginPath();
    ctx.moveTo(f.pts[0][0], f.pts[0][1]);
    f.pts.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fillStyle = f.fill;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.15)';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  // Sparkle top
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(cx - s * 0.05, cy - s * 0.52, s * 0.06, 0, Math.PI * 2); ctx.fill();
}

function drawLegend(ctx, cx, cy, s, colors) {
  // Outer star (8-point)
  star(ctx, cx, cy, 8, s * 0.55, s * 0.28);
  const starGrad = ctx.createRadialGradient(cx, cy - s * 0.1, s * 0.05, cx, cy, s * 0.55);
  starGrad.addColorStop(0, colors.secondary);
  starGrad.addColorStop(0.5, colors.primary);
  starGrad.addColorStop(1, colors.dark);
  ctx.fillStyle = starGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = s * 0.04;
  ctx.stroke();

  // Inner star (5-point)
  star(ctx, cx, cy, 5, s * 0.3, s * 0.13);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fill();

  // Center dot
  ctx.beginPath(); ctx.arc(cx, cy, s * 0.08, 0, Math.PI * 2);
  ctx.fillStyle = colors.primary; ctx.fill();
}

function drawOG(ctx, cx, cy, s, colors) {
  // Hexagon badge shape
  const hex = (r) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      i === 0 ? ctx.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a))
               : ctx.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
    }
    ctx.closePath();
  };

  hex(s * 0.55);
  const hexGrad = ctx.createLinearGradient(cx - s * 0.5, cy - s * 0.5, cx + s * 0.5, cy + s * 0.5);
  hexGrad.addColorStop(0, colors.secondary);
  hexGrad.addColorStop(1, colors.dark);
  ctx.fillStyle = hexGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = s * 0.05;
  ctx.stroke();

  // Inner hexagon
  hex(s * 0.38);
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = s * 0.03;
  ctx.stroke();

  // OG text
  ctx.fillStyle = '#fff';
  ctx.font = `900 ${Math.round(s * 0.44)}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = colors.dark;
  ctx.shadowBlur = 6;
  ctx.fillText('OG', cx, cy + s * 0.03);
  ctx.shadowBlur = 0;
}

function drawGamer(ctx, cx, cy, s, colors) {
  // Controller body
  const bGrad = ctx.createLinearGradient(cx, cy - s * 0.35, cx, cy + s * 0.35);
  bGrad.addColorStop(0, colors.secondary);
  bGrad.addColorStop(1, colors.primary);

  roundRect(ctx, cx - s * 0.5, cy - s * 0.28, s, s * 0.56, s * 0.18);
  ctx.fillStyle = bGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.lineWidth = s * 0.05;
  ctx.stroke();

  // Left grip
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.5, cy + s * 0.08);
  ctx.bezierCurveTo(cx - s * 0.58, cy + s * 0.22, cx - s * 0.54, cy + s * 0.42, cx - s * 0.3, cy + s * 0.42);
  ctx.lineTo(cx - s * 0.12, cy + s * 0.28);
  ctx.lineTo(cx - s * 0.5, cy + s * 0.28);
  ctx.closePath();
  ctx.fillStyle = bGrad;
  ctx.fill();

  // Right grip
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.5, cy + s * 0.08);
  ctx.bezierCurveTo(cx + s * 0.58, cy + s * 0.22, cx + s * 0.54, cy + s * 0.42, cx + s * 0.3, cy + s * 0.42);
  ctx.lineTo(cx + s * 0.12, cy + s * 0.28);
  ctx.lineTo(cx + s * 0.5, cy + s * 0.28);
  ctx.closePath();
  ctx.fillStyle = bGrad;
  ctx.fill();

  // D-pad
  ctx.fillStyle = colors.dark;
  ctx.fillRect(cx - s * 0.37, cy - s * 0.12, s * 0.11, s * 0.29);
  ctx.fillRect(cx - s * 0.42, cy - s * 0.04, s * 0.21, s * 0.13);

  // Action buttons (ABXY style)
  const btns = [
    [cx + s * 0.22, cy - s * 0.1, '#22C55E'],
    [cx + s * 0.35, cy + s * 0.02, '#3B82F6'],
    [cx + s * 0.22, cy + s * 0.14, '#EF4444'],
    [cx + s * 0.09, cy + s * 0.02, '#FBBF24']
  ];
  btns.forEach(([bx, by, col]) => {
    ctx.beginPath(); ctx.arc(bx, by, s * 0.07, 0, Math.PI * 2);
    ctx.fillStyle = col; ctx.fill();
    ctx.beginPath(); ctx.arc(bx, by, s * 0.04, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fill();
  });

  // Center buttons
  ctx.beginPath(); ctx.arc(cx - s * 0.08, cy - s * 0.06, s * 0.05, 0, Math.PI * 2);
  ctx.fillStyle = colors.dark; ctx.fill();
  ctx.beginPath(); ctx.arc(cx + s * 0.08, cy - s * 0.06, s * 0.05, 0, Math.PI * 2);
  ctx.fillStyle = colors.dark; ctx.fill();
}

function drawMusic(ctx, cx, cy, s, colors) {
  const mGrad = ctx.createLinearGradient(cx - s * 0.3, cy - s * 0.5, cx + s * 0.3, cy + s * 0.5);
  mGrad.addColorStop(0, colors.secondary);
  mGrad.addColorStop(1, colors.primary);

  // Note stem
  ctx.strokeStyle = mGrad;
  ctx.lineWidth = s * 0.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.12, cy - s * 0.48);
  ctx.lineTo(cx + s * 0.12, cy + s * 0.15);
  ctx.stroke();

  // Second note stem
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.38, cy - s * 0.36);
  ctx.lineTo(cx + s * 0.38, cy + s * 0.27);
  ctx.stroke();

  // Beam connecting notes
  ctx.fillStyle = mGrad;
  ctx.beginPath();
  ctx.moveTo(cx + s * 0.07, cy - s * 0.48);
  ctx.lineTo(cx + s * 0.43, cy - s * 0.36);
  ctx.lineTo(cx + s * 0.43, cy - s * 0.26);
  ctx.lineTo(cx + s * 0.07, cy - s * 0.38);
  ctx.closePath();
  ctx.fill();

  // Note heads
  ctx.fillStyle = mGrad;
  ctx.save(); ctx.translate(cx + s * 0.12, cy + s * 0.2); ctx.rotate(-0.3);
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.14, s * 0.1, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();

  ctx.save(); ctx.translate(cx + s * 0.38, cy + s * 0.32); ctx.rotate(-0.3);
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.14, s * 0.1, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();

  // Left note (single)
  ctx.strokeStyle = mGrad;
  ctx.lineWidth = s * 0.1;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.22, cy - s * 0.44);
  ctx.lineTo(cx - s * 0.22, cy + s * 0.1);
  ctx.stroke();

  ctx.save(); ctx.translate(cx - s * 0.22, cy + s * 0.15); ctx.rotate(-0.3);
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.14, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fillStyle = mGrad; ctx.fill(); ctx.restore();

  // Sparkles
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  [[cx - s * 0.42, cy - s * 0.32, s * 0.04], [cx - s * 0.08, cy - s * 0.55, s * 0.03]].forEach(([x, y, r]) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  });
}

function drawArtist(ctx, cx, cy, s, colors) {
  // Palette body
  ctx.beginPath();
  ctx.arc(cx, cy + s * 0.06, s * 0.48, 0, Math.PI * 2);
  const palGrad = ctx.createRadialGradient(cx - s * 0.1, cy - s * 0.15, s * 0.05, cx, cy + s * 0.06, s * 0.48);
  palGrad.addColorStop(0, colors.secondary);
  palGrad.addColorStop(1, colors.primary);
  ctx.fillStyle = palGrad;
  ctx.fill();

  // Thumb hole
  ctx.beginPath();
  ctx.arc(cx + s * 0.25, cy + s * 0.38, s * 0.14, 0, Math.PI * 2);
  ctx.fillStyle = '#0a0a1e';
  ctx.fill();

  // Paint dots
  const dots = [
    [cx - s * 0.28, cy - s * 0.15, '#EF4444'],
    [cx + s * 0.02, cy - s * 0.28, '#3B82F6'],
    [cx + s * 0.28, cy - s * 0.1, '#FBBF24'],
    [cx + s * 0.3, cy + s * 0.12, '#22C55E'],
    [cx - s * 0.15, cy + s * 0.25, '#A855F7']
  ];
  dots.forEach(([dx, dy, col]) => {
    ctx.beginPath();
    ctx.arc(dx, dy, s * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(dx - s * 0.03, dy - s * 0.03, s * 0.04, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fill();
  });

  // Brush stroke
  ctx.strokeStyle = colors.dark;
  ctx.lineWidth = s * 0.07;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.38, cy - s * 0.42);
  ctx.bezierCurveTo(cx - s * 0.1, cy - s * 0.38, cx + s * 0.1, cy - s * 0.3, cx + s * 0.05, cy - s * 0.48);
  ctx.stroke();
}

function drawCoder(ctx, cx, cy, s, colors) {
  // Terminal window
  roundRect(ctx, cx - s * 0.52, cy - s * 0.44, s * 1.04, s * 0.92, s * 0.08);
  const winGrad = ctx.createLinearGradient(cx, cy - s * 0.44, cx, cy + s * 0.48);
  winGrad.addColorStop(0, '#1a1a3e');
  winGrad.addColorStop(1, '#0a0a20');
  ctx.fillStyle = winGrad;
  ctx.fill();
  ctx.strokeStyle = colors.primary;
  ctx.lineWidth = s * 0.05;
  ctx.stroke();

  // Title bar
  roundRect(ctx, cx - s * 0.52, cy - s * 0.44, s * 1.04, s * 0.2, s * 0.08);
  ctx.fillStyle = colors.dark;
  ctx.fill();

  // Title bar dots
  [[cx - s * 0.36, cy - s * 0.35], [cx - s * 0.24, cy - s * 0.35], [cx - s * 0.12, cy - s * 0.35]].forEach(([dx, dy], i) => {
    ctx.beginPath(); ctx.arc(dx, dy, s * 0.05, 0, Math.PI * 2);
    ctx.fillStyle = ['#EF4444', '#FBBF24', '#22C55E'][i];
    ctx.fill();
  });

  // Code lines
  ctx.lineCap = 'round';
  const codeLines = [
    { x: cx - s * 0.38, y: cy - s * 0.1, w: s * 0.18, col: colors.primary },
    { x: cx - s * 0.15, y: cy - s * 0.1, w: s * 0.32, col: colors.secondary },
    { x: cx - s * 0.38, y: cy + s * 0.07, w: s * 0.12, col: '#F97316' },
    { x: cx - s * 0.22, y: cy + s * 0.07, w: s * 0.24, col: colors.secondary },
    { x: cx + s * 0.06, y: cy + s * 0.07, w: s * 0.14, col: '#A855F7' },
    { x: cx - s * 0.3, y: cy + s * 0.24, w: s * 0.5, col: colors.primary },
  ];
  codeLines.forEach(({ x, y, w, col }) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(x, y, s * 0.04, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x + s * 0.06, y - s * 0.035, w, s * 0.07);
    ctx.beginPath();
    ctx.arc(x + s * 0.06 + w, y, s * 0.04, 0, Math.PI * 2); ctx.fill();
  });

  // Cursor blink
  ctx.fillStyle = colors.primary;
  ctx.fillRect(cx + s * 0.24, cy + s * 0.22, s * 0.07, s * 0.14);
}

function drawStar6(ctx, cx, cy, s, colors) {
  // Outer 6-point star
  star(ctx, cx, cy, 6, s * 0.55, s * 0.25);
  const sGrad = ctx.createRadialGradient(cx, cy - s * 0.15, s * 0.05, cx, cy, s * 0.55);
  sGrad.addColorStop(0, '#FFFDE7');
  sGrad.addColorStop(0.4, colors.primary);
  sGrad.addColorStop(1, colors.dark);
  ctx.fillStyle = sGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = s * 0.04;
  ctx.stroke();

  // Inner 6-point star
  star(ctx, cx, cy, 6, s * 0.26, s * 0.12);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fill();

  // Center circle
  ctx.beginPath(); ctx.arc(cx, cy, s * 0.09, 0, Math.PI * 2);
  ctx.fillStyle = colors.primary; ctx.fill();

  // Rays of light around star
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = s * 0.025;
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI / 6) * i;
    const r1 = s * 0.58, r2 = s * 0.7;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
    ctx.stroke();
  }
}

function drawFire(ctx, cx, cy, s, colors) {
  // Outer flame
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.55);
  ctx.bezierCurveTo(cx - s * 0.45, cy + s * 0.3, cx - s * 0.5, cy - s * 0.1, cx - s * 0.2, cy - s * 0.35);
  ctx.bezierCurveTo(cx - s * 0.18, cy - s * 0.05, cx - s * 0.05, cy + s * 0.05, cx, cy - s * 0.05);
  ctx.bezierCurveTo(cx + s * 0.05, cy + s * 0.05, cx + s * 0.18, cy - s * 0.05, cx + s * 0.2, cy - s * 0.35);
  ctx.bezierCurveTo(cx + s * 0.5, cy - s * 0.1, cx + s * 0.45, cy + s * 0.3, cx, cy + s * 0.55);
  const fireGrad = ctx.createLinearGradient(cx, cy + s * 0.55, cx, cy - s * 0.55);
  fireGrad.addColorStop(0, '#FF4500');
  fireGrad.addColorStop(0.4, '#FF8C00');
  fireGrad.addColorStop(0.7, '#FFD700');
  fireGrad.addColorStop(1, '#FFF9C4');
  ctx.fillStyle = fireGrad;
  ctx.fill();

  // Middle flame
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.5);
  ctx.bezierCurveTo(cx - s * 0.28, cy + s * 0.25, cx - s * 0.32, cy - s * 0.05, cx - s * 0.08, cy - s * 0.32);
  ctx.bezierCurveTo(cx - s * 0.06, cy - s * 0.02, cx, cy + s * 0.08, cx, cy - s * 0.02);
  ctx.bezierCurveTo(cx, cy + s * 0.08, cx + s * 0.06, cy - s * 0.02, cx + s * 0.08, cy - s * 0.32);
  ctx.bezierCurveTo(cx + s * 0.32, cy - s * 0.05, cx + s * 0.28, cy + s * 0.25, cx, cy + s * 0.5);
  const midGrad = ctx.createLinearGradient(cx, cy + s * 0.5, cx, cy - s * 0.35);
  midGrad.addColorStop(0, '#FF6500');
  midGrad.addColorStop(0.5, '#FFB300');
  midGrad.addColorStop(1, '#FFEB3B');
  ctx.fillStyle = midGrad;
  ctx.fill();

  // Inner hot core
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.42);
  ctx.bezierCurveTo(cx - s * 0.14, cy + s * 0.2, cx - s * 0.16, cy + s * 0.05, cx, cy - s * 0.05);
  ctx.bezierCurveTo(cx + s * 0.16, cy + s * 0.05, cx + s * 0.14, cy + s * 0.2, cx, cy + s * 0.42);
  ctx.fillStyle = '#FFF9C4';
  ctx.fill();

  // Embers
  [[cx - s * 0.28, cy - s * 0.28, s * 0.04], [cx + s * 0.3, cy - s * 0.18, s * 0.03], [cx - s * 0.1, cy - s * 0.52, s * 0.03]].forEach(([x, y, r]) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = '#FFD700'; ctx.fill();
  });
}

function drawHeart(ctx, cx, cy, s, colors) {
  // Outer heart
  heart(ctx, cx, cy - s * 0.02, s * 1.1);
  const hGrad = ctx.createRadialGradient(cx - s * 0.12, cy - s * 0.25, s * 0.05, cx, cy, s * 0.55);
  hGrad.addColorStop(0, colors.secondary);
  hGrad.addColorStop(0.5, colors.primary);
  hGrad.addColorStop(1, colors.dark);
  ctx.fillStyle = hGrad;
  ctx.fill();

  // Inner shine
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.35, cy - s * 0.3);
  ctx.bezierCurveTo(cx - s * 0.55, cy - s * 0.08, cx - s * 0.5, cy + s * 0.15, cx - s * 0.1, cy + s * 0.35);
  ctx.bezierCurveTo(cx - s * 0.15, cy + s * 0.15, cx - s * 0.2, cy - s * 0.15, cx - s * 0.28, cy - s * 0.35);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fill();

  // Highlight top-left
  ctx.beginPath();
  ctx.arc(cx - s * 0.22, cy - s * 0.3, s * 0.1, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fill();

  // Small hearts
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  heart(ctx, cx + s * 0.18, cy - s * 0.12, s * 0.3);
  ctx.fill();
}

function drawDiamondBadge(ctx, cx, cy, s, colors) {
  // 3D diamond with many facets
  const facets = [
    // Top crown
    { pts: [[cx, cy - s * 0.55], [cx - s * 0.2, cy - s * 0.15], [cx, cy - s * 0.15]], col: '#E0F7FF' },
    { pts: [[cx, cy - s * 0.55], [cx, cy - s * 0.15], [cx + s * 0.2, cy - s * 0.15]], col: '#B0E0FF' },
    { pts: [[cx, cy - s * 0.55], [cx - s * 0.42, cy - s * 0.05], [cx - s * 0.2, cy - s * 0.15]], col: '#90CFFF' },
    { pts: [[cx, cy - s * 0.55], [cx + s * 0.2, cy - s * 0.15], [cx + s * 0.42, cy - s * 0.05]], col: '#70BFFF' },
    // Girdle
    { pts: [[cx - s * 0.42, cy - s * 0.05], [cx - s * 0.2, cy - s * 0.15], [cx, cy - s * 0.15], [cx + s * 0.2, cy - s * 0.15], [cx + s * 0.42, cy - s * 0.05]], col: colors.secondary },
    // Pavilion
    { pts: [[cx - s * 0.42, cy - s * 0.05], [cx, cy + s * 0.55], [cx - s * 0.2, cy + s * 0.15]], col: '#4DAADD' },
    { pts: [[cx - s * 0.2, cy + s * 0.15], [cx, cy + s * 0.55], [cx + s * 0.2, cy + s * 0.15]], col: colors.primary },
    { pts: [[cx + s * 0.42, cy - s * 0.05], [cx + s * 0.2, cy + s * 0.15], [cx, cy + s * 0.55]], col: '#2090CC' },
    { pts: [[cx - s * 0.42, cy - s * 0.05], [cx - s * 0.2, cy + s * 0.15], [cx + s * 0.2, cy + s * 0.15], [cx + s * 0.42, cy - s * 0.05]], col: colors.dark }
  ];

  facets.forEach(f => {
    ctx.beginPath();
    ctx.moveTo(f.pts[0][0], f.pts[0][1]);
    f.pts.slice(1).forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fillStyle = f.col;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  // Flash reflection
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.05, cy - s * 0.52);
  ctx.lineTo(cx - s * 0.2, cy - s * 0.28);
  ctx.lineTo(cx - s * 0.05, cy - s * 0.3);
  ctx.closePath();
  ctx.fill();
}

function drawSubscriber(ctx, cx, cy, s, colors) {
  // Crown star hybrid
  star(ctx, cx, cy - s * 0.07, 5, s * 0.48, s * 0.22);
  const subGrad = ctx.createRadialGradient(cx, cy - s * 0.2, s * 0.05, cx, cy - s * 0.07, s * 0.5);
  subGrad.addColorStop(0, '#FFF9C4');
  subGrad.addColorStop(0.4, colors.primary);
  subGrad.addColorStop(1, colors.dark);
  ctx.fillStyle = subGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = s * 0.04;
  ctx.stroke();

  // Inner star
  star(ctx, cx, cy - s * 0.07, 5, s * 0.26, s * 0.12);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fill();

  // SUB badge
  roundRect(ctx, cx - s * 0.3, cy + s * 0.3, s * 0.6, s * 0.22, s * 0.05);
  ctx.fillStyle = colors.dark;
  ctx.fill();
  ctx.strokeStyle = colors.primary;
  ctx.lineWidth = s * 0.04;
  ctx.stroke();

  ctx.fillStyle = '#FFF9C4';
  ctx.font = `900 ${Math.round(s * 0.2)}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SUB', cx, cy + s * 0.41);
}

function drawLuck(ctx, cx, cy, s, colors) {
  // Four-leaf clover
  const leafGrad = (dx, dy) => {
    const g = ctx.createRadialGradient(dx, dy, s * 0.02, dx, dy, s * 0.28);
    g.addColorStop(0, colors.secondary);
    g.addColorStop(1, colors.dark);
    return g;
  };

  // 4 leaves
  const leaves = [
    [cx, cy - s * 0.2],
    [cx + s * 0.2, cy],
    [cx, cy + s * 0.2],
    [cx - s * 0.2, cy]
  ];
  leaves.forEach(([lx, ly]) => {
    ctx.beginPath();
    ctx.arc(lx, ly, s * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = leafGrad(lx, ly);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = s * 0.03;
    ctx.stroke();
  });

  // Stem
  ctx.strokeStyle = colors.dark;
  ctx.lineWidth = s * 0.07;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.04);
  ctx.bezierCurveTo(cx + s * 0.15, cy + s * 0.25, cx - s * 0.05, cy + s * 0.42, cx, cy + s * 0.55);
  ctx.stroke();

  // Leaf veins
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = s * 0.025;
  leaves.forEach(([lx, ly]) => {
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(lx, ly); ctx.stroke();
    const perpAngle = Math.atan2(ly - cy, lx - cx) + Math.PI / 2;
    const mid = [(lx + cx) / 2, (ly + cy) / 2];
    ctx.beginPath();
    ctx.moveTo(mid[0] - Math.cos(perpAngle) * s * 0.14, mid[1] - Math.sin(perpAngle) * s * 0.14);
    ctx.lineTo(mid[0] + Math.cos(perpAngle) * s * 0.14, mid[1] + Math.sin(perpAngle) * s * 0.14);
    ctx.stroke();
  });

  // Center circle
  ctx.beginPath(); ctx.arc(cx, cy, s * 0.1, 0, Math.PI * 2);
  ctx.fillStyle = colors.primary; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, s * 0.05, 0, Math.PI * 2);
  ctx.fillStyle = colors.secondary; ctx.fill();

  // Lucky sparkles
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  [[cx - s * 0.42, cy - s * 0.4, s * 0.04], [cx + s * 0.42, cy - s * 0.38, s * 0.03], [cx + s * 0.15, cy - s * 0.52, s * 0.03]].forEach(([x, y, r]) => {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  });
}

// ─── Badge rendering ──────────────────────────────────────────────────────────

async function generateBadge(id, config) {
  const S = RENDER_SIZE;
  const canvas = createCanvas(S, S);
  const ctx = canvas.getContext('2d');
  const cx = S / 2, cy = S / 2;
  const r = S / 2 - 3;

  // Outer ambient glow ring
  const outerGlow = ctx.createRadialGradient(cx, cy, r * 0.55, cx, cy, r);
  outerGlow.addColorStop(0, 'rgba(0,0,0,0)');
  outerGlow.addColorStop(1, config.colors.glow.replace('0.8', '0.5').replace('0.9', '0.5'));
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = outerGlow; ctx.fill();

  // Main dark background
  const bgGrad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.08, cx, cy, r * 0.92);
  bgGrad.addColorStop(0, '#1e1e4e');
  bgGrad.addColorStop(0.6, '#0d0d2b');
  bgGrad.addColorStop(1, '#060614');
  ctx.beginPath(); ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
  ctx.fillStyle = bgGrad; ctx.fill();

  // Subtle color wash from badge color
  const colorWash = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.9);
  colorWash.addColorStop(0, config.colors.primary + '18');
  colorWash.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.beginPath(); ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
  ctx.fillStyle = colorWash; ctx.fill();

  // Metallic border ring (double)
  // Outer ring shadow
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, Math.PI * 2); ctx.stroke();

  // Main border gradient
  const ringGrad = ctx.createLinearGradient(0, 0, S, S);
  ringGrad.addColorStop(0, config.colors.secondary);
  ringGrad.addColorStop(0.35, config.colors.primary);
  ringGrad.addColorStop(0.65, config.colors.dark);
  ringGrad.addColorStop(1, config.colors.secondary);
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, Math.PI * 2); ctx.stroke();

  // Inner thin bright ring
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(cx, cy, r - 6, 0, Math.PI * 2); ctx.stroke();

  // Draw icon (with glow)
  ctx.save();
  ctx.shadowColor = config.colors.primary;
  ctx.shadowBlur = 16;
  const unit = S * 0.38; // icon unit size
  config.draw(ctx, cx, cy, unit, config.colors);
  ctx.restore();

  // Glass shine / gloss top
  const gloss = ctx.createRadialGradient(cx, cy - r * 0.4, r * 0.05, cx, cy - r * 0.2, r * 0.75);
  gloss.addColorStop(0, 'rgba(255,255,255,0.18)');
  gloss.addColorStop(0.5, 'rgba(255,255,255,0.06)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.beginPath(); ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
  ctx.fillStyle = gloss; ctx.fill();

  // Clip to circle
  ctx.globalCompositeOperation = 'destination-in';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';

  // Downscale to OUTPUT_SIZE
  const outCanvas = createCanvas(OUTPUT_SIZE, OUTPUT_SIZE);
  const outCtx = outCanvas.getContext('2d');
  outCtx.drawImage(canvas, 0, 0, S, S, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

  return outCanvas.toBuffer('image/png');
}

async function main() {
  if (!fs.existsSync(BADGES_DIR)) fs.mkdirSync(BADGES_DIR, { recursive: true });

  console.log('🎨 Gerando badges Denoxis (qualidade HD)...\n');
  const generated = [];

  for (const [id, config] of Object.entries(BADGES)) {
    try {
      const buffer = await generateBadge(id, config);
      const outPath = path.join(BADGES_DIR, `${id}.png`);
      fs.writeFileSync(outPath, buffer);
      console.log(`  ✅ ${id}.png — ${config.name}`);
      generated.push({ id, name: config.name, path: outPath, buffer });
    } catch (e) {
      console.error(`  ❌ Erro em ${id}:`, e.message, e.stack);
    }
  }

  console.log(`\n✨ ${generated.length}/${Object.keys(BADGES).length} badges geradas em ./assets/badges/`);

  if (process.env.TOKEN) {
    await uploadToDiscord(generated);
  } else {
    console.log('\n⚠️  TOKEN não encontrado, pulando upload para Discord.');
  }
}

async function uploadToDiscord(badges) {
  const { REST, Routes } = require('discord.js');
  const EMOJI_GUILDS = ['1023357445063581776', '722831862623633488'];
  const EMOJI_LIMIT = 50;
  const rest = new REST().setToken(process.env.TOKEN);

  console.log('\n📤 Fazendo upload dos emojis para o Discord...\n');

  const guildData = {};
  for (const guildId of EMOJI_GUILDS) {
    try {
      const existing = await rest.get(Routes.guildEmojis(guildId));
      guildData[guildId] = { existing, slots: EMOJI_LIMIT - existing.length };
      console.log(`  📋 Servidor ${guildId}: ${existing.length}/${EMOJI_LIMIT} emojis (${EMOJI_LIMIT - existing.length} livres)`);
    } catch (e) {
      console.error(`  ❌ Erro ao buscar emojis do servidor ${guildId}:`, e.message);
      guildData[guildId] = { existing: [], slots: 0 };
    }
  }

  const uploaded = {};

  for (const badge of badges) {
    const emojiName = badge.id.replace(/-/g, '_');

    let targetGuild = null;
    let existingEmoji = null;
    for (const guildId of EMOJI_GUILDS) {
      const found = guildData[guildId].existing.find(e => e.name === emojiName);
      if (found) { targetGuild = guildId; existingEmoji = found; break; }
    }
    if (!targetGuild) targetGuild = EMOJI_GUILDS.find(g => guildData[g].slots > 0);
    if (!targetGuild) { console.error(`  ❌ ${emojiName}: todos os servidores estão cheios!`); continue; }

    if (existingEmoji) {
      try {
        await rest.delete(Routes.guildEmoji(targetGuild, existingEmoji.id));
        guildData[targetGuild].slots++;
        console.log(`  🗑️  Removido emoji antigo: ${emojiName}`);
      } catch (e) { console.log(`  ⚠️  Não removeu ${emojiName}: ${e.message}`); }
      await new Promise(r => setTimeout(r, 500));
    }

    try {
      const b64 = `data:image/png;base64,${badge.buffer.toString('base64')}`;
      const result = await rest.post(Routes.guildEmojis(targetGuild), {
        body: { name: emojiName, image: b64 }
      });
      uploaded[badge.id] = { id: result.id, name: result.name, guildId: targetGuild };
      guildData[targetGuild].slots--;
      const serverLabel = targetGuild === EMOJI_GUILDS[0] ? 'servidor 1' : 'servidor 2';
      console.log(`  ✅ <:${result.name}:${result.id}> — ${badge.name} [${serverLabel}]`);
      await new Promise(r => setTimeout(r, 600));
    } catch (e) {
      console.error(`  ❌ Erro ao fazer upload de ${emojiName}:`, e.message);
    }
  }

  const mapPath = path.join(__dirname, '../assets/badge_emoji_ids.json');
  fs.writeFileSync(mapPath, JSON.stringify(uploaded, null, 2));
  console.log(`\n💾 IDs salvos em assets/badge_emoji_ids.json`);
  console.log(`✅ Upload concluído! ${Object.keys(uploaded).length}/${badges.length} emojis enviados.`);
}

main().catch(console.error);
