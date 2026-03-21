const { SlashCommandBuilder, AttachmentBuilder, UserFlags } = require("discord.js");
const { createCanvas, loadImage } = require("canvas");
const fs = require("fs");
const path = require("path");
const { Pool } = require("pg");
const { getEmoji } = require("../utils/emojis");
const { getTodayRotation, getActiveSubscription } = require("../subscriptionUtils");

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const BADGES_PATH = "./assets/badges";

async function getPremiumBadges(userId) {
  try {
    const [inventoryResult, subResult] = await Promise.all([
      pool.query(
        `SELECT product_id FROM premium_inventory WHERE user_id = $1 AND category IN ('badges', 'titles')`,
        [userId]
      ),
      pool.query(
        `SELECT 1 FROM premium_subscriptions WHERE user_id = $1 AND expires_at > NOW()`,
        [userId]
      )
    ]);
    const badges = inventoryResult.rows.map(r => r.product_id);
    const hasActiveSub = subResult.rows.length > 0;
    console.log(`[Profile] Badges do DB para ${userId}:`, badges, '| Assinante:', hasActiveSub);
    if (hasActiveSub) {
      if (!badges.includes('badge_subscriber')) badges.unshift('badge_subscriber');
      const today = getTodayRotation();
      if (today && !badges.includes(today.badge)) {
        badges.push(today.badge);
      }
    }
    console.log(`[Profile] Badges finais para ${userId}:`, badges);
    return badges;
  } catch (e) {
    console.error('[Profile] Erro ao buscar badges premium:', e);
    return [];
  }
}

const DISCORD_BADGES = {
  Staff: { file: 'discord_staff.png', name: 'Discord Staff' },
  Partner: { file: 'partner.png', name: 'Partner' },
  Hypesquad: { file: 'hypesquad_events.png', name: 'HypeSquad Events' },
  BugHunterLevel1: { file: 'bug_hunter.png', name: 'Bug Hunter' },
  BugHunterLevel2: { file: 'bug_hunter.png', name: 'Bug Hunter Gold' },
  HypeSquadOnlineHouse1: { file: 'hypesquad_bravery.png', name: 'Bravery' },
  HypeSquadOnlineHouse2: { file: 'hypesquad_brilliance.png', name: 'Brilliance' },
  HypeSquadOnlineHouse3: { file: 'hypesquad_balance.png', name: 'Balance' },
  PremiumEarlySupporter: { file: 'early_supporter.png', name: 'Early Supporter' },
  VerifiedDeveloper: { file: 'verified_developer.png', name: 'Verified Bot Dev' },
  ActiveDeveloper: { file: 'active_developer.png', name: 'Active Developer' },
  CertifiedModerator: { file: 'certified_moderator.png', name: 'Moderator' }
};

const badgeImageCache = {};

async function loadBadgeImage(filename) {
  if (badgeImageCache[filename]) return badgeImageCache[filename];
  try {
    const filePath = path.join(BADGES_PATH, filename);
    if (fs.existsSync(filePath)) {
      const img = await loadImage(filePath);
      badgeImageCache[filename] = img;
      return img;
    }
  } catch (e) {}
  return null;
}

async function getUserDiscordBadges(user) {
  const badges = [];
  try {
    const flags = user.flags?.toArray() || [];
    for (const flag of flags) {
      if (DISCORD_BADGES[flag]) {
        const img = await loadBadgeImage(DISCORD_BADGES[flag].file);
        if (img) {
          badges.push({ image: img, name: DISCORD_BADGES[flag].name });
        }
      }
    }
    
    if (user.avatar?.startsWith('a_') || user.banner) {
      const nitroImg = await loadBadgeImage('nitro.png');
      if (nitroImg) {
        badges.push({ image: nitroImg, name: 'Nitro' });
      }
    }
  } catch (e) {}
  return badges;
}

const XP_FILE = "./xp.json";
const ECONOMY_FILE = "./economy.json";
const PROFILES_FILE = "./profiles.json";

const bannerGradients = {
  gradient1: ["#5865f2", "#7c3aed"],
  gradient2: ["#10b981", "#06b6d4"],
  gradient3: ["#f59e0b", "#ef4444"],
  gradient4: ["#ec4899", "#8b5cf6"],
  gradient5: ["#1a1a35", "#2d2d5a"],
  gradient6: ["#0f172a", "#1e3a5f"],
  neon_purple: ["#9333ea", "#c026d3"],
  cyber_blue: ["#0ea5e9", "#6366f1"],
  midnight: ["#0f0f23", "#1e1e3f"],
  sunset: ["#f97316", "#ec4899"],
  aurora: ["#22d3ee", "#a855f7"],
  ocean: ["#0369a1", "#0891b2"],
  fire: ["#dc2626", "#f97316"],
  sakura: ["#f472b6", "#fda4af"],
  galaxy: ["#4c1d95", "#1e1b4b"],
  rainbow: ["#ef4444", "#eab308", "#22c55e", "#3b82f6", "#a855f7"],
  sub_cosmic: ["#1a0533", "#4a1a8a", "#7c3aed", "#c084fc"],
  sub_matrix: ["#001a00", "#003300", "#00cc44", "#00ff55"],
  sub_mystic: ["#1a0040", "#3d0080", "#7b00d4", "#bf00ff"],
  sub_ember: ["#1a0500", "#5c1200", "#cc3300", "#ff6600"],
  sub_crystal: ["#001a3d", "#0033cc", "#00aaff", "#e0f7ff"],
  sub_void: ["#000000", "#0d0d1a", "#1a0033", "#2d0066"],
  sub_aurora2: ["#001a3d", "#003380", "#006633", "#00ff99"],
  sub_prism: ["#ff0080", "#8000ff", "#0080ff", "#00ff80"]
};

function loadXP() {
  if (!fs.existsSync(XP_FILE)) return {};
  return JSON.parse(fs.readFileSync(XP_FILE, "utf8"));
}

function loadEconomy() {
  if (!fs.existsSync(ECONOMY_FILE)) return {};
  return JSON.parse(fs.readFileSync(ECONOMY_FILE, "utf8"));
}

function loadProfiles() {
  if (!fs.existsSync(PROFILES_FILE)) return {};
  return JSON.parse(fs.readFileSync(PROFILES_FILE, "utf8"));
}

function loadInventory() {
  try {
    if (fs.existsSync("./inventory.json")) {
      return JSON.parse(fs.readFileSync("./inventory.json", "utf8"));
    }
  } catch (e) {}
  return {};
}

const SHOP_ITEMS = {
  title_vip: { name: 'VIP', symbol: '♛', color: '#FFD700', type: 'title' },
  title_legend: { name: 'Lendário', symbol: '★', color: '#FF6B6B', type: 'title' },
  title_champion: { name: 'Campeão', symbol: '🥇', color: '#FFD700', type: 'title' },
  title_master: { name: 'Mestre', symbol: '🎓', color: '#9B59B6', type: 'title' },
  title_elite: { name: 'Elite', symbol: '💫', color: '#E91E63', type: 'title' },
  title_warrior: { name: 'Guerreiro', symbol: '⚔️', color: '#E74C3C', type: 'title' },
  title_mystic: { name: 'Místico', symbol: '🔮', color: '#9333EA', type: 'title' },
  badge_verificado: { name: 'Verificado', shape: 'check', color: '#3B82F6', type: 'badge' },
  badge_vip: { name: 'VIP', shape: 'crown', color: '#FFD700', type: 'badge' },
  badge_premium: { name: 'Premium', shape: 'diamond', color: '#A855F7', type: 'badge' },
  badge_legend: { name: 'Lendário', shape: 'star', color: '#FF6B6B', type: 'badge' },
  badge_og: { name: 'OG', shape: 'star', color: '#22C55E', type: 'badge' },
  badge_gamer: { name: 'Gamer', shape: 'diamond', color: '#EC4899', type: 'badge' },
  badge_music: { name: 'Músico', symbol: '♫', color: '#F97316', type: 'badge' },
  badge_artist: { name: 'Artista', shape: 'star', color: '#F472B6', type: 'badge' },
  badge_coder: { name: 'Dev', symbol: '<>', color: '#06B6D4', type: 'badge' },
  badge_star: { name: 'Estrela', shape: 'star', color: '#FBBF24', type: 'badge' },
  badge_fire: { name: 'Fogo', shape: 'flame', color: '#FF4500', type: 'badge' },
  badge_heart: { name: 'Coração', shape: 'heart', color: '#EF4444', type: 'badge' },
  badge_diamond: { name: 'Diamante', shape: 'diamond', color: '#00BFFF', type: 'badge' },
  badge_subscriber: { name: 'Assinante', shape: 'star', color: '#F59E0B', type: 'badge' },
  badge_luck: { name: 'Sorte', shape: 'star', color: '#FBBF24', type: 'badge' },
  xp_boost: { name: 'XP Boost', symbol: '⚡', color: '#FFE66D', type: 'boost' },
  lottery_ticket: { name: 'Loteria', symbol: '♠', color: '#9B59B6', type: 'consumable' }
};

function drawStar(ctx, cx, cy, spikes, outerRadius, innerRadius) {
  let rot = Math.PI / 2 * 3;
  let step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerRadius);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerRadius, cy + Math.sin(rot) * outerRadius);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerRadius, cy + Math.sin(rot) * innerRadius);
    rot += step;
  }
  ctx.lineTo(cx, cy - outerRadius);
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

function drawDiamond(ctx, cx, cy, size) {
  const s = size / 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - s);
  ctx.lineTo(cx + s * 0.7, cy);
  ctx.lineTo(cx, cy + s);
  ctx.lineTo(cx - s * 0.7, cy);
  ctx.closePath();
}

function drawCheck(ctx, cx, cy, size) {
  const s = size / 2;
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.5, cy);
  ctx.lineTo(cx - s * 0.1, cy + s * 0.4);
  ctx.lineTo(cx + s * 0.5, cy - s * 0.3);
  ctx.lineWidth = size / 5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

function drawCrown(ctx, cx, cy, size) {
  const s = size / 2;
  ctx.beginPath();
  ctx.moveTo(cx - s, cy + s * 0.5);
  ctx.lineTo(cx - s, cy - s * 0.2);
  ctx.lineTo(cx - s * 0.5, cy + s * 0.1);
  ctx.lineTo(cx, cy - s * 0.5);
  ctx.lineTo(cx + s * 0.5, cy + s * 0.1);
  ctx.lineTo(cx + s, cy - s * 0.2);
  ctx.lineTo(cx + s, cy + s * 0.5);
  ctx.closePath();
}

function drawFlame(ctx, cx, cy, size) {
  const s = size / 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy - s);
  ctx.bezierCurveTo(cx + s * 0.8, cy - s * 0.3, cx + s * 0.6, cy + s * 0.5, cx, cy + s);
  ctx.bezierCurveTo(cx - s * 0.6, cy + s * 0.5, cx - s * 0.8, cy - s * 0.3, cx, cy - s);
  ctx.closePath();
}

function getTitle(level) {
  if (level >= 200) return { name: "Lenda Viva", color: "#FFD700" };
  if (level >= 140) return { name: "Mestre Supremo", color: "#9B59B6" };
  if (level >= 110) return { name: "Grande Sábio", color: "#8E44AD" };
  if (level >= 90) return { name: "Guerreiro", color: "#E74C3C" };
  if (level >= 70) return { name: "Guardião", color: "#3498DB" };
  if (level >= 40) return { name: "Aventureiro", color: "#2ECC71" };
  if (level >= 20) return { name: "Aprendiz", color: "#F39C12" };
  if (level >= 10) return { name: "Explorador", color: "#1ABC9C" };
  if (level >= 5) return { name: "Novato", color: "#95A5A6" };
  return { name: "Iniciante", color: "#7289DA" };
}

function calculateXPForLevel(level) {
  return level * 100;
}

function getRankInGuild(guildXP, userId) {
  const sorted = Object.entries(guildXP)
    .map(([id, data]) => ({ id, xp: data.xp || 0, level: data.level || 1 }))
    .sort((a, b) => (b.level * 1000 + b.xp) - (a.level * 1000 + a.xp));
  
  const rank = sorted.findIndex(u => u.id === userId) + 1;
  return rank || sorted.length + 1;
}

function formatNumber(num) {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
  if (num >= 1000) return (num / 1000).toFixed(1) + "K";
  return num.toString();
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

async function createProfileCard(user, userData, economyData, rank, guildName, profileData, totalMembers, userItems = [], discordBadges = []) {
  const width = 700;
  const height = 400;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  const profileColor = profileData.color || "#5865f2";
  const profileBanner = profileData.banner || "gradient1";
  const profileFrame = profileData.frame || "none";
  const aboutMe = profileData.bio || null;
  const bannerColors = bannerGradients[profileBanner] || bannerGradients.gradient1;

  const frameStyles = {
    none: { color: null, glow: null },
    gold: { color: "#ffd700", glow: "rgba(255, 215, 0, 0.5)" },
    fire: { color: "#ff4500", glow: "rgba(255, 69, 0, 0.7)" },
    ice: { color: "#00bfff", glow: "rgba(0, 191, 255, 0.7)" },
    emerald: { color: "#50c878", glow: "rgba(80, 200, 120, 0.7)" },
    ruby: { color: "#e0115f", glow: "rgba(224, 17, 95, 0.7)" },
    amethyst: { color: "#9966cc", glow: "rgba(153, 102, 204, 0.7)" },
    silver: { color: "#c0c0c0", glow: "rgba(192, 192, 192, 0.6)" },
    diamond: { color: "#b9f2ff", glow: "rgba(185, 242, 255, 0.8)" },
    frame_diamond: { color: "#b9f2ff", glow: "rgba(185, 242, 255, 0.8)" },
    frame_rainbow: { color: "#ff6ec7", glow: "rgba(255, 110, 199, 0.7)" },
    frame_neon: { color: "#bf5fff", glow: "rgba(191, 95, 255, 0.8)" },
    frame_galaxy: { color: "#6a0dad", glow: "rgba(106, 13, 173, 0.7)" },
    frame_sakura: { color: "#ffb7c5", glow: "rgba(255, 183, 197, 0.7)" },
    frame_cyber: { color: "#00fff9", glow: "rgba(0, 255, 249, 0.7)" },
    frame_royal: { color: "#ffd700", glow: "rgba(255, 215, 0, 0.6)" },
    frame_nature: { color: "#56ab2f", glow: "rgba(86, 171, 47, 0.7)" },
    frame_lava: { color: "#ff6600", glow: "rgba(255, 102, 0, 0.85)" },
    frame_arctic: { color: "#aaddff", glow: "rgba(170, 221, 255, 0.75)" },
    frame_toxic: { color: "#99ff33", glow: "rgba(153, 255, 51, 0.8)" },
    frame_rose: { color: "#ffb0c0", glow: "rgba(255, 176, 192, 0.75)" },
    frame_storm: { color: "#5050ff", glow: "rgba(80, 80, 255, 0.85)" },
    frame_sunset: { color: "#ff9933", glow: "rgba(255, 153, 51, 0.8)" }
  };

  const currentFrame = frameStyles[profileFrame] || frameStyles.none;

  const bgGradient = ctx.createLinearGradient(0, 0, width, height);
  bgGradient.addColorStop(0, "#0d0d1a");
  bgGradient.addColorStop(0.5, "#1a1a2e");
  bgGradient.addColorStop(1, "#0d0d1a");
  ctx.fillStyle = bgGradient;
  roundRect(ctx, 0, 0, width, height, 20);
  ctx.fill();

  ctx.strokeStyle = profileColor + "4D";
  ctx.lineWidth = 2;
  roundRect(ctx, 5, 5, width - 10, height - 10, 18);
  ctx.stroke();

  const level = userData.level || 1;
  const currentXP = userData.xp || 0;
  const xpNeeded = calculateXPForLevel(level);
  const title = getTitle(level);
  const totalMoney = economyData.money || 0;

  const bannerGradient = ctx.createLinearGradient(0, 0, width, 120);
  if (bannerColors.length === 2) {
    bannerGradient.addColorStop(0, bannerColors[0]);
    bannerGradient.addColorStop(1, bannerColors[1]);
  } else {
    bannerColors.forEach((color, i) => {
      bannerGradient.addColorStop(i / (bannerColors.length - 1), color);
    });
  }
  ctx.fillStyle = bannerGradient;
  roundRect(ctx, 15, 15, width - 30, 110, 15);
  ctx.fill();

  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = `rgba(255, 255, 255, ${0.03 + i * 0.01})`;
    ctx.beginPath();
    ctx.arc(100 + i * 150, 70, 40 + i * 10, 0, Math.PI * 2);
    ctx.fill();
  }

  try {
    const avatarURL = user.displayAvatarURL({ extension: "png", size: 256 });
    const avatar = await loadImage(avatarURL);
    
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
    ctx.shadowBlur = 15;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 5;
    
    ctx.beginPath();
    ctx.arc(85, 140, 58, 0, Math.PI * 2);
    ctx.fillStyle = "#0d0d1a";
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.arc(85, 140, 52, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(avatar, 33, 88, 104, 104);
    ctx.restore();

    if (currentFrame.glow) {
      ctx.save();
      ctx.shadowColor = currentFrame.glow;
      ctx.shadowBlur = 15;
      ctx.strokeStyle = currentFrame.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(85, 140, 54, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.strokeStyle = title.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(85, 140, 54, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = "#43b581";
    ctx.beginPath();
    ctx.arc(120, 175, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#0d0d1a";
    ctx.lineWidth = 3;
    ctx.stroke();

  } catch (e) {
    ctx.fillStyle = title.color;
    ctx.beginPath();
    ctx.arc(85, 140, 52, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 36px Arial";
    ctx.textAlign = "center";
    ctx.fillText(user.username.charAt(0).toUpperCase(), 85, 152);
    ctx.textAlign = "left";
  }

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 26px Arial";
  ctx.fillText(user.username, 155, 160);

  ctx.fillStyle = title.color;
  ctx.font = "bold 14px Arial";
  ctx.fillText(title.name.toUpperCase(), 155, 180);

  ctx.fillStyle = "#b9bbbe";
  ctx.font = "12px Arial";
  ctx.fillText(`#${rank} de ${totalMembers} membros`, 155, 198);

  ctx.fillStyle = "rgba(30, 30, 50, 0.8)";
  roundRect(ctx, 15, 215, width - 30, 70, 12);
  ctx.fill();

  ctx.fillStyle = "#72767d";
  ctx.font = "bold 11px Arial";
  ctx.fillText("SOBRE MIM", 30, 235);

  ctx.fillStyle = "#dcddde";
  ctx.font = "14px Arial";
  const displayAbout = aboutMe || "Use /sobremim para adicionar uma descrição!";
  ctx.fillText(displayAbout, 30, 260);

  const statsY = 300;
  const statWidth = 200;
  const statsData = [
    { label: "NÍVEL", value: level.toString(), icon: "⭐" },
    { label: "NOXIS", value: formatNumber(totalMoney), icon: "💰" },
    { label: "XP TOTAL", value: formatNumber(currentXP), icon: "✨" }
  ];

  statsData.forEach((stat, i) => {
    const x = 25 + i * (statWidth + 20);
    
    ctx.fillStyle = "rgba(30, 30, 50, 0.6)";
    roundRect(ctx, x, statsY, statWidth, 75, 10);
    ctx.fill();
    
    ctx.strokeStyle = "rgba(88, 101, 242, 0.2)";
    ctx.lineWidth = 1;
    roundRect(ctx, x, statsY, statWidth, 75, 10);
    ctx.stroke();

    ctx.fillStyle = "#72767d";
    ctx.font = "bold 10px Arial";
    ctx.fillText(stat.label, x + 15, statsY + 22);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 24px Arial";
    ctx.fillText(stat.value, x + 15, statsY + 52);

    ctx.font = "20px Arial";
    ctx.fillText(stat.icon, x + statWidth - 35, statsY + 45);
  });

  const barX = 155;
  const barY = 85;
  const barWidth = 500;
  const barHeight = 18;
  const progress = Math.min(currentXP / xpNeeded, 1);

  ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
  roundRect(ctx, barX, barY, barWidth, barHeight, 9);
  ctx.fill();

  if (progress > 0) {
    const progressGradient = ctx.createLinearGradient(barX, barY, barX + barWidth * progress, barY);
    progressGradient.addColorStop(0, "#43b581");
    progressGradient.addColorStop(1, "#2ecc71");
    ctx.fillStyle = progressGradient;
    roundRect(ctx, barX, barY, barWidth * progress, barHeight, 9);
    ctx.fill();
  }

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 11px Arial";
  ctx.textAlign = "center";
  ctx.fillText(`${currentXP} / ${xpNeeded} XP`, barX + barWidth / 2, barY + 13);
  ctx.textAlign = "left";

  const allBadges = [];
  const MAX_BADGES = 6;
  
  for (const badge of discordBadges) {
    if (badge.image && allBadges.length < MAX_BADGES) {
      allBadges.push({ image: badge.image, isDiscord: true });
    }
  }
  
  const seenItems = new Set();
  const badgeItems = userItems.filter(id => {
    if (seenItems.has(id)) return false;
    seenItems.add(id);
    return SHOP_ITEMS[id] && ['badge', 'title'].includes(SHOP_ITEMS[id].type);
  });
  for (const itemId of badgeItems) {
    if (allBadges.length >= MAX_BADGES) break;
    const item = SHOP_ITEMS[itemId];
    // Try loading the custom badge PNG image first
    const badgeImg = await loadBadgeImage(`${itemId}.png`);
    if (badgeImg) {
      allBadges.push({ image: badgeImg, isDiscord: false });
    } else {
      allBadges.push({ 
        symbol: item.symbol, 
        shape: item.shape,
        color: item.color || '#FFFFFF', 
        isDiscord: false
      });
    }
  }
  
  if (allBadges.length > 0) {
    const badgeSize = 46;
    const badgeSpacing = 52;
    const badgeStartX = width - 16 - (badgeSize / 2) - ((allBadges.length - 1) * badgeSpacing);
    const badgeY = 158;
    
    allBadges.forEach((badge, i) => {
      const bx = badgeStartX + (i * badgeSpacing);
      
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0)';
      ctx.shadowBlur = 0;

      if (badge.image) {
        ctx.shadowColor = 'rgba(0,0,0,0.55)';
        ctx.shadowBlur = 7;
        ctx.shadowOffsetX = 1;
        ctx.shadowOffsetY = 2;

        if (badge.isDiscord) {
          // Discord native badges have transparent backgrounds — draw a solid circle behind them
          ctx.beginPath();
          ctx.arc(bx, badgeY, badgeSize / 2, 0, Math.PI * 2);
          const discordBg = ctx.createRadialGradient(bx - badgeSize * 0.15, badgeY - badgeSize * 0.15, badgeSize * 0.05, bx, badgeY, badgeSize * 0.5);
          discordBg.addColorStop(0, '#3a3f6e');
          discordBg.addColorStop(1, '#1a1d40');
          ctx.fillStyle = discordBg;
          ctx.fill();
          // White ring
          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(bx, badgeY, badgeSize / 2 - 1, 0, Math.PI * 2);
          ctx.stroke();
          ctx.shadowBlur = 0;
          // Draw badge centered, slightly padded
          const pad = badgeSize * 0.14;
          ctx.drawImage(badge.image, bx - badgeSize/2 + pad, badgeY - badgeSize/2 + pad, badgeSize - pad*2, badgeSize - pad*2);
        } else {
          // Custom colorful badge — already has its own background
          ctx.drawImage(badge.image, bx - badgeSize/2, badgeY - badgeSize/2, badgeSize, badgeSize);
        }

        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
      } else {
        // Fallback: dark circle + geometric shape (for badges without PNG)
        ctx.fillStyle = 'rgba(10, 10, 30, 0.7)';
        ctx.beginPath();
        ctx.arc(bx, badgeY, badgeSize / 2 + 3, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!badge.image && badge.shape) {
        ctx.shadowColor = badge.color;
        ctx.shadowBlur = 6;
        ctx.fillStyle = badge.color;
        ctx.strokeStyle = badge.color;
        ctx.lineWidth = badgeSize / 5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        
        switch(badge.shape) {
          case 'star':
            drawStar(ctx, bx, badgeY, 5, badgeSize/2, badgeSize/4);
            ctx.fill();
            break;
          case 'heart':
            drawHeart(ctx, bx, badgeY, badgeSize);
            ctx.fill();
            break;
          case 'diamond':
            drawDiamond(ctx, bx, badgeY, badgeSize);
            ctx.fill();
            break;
          case 'crown':
            drawCrown(ctx, bx, badgeY, badgeSize);
            ctx.fill();
            break;
          case 'flame':
            drawFlame(ctx, bx, badgeY, badgeSize);
            ctx.fill();
            break;
          case 'check':
            drawCheck(ctx, bx, badgeY, badgeSize);
            ctx.stroke();
            break;
        }
      } else if (badge.symbol) {
        ctx.shadowColor = badge.color;
        ctx.shadowBlur = 8;
        ctx.font = "bold 22px Arial";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = badge.color || '#FFFFFF';
        ctx.fillText(badge.symbol, bx, badgeY);
      }

      ctx.restore();
    });
  }

  ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
  ctx.font = "10px Arial";
  ctx.fillText("DENOXIS", width - 65, height - 12);

  return canvas.toBuffer("image/png");
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("profile")
    .setDescription("👤 Veja seu perfil ou de outro membro")
    .addUserOption(option =>
      option
        .setName("usuario")
        .setDescription("Usuário para ver o perfil")
        .setRequired(false)
    ),

  async execute(interaction) {
    try {
      if (!interaction._isPrefix) {
        await interaction.deferReply();
      }
    } catch (e) {
      console.error("Erro ao defer:", e.message);
      return;
    }

    const targetUser = interaction.options.getUser("usuario") || interaction.user;
    
    const fetchedUser = await interaction.client.users.fetch(targetUser.id, { force: true });
    
    const xpData = loadXP();
    const economyData = loadEconomy();
    const profiles = loadProfiles();
    const inventory = loadInventory();
    
    const guildXP = xpData[interaction.guild.id] || {};
    const userXP = guildXP[targetUser.id] || { xp: 0, level: 1 };
    const userEconomy = economyData[targetUser.id] || { money: 0, balance: 0 };
    const userProfile = profiles[targetUser.id] || {};
    const localItems = inventory[targetUser.id] || [];
    
    const [premiumBadges, activeSub] = await Promise.all([
      getPremiumBadges(targetUser.id),
      getActiveSubscription(targetUser.id)
    ]);
    const userItems = [...localItems, ...premiumBadges];

    if (activeSub && (!userProfile.frame || userProfile.frame === 'none')) {
      const todayRotation = getTodayRotation();
      if (todayRotation) userProfile.frame = todayRotation.frame;
    }
    
    const rank = getRankInGuild(guildXP, targetUser.id);
    const totalMembers = interaction.guild.memberCount;
    
    const discordBadges = await getUserDiscordBadges(fetchedUser);

    try {
      const buffer = await createProfileCard(
        targetUser,
        userXP,
        userEconomy,
        rank,
        interaction.guild.name,
        userProfile,
        totalMembers,
        userItems,
        discordBadges
      );

      const attachment = new AttachmentBuilder(buffer, { name: "profile.png" });
      
      if (interaction._isPrefix) {
        await interaction.reply({ files: [attachment] });
      } else {
        await interaction.editReply({ files: [attachment] });
      }
    } catch (err) {
      console.error("Erro ao criar profile:", err);
      if (interaction._isPrefix) {
        await interaction.reply({ content: `${getEmoji("error")} | Erro ao gerar o perfil.` });
      } else {
        await interaction.editReply({ content: `${getEmoji("error")} | Erro ao gerar o perfil.` });
      }
    }
  }
};
