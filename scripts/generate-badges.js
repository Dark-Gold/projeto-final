const { createCanvas, loadImage } = require('canvas');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const BADGES_DIR = path.join(__dirname, '../assets/badges');

const BADGES = {
  badge_verificado: {
    name: 'Verificado',
    color: '#3B82F6',
    glow: 'rgba(59,130,246,0.7)',
    draw: (ctx, cx, cy, s) => {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = s * 0.15;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.38, cy);
      ctx.lineTo(cx - s * 0.08, cy + s * 0.35);
      ctx.lineTo(cx + s * 0.42, cy - s * 0.35);
      ctx.stroke();
    }
  },
  badge_vip: {
    name: 'VIP',
    color: '#FFD700',
    glow: 'rgba(255,215,0,0.7)',
    draw: (ctx, cx, cy, s) => {
      ctx.fillStyle = '#fff';
      // Crown base
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.42, cy + s * 0.25);
      ctx.lineTo(cx - s * 0.42, cy - s * 0.1);
      ctx.lineTo(cx - s * 0.2, cy - s * 0.38);
      ctx.lineTo(cx, cy - s * 0.1);
      ctx.lineTo(cx + s * 0.2, cy - s * 0.38);
      ctx.lineTo(cx + s * 0.42, cy - s * 0.1);
      ctx.lineTo(cx + s * 0.42, cy + s * 0.25);
      ctx.closePath();
      ctx.fill();
      // Crown gems
      ctx.fillStyle = '#FFD700';
      ctx.beginPath(); ctx.arc(cx - s * 0.22, cy - s * 0.03, s * 0.07, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy - s * 0.03, s * 0.07, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + s * 0.22, cy - s * 0.03, s * 0.07, 0, Math.PI * 2); ctx.fill();
    }
  },
  badge_premium: {
    name: 'Premium',
    color: '#A855F7',
    glow: 'rgba(168,85,247,0.7)',
    draw: (ctx, cx, cy, s) => {
      ctx.fillStyle = '#fff';
      // Diamond shape
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.45);
      ctx.lineTo(cx - s * 0.3, cy - s * 0.05);
      ctx.lineTo(cx, cy + s * 0.45);
      ctx.lineTo(cx + s * 0.3, cy - s * 0.05);
      ctx.closePath();
      ctx.fill();
      // Inner shine
      ctx.fillStyle = 'rgba(168,85,247,0.4)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.45);
      ctx.lineTo(cx - s * 0.3, cy - s * 0.05);
      ctx.lineTo(cx, cy - s * 0.05);
      ctx.closePath();
      ctx.fill();
    }
  },
  badge_legend: {
    name: 'Lendário',
    color: '#FF6B6B',
    glow: 'rgba(255,107,107,0.7)',
    draw: (ctx, cx, cy, s) => {
      ctx.fillStyle = '#fff';
      drawStar(ctx, cx, cy, 5, s * 0.47, s * 0.2);
      ctx.fill();
    }
  },
  badge_og: {
    name: 'OG',
    color: '#22C55E',
    glow: 'rgba(34,197,94,0.7)',
    draw: (ctx, cx, cy, s) => {
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.round(s * 0.55)}px Arial`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('OG', cx, cy + s * 0.03);
    }
  },
  badge_gamer: {
    name: 'Gamer',
    color: '#EC4899',
    glow: 'rgba(236,72,153,0.7)',
    draw: (ctx, cx, cy, s) => {
      ctx.fillStyle = '#fff';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = s * 0.1;
      ctx.lineCap = 'round';
      // Gamepad body
      ctx.beginPath();
      ctx.roundRect(cx - s * 0.42, cy - s * 0.22, s * 0.84, s * 0.44, s * 0.12);
      ctx.stroke();
      // D-pad cross
      ctx.lineWidth = s * 0.1;
      ctx.beginPath(); ctx.moveTo(cx - s * 0.25, cy - s * 0.08); ctx.lineTo(cx - s * 0.25, cy + s * 0.08); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - s * 0.33, cy); ctx.lineTo(cx - s * 0.17, cy); ctx.stroke();
      // Buttons
      ctx.fillStyle = '#EC4899';
      ctx.beginPath(); ctx.arc(cx + s * 0.2, cy - s * 0.06, s * 0.06, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(cx + s * 0.2, cy - s * 0.06, s * 0.04, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#EC4899';
      ctx.beginPath(); ctx.arc(cx + s * 0.32, cy + s * 0.04, s * 0.06, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(cx + s * 0.32, cy + s * 0.04, s * 0.04, 0, Math.PI * 2); ctx.fill();
    }
  },
  badge_music: {
    name: 'Músico',
    color: '#F97316',
    glow: 'rgba(249,115,22,0.7)',
    draw: (ctx, cx, cy, s) => {
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.round(s * 0.7)}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('♫', cx, cy + s * 0.05);
    }
  },
  badge_artist: {
    name: 'Artista',
    color: '#F472B6',
    glow: 'rgba(244,114,182,0.7)',
    draw: (ctx, cx, cy, s) => {
      ctx.fillStyle = '#fff';
      // Palette shape (circle with thumb)
      ctx.beginPath(); ctx.arc(cx, cy + s * 0.05, s * 0.38, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F472B6';
      ctx.beginPath(); ctx.arc(cx - s * 0.13, cy - s * 0.06, s * 0.1, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + s * 0.18, cy - s * 0.08, s * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + s * 0.26, cy + s * 0.14, s * 0.09, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(cx - s * 0.22, cy + s * 0.18, s * 0.09, 0, Math.PI * 2); ctx.fill();
      // Thumb hole
      ctx.fillStyle = '#F472B6';
      ctx.beginPath(); ctx.arc(cx + s * 0.12, cy + s * 0.3, s * 0.12, 0, Math.PI * 2); ctx.fill();
    }
  },
  badge_coder: {
    name: 'Dev',
    color: '#06B6D4',
    glow: 'rgba(6,182,212,0.7)',
    draw: (ctx, cx, cy, s) => {
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.round(s * 0.42)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('</>', cx, cy + s * 0.03);
    }
  },
  badge_star: {
    name: 'Estrela',
    color: '#FBBF24',
    glow: 'rgba(251,191,36,0.7)',
    draw: (ctx, cx, cy, s) => {
      ctx.fillStyle = '#fff';
      drawStar(ctx, cx, cy, 6, s * 0.47, s * 0.22);
      ctx.fill();
    }
  },
  badge_fire: {
    name: 'Fogo',
    color: '#FF4500',
    glow: 'rgba(255,69,0,0.7)',
    draw: (ctx, cx, cy, s) => {
      ctx.fillStyle = '#fff';
      ctx.font = `${Math.round(s * 0.75)}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🔥', cx, cy + s * 0.05);
    }
  },
  badge_heart: {
    name: 'Coração',
    color: '#EF4444',
    glow: 'rgba(239,68,68,0.7)',
    draw: (ctx, cx, cy, s) => {
      ctx.fillStyle = '#fff';
      drawHeart(ctx, cx, cy + s * 0.05, s * 0.85);
      ctx.fill();
    }
  },
  badge_diamond: {
    name: 'Diamante',
    color: '#00BFFF',
    glow: 'rgba(0,191,255,0.7)',
    draw: (ctx, cx, cy, s) => {
      ctx.fillStyle = '#fff';
      // Top facet row
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.45);
      ctx.lineTo(cx - s * 0.28, cy - s * 0.1);
      ctx.lineTo(cx, cy - s * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.45);
      ctx.lineTo(cx, cy - s * 0.1);
      ctx.lineTo(cx + s * 0.28, cy - s * 0.1);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.fill();
      // Bottom
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.28, cy - s * 0.1);
      ctx.lineTo(cx - s * 0.18, cy + s * 0.45);
      ctx.lineTo(cx, cy + s * 0.45);
      ctx.lineTo(cx + s * 0.28, cy - s * 0.1);
      ctx.lineTo(cx, cy - s * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(0,191,255,0.3)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - s * 0.1);
      ctx.lineTo(cx + s * 0.28, cy - s * 0.1);
      ctx.lineTo(cx, cy + s * 0.45);
      ctx.closePath();
      ctx.fill();
    }
  },
  badge_subscriber: {
    name: 'Assinante',
    color: '#F59E0B',
    glow: 'rgba(245,158,11,0.7)',
    draw: (ctx, cx, cy, s) => {
      ctx.fillStyle = '#fff';
      drawStar(ctx, cx, cy - s * 0.04, 5, s * 0.4, s * 0.17);
      ctx.fill();
      ctx.fillStyle = '#F59E0B';
      ctx.font = `bold ${Math.round(s * 0.22)}px Arial`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SUB', cx, cy + s * 0.35);
    }
  },
  badge_luck: {
    name: 'Sorte',
    color: '#4ADE80',
    glow: 'rgba(74,222,128,0.7)',
    draw: (ctx, cx, cy, s) => {
      ctx.fillStyle = '#fff';
      ctx.font = `${Math.round(s * 0.75)}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🍀', cx, cy + s * 0.05);
    }
  }
};

function drawStar(ctx, cx, cy, spikes, outerR, innerR) {
  let rot = -Math.PI / 2;
  const step = Math.PI / spikes;
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    ctx.lineTo(cx + Math.cos(rot) * r, cy + Math.sin(rot) * r);
    rot += step;
  }
  ctx.closePath();
}

function drawHeart(ctx, cx, cy, size) {
  const s = size / 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.7);
  ctx.bezierCurveTo(cx - s, cy, cx - s, cy - s * 0.7, cx, cy - s * 0.3);
  ctx.bezierCurveTo(cx + s, cy - s * 0.7, cx + s, cy, cx, cy + s * 0.7);
  ctx.closePath();
}

async function generateBadge(id, config) {
  const SIZE = 64;
  const canvas = createCanvas(SIZE, SIZE);
  const ctx = canvas.getContext('2d');

  const cx = SIZE / 2;
  const cy = SIZE / 2;
  const r = SIZE / 2 - 2;

  // Outer glow
  const glowGrad = ctx.createRadialGradient(cx, cy, r * 0.5, cx, cy, r);
  glowGrad.addColorStop(0, 'rgba(0,0,0,0)');
  glowGrad.addColorStop(1, config.glow.replace('0.7', '0.4'));
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = glowGrad; ctx.fill();

  // Dark background circle
  const bgGrad = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.1, cx, cy, r * 0.9);
  bgGrad.addColorStop(0, '#1a1a3e');
  bgGrad.addColorStop(1, '#06061a');
  ctx.beginPath(); ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
  ctx.fillStyle = bgGrad; ctx.fill();

  // Colored border ring
  const ringGrad = ctx.createLinearGradient(0, 0, SIZE, SIZE);
  ringGrad.addColorStop(0, config.color);
  ringGrad.addColorStop(0.5, config.color + 'aa');
  ringGrad.addColorStop(1, config.color);
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
  ctx.stroke();

  // Inner subtle color gradient (ambient light from the color)
  const innerGrad = ctx.createRadialGradient(cx, cy - r * 0.3, 0, cx, cy, r * 0.85);
  innerGrad.addColorStop(0, config.color + '22');
  innerGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.beginPath(); ctx.arc(cx, cy, r - 3, 0, Math.PI * 2);
  ctx.fillStyle = innerGrad; ctx.fill();

  // Shadow for icon
  ctx.shadowColor = config.color;
  ctx.shadowBlur = 8;

  // Draw icon
  config.draw(ctx, cx, cy, SIZE * 0.45);

  ctx.shadowBlur = 0;

  // Small "D" Denoxis watermark top-right
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = config.color;
  ctx.font = `bold 9px Arial`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  ctx.fillText('D', SIZE - 5, 4);
  ctx.globalAlpha = 1;

  return canvas.toBuffer('image/png');
}

async function main() {
  if (!fs.existsSync(BADGES_DIR)) fs.mkdirSync(BADGES_DIR, { recursive: true });

  console.log('🎨 Gerando badges Denoxis...\n');
  const generated = [];

  for (const [id, config] of Object.entries(BADGES)) {
    try {
      const buffer = await generateBadge(id, config);
      const outPath = path.join(BADGES_DIR, `${id}.png`);
      fs.writeFileSync(outPath, buffer);
      console.log(`  ✅ ${id}.png — ${config.name}`);
      generated.push({ id, name: config.name, path: outPath, buffer });
    } catch (e) {
      console.error(`  ❌ Erro em ${id}:`, e.message);
    }
  }

  console.log(`\n✨ ${generated.length}/${Object.keys(BADGES).length} badges geradas em ./assets/badges/`);

  // Upload to Discord if TOKEN is set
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

  // Fetch existing emojis and slot counts from all servers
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

    // Find which guild already has this emoji (to update it)
    let targetGuild = null;
    let existingEmoji = null;
    for (const guildId of EMOJI_GUILDS) {
      const found = guildData[guildId].existing.find(e => e.name === emojiName);
      if (found) {
        targetGuild = guildId;
        existingEmoji = found;
        break;
      }
    }

    // If not found anywhere, pick the guild with free slots
    if (!targetGuild) {
      targetGuild = EMOJI_GUILDS.find(g => guildData[g].slots > 0);
    }

    if (!targetGuild) {
      console.error(`  ❌ ${emojiName}: todos os servidores estão cheios!`);
      continue;
    }

    // Delete old version if updating
    if (existingEmoji) {
      try {
        await rest.delete(Routes.guildEmoji(targetGuild, existingEmoji.id));
        console.log(`  🗑️  Removido emoji antigo: ${emojiName} (servidor ${targetGuild})`);
        guildData[targetGuild].slots++;
      } catch (e) {
        console.log(`  ⚠️  Não foi possível remover ${emojiName}: ${e.message}`);
      }
      await new Promise(r => setTimeout(r, 500));
    }

    // Upload
    try {
      const b64 = `data:image/png;base64,${badge.buffer.toString('base64')}`;
      const result = await rest.post(Routes.guildEmojis(targetGuild), {
        body: { name: emojiName, image: b64 }
      });
      uploaded[badge.id] = { id: result.id, name: result.name, guildId: targetGuild };
      guildData[targetGuild].slots--;
      const serverLabel = targetGuild === EMOJI_GUILDS[0] ? 'servidor 1' : 'servidor 2 (overflow)';
      console.log(`  ✅ <:${result.name}:${result.id}> — ${badge.name} [${serverLabel}]`);
      await new Promise(r => setTimeout(r, 600));
    } catch (e) {
      console.error(`  ❌ Erro ao fazer upload de ${emojiName}:`, e.message);
    }
  }

  // Save emoji ID map
  const mapPath = path.join(__dirname, '../assets/badge_emoji_ids.json');
  fs.writeFileSync(mapPath, JSON.stringify(uploaded, null, 2));
  console.log(`\n💾 IDs dos emojis salvos em assets/badge_emoji_ids.json`);
  console.log(`✅ Upload concluído! ${Object.keys(uploaded).length}/${badges.length} emojis enviados.`);
}

main().catch(console.error);
