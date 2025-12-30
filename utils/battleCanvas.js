const { createCanvas } = require("canvas");
const fs = require("fs");
const path = require("path");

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

const CLASS_SPRITES = {
  guerreiro: { emoji: "⚔️", color: "#dc2626" },
  mago: { emoji: "🔮", color: "#7c3aed" },
  ladino: { emoji: "🗡️", color: "#059669" },
  curandeiro: { emoji: "💚", color: "#10b981" },
  arqueiro: { emoji: "🏹", color: "#d97706" },
  paladino: { emoji: "🛡️", color: "#3b82f6" }
};

const ENEMY_SPRITES = {
  goblin: { emoji: "👺", color: "#22c55e" },
  dragao: { emoji: "🐉", color: "#ef4444" },
  dragon: { emoji: "🐉", color: "#ef4444" },
  esqueleto: { emoji: "💀", color: "#a3a3a3" },
  skeleton: { emoji: "💀", color: "#a3a3a3" },
  lobo: { emoji: "🐺", color: "#6b7280" },
  wolf: { emoji: "🐺", color: "#6b7280" },
  ogro: { emoji: "👹", color: "#84cc16" },
  fantasma: { emoji: "👻", color: "#a855f7" },
  ghost: { emoji: "👻", color: "#a855f7" },
  demonio: { emoji: "😈", color: "#dc2626" },
  demon: { emoji: "😈", color: "#dc2626" },
  troll: { emoji: "🧌", color: "#65a30d" },
  orc: { emoji: "👾", color: "#4ade80" },
  slime: { emoji: "🟢", color: "#22d3ee" },
  aranha: { emoji: "🕷️", color: "#1f2937" },
  spider: { emoji: "🕷️", color: "#1f2937" },
  morcego: { emoji: "🦇", color: "#581c87" },
  bat: { emoji: "🦇", color: "#581c87" },
  serpente: { emoji: "🐍", color: "#16a34a" },
  snake: { emoji: "🐍", color: "#16a34a" },
  rato: { emoji: "🐀", color: "#78716c" },
  rat: { emoji: "🐀", color: "#78716c" },
  zumbi: { emoji: "🧟", color: "#65a30d" },
  zombie: { emoji: "🧟", color: "#65a30d" },
  vampiro: { emoji: "🧛", color: "#7c3aed" },
  vampire: { emoji: "🧛", color: "#7c3aed" },
  bruxa: { emoji: "🧙‍♀️", color: "#a855f7" },
  witch: { emoji: "🧙‍♀️", color: "#a855f7" },
  golem: { emoji: "🗿", color: "#78716c" },
  elemental: { emoji: "🔥", color: "#f97316" },
  default: { emoji: "👿", color: "#ef4444" }
};

function getEnemyData(enemyName) {
  const name = enemyName.toLowerCase();
  for (const [key, data] of Object.entries(ENEMY_SPRITES)) {
    if (name.includes(key)) return data;
  }
  return ENEMY_SPRITES.default;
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
    enemyName, 
    enemyHp, 
    enemyMaxHp, 
    enemyLevel,
    battleText,
    damageDealt = 0,
    damageTaken = 0
  } = battleData;

  const width = 600;
  const height = 380;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  const bgGradient = ctx.createLinearGradient(0, 0, width, height);
  bgGradient.addColorStop(0, "#1a1a2e");
  bgGradient.addColorStop(0.5, "#16213e");
  bgGradient.addColorStop(1, "#0f3460");
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
  ctx.lineWidth = 1;
  for (let i = 0; i < width; i += 30) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, height);
    ctx.stroke();
  }
  for (let i = 0; i < height; i += 30) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(width, i);
    ctx.stroke();
  }

  const arenaGradient = ctx.createRadialGradient(300, 180, 50, 300, 180, 250);
  arenaGradient.addColorStop(0, "rgba(99, 102, 241, 0.2)");
  arenaGradient.addColorStop(1, "rgba(99, 102, 241, 0)");
  ctx.fillStyle = arenaGradient;
  ctx.fillRect(0, 0, width, height);

  const enemyData = getEnemyData(enemyName);
  const classData = CLASS_SPRITES[playerClass] || CLASS_SPRITES.guerreiro;

  ctx.fillStyle = "rgba(15, 15, 35, 0.95)";
  ctx.strokeStyle = enemyData.color;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 15, 15, 220, 80, 12);
  ctx.fill();
  ctx.stroke();

  ctx.shadowColor = enemyData.color;
  ctx.shadowBlur = 10;
  ctx.font = "bold 18px Arial";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(enemyName.substring(0, 12), 25, 40);
  ctx.shadowBlur = 0;

  ctx.font = "bold 14px Arial";
  ctx.fillStyle = enemyData.color;
  ctx.fillText(`Nv.${enemyLevel}`, 190, 40);

  ctx.font = "11px Arial";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("HP", 25, 60);
  drawHealthBar(ctx, 45, 48, 180, 20, enemyHp, enemyMaxHp);

  if (damageDealt > 0) {
    ctx.font = "bold 16px Arial";
    ctx.fillStyle = "#ef4444";
    ctx.fillText(`-${damageDealt}`, 185, 85);
  }

  ctx.fillStyle = "rgba(15, 15, 35, 0.95)";
  ctx.strokeStyle = classData.color;
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 365, 190, 220, 100, 12);
  ctx.fill();
  ctx.stroke();

  ctx.shadowColor = classData.color;
  ctx.shadowBlur = 10;
  ctx.font = "bold 18px Arial";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(playerName.substring(0, 12), 375, 215);
  ctx.shadowBlur = 0;

  ctx.font = "bold 14px Arial";
  ctx.fillStyle = classData.color;
  ctx.fillText(`Nv.${playerLevel}`, 545, 215);

  ctx.font = "11px Arial";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText("HP", 375, 240);
  drawHealthBar(ctx, 395, 228, 180, 20, playerHp, playerMaxHp);

  ctx.fillStyle = "#94a3b8";
  ctx.fillText("XP", 375, 268);
  drawXpBar(ctx, 395, 258, 180, 12, playerXp, playerMaxXp);

  if (damageTaken > 0) {
    ctx.font = "bold 16px Arial";
    ctx.fillStyle = "#ef4444";
    ctx.fillText(`-${damageTaken}`, 540, 285);
  }

  ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
  ctx.beginPath();
  ctx.ellipse(450, 145, 50, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = "70px Arial";
  ctx.fillText(enemyData.emoji, 410, 135);

  ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
  ctx.beginPath();
  ctx.ellipse(150, 175, 45, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = "60px Arial";
  ctx.fillText(classData.emoji, 115, 165);

  ctx.fillStyle = "rgba(15, 15, 35, 0.95)";
  ctx.strokeStyle = "#6366f1";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 15, 305, 570, 60, 12);
  ctx.fill();
  ctx.stroke();

  ctx.font = "15px Arial";
  ctx.fillStyle = "#e2e8f0";
  
  const text = battleText || "Prepare-se para a batalha!";
  const maxWidth = 550;
  const words = text.split(" ");
  let line = "";
  let y = 330;
  
  for (let i = 0; i < words.length; i++) {
    const testLine = line + words[i] + " ";
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && i > 0) {
      ctx.fillText(line.trim(), 30, y);
      line = words[i] + " ";
      y += 20;
      if (y > 355) break;
    } else {
      line = testLine;
    }
  }
  if (y <= 355) {
    ctx.fillText(line.trim(), 30, y);
  }

  ctx.font = "bold 14px Arial";
  ctx.fillStyle = "#f43f5e";
  ctx.fillText("⚔️ BATALHA", 270, 15);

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
