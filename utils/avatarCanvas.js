const { createCanvas } = require("canvas");

const SKIN_COLORS = {
  claro: "#FFE0BD",
  medio: "#E0AC69",
  moreno: "#C68642",
  escuro: "#8D5524",
  palido: "#FFEFD5"
};

const HAIR_COLORS = {
  preto: "#1a1a1a",
  castanho: "#4a3728",
  loiro: "#D4A76A",
  ruivo: "#B55239",
  branco: "#E8E8E8",
  azul: "#4299e1",
  rosa: "#ec4899",
  roxo: "#8b5cf6",
  verde: "#22c55e"
};

const HAIR_STYLES = {
  curto: "short",
  longo: "long",
  moicano: "mohawk",
  careca: "bald",
  rabo: "ponytail",
  cacheado: "curly"
};

const EYE_COLORS = {
  castanho: "#5D4037",
  azul: "#1976D2",
  verde: "#388E3C",
  preto: "#212121",
  vermelho: "#D32F2F",
  dourado: "#FFA000",
  roxo: "#7B1FA2"
};

const CLASS_OUTFITS = {
  guerreiro: { primary: "#8B4513", secondary: "#CD853F", armor: true },
  mago: { primary: "#4B0082", secondary: "#9370DB", armor: false },
  ladino: { primary: "#2F4F4F", secondary: "#696969", armor: false },
  curandeiro: { primary: "#F5F5F5", secondary: "#90EE90", armor: false },
  arqueiro: { primary: "#228B22", secondary: "#8B4513", armor: false },
  paladino: { primary: "#C0C0C0", secondary: "#FFD700", armor: true }
};

function drawCharacterAvatar(ctx, x, y, size, options) {
  const { gender, skinColor, hairColor, hairStyle, eyeColor, classType } = options;
  const scale = size / 100;
  
  const skin = SKIN_COLORS[skinColor] || SKIN_COLORS.medio;
  const hair = HAIR_COLORS[hairColor] || HAIR_COLORS.castanho;
  const eyes = EYE_COLORS[eyeColor] || EYE_COLORS.castanho;
  const outfit = CLASS_OUTFITS[classType] || CLASS_OUTFITS.guerreiro;
  
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  
  ctx.fillStyle = outfit.primary;
  ctx.beginPath();
  ctx.moveTo(30, 70);
  ctx.lineTo(20, 100);
  ctx.lineTo(80, 100);
  ctx.lineTo(70, 70);
  ctx.closePath();
  ctx.fill();
  
  if (outfit.armor) {
    ctx.fillStyle = outfit.secondary;
    ctx.beginPath();
    ctx.ellipse(50, 75, 15, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(50, 45, 25, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.strokeStyle = shadeColor(skin, -20);
  ctx.lineWidth = 2;
  ctx.stroke();
  
  const style = HAIR_STYLES[hairStyle] || "short";
  ctx.fillStyle = hair;
  
  if (style === "bald") {
  } else if (style === "short") {
    ctx.beginPath();
    ctx.arc(50, 40, 26, Math.PI, 0);
    ctx.fill();
  } else if (style === "long") {
    ctx.beginPath();
    ctx.arc(50, 40, 26, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(24, 40, 10, 35);
    ctx.fillRect(66, 40, 10, 35);
  } else if (style === "mohawk") {
    ctx.beginPath();
    ctx.moveTo(40, 20);
    ctx.lineTo(50, 5);
    ctx.lineTo(60, 20);
    ctx.lineTo(55, 35);
    ctx.lineTo(45, 35);
    ctx.closePath();
    ctx.fill();
  } else if (style === "ponytail") {
    ctx.beginPath();
    ctx.arc(50, 40, 26, Math.PI, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(50, 20);
    ctx.quadraticCurveTo(75, 25, 80, 50);
    ctx.quadraticCurveTo(82, 65, 75, 75);
    ctx.quadraticCurveTo(70, 60, 68, 45);
    ctx.quadraticCurveTo(65, 30, 50, 25);
    ctx.fill();
  } else if (style === "curly") {
    for (let i = 0; i < 8; i++) {
      const angle = Math.PI + (i / 8) * Math.PI;
      const cx = 50 + Math.cos(angle) * 28;
      const cy = 40 + Math.sin(angle) * 20;
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.ellipse(40, 42, 6, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(60, 42, 6, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = eyes;
  ctx.beginPath();
  ctx.arc(40, 43, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(60, 43, 3, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.arc(40, 43, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(60, 43, 1.5, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.strokeStyle = shadeColor(hair, -30);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(35, 32);
  ctx.quadraticCurveTo(40, 30, 45, 32);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(55, 32);
  ctx.quadraticCurveTo(60, 30, 65, 32);
  ctx.stroke();
  
  if (gender === "feminino") {
    ctx.fillStyle = "#FFB6C1";
    ctx.beginPath();
    ctx.ellipse(32, 50, 3, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(68, 50, 3, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.strokeStyle = "#FF69B4";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(45, 57);
    ctx.quadraticCurveTo(50, 60, 55, 57);
    ctx.stroke();
  } else {
    ctx.strokeStyle = skin === SKIN_COLORS.claro ? "#DEB887" : shadeColor(skin, -15);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(45, 56);
    ctx.lineTo(55, 56);
    ctx.stroke();
  }
  
  ctx.restore();
}

function drawEnemySprite(ctx, x, y, size, enemyName) {
  const scale = size / 100;
  const name = enemyName.toLowerCase();
  
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  
  if (name.includes("goblin")) {
    drawGoblin(ctx);
  } else if (name.includes("dragao") || name.includes("dragon")) {
    drawDragon(ctx);
  } else if (name.includes("esqueleto") || name.includes("skeleton")) {
    drawSkeleton(ctx);
  } else if (name.includes("lobo") || name.includes("wolf")) {
    drawWolf(ctx);
  } else if (name.includes("slime")) {
    drawSlime(ctx);
  } else if (name.includes("orc") || name.includes("ogro")) {
    drawOrc(ctx);
  } else if (name.includes("fantasma") || name.includes("ghost")) {
    drawGhost(ctx);
  } else if (name.includes("demonio") || name.includes("demon")) {
    drawDemon(ctx);
  } else {
    drawGenericEnemy(ctx);
  }
  
  ctx.restore();
}

function drawGoblin(ctx) {
  ctx.fillStyle = "#4ade80";
  ctx.beginPath();
  ctx.arc(50, 50, 30, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#22c55e";
  ctx.beginPath();
  ctx.moveTo(25, 35);
  ctx.lineTo(10, 20);
  ctx.lineTo(30, 40);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(75, 35);
  ctx.lineTo(90, 20);
  ctx.lineTo(70, 40);
  ctx.fill();
  
  ctx.fillStyle = "#ffff00";
  ctx.beginPath();
  ctx.ellipse(38, 45, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(62, 45, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.ellipse(38, 47, 3, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(62, 47, 3, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#166534";
  ctx.beginPath();
  ctx.ellipse(50, 60, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.moveTo(42, 72);
  ctx.lineTo(45, 80);
  ctx.lineTo(48, 72);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(52, 72);
  ctx.lineTo(55, 80);
  ctx.lineTo(58, 72);
  ctx.fill();
}

function drawDragon(ctx) {
  ctx.fillStyle = "#dc2626";
  ctx.beginPath();
  ctx.ellipse(50, 55, 35, 30, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#b91c1c";
  ctx.beginPath();
  ctx.moveTo(20, 30);
  ctx.lineTo(5, 10);
  ctx.lineTo(15, 35);
  ctx.lineTo(25, 25);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(80, 30);
  ctx.lineTo(95, 10);
  ctx.lineTo(85, 35);
  ctx.lineTo(75, 25);
  ctx.fill();
  
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.ellipse(35, 45, 8, 10, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(65, 45, 8, 10, 0.2, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.ellipse(35, 47, 3, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(65, 47, 3, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#7f1d1d";
  ctx.beginPath();
  ctx.moveTo(40, 70);
  ctx.quadraticCurveTo(50, 85, 60, 70);
  ctx.fill();
  
  ctx.fillStyle = "#f97316";
  ctx.beginPath();
  ctx.moveTo(45, 75);
  ctx.lineTo(50, 90);
  ctx.lineTo(55, 75);
  ctx.fill();
}

function drawSkeleton(ctx) {
  ctx.fillStyle = "#f5f5f5";
  ctx.beginPath();
  ctx.arc(50, 40, 25, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.ellipse(38, 38, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(62, 38, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.arc(38, 40, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(62, 40, 3, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#1a1a1a";
  ctx.beginPath();
  ctx.ellipse(50, 52, 4, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(35, 62);
  ctx.lineTo(65, 62);
  ctx.stroke();
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(38 + i * 5, 60);
    ctx.lineTo(38 + i * 5, 65);
    ctx.stroke();
  }
  
  ctx.fillStyle = "#e5e5e5";
  ctx.fillRect(45, 65, 10, 30);
  ctx.fillRect(30, 70, 40, 8);
}

function drawWolf(ctx) {
  ctx.fillStyle = "#6b7280";
  ctx.beginPath();
  ctx.ellipse(50, 55, 35, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.beginPath();
  ctx.moveTo(25, 40);
  ctx.lineTo(15, 15);
  ctx.lineTo(35, 35);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(75, 40);
  ctx.lineTo(85, 15);
  ctx.lineTo(65, 35);
  ctx.fill();
  
  ctx.fillStyle = "#4b5563";
  ctx.beginPath();
  ctx.ellipse(50, 65, 15, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.ellipse(35, 45, 6, 8, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(65, 45, 6, 8, 0.2, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.ellipse(35, 46, 2, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(65, 46, 2, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#1f2937";
  ctx.beginPath();
  ctx.ellipse(50, 70, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSlime(ctx) {
  const gradient = ctx.createRadialGradient(50, 50, 5, 50, 50, 40);
  gradient.addColorStop(0, "#86efac");
  gradient.addColorStop(1, "#22c55e");
  ctx.fillStyle = gradient;
  
  ctx.beginPath();
  ctx.moveTo(20, 70);
  ctx.quadraticCurveTo(10, 50, 25, 35);
  ctx.quadraticCurveTo(35, 20, 50, 25);
  ctx.quadraticCurveTo(65, 20, 75, 35);
  ctx.quadraticCurveTo(90, 50, 80, 70);
  ctx.quadraticCurveTo(50, 80, 20, 70);
  ctx.fill();
  
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.ellipse(38, 45, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(62, 45, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(40, 47, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(64, 47, 4, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.strokeStyle = "#166534";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(50, 60, 8, 0.2, Math.PI - 0.2);
  ctx.stroke();
}

function drawOrc(ctx) {
  ctx.fillStyle = "#65a30d";
  ctx.beginPath();
  ctx.arc(50, 45, 30, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#4d7c0f";
  ctx.beginPath();
  ctx.ellipse(50, 80, 25, 20, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.moveTo(35, 70);
  ctx.lineTo(30, 58);
  ctx.lineTo(40, 65);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(65, 70);
  ctx.lineTo(70, 58);
  ctx.lineTo(60, 65);
  ctx.fill();
  
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.ellipse(38, 40, 7, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(62, 40, 7, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(38, 42, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(62, 42, 3, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.strokeStyle = "#3f6212";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(30, 28);
  ctx.lineTo(45, 32);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(70, 28);
  ctx.lineTo(55, 32);
  ctx.stroke();
}

function drawGhost(ctx) {
  ctx.fillStyle = "rgba(200, 200, 255, 0.7)";
  ctx.beginPath();
  ctx.arc(50, 40, 30, Math.PI, 0);
  ctx.lineTo(80, 80);
  ctx.quadraticCurveTo(70, 70, 65, 85);
  ctx.quadraticCurveTo(55, 75, 50, 85);
  ctx.quadraticCurveTo(45, 75, 35, 85);
  ctx.quadraticCurveTo(30, 70, 20, 80);
  ctx.lineTo(20, 40);
  ctx.fill();
  
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.ellipse(38, 40, 8, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(62, 40, 8, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(40, 38, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(64, 38, 3, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.ellipse(50, 60, 10, 8, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawDemon(ctx) {
  ctx.fillStyle = "#7f1d1d";
  ctx.beginPath();
  ctx.arc(50, 50, 30, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#450a0a";
  ctx.beginPath();
  ctx.moveTo(25, 35);
  ctx.lineTo(15, 5);
  ctx.lineTo(35, 30);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(75, 35);
  ctx.lineTo(85, 5);
  ctx.lineTo(65, 30);
  ctx.fill();
  
  ctx.fillStyle = "#fbbf24";
  ctx.beginPath();
  ctx.ellipse(38, 45, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(62, 45, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.ellipse(38, 47, 3, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(62, 47, 3, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.moveTo(35, 70);
  ctx.quadraticCurveTo(50, 85, 65, 70);
  ctx.fill();
  
  ctx.fillStyle = "#fff";
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(40 + i * 5, 70);
    ctx.lineTo(42 + i * 5, 78);
    ctx.lineTo(44 + i * 5, 70);
    ctx.fill();
  }
}

function drawGenericEnemy(ctx) {
  ctx.fillStyle = "#6b21a8";
  ctx.beginPath();
  ctx.arc(50, 50, 30, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#ef4444";
  ctx.beginPath();
  ctx.ellipse(35, 45, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(65, 45, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.arc(35, 47, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(65, 47, 3, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(35, 68);
  ctx.quadraticCurveTo(50, 60, 65, 68);
  ctx.stroke();
}

function shadeColor(color, percent) {
  const num = parseInt(color.replace("#", ""), 16);
  const amt = Math.round(2.55 * percent);
  const R = (num >> 16) + amt;
  const G = (num >> 8 & 0x00FF) + amt;
  const B = (num & 0x0000FF) + amt;
  return "#" + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 + (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 + (B < 255 ? B < 1 ? 0 : B : 255)).toString(16).slice(1);
}

module.exports = {
  drawCharacterAvatar,
  drawEnemySprite,
  SKIN_COLORS,
  HAIR_COLORS,
  HAIR_STYLES,
  EYE_COLORS
};
