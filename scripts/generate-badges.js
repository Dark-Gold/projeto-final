const { createCanvas } = require('canvas');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const BADGES_DIR = path.join(__dirname, '../assets/badges');

const RENDER_SIZE = 128;
const OUTPUT_SIZE = 64;

// Each badge: bg gradient (light → saturated → dark), icon drawn in WHITE
const BADGES = {
  badge_verificado: {
    name: 'Verificado',
    bg: ['#60A5FA', '#2563EB', '#1E3A8A'],
    glow: '#3B82F6',
    draw: (ctx, cx, cy, s) => {
      // Shield
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.54);
      ctx.bezierCurveTo(cx - s * 0.44, cy - s * 0.44, cx - s * 0.44, cy - s * 0.06, cx - s * 0.44, cy + s * 0.08);
      ctx.bezierCurveTo(cx - s * 0.44, cy + s * 0.36, cx, cy + s * 0.56, cx, cy + s * 0.56);
      ctx.bezierCurveTo(cx + s * 0.44, cy + s * 0.36, cx + s * 0.44, cy + s * 0.08, cx + s * 0.44, cy + s * 0.08);
      ctx.bezierCurveTo(cx + s * 0.44, cy - s * 0.06, cx + s * 0.44, cy - s * 0.44, cx, cy - s * 0.54);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = s * 0.055;
      ctx.stroke();
      // Checkmark
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = s * 0.13;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.22, cy + s * 0.05);
      ctx.lineTo(cx - s * 0.03, cy + s * 0.26);
      ctx.lineTo(cx + s * 0.28, cy - s * 0.22);
      ctx.stroke();
    }
  },
  badge_vip: {
    name: 'VIP',
    bg: ['#FDE68A', '#F59E0B', '#92400E'],
    glow: '#F59E0B',
    draw: (ctx, cx, cy, s) => {
      // Crown
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.46, cy + s * 0.28);
      ctx.lineTo(cx - s * 0.46, cy - s * 0.06);
      ctx.lineTo(cx - s * 0.2, cy - s * 0.44);
      ctx.lineTo(cx, cy - s * 0.12);
      ctx.lineTo(cx + s * 0.2, cy - s * 0.44);
      ctx.lineTo(cx + s * 0.46, cy - s * 0.06);
      ctx.lineTo(cx + s * 0.46, cy + s * 0.28);
      ctx.closePath();
      ctx.fill();
      // Crown base band
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(cx - s * 0.46, cy + s * 0.16, s * 0.92, s * 0.14);
      // Gems
      const gems = [[cx - s * 0.2, cy - s * 0.44], [cx, cy - s * 0.12], [cx + s * 0.2, cy - s * 0.44]];
      const gemCols = ['#EF4444', '#fff', '#EF4444'];
      gems.forEach(([gx, gy], i) => {
        ctx.beginPath(); ctx.arc(gx, gy, s * 0.08, 0, Math.PI * 2);
        ctx.fillStyle = gemCols[i]; ctx.fill();
      });
      // VIP text
      ctx.fillStyle = '#92400E';
      ctx.font = `900 ${Math.round(s * 0.26)}px Arial`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('VIP', cx, cy + s * 0.24);
    }
  },
  badge_premium: {
    name: 'Premium',
    bg: ['#E9D5FF', '#9333EA', '#581C87'],
    glow: '#A855F7',
    draw: (ctx, cx, cy, s) => {
      const facets = [
        { pts: [[cx, cy - s * 0.54], [cx - s * 0.19, cy - s * 0.14], [cx, cy - s * 0.14]], col: 'rgba(255,255,255,0.95)' },
        { pts: [[cx, cy - s * 0.54], [cx, cy - s * 0.14], [cx + s * 0.19, cy - s * 0.14]], col: 'rgba(255,255,255,0.7)' },
        { pts: [[cx, cy - s * 0.54], [cx - s * 0.4, cy - s * 0.04], [cx - s * 0.19, cy - s * 0.14]], col: 'rgba(255,255,255,0.8)' },
        { pts: [[cx, cy - s * 0.54], [cx + s * 0.19, cy - s * 0.14], [cx + s * 0.4, cy - s * 0.04]], col: 'rgba(255,255,255,0.55)' },
        { pts: [[cx - s * 0.4, cy - s * 0.04], [cx - s * 0.19, cy - s * 0.14], [cx + s * 0.19, cy - s * 0.14], [cx + s * 0.4, cy - s * 0.04]], col: 'rgba(255,255,255,0.65)' },
        { pts: [[cx - s * 0.4, cy - s * 0.04], [cx, cy + s * 0.54], [cx, cy + s * 0.12]], col: 'rgba(255,255,255,0.85)' },
        { pts: [[cx, cy + s * 0.12], [cx, cy + s * 0.54], [cx + s * 0.4, cy - s * 0.04]], col: 'rgba(255,255,255,0.5)' },
        { pts: [[cx - s * 0.4, cy - s * 0.04], [cx, cy + s * 0.12], [cx + s * 0.4, cy - s * 0.04]], col: 'rgba(255,255,255,0.4)' }
      ];
      facets.forEach(f => {
        ctx.beginPath(); ctx.moveTo(f.pts[0][0], f.pts[0][1]);
        f.pts.slice(1).forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath();
        ctx.fillStyle = f.col; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1; ctx.stroke();
      });
      ctx.beginPath(); ctx.arc(cx - s * 0.04, cy - s * 0.5, s * 0.05, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.fill();
    }
  },
  badge_legend: {
    name: 'Lendário',
    bg: ['#FCA5A5', '#DC2626', '#7F1D1D'],
    glow: '#EF4444',
    draw: (ctx, cx, cy, s) => {
      star(ctx, cx, cy, 8, s * 0.52, s * 0.26);
      ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = s * 0.03; ctx.stroke();
      star(ctx, cx, cy, 5, s * 0.28, s * 0.12);
      ctx.fillStyle = '#DC2626'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, s * 0.07, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.fill();
    }
  },
  badge_og: {
    name: 'OG',
    bg: ['#86EFAC', '#16A34A', '#14532D'],
    glow: '#22C55E',
    draw: (ctx, cx, cy, s) => {
      hex(ctx, cx, cy, s * 0.52);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = s * 0.055; ctx.stroke();
      hex(ctx, cx, cy, s * 0.36);
      ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = s * 0.025; ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = `900 ${Math.round(s * 0.42)}px Arial`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 6;
      ctx.fillText('OG', cx, cy + s * 0.03);
      ctx.shadowBlur = 0;
    }
  },
  badge_gamer: {
    name: 'Gamer',
    bg: ['#F9A8D4', '#DB2777', '#831843'],
    glow: '#EC4899',
    draw: (ctx, cx, cy, s) => {
      roundRect(ctx, cx - s * 0.48, cy - s * 0.26, s * 0.96, s * 0.52, s * 0.16);
      ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = s * 0.055; ctx.stroke();
      // Grips
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath(); ctx.ellipse(cx - s * 0.32, cy + s * 0.38, s * 0.2, s * 0.15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + s * 0.32, cy + s * 0.38, s * 0.2, s * 0.15, 0, 0, Math.PI * 2); ctx.fill();
      // D-pad
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fillRect(cx - s * 0.38, cy - s * 0.1, s * 0.1, s * 0.26);
      ctx.fillRect(cx - s * 0.43, cy - s * 0.02, s * 0.2, s * 0.1);
      // Buttons
      const btns = [[cx + s * 0.22, cy - s * 0.09, '#FFF'], [cx + s * 0.33, cy + s * 0.01, '#FFF'], [cx + s * 0.22, cy + s * 0.11, '#FFF'], [cx + s * 0.11, cy + s * 0.01, '#FFF']];
      btns.forEach(([bx, by, col]) => {
        ctx.beginPath(); ctx.arc(bx, by, s * 0.065, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill();
        ctx.beginPath(); ctx.arc(bx, by, s * 0.038, 0, Math.PI * 2);
        ctx.fillStyle = '#DB2777'; ctx.fill();
      });
    }
  },
  badge_music: {
    name: 'Músico',
    bg: ['#FED7AA', '#EA580C', '#7C2D12'],
    glow: '#F97316',
    draw: (ctx, cx, cy, s) => {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = s * 0.1; ctx.lineCap = 'round';
      // Stems
      [[cx + s * 0.1, cy - s * 0.46, cx + s * 0.1, cy + s * 0.14],
       [cx + s * 0.36, cy - s * 0.34, cx + s * 0.36, cy + s * 0.26]].forEach(([x1,y1,x2,y2]) => {
        ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
      });
      // Beam
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(cx + s * 0.05, cy - s * 0.46); ctx.lineTo(cx + s * 0.41, cy - s * 0.34);
      ctx.lineTo(cx + s * 0.41, cy - s * 0.24); ctx.lineTo(cx + s * 0.05, cy - s * 0.36);
      ctx.closePath(); ctx.fill();
      // Note heads
      [[cx + s * 0.1, cy + s * 0.19], [cx + s * 0.36, cy + s * 0.31], [cx - s * 0.24, cy + s * 0.12]].forEach(([nx, ny]) => {
        ctx.save(); ctx.translate(nx, ny); ctx.rotate(-0.3);
        ctx.beginPath(); ctx.ellipse(0, 0, s * 0.13, s * 0.09, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
      });
      // Left stem
      ctx.strokeStyle = '#fff'; ctx.lineWidth = s * 0.1;
      ctx.beginPath(); ctx.moveTo(cx - s * 0.24, cy - s * 0.42); ctx.lineTo(cx - s * 0.24, cy + s * 0.07); ctx.stroke();
    }
  },
  badge_artist: {
    name: 'Artista',
    bg: ['#FBCFE8', '#BE185D', '#831843'],
    glow: '#EC4899',
    draw: (ctx, cx, cy, s) => {
      ctx.beginPath(); ctx.arc(cx, cy + s * 0.05, s * 0.46, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = s * 0.055; ctx.stroke();
      // Thumb hole
      ctx.beginPath(); ctx.arc(cx + s * 0.24, cy + s * 0.36, s * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = '#BE185D'; ctx.fill();
      // Paint dots
      const dots = [[cx - s * 0.26, cy - s * 0.13, '#FBBF24'], [cx + s * 0.02, cy - s * 0.27, '#60A5FA'], [cx + s * 0.27, cy - s * 0.08, '#4ADE80'], [cx + s * 0.28, cy + s * 0.14, '#F87171'], [cx - s * 0.13, cy + s * 0.26, '#C084FC']];
      dots.forEach(([dx, dy, col]) => {
        ctx.beginPath(); ctx.arc(dx, dy, s * 0.095, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
        ctx.beginPath(); ctx.arc(dx - s * 0.03, dy - s * 0.03, s * 0.04, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill();
      });
      // Brush
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = s * 0.07; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - s * 0.4, cy - s * 0.42); ctx.bezierCurveTo(cx - s * 0.08, cy - s * 0.36, cx + s * 0.08, cy - s * 0.28, cx + s * 0.02, cy - s * 0.47); ctx.stroke();
    }
  },
  badge_coder: {
    name: 'Dev',
    bg: ['#A5F3FC', '#0891B2', '#164E63'],
    glow: '#06B6D4',
    draw: (ctx, cx, cy, s) => {
      roundRect(ctx, cx - s * 0.5, cy - s * 0.42, s, s * 0.88, s * 0.08);
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = s * 0.055; ctx.stroke();
      // Title bar
      roundRect(ctx, cx - s * 0.5, cy - s * 0.42, s, s * 0.19, s * 0.08);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
      [[cx - s * 0.36, cy - s * 0.34], [cx - s * 0.24, cy - s * 0.34], [cx - s * 0.12, cy - s * 0.34]].forEach(([dx, dy], i) => {
        ctx.beginPath(); ctx.arc(dx, dy, s * 0.05, 0, Math.PI * 2);
        ctx.fillStyle = ['#EF4444', '#FBBF24', '#22C55E'][i]; ctx.fill();
      });
      // Code lines
      const lines = [
        [cx - s * 0.38, cy - s * 0.09, s * 0.16, '#60A5FA'],
        [cx - s * 0.18, cy - s * 0.09, s * 0.3, '#fff'],
        [cx - s * 0.38, cy + s * 0.07, s * 0.12, '#FB923C'],
        [cx - s * 0.22, cy + s * 0.07, s * 0.22, '#fff'],
        [cx + s * 0.04, cy + s * 0.07, s * 0.12, '#C084FC'],
        [cx - s * 0.3, cy + s * 0.23, s * 0.46, '#A5F3FC']
      ];
      lines.forEach(([x, y, w, col]) => {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(x, y, s * 0.038, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(x + s * 0.05, y - s * 0.032, w, s * 0.064);
        ctx.beginPath(); ctx.arc(x + s * 0.05 + w, y, s * 0.038, 0, Math.PI * 2); ctx.fill();
      });
      ctx.fillStyle = '#A5F3FC';
      ctx.fillRect(cx + s * 0.22, cy + s * 0.21, s * 0.065, s * 0.13);
    }
  },
  badge_star: {
    name: 'Estrela',
    bg: ['#FEF08A', '#CA8A04', '#713F12'],
    glow: '#EAB308',
    draw: (ctx, cx, cy, s) => {
      star(ctx, cx, cy, 6, s * 0.53, s * 0.24);
      ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = s * 0.03; ctx.stroke();
      star(ctx, cx, cy, 6, s * 0.25, s * 0.11);
      ctx.fillStyle = '#CA8A04'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, s * 0.08, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.fill();
      // Rays
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI / 6) * i;
        ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = s * 0.02;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * s * 0.56, cy + Math.sin(a) * s * 0.56);
        ctx.lineTo(cx + Math.cos(a) * s * 0.68, cy + Math.sin(a) * s * 0.68);
        ctx.stroke();
      }
    }
  },
  badge_fire: {
    name: 'Fogo',
    bg: ['#FCA5A5', '#DC2626', '#7F1D1D'],
    glow: '#EF4444',
    draw: (ctx, cx, cy, s) => {
      // Outer flame
      ctx.beginPath();
      ctx.moveTo(cx, cy + s * 0.54);
      ctx.bezierCurveTo(cx - s * 0.44, cy + s * 0.28, cx - s * 0.48, cy - s * 0.1, cx - s * 0.18, cy - s * 0.36);
      ctx.bezierCurveTo(cx - s * 0.16, cy - s * 0.04, cx - s * 0.04, cy + s * 0.06, cx, cy - s * 0.04);
      ctx.bezierCurveTo(cx + s * 0.04, cy + s * 0.06, cx + s * 0.16, cy - s * 0.04, cx + s * 0.18, cy - s * 0.36);
      ctx.bezierCurveTo(cx + s * 0.48, cy - s * 0.1, cx + s * 0.44, cy + s * 0.28, cx, cy + s * 0.54);
      const fg = ctx.createLinearGradient(cx, cy + s * 0.54, cx, cy - s * 0.54);
      fg.addColorStop(0, 'rgba(255,255,255,0.7)');
      fg.addColorStop(0.4, 'rgba(255,220,100,0.9)');
      fg.addColorStop(0.75, 'rgba(255,140,0,0.8)');
      fg.addColorStop(1, 'rgba(255,80,0,0.6)');
      ctx.fillStyle = fg; ctx.fill();
      // Inner
      ctx.beginPath();
      ctx.moveTo(cx, cy + s * 0.46);
      ctx.bezierCurveTo(cx - s * 0.26, cy + s * 0.22, cx - s * 0.28, cy + s * 0.0, cx - s * 0.06, cy - s * 0.28);
      ctx.bezierCurveTo(cx - s * 0.04, cy + s * 0.02, cx, cy + s * 0.08, cx, cy + s * 0.0);
      ctx.bezierCurveTo(cx, cy + s * 0.08, cx + s * 0.04, cy + s * 0.02, cx + s * 0.06, cy - s * 0.28);
      ctx.bezierCurveTo(cx + s * 0.28, cy + s * 0.0, cx + s * 0.26, cy + s * 0.22, cx, cy + s * 0.46);
      const ig = ctx.createLinearGradient(cx, cy + s * 0.46, cx, cy - s * 0.3);
      ig.addColorStop(0, 'rgba(255,255,255,0.95)');
      ig.addColorStop(0.6, 'rgba(255,230,100,0.9)');
      ig.addColorStop(1, 'rgba(255,180,0,0.7)');
      ctx.fillStyle = ig; ctx.fill();
      // Embers
      [[cx - s * 0.3, cy - s * 0.28], [cx + s * 0.28, cy - s * 0.2], [cx - s * 0.08, cy - s * 0.5]].forEach(([x,y]) => {
        ctx.beginPath(); ctx.arc(x, y, s * 0.04, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,240,100,0.9)'; ctx.fill();
      });
    }
  },
  badge_heart: {
    name: 'Coração',
    bg: ['#FCA5A5', '#DC2626', '#7F1D1D'],
    glow: '#EF4444',
    draw: (ctx, cx, cy, s) => {
      heart(ctx, cx, cy - s * 0.02, s * 1.08);
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
      // Shine left
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.32, cy - s * 0.3);
      ctx.bezierCurveTo(cx - s * 0.52, cy - s * 0.06, cx - s * 0.48, cy + s * 0.18, cx - s * 0.08, cy + s * 0.38);
      ctx.bezierCurveTo(cx - s * 0.14, cy + s * 0.16, ctx - s * 0.18, cy - s * 0.12, cx - s * 0.26, cy - s * 0.34);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill();
      // Top-left highlight
      ctx.beginPath(); ctx.arc(cx - s * 0.2, cy - s * 0.3, s * 0.1, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fill();
      // Small inner heart
      heart(ctx, cx + s * 0.15, cy - s * 0.08, s * 0.28);
      ctx.fillStyle = 'rgba(220,38,38,0.35)'; ctx.fill();
    }
  },
  badge_diamond: {
    name: 'Diamante',
    bg: ['#BAE6FD', '#0284C7', '#0C4A6E'],
    glow: '#38BDF8',
    draw: (ctx, cx, cy, s) => {
      const facets = [
        { pts: [[cx, cy-s*0.54], [cx-s*0.18, cy-s*0.13], [cx, cy-s*0.13]], col: 'rgba(255,255,255,0.95)' },
        { pts: [[cx, cy-s*0.54], [cx, cy-s*0.13], [cx+s*0.18, cy-s*0.13]], col: 'rgba(255,255,255,0.7)' },
        { pts: [[cx, cy-s*0.54], [cx-s*0.4, cy-s*0.03], [cx-s*0.18, cy-s*0.13]], col: 'rgba(255,255,255,0.8)' },
        { pts: [[cx, cy-s*0.54], [cx+s*0.18, cy-s*0.13], [cx+s*0.4, cy-s*0.03]], col: 'rgba(255,255,255,0.55)' },
        { pts: [[cx-s*0.4, cy-s*0.03], [cx-s*0.18, cy-s*0.13], [cx+s*0.18, cy-s*0.13], [cx+s*0.4, cy-s*0.03]], col: 'rgba(255,255,255,0.65)' },
        { pts: [[cx-s*0.4, cy-s*0.03], [cx, cy+s*0.54], [cx, cy+s*0.12]], col: 'rgba(255,255,255,0.85)' },
        { pts: [[cx, cy+s*0.12], [cx, cy+s*0.54], [cx+s*0.4, cy-s*0.03]], col: 'rgba(255,255,255,0.5)' },
        { pts: [[cx-s*0.4, cy-s*0.03], [cx, cy+s*0.12], [cx+s*0.4, cy-s*0.03]], col: 'rgba(255,255,255,0.35)' }
      ];
      facets.forEach(f => {
        ctx.beginPath(); ctx.moveTo(f.pts[0][0], f.pts[0][1]);
        f.pts.slice(1).forEach(([x,y]) => ctx.lineTo(x,y)); ctx.closePath();
        ctx.fillStyle = f.col; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1; ctx.stroke();
      });
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath(); ctx.moveTo(cx-s*0.04, cy-s*0.5); ctx.lineTo(cx-s*0.18, cy-s*0.27); ctx.lineTo(cx-s*0.04, cy-s*0.29); ctx.closePath(); ctx.fill();
    }
  },
  badge_subscriber: {
    name: 'Assinante',
    bg: ['#FDE68A', '#D97706', '#78350F'],
    glow: '#F59E0B',
    draw: (ctx, cx, cy, s) => {
      star(ctx, cx, cy - s * 0.07, 5, s * 0.46, s * 0.2);
      ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = s * 0.03; ctx.stroke();
      star(ctx, cx, cy - s * 0.07, 5, s * 0.24, s * 0.11);
      ctx.fillStyle = '#D97706'; ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy - s * 0.07, s * 0.07, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.fill();
      roundRect(ctx, cx - s * 0.28, cy + s * 0.3, s * 0.56, s * 0.22, s * 0.05);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = s * 0.04; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `900 ${Math.round(s * 0.2)}px Arial`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('SUB', cx, cy + s * 0.41);
    }
  },
  badge_luck: {
    name: 'Sorte',
    bg: ['#86EFAC', '#16A34A', '#14532D'],
    glow: '#22C55E',
    draw: (ctx, cx, cy, s) => {
      const leaves = [[cx, cy - s * 0.2], [cx + s * 0.2, cy], [cx, cy + s * 0.2], [cx - s * 0.2, cy]];
      leaves.forEach(([lx, ly]) => {
        ctx.beginPath(); ctx.arc(lx, ly, s * 0.27, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = s * 0.05; ctx.stroke();
      });
      // Veins
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = s * 0.02;
      leaves.forEach(([lx, ly]) => {
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(lx, ly); ctx.stroke();
        const a = Math.atan2(ly - cy, lx - cx) + Math.PI / 2;
        const mx = (lx + cx) / 2, my = (ly + cy) / 2;
        ctx.beginPath();
        ctx.moveTo(mx - Math.cos(a) * s * 0.13, my - Math.sin(a) * s * 0.13);
        ctx.lineTo(mx + Math.cos(a) * s * 0.13, my + Math.sin(a) * s * 0.13);
        ctx.stroke();
      });
      // Stem
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = s * 0.065; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx, cy + s * 0.04);
      ctx.bezierCurveTo(cx + s * 0.14, cy + s * 0.24, cx - s * 0.05, cy + s * 0.42, cx, cy + s * 0.54); ctx.stroke();
      // Center
      ctx.beginPath(); ctx.arc(cx, cy, s * 0.09, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
      // Sparkles
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      [[cx - s * 0.42, cy - s * 0.4, s * 0.04], [cx + s * 0.42, cy - s * 0.38, s * 0.032]].forEach(([x, y, r]) => {
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      });
    }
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

function hex(ctx, cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 6;
    i === 0 ? ctx.moveTo(cx + r * Math.cos(a), cy + r * Math.sin(a))
             : ctx.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
  }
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

// ─── Badge rendering ──────────────────────────────────────────────────────────

async function generateBadge(id, config) {
  const S = RENDER_SIZE;
  const canvas = createCanvas(S, S);
  const ctx = canvas.getContext('2d');
  const cx = S / 2, cy = S / 2;
  const r = S / 2 - 3;

  // Colorful gradient background (the key fix — not dark)
  const bgGrad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.35, r * 0.06, cx, cy, r * 0.95);
  bgGrad.addColorStop(0, config.bg[0]);   // light shade top-left
  bgGrad.addColorStop(0.55, config.bg[1]); // main saturated color
  bgGrad.addColorStop(1, config.bg[2]);    // dark shade at edges
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = bgGrad; ctx.fill();

  // Subtle noise texture overlay for depth
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let i = 0; i < 60; i++) {
    const px = Math.random() * S, py = Math.random() * S;
    ctx.beginPath(); ctx.arc(px, py, 0.8, 0, Math.PI * 2); ctx.fill();
  }

  // Inner vignette (edges slightly darker)
  const vignette = ctx.createRadialGradient(cx, cy, r * 0.45, cx, cy, r);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = vignette; ctx.fill();

  // Outer dark shadow ring
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, Math.PI * 2); ctx.stroke();

  // White metallic border ring
  const ringGrad = ctx.createLinearGradient(0, 0, S, S);
  ringGrad.addColorStop(0, 'rgba(255,255,255,0.9)');
  ringGrad.addColorStop(0.4, 'rgba(255,255,255,0.5)');
  ringGrad.addColorStop(0.7, 'rgba(255,255,255,0.7)');
  ringGrad.addColorStop(1, 'rgba(255,255,255,0.85)');
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, Math.PI * 2); ctx.stroke();

  // Inner thin bright ring
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(cx, cy, r - 7, 0, Math.PI * 2); ctx.stroke();

  // Draw icon with white glow
  ctx.save();
  ctx.shadowColor = 'rgba(255,255,255,0.6)';
  ctx.shadowBlur = 10;
  config.draw(ctx, cx, cy, S * 0.38);
  ctx.restore();

  // Glass gloss — top half bright sheen
  const gloss = ctx.createRadialGradient(cx, cy - r * 0.45, r * 0.05, cx, cy - r * 0.15, r * 0.7);
  gloss.addColorStop(0, 'rgba(255,255,255,0.25)');
  gloss.addColorStop(0.5, 'rgba(255,255,255,0.08)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.beginPath(); ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
  ctx.fillStyle = gloss; ctx.fill();

  // Clip to circle
  ctx.globalCompositeOperation = 'destination-in';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';

  // Downscale
  const outCanvas = createCanvas(OUTPUT_SIZE, OUTPUT_SIZE);
  const outCtx = outCanvas.getContext('2d');
  outCtx.drawImage(canvas, 0, 0, S, S, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
  return outCanvas.toBuffer('image/png');
}

async function main() {
  if (!fs.existsSync(BADGES_DIR)) fs.mkdirSync(BADGES_DIR, { recursive: true });
  console.log('🎨 Gerando badges Denoxis (fundos coloridos vibrantes)...\n');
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

  console.log(`\n✨ ${generated.length}/${Object.keys(BADGES).length} badges geradas`);

  if (process.env.TOKEN) {
    await uploadToDiscord(generated);
  } else {
    console.log('\n⚠️  TOKEN não encontrado, pulando upload.');
  }
}

async function uploadToDiscord(badges) {
  const { REST, Routes } = require('discord.js');
  const EMOJI_GUILDS = ['1023357445063581776', '722831862623633488'];
  const EMOJI_LIMIT = 50;
  const rest = new REST().setToken(process.env.TOKEN);

  console.log('\n📤 Fazendo upload para o Discord...\n');

  const guildData = {};
  for (const guildId of EMOJI_GUILDS) {
    try {
      const existing = await rest.get(Routes.guildEmojis(guildId));
      guildData[guildId] = { existing, slots: EMOJI_LIMIT - existing.length };
      console.log(`  📋 Servidor ${guildId}: ${existing.length}/${EMOJI_LIMIT} (${EMOJI_LIMIT - existing.length} livres)`);
    } catch (e) {
      guildData[guildId] = { existing: [], slots: 0 };
    }
  }

  const uploaded = {};
  for (const badge of badges) {
    const emojiName = badge.id.replace(/-/g, '_');
    let targetGuild = null, existingEmoji = null;
    for (const guildId of EMOJI_GUILDS) {
      const found = guildData[guildId].existing.find(e => e.name === emojiName);
      if (found) { targetGuild = guildId; existingEmoji = found; break; }
    }
    if (!targetGuild) targetGuild = EMOJI_GUILDS.find(g => guildData[g].slots > 0);
    if (!targetGuild) { console.error(`  ❌ ${emojiName}: servidores cheios!`); continue; }

    if (existingEmoji) {
      try { await rest.delete(Routes.guildEmoji(targetGuild, existingEmoji.id)); guildData[targetGuild].slots++; } catch {}
      await new Promise(r => setTimeout(r, 500));
    }

    try {
      const b64 = `data:image/png;base64,${badge.buffer.toString('base64')}`;
      const result = await rest.post(Routes.guildEmojis(targetGuild), { body: { name: emojiName, image: b64 } });
      uploaded[badge.id] = { id: result.id, name: result.name, guildId: targetGuild };
      guildData[targetGuild].slots--;
      console.log(`  ✅ <:${result.name}:${result.id}> — ${badge.name}`);
      await new Promise(r => setTimeout(r, 600));
    } catch (e) {
      console.error(`  ❌ ${emojiName}:`, e.message);
    }
  }

  fs.writeFileSync(path.join(__dirname, '../assets/badge_emoji_ids.json'), JSON.stringify(uploaded, null, 2));
  console.log(`\n✅ Upload concluído! ${Object.keys(uploaded).length}/${badges.length} emojis enviados.`);
}

main().catch(console.error);
