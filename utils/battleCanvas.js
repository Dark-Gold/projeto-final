const { createCanvas, registerFont } = require("canvas");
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

function drawHealthBar(ctx, x, y, width, height, currentHp, maxHp) {
  const percentage = Math.max(0, Math.min(1, currentHp / maxHp));
  
  ctx.fillStyle = "#1a1a2e";
  drawRoundedRect(ctx, x, y, width, height, 4);
  ctx.fill();
  
  ctx.strokeStyle = "#3a3a5e";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, x, y, width, height, 4);
  ctx.stroke();
  
  if (percentage > 0) {
    let barColor;
    if (percentage > 0.5) {
      barColor = "#22c55e";
    } else if (percentage > 0.25) {
      barColor = "#eab308";
    } else {
      barColor = "#ef4444";
    }
    
    const gradient = ctx.createLinearGradient(x, y, x, y + height);
    gradient.addColorStop(0, barColor);
    gradient.addColorStop(1, shadeColor(barColor, -20));
    ctx.fillStyle = gradient;
    
    drawRoundedRect(ctx, x + 2, y + 2, (width - 4) * percentage, height - 4, 3);
    ctx.fill();
  }
}

function shadeColor(color, percent) {
  const num = parseInt(color.replace("#", ""), 16);
  const amt = Math.round(2.55 * percent);
  const R = (num >> 16) + amt;
  const G = (num >> 8 & 0x00FF) + amt;
  const B = (num & 0x0000FF) + amt;
  return "#" + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 + (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 + (B < 255 ? B < 1 ? 0 : B : 255)).toString(16).slice(1);
}

const CLASS_SPRITES = {
  guerreiro: "⚔️",
  mago: "🔮",
  ladino: "🗡️",
  curandeiro: "💚",
  arqueiro: "🏹",
  paladino: "🛡️"
};

const ENEMY_SPRITES = {
  goblin: "👺",
  dragao: "🐉",
  esqueleto: "💀",
  lobo: "🐺",
  ogro: "👹",
  fantasma: "👻",
  demonio: "😈",
  troll: "🧌",
  orc: "👾",
  slime: "🟢",
  aranha: "🕷️",
  morcego: "🦇",
  default: "👿"
};

function getEnemySprite(enemyName) {
  const name = enemyName.toLowerCase();
  for (const [key, sprite] of Object.entries(ENEMY_SPRITES)) {
    if (name.includes(key)) return sprite;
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
    enemyName, 
    enemyHp, 
    enemyMaxHp, 
    enemyLevel,
    battleText
  } = battleData;

  const width = 500;
  const height = 300;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  const bgGradient = ctx.createLinearGradient(0, 0, 0, height);
  bgGradient.addColorStop(0, "#87ceeb");
  bgGradient.addColorStop(0.5, "#98d8aa");
  bgGradient.addColorStop(1, "#4ade80");
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "rgba(34, 197, 94, 0.6)";
  ctx.beginPath();
  ctx.ellipse(380, 130, 70, 25, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(34, 197, 94, 0.6)";
  ctx.beginPath();
  ctx.ellipse(130, 190, 60, 20, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 10, 15, 180, 55, 8);
  ctx.fill();
  ctx.stroke();

  ctx.font = "bold 14px Arial";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(enemyName.substring(0, 15), 20, 35);
  
  ctx.font = "12px Arial";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText(`Lv${enemyLevel}`, 150, 35);

  drawHealthBar(ctx, 20, 45, 160, 16, enemyHp, enemyMaxHp);

  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 280, 150, 210, 70, 8);
  ctx.fill();
  ctx.stroke();

  ctx.font = "bold 14px Arial";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(playerName.substring(0, 15), 290, 172);
  
  ctx.font = "12px Arial";
  ctx.fillStyle = "#94a3b8";
  ctx.fillText(`Lv${playerLevel}`, 450, 172);

  ctx.font = "bold 11px Arial";
  ctx.fillStyle = "#22c55e";
  ctx.fillText("HP", 290, 192);
  drawHealthBar(ctx, 310, 182, 170, 14, playerHp, playerMaxHp);

  ctx.font = "11px Arial";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`${playerHp}/${playerMaxHp}`, 420, 210);

  ctx.font = "60px Arial";
  ctx.fillText(getEnemySprite(enemyName), 350, 120);

  ctx.font = "50px Arial";
  ctx.fillText(CLASS_SPRITES[playerClass] || "⚔️", 100, 185);

  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = "#475569";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, 10, 230, 480, 60, 8);
  ctx.fill();
  ctx.stroke();

  ctx.font = "14px Arial";
  ctx.fillStyle = "#ffffff";
  
  const maxChars = 55;
  const text = battleText || "O que você vai fazer?";
  if (text.length > maxChars) {
    ctx.fillText(text.substring(0, maxChars), 25, 255);
    ctx.fillText(text.substring(maxChars, maxChars * 2), 25, 275);
  } else {
    ctx.fillText(text, 25, 265);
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
      fs.unlinkSync(path.join(BATTLE_DIR, file.name));
    }
  }

  return filePath;
}

module.exports = { generateBattleImage };
