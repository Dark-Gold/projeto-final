const { createCanvas } = require("canvas");
const fs = require("fs");
const path = require("path");
const { drawCharacterAvatar, drawEnemySprite } = require("./avatarCanvas");

const BATTLE_DIR = path.join(__dirname, "../data/battles");
if (!fs.existsSync(BATTLE_DIR)) {
  fs.mkdirSync(BATTLE_DIR, { recursive: true });
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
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

function shadeColor(color, percent) {
  const num = parseInt(color.replace("#", ""), 16);
  const amt = Math.round(2.55 * percent);
  const R = (num >> 16) + amt;
  const G = (num >> 8 & 0x00FF) + amt;
  const B = (num & 0x0000FF) + amt;
  return "#" + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 + (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 + (B < 255 ? B < 1 ? 0 : B : 255)).toString(16).slice(1);
}

function drawHealthBar(ctx, x, y, width, height, currentHp, maxHp, showText = true) {
  const percentage = Math.max(0, Math.min(1, currentHp / maxHp));
  
  ctx.fillStyle = "#0f0f23";
  drawRoundedRect(ctx, x, y, width, height, 6);
  ctx.fill();
  
  ctx.strokeStyle = "#2a2a4a";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, x, y, width, height, 6);
  ctx.stroke();
  
  if (percentage > 0) {
    let barColor;
    if (percentage > 0.6) {
      barColor = "#10b981";
    } else if (percentage > 0.3) {
      barColor = "#f59e0b";
    } else {
      barColor = "#ef4444";
    }
    
    const gradient = ctx.createLinearGradient(x, y, x, y + height);
    gradient.addColorStop(0, shadeColor(barColor, 30));
    gradient.addColorStop(0.5, barColor);
    gradient.addColorStop(1, shadeColor(barColor, -30));
    ctx.fillStyle = gradient;
    
    drawRoundedRect(ctx, x + 3, y + 3, Math.max(0, (width - 6) * percentage), height - 6, 4);
    ctx.fill();
    
    ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
    drawRoundedRect(ctx, x + 3, y + 3, Math.max(0, (width - 6) * percentage), (height - 6) / 2, 4);
    ctx.fill();
  }
  
  if (showText) {
    ctx.font = "bold 12px Arial";
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.fillText(`${currentHp}/${maxHp}`, x + width / 2, y + height / 2 + 4);
    ctx.textAlign = "left";
  }
}

function drawXpBar(ctx, x, y, width, height, currentXp, maxXp) {
  const percentage = Math.max(0, Math.min(1, currentXp / maxXp));
  
  ctx.fillStyle = "#0f0f23";
  drawRoundedRect(ctx, x, y, width, height, 4);
  ctx.fill();
  
  if (percentage > 0) {
    const gradient = ctx.createLinearGradient(x, y, x + width, y);
    gradient.addColorStop(0, "#6366f1");
    gradient.addColorStop(1, "#8b5cf6");
    ctx.fillStyle = gradient;
    
    drawRoundedRect(ctx, x + 2, y + 2, Math.max(0, (width - 4) * percentage), height - 4, 3);
    ctx.fill();
  }
}

const CLASS_COLORS = {
  guerreiro: "#dc2626",
  mago: "#7c3aed",
  ladino: "#059669",
  curandeiro: "#10b981",
  arqueiro: "#d97706",
  paladino: "#3b82f6"
};

const ENEMY_COLORS = {
  goblin: "#22c55e",
  dragao: "#ef4444",
  dragon: "#ef4444",
  esqueleto: "#a3a3a3",
  skeleton: "#a3a3a3",
  lobo: "#6b7280",
  wolf: "#6b7280",
  ogro: "#84cc16",
  orc: "#65a30d",
  fantasma: "#a855f7",
  ghost: "#a855f7",
  demonio: "#dc2626",
  demon: "#dc2626",
  slime: "#22d3ee",
  default: "#ef4444"
};

function getEnemyColor(enemyName) {
  const name = enemyName.toLowerCase();
  for (const [key, color] of Object.entries(ENEMY_COLORS)) {
    if (name.includes(key)) return color;
  }
  return ENEMY_COLORS.default;
}

async function generateBattleImage(battleData) {
  const { 
    playerName, 
    playerClass, 
    playerHp, 
    playerMaxHp, 
    playerLevel,
    playerXp = 0,
    playerMaxXp = 100,
    playerAppearance = {},
    enemyName, 
    enemyHp, 
    enemyMaxHp, 
    enemyLevel,
    battleText
  } = battleData;

  const width = 700;
  const height = 450;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  const bgGradient = ctx.createLinearGradient(0, 0, width, height);
  bgGradient.addColorStop(0, "#0f172a");
  bgGradient.addColorStop(0.5, "#1e1b4b");
  bgGradient.addColorStop(1, "#0f172a");
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(99, 102, 241, 0.1)";
  ctx.lineWidth = 1;
  for (let i = 0; i < width; i += 40) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, height);
    ctx.stroke();
  }
  for (let i = 0; i < height; i += 40) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(width, i);
    ctx.stroke();
  }

  const arenaGradient = ctx.createRadialGradient(350, 200, 50, 350, 200, 300);
  arenaGradient.addColorStop(0, "rgba(139, 92, 246, 0.15)");
  arenaGradient.addColorStop(1, "rgba(139, 92, 246, 0)");
  ctx.fillStyle = arenaGradient;
  ctx.fillRect(0, 0, width, height);

  const enemyColor = getEnemyColor(enemyName);
  const classColor = CLASS_COLORS[playerClass] || CLASS_COLORS.guerreiro;

  ctx.fillStyle = "rgba(15, 15, 35, 0.95)";
  ctx.strokeStyle = enemyColor;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 20, 20, 250, 90, 12);
  ctx.fill();
  ctx.stroke();

  ctx.shadowColor = enemyColor;
  ctx.shadowBlur = 15;
  ctx.font = "bold 20px Arial";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(enemyName.substring(0, 14), 35, 48);
  ctx.shadowBlur = 0;

  ctx.font = "bold 16px Arial";
  ctx.fillStyle = enemyColor;
  ctx.fillText(`Nv.${enemyLevel}`, 220, 48);

  ctx.font = "12px Arial";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("HP", 35, 72);
  drawHealthBar(ctx, 55, 58, 200, 22, enemyHp, enemyMaxHp);

  ctx.font = "11px Arial";
  ctx.fillStyle = "#64748b";
  ctx.fillText(`${Math.round((enemyHp / enemyMaxHp) * 100)}%`, 235, 100);

  ctx.fillStyle = "rgba(15, 15, 35, 0.95)";
  ctx.strokeStyle = classColor;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 430, 220, 250, 120, 12);
  ctx.fill();
  ctx.stroke();

  ctx.shadowColor = classColor;
  ctx.shadowBlur = 15;
  ctx.font = "bold 20px Arial";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(playerName.substring(0, 14), 445, 250);
  ctx.shadowBlur = 0;

  ctx.font = "bold 16px Arial";
  ctx.fillStyle = classColor;
  ctx.fillText(`Nv.${playerLevel}`, 635, 250);

  ctx.font = "12px Arial";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("HP", 445, 278);
  drawHealthBar(ctx, 465, 264, 200, 22, playerHp, playerMaxHp);

  ctx.fillStyle = "#94a3b8";
  ctx.fillText("XP", 445, 310);
  drawXpBar(ctx, 465, 298, 200, 14, playerXp, playerMaxXp);

  ctx.font = "11px Arial";
  ctx.fillStyle = "#64748b";
  ctx.fillText(`${playerXp}/${playerMaxXp}`, 600, 328);

  ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
  ctx.beginPath();
  ctx.ellipse(520, 180, 70, 25, 0, 0, Math.PI * 2);
  ctx.fill();

  drawEnemySprite(ctx, 470, 70, 100, enemyName);

  ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
  ctx.beginPath();
  ctx.ellipse(180, 220, 60, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  const appearance = {
    gender: playerAppearance.gender || "masculino",
    skinColor: playerAppearance.skinColor || "medio",
    hairColor: playerAppearance.hairColor || "castanho",
    hairStyle: playerAppearance.hairStyle || "curto",
    eyeColor: playerAppearance.eyeColor || "castanho",
    classType: playerClass
  };
  
  drawCharacterAvatar(ctx, 130, 110, 100, appearance);

  ctx.font = "bold 16px Arial";
  ctx.fillStyle = "#f43f5e";
  ctx.textAlign = "center";
  ctx.fillText("⚔️ COMBATE ⚔️", 350, 25);
  ctx.textAlign = "left";

  ctx.fillStyle = "rgba(15, 15, 35, 0.95)";
  ctx.strokeStyle = "#6366f1";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 20, 360, 660, 75, 12);
  ctx.fill();
  ctx.stroke();

  ctx.font = "16px Arial";
  ctx.fillStyle = "#e2e8f0";
  
  const text = battleText || "Prepare-se para a batalha!";
  const maxWidth = 630;
  const words = text.split(" ");
  let line = "";
  let y = 390;
  
  for (let i = 0; i < words.length; i++) {
    const testLine = line + words[i] + " ";
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && i > 0) {
      ctx.fillText(line.trim(), 35, y);
      line = words[i] + " ";
      y += 22;
      if (y > 420) break;
    } else {
      line = testLine;
    }
  }
  if (y <= 420) {
    ctx.fillText(line.trim(), 35, y);
  }

  const fileName = `battle_${Date.now()}.png`;
  const filePath = path.join(BATTLE_DIR, fileName);
  
  const buffer = canvas.toBuffer("image/png");
  fs.writeFileSync(filePath, buffer);

  const files = fs.readdirSync(BATTLE_DIR);
  if (files.length > 50) {
    const oldFiles = files
      .map(f => ({ name: f, time: fs.statSync(path.join(BATTLE_DIR, f)).mtime.getTime() }))
      .sort((a, b) => a.time - b.time)
      .slice(0, files.length - 50);
    
    for (const file of oldFiles) {
      try { fs.unlinkSync(path.join(BATTLE_DIR, file.name)); } catch (e) {}
    }
  }

  return filePath;
}

module.exports = { generateBattleImage };
