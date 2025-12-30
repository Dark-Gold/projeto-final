const { createCanvas } = require("canvas");

const SKIN_COLORS = {
  claro: { base: "#FFE0BD", shadow: "#E8C4A0", highlight: "#FFF0E0" },
  medio: { base: "#E0AC69", shadow: "#C4924F", highlight: "#F0C080" },
  moreno: { base: "#C68642", shadow: "#A06830", highlight: "#D8A060" },
  escuro: { base: "#8D5524", shadow: "#6D3D14", highlight: "#A06830" },
  palido: { base: "#FFEFD5", shadow: "#E8D8C0", highlight: "#FFFFF0" }
};

const HAIR_COLORS = {
  preto: { base: "#1a1a1a", shadow: "#000000", highlight: "#333333" },
  castanho: { base: "#4a3728", shadow: "#2a1a10", highlight: "#6a5040" },
  loiro: { base: "#D4A76A", shadow: "#B08850", highlight: "#F0C890" },
  ruivo: { base: "#B55239", shadow: "#8A3020", highlight: "#D07050" },
  branco: { base: "#E8E8E8", shadow: "#C8C8C8", highlight: "#FFFFFF" },
  azul: { base: "#4299e1", shadow: "#2070B0", highlight: "#60B0F0" },
  rosa: { base: "#ec4899", shadow: "#C02070", highlight: "#FF70B0" },
  roxo: { base: "#8b5cf6", shadow: "#6030D0", highlight: "#A080FF" },
  verde: { base: "#22c55e", shadow: "#10A040", highlight: "#40E080" }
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

const CLASS_EQUIPMENT = {
  guerreiro: { 
    primary: "#8B4513", secondary: "#CD853F", armor: true,
    weapon: "sword", armorType: "plate", cape: false
  },
  mago: { 
    primary: "#4B0082", secondary: "#9370DB", armor: false,
    weapon: "staff", armorType: "robe", cape: true
  },
  ladino: { 
    primary: "#2F4F4F", secondary: "#696969", armor: false,
    weapon: "dagger", armorType: "leather", cape: true
  },
  curandeiro: { 
    primary: "#F5F5F5", secondary: "#90EE90", armor: false,
    weapon: "staff", armorType: "robe", cape: false
  },
  arqueiro: { 
    primary: "#228B22", secondary: "#8B4513", armor: false,
    weapon: "bow", armorType: "leather", cape: true
  },
  paladino: { 
    primary: "#C0C0C0", secondary: "#FFD700", armor: true,
    weapon: "sword", armorType: "plate", cape: true
  }
};

function shadeColor(color, percent) {
  const num = parseInt(color.replace("#", ""), 16);
  const amt = Math.round(2.55 * percent);
  const R = Math.max(0, Math.min(255, (num >> 16) + amt));
  const G = Math.max(0, Math.min(255, (num >> 8 & 0x00FF) + amt));
  const B = Math.max(0, Math.min(255, (num & 0x0000FF) + amt));
  return "#" + (0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1);
}

function drawCharacterAvatar(ctx, x, y, size, options) {
  const { gender, skinColor, hairColor, hairStyle, eyeColor, classType } = options;
  const scale = size / 120;
  
  const skin = SKIN_COLORS[skinColor] || SKIN_COLORS.medio;
  const hair = HAIR_COLORS[hairColor] || HAIR_COLORS.castanho;
  const eyes = EYE_COLORS[eyeColor] || EYE_COLORS.castanho;
  const equip = CLASS_EQUIPMENT[classType] || CLASS_EQUIPMENT.guerreiro;
  
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  if (equip.cape) {
    const capeGradient = ctx.createLinearGradient(40, 50, 80, 120);
    capeGradient.addColorStop(0, equip.primary);
    capeGradient.addColorStop(1, shadeColor(equip.primary, -30));
    ctx.fillStyle = capeGradient;
    ctx.beginPath();
    ctx.moveTo(35, 55);
    ctx.quadraticCurveTo(25, 80, 30, 115);
    ctx.lineTo(45, 115);
    ctx.quadraticCurveTo(40, 85, 45, 60);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(85, 55);
    ctx.quadraticCurveTo(95, 80, 90, 115);
    ctx.lineTo(75, 115);
    ctx.quadraticCurveTo(80, 85, 75, 60);
    ctx.closePath();
    ctx.fill();
  }

  if (equip.armorType === "plate") {
    const armorGradient = ctx.createLinearGradient(35, 55, 85, 110);
    armorGradient.addColorStop(0, "#D0D0D0");
    armorGradient.addColorStop(0.3, "#A0A0A0");
    armorGradient.addColorStop(0.7, "#808080");
    armorGradient.addColorStop(1, "#606060");
    ctx.fillStyle = armorGradient;
    
    ctx.beginPath();
    ctx.moveTo(40, 55);
    ctx.lineTo(35, 75);
    ctx.lineTo(30, 110);
    ctx.lineTo(90, 110);
    ctx.lineTo(85, 75);
    ctx.lineTo(80, 55);
    ctx.quadraticCurveTo(60, 50, 40, 55);
    ctx.closePath();
    ctx.fill();
    
    ctx.strokeStyle = "#404040";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    
    ctx.fillStyle = equip.secondary;
    ctx.beginPath();
    ctx.moveTo(50, 60);
    ctx.lineTo(60, 95);
    ctx.lineTo(70, 60);
    ctx.closePath();
    ctx.fill();
    
    ctx.fillStyle = "#808080";
    ctx.fillRect(32, 55, 8, 25);
    ctx.fillRect(80, 55, 8, 25);
  } else if (equip.armorType === "robe") {
    const robeGradient = ctx.createLinearGradient(35, 55, 85, 115);
    robeGradient.addColorStop(0, equip.primary);
    robeGradient.addColorStop(1, shadeColor(equip.primary, -40));
    ctx.fillStyle = robeGradient;
    
    ctx.beginPath();
    ctx.moveTo(42, 55);
    ctx.lineTo(35, 115);
    ctx.lineTo(85, 115);
    ctx.lineTo(78, 55);
    ctx.quadraticCurveTo(60, 50, 42, 55);
    ctx.closePath();
    ctx.fill();
    
    ctx.strokeStyle = equip.secondary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(45, 58);
    ctx.lineTo(60, 115);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(75, 58);
    ctx.lineTo(60, 115);
    ctx.stroke();
    
    ctx.fillStyle = equip.secondary;
    ctx.beginPath();
    ctx.arc(60, 65, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(60, 80, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(60, 92, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const leatherGradient = ctx.createLinearGradient(35, 55, 85, 110);
    leatherGradient.addColorStop(0, "#8B4513");
    leatherGradient.addColorStop(0.5, "#6B3510");
    leatherGradient.addColorStop(1, "#4B2508");
    ctx.fillStyle = leatherGradient;
    
    ctx.beginPath();
    ctx.moveTo(42, 55);
    ctx.lineTo(38, 110);
    ctx.lineTo(82, 110);
    ctx.lineTo(78, 55);
    ctx.quadraticCurveTo(60, 52, 42, 55);
    ctx.closePath();
    ctx.fill();
    
    ctx.strokeStyle = "#3B1800";
    ctx.lineWidth = 1;
    ctx.stroke();
    
    ctx.strokeStyle = "#CD853F";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, 70);
    ctx.lineTo(80, 70);
    ctx.stroke();
    
    ctx.fillStyle = "#CD853F";
    ctx.fillRect(55, 68, 10, 6);
  }

  ctx.fillStyle = skin.base;
  ctx.beginPath();
  ctx.ellipse(60, 35, 22, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = skin.shadow;
  ctx.beginPath();
  ctx.ellipse(60, 40, 18, 8, 0, 0.2, Math.PI - 0.2);
  ctx.fill();
  
  ctx.fillStyle = skin.highlight;
  ctx.beginPath();
  ctx.ellipse(55, 25, 8, 5, -0.3, 0, Math.PI * 2);
  ctx.fill();

  const style = hairStyle || "curto";
  
  if (style !== "careca") {
    ctx.fillStyle = hair.base;
    
    if (style === "curto") {
      ctx.beginPath();
      ctx.arc(60, 28, 24, Math.PI, 0);
      ctx.quadraticCurveTo(85, 35, 82, 40);
      ctx.quadraticCurveTo(75, 38, 60, 35);
      ctx.quadraticCurveTo(45, 38, 38, 40);
      ctx.quadraticCurveTo(35, 35, 36, 28);
      ctx.closePath();
      ctx.fill();
      
      ctx.fillStyle = hair.shadow;
      ctx.beginPath();
      ctx.arc(60, 25, 20, Math.PI + 0.3, -0.3);
      ctx.closePath();
      ctx.fill();
    } else if (style === "longo") {
      ctx.beginPath();
      ctx.arc(60, 28, 24, Math.PI, 0);
      ctx.fill();
      
      ctx.beginPath();
      ctx.moveTo(36, 28);
      ctx.quadraticCurveTo(30, 50, 32, 85);
      ctx.quadraticCurveTo(35, 90, 40, 85);
      ctx.quadraticCurveTo(38, 55, 42, 35);
      ctx.closePath();
      ctx.fill();
      
      ctx.beginPath();
      ctx.moveTo(84, 28);
      ctx.quadraticCurveTo(90, 50, 88, 85);
      ctx.quadraticCurveTo(85, 90, 80, 85);
      ctx.quadraticCurveTo(82, 55, 78, 35);
      ctx.closePath();
      ctx.fill();
      
      ctx.fillStyle = hair.highlight;
      ctx.beginPath();
      ctx.ellipse(50, 20, 10, 6, -0.3, 0, Math.PI);
      ctx.fill();
    } else if (style === "cacheado") {
      for (let i = 0; i < 10; i++) {
        const angle = Math.PI + (i / 10) * Math.PI;
        const cx = 60 + Math.cos(angle) * 26;
        const cy = 30 + Math.sin(angle) * 18;
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      
      ctx.fillStyle = hair.highlight;
      for (let i = 0; i < 5; i++) {
        const angle = Math.PI + 0.2 + (i / 5) * (Math.PI - 0.4);
        const cx = 60 + Math.cos(angle) * 22;
        const cy = 28 + Math.sin(angle) * 14;
        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (style === "rabo") {
      ctx.beginPath();
      ctx.arc(60, 28, 24, Math.PI, 0);
      ctx.fill();
      
      ctx.beginPath();
      ctx.moveTo(60, 8);
      ctx.quadraticCurveTo(85, 5, 95, 25);
      ctx.quadraticCurveTo(100, 45, 92, 65);
      ctx.quadraticCurveTo(88, 55, 88, 40);
      ctx.quadraticCurveTo(85, 20, 60, 18);
      ctx.closePath();
      ctx.fill();
      
      ctx.fillStyle = hair.secondary || hair.highlight;
      ctx.beginPath();
      ctx.arc(93, 25, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === "moicano") {
      ctx.beginPath();
      ctx.moveTo(45, 28);
      ctx.lineTo(48, 0);
      ctx.lineTo(55, 5);
      ctx.lineTo(60, -5);
      ctx.lineTo(65, 5);
      ctx.lineTo(72, 0);
      ctx.lineTo(75, 28);
      ctx.quadraticCurveTo(60, 25, 45, 28);
      ctx.closePath();
      ctx.fill();
      
      ctx.fillStyle = hair.highlight;
      ctx.beginPath();
      ctx.moveTo(52, 15);
      ctx.lineTo(55, 5);
      ctx.lineTo(58, 15);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.ellipse(50, 35, 7, 9, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(70, 35, 7, 9, 0.1, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = eyes;
  ctx.beginPath();
  ctx.ellipse(50, 36, 4, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(70, 36, 4, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.arc(50, 37, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(70, 37, 2, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(48, 34, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(68, 34, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = hair.shadow;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(42, 28);
  ctx.quadraticCurveTo(47, 26, 52, 28);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(68, 28);
  ctx.quadraticCurveTo(73, 26, 78, 28);
  ctx.stroke();

  if (gender === "feminino") {
    ctx.fillStyle = "rgba(255, 150, 150, 0.4)";
    ctx.beginPath();
    ctx.ellipse(42, 42, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(78, 42, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.strokeStyle = "#E57373";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(54, 50);
    ctx.quadraticCurveTo(60, 54, 66, 50);
    ctx.stroke();
    
    ctx.fillStyle = "#E57373";
    ctx.beginPath();
    ctx.ellipse(60, 52, 4, 2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = skin.shadow;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(55, 50);
    ctx.lineTo(65, 50);
    ctx.stroke();
  }

  ctx.fillStyle = skin.shadow;
  ctx.beginPath();
  ctx.ellipse(60, 45, 3, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = skin.base;
  ctx.beginPath();
  ctx.ellipse(60, 44, 2.5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  if (equip.weapon === "sword") {
    ctx.fillStyle = "#C0C0C0";
    ctx.fillRect(90, 50, 4, 40);
    ctx.fillStyle = "#FFD700";
    ctx.fillRect(86, 48, 12, 6);
    ctx.fillStyle = "#8B4513";
    ctx.fillRect(89, 90, 6, 12);
  } else if (equip.weapon === "staff") {
    ctx.fillStyle = "#8B4513";
    ctx.fillRect(92, 30, 5, 80);
    ctx.fillStyle = equip.secondary;
    ctx.beginPath();
    ctx.arc(94, 25, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(94, 25, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (equip.weapon === "bow") {
    ctx.strokeStyle = "#8B4513";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(95, 60, 25, -Math.PI * 0.4, Math.PI * 0.4);
    ctx.stroke();
    ctx.strokeStyle = "#D2B48C";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(95, 35);
    ctx.lineTo(95, 85);
    ctx.stroke();
  } else if (equip.weapon === "dagger") {
    ctx.fillStyle = "#C0C0C0";
    ctx.beginPath();
    ctx.moveTo(92, 55);
    ctx.lineTo(100, 75);
    ctx.lineTo(95, 75);
    ctx.lineTo(90, 60);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#2F4F4F";
    ctx.fillRect(88, 75, 8, 10);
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
    drawDetailedGoblin(ctx);
  } else if (name.includes("dragao") || name.includes("dragon") || name.includes("dragão")) {
    drawDetailedDragon(ctx);
  } else if (name.includes("esqueleto") || name.includes("skeleton")) {
    drawDetailedSkeleton(ctx);
  } else if (name.includes("lobo") || name.includes("wolf")) {
    drawDetailedWolf(ctx);
  } else if (name.includes("slime")) {
    drawDetailedSlime(ctx);
  } else if (name.includes("orc") || name.includes("ogro")) {
    drawDetailedOrc(ctx);
  } else if (name.includes("fantasma") || name.includes("ghost") || name.includes("espectro")) {
    drawDetailedGhost(ctx);
  } else if (name.includes("demonio") || name.includes("demon") || name.includes("demônio") || name.includes("sombra")) {
    drawDetailedDemon(ctx);
  } else if (name.includes("troll")) {
    drawDetailedTroll(ctx);
  } else if (name.includes("vampiro") || name.includes("vampire")) {
    drawDetailedVampire(ctx);
  } else {
    drawDetailedDemon(ctx);
  }
  
  ctx.restore();
}

function drawDetailedGoblin(ctx) {
  ctx.fillStyle = "#3d5c3d";
  ctx.beginPath();
  ctx.moveTo(35, 70);
  ctx.lineTo(30, 100);
  ctx.lineTo(70, 100);
  ctx.lineTo(65, 70);
  ctx.closePath();
  ctx.fill();
  
  ctx.fillStyle = "#8B4513";
  ctx.fillRect(42, 75, 16, 8);

  const skinGradient = ctx.createRadialGradient(50, 45, 5, 50, 45, 28);
  skinGradient.addColorStop(0, "#7CFC00");
  skinGradient.addColorStop(0.7, "#4ade80");
  skinGradient.addColorStop(1, "#2d8a2d");
  ctx.fillStyle = skinGradient;
  ctx.beginPath();
  ctx.ellipse(50, 45, 25, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#2d8a2d";
  ctx.beginPath();
  ctx.moveTo(22, 35);
  ctx.quadraticCurveTo(5, 15, 15, 10);
  ctx.quadraticCurveTo(25, 15, 28, 38);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(78, 35);
  ctx.quadraticCurveTo(95, 15, 85, 10);
  ctx.quadraticCurveTo(75, 15, 72, 38);
  ctx.closePath();
  ctx.fill();
  
  ctx.fillStyle = "#FFB6C1";
  ctx.beginPath();
  ctx.ellipse(18, 28, 4, 6, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(82, 28, 4, 6, 0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#FFFF00";
  ctx.beginPath();
  ctx.ellipse(38, 40, 10, 12, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(62, 40, 10, 12, 0.1, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.ellipse(38, 42, 4, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(62, 42, 4, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#FF0000";
  ctx.beginPath();
  ctx.arc(37, 39, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(61, 39, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#1a4d1a";
  ctx.beginPath();
  ctx.ellipse(50, 58, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0d260d";
  ctx.beginPath();
  ctx.ellipse(50, 59, 4, 2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#FFFFF0";
  ctx.beginPath();
  ctx.moveTo(40, 68);
  ctx.lineTo(42, 78);
  ctx.lineTo(44, 68);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(56, 68);
  ctx.lineTo(58, 78);
  ctx.lineTo(60, 68);
  ctx.fill();

  ctx.fillStyle = "#654321";
  ctx.fillRect(75, 45, 5, 45);
  ctx.fillStyle = "#808080";
  ctx.beginPath();
  ctx.moveTo(75, 45);
  ctx.lineTo(95, 35);
  ctx.lineTo(95, 55);
  ctx.lineTo(75, 50);
  ctx.closePath();
  ctx.fill();
}

function drawDetailedDragon(ctx) {
  ctx.fillStyle = "#8B0000";
  ctx.beginPath();
  ctx.moveTo(15, 45);
  ctx.quadraticCurveTo(-10, 30, 0, 60);
  ctx.quadraticCurveTo(10, 80, 30, 65);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(85, 45);
  ctx.quadraticCurveTo(110, 30, 100, 60);
  ctx.quadraticCurveTo(90, 80, 70, 65);
  ctx.closePath();
  ctx.fill();

  const bodyGradient = ctx.createRadialGradient(50, 55, 10, 50, 55, 40);
  bodyGradient.addColorStop(0, "#FF4500");
  bodyGradient.addColorStop(0.6, "#DC143C");
  bodyGradient.addColorStop(1, "#8B0000");
  ctx.fillStyle = bodyGradient;
  ctx.beginPath();
  ctx.ellipse(50, 55, 38, 32, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#FFD700";
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.ellipse(30 + i * 8, 65, 5, 8, 0, 0, Math.PI);
    ctx.fill();
  }

  ctx.fillStyle = "#8B0000";
  ctx.beginPath();
  ctx.moveTo(35, 30);
  ctx.lineTo(25, 0);
  ctx.lineTo(40, 15);
  ctx.lineTo(35, 25);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(65, 30);
  ctx.lineTo(75, 0);
  ctx.lineTo(60, 15);
  ctx.lineTo(65, 25);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#FFD700";
  ctx.beginPath();
  ctx.ellipse(35, 45, 10, 12, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(65, 45, 10, 12, 0.2, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.ellipse(35, 47, 3, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(65, 47, 3, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#4B0000";
  ctx.beginPath();
  ctx.ellipse(50, 65, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(47, 65, 2, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(53, 65, 2, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#4B0000";
  ctx.beginPath();
  ctx.moveTo(35, 78);
  ctx.quadraticCurveTo(50, 95, 65, 78);
  ctx.closePath();
  ctx.fill();
  
  ctx.fillStyle = "#FF4500";
  ctx.beginPath();
  ctx.moveTo(42, 82);
  ctx.lineTo(50, 100);
  ctx.lineTo(58, 82);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#FFD700";
  ctx.beginPath();
  ctx.moveTo(46, 82);
  ctx.lineTo(50, 92);
  ctx.lineTo(54, 82);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#FFFFF0";
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(38 + i * 6, 75);
    ctx.lineTo(40 + i * 6, 82);
    ctx.lineTo(42 + i * 6, 75);
    ctx.fill();
  }
}

function drawDetailedSkeleton(ctx) {
  ctx.fillStyle = "#F5F5DC";
  ctx.beginPath();
  ctx.arc(50, 35, 28, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#E8E8D0";
  ctx.beginPath();
  ctx.arc(50, 38, 22, 0.5, Math.PI - 0.5);
  ctx.fill();

  ctx.fillStyle = "#1a1a1a";
  ctx.beginPath();
  ctx.ellipse(38, 32, 10, 14, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(62, 32, 10, 14, 0.1, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#FF0000";
  ctx.beginPath();
  ctx.arc(38, 35, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(62, 35, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#FF6666";
  ctx.beginPath();
  ctx.arc(37, 33, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(61, 33, 1.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#1a1a1a";
  ctx.beginPath();
  ctx.ellipse(50, 48, 5, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#1a1a1a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(35, 58);
  ctx.lineTo(65, 58);
  ctx.stroke();
  
  ctx.fillStyle = "#F5F5DC";
  for (let i = 0; i < 7; i++) {
    ctx.fillRect(36 + i * 4, 56, 3, 6);
  }

  ctx.fillStyle = "#E8E8D0";
  ctx.fillRect(45, 63, 10, 8);

  ctx.fillStyle = "#F5F5DC";
  ctx.beginPath();
  ctx.moveTo(45, 70);
  ctx.lineTo(40, 100);
  ctx.lineTo(48, 100);
  ctx.lineTo(50, 75);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(55, 70);
  ctx.lineTo(60, 100);
  ctx.lineTo(52, 100);
  ctx.lineTo(50, 75);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = "#F5F5DC";
    ctx.beginPath();
    ctx.ellipse(50, 72 + i * 8, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#D0D0C0";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  ctx.fillStyle = "#808080";
  ctx.beginPath();
  ctx.moveTo(75, 40);
  ctx.lineTo(100, 25);
  ctx.lineTo(100, 35);
  ctx.lineTo(75, 50);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#A0A0A0";
  ctx.fillRect(73, 35, 4, 60);
}

function drawDetailedWolf(ctx) {
  const furGradient = ctx.createRadialGradient(50, 55, 10, 50, 55, 40);
  furGradient.addColorStop(0, "#808080");
  furGradient.addColorStop(0.7, "#5a5a5a");
  furGradient.addColorStop(1, "#3a3a3a");
  ctx.fillStyle = furGradient;
  ctx.beginPath();
  ctx.ellipse(50, 55, 38, 28, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#4a4a4a";
  ctx.beginPath();
  ctx.moveTo(22, 40);
  ctx.lineTo(10, 10);
  ctx.lineTo(25, 25);
  ctx.lineTo(32, 38);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(78, 40);
  ctx.lineTo(90, 10);
  ctx.lineTo(75, 25);
  ctx.lineTo(68, 38);
  ctx.closePath();
  ctx.fill();
  
  ctx.fillStyle = "#FFB6C1";
  ctx.beginPath();
  ctx.moveTo(22, 35);
  ctx.lineTo(16, 18);
  ctx.lineTo(26, 32);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(78, 35);
  ctx.lineTo(84, 18);
  ctx.lineTo(74, 32);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#C0C0C0";
  ctx.beginPath();
  ctx.ellipse(50, 68, 18, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#FFD700";
  ctx.beginPath();
  ctx.ellipse(35, 42, 8, 10, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(65, 42, 8, 10, 0.2, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.ellipse(35, 44, 3, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(65, 44, 3, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#1a1a1a";
  ctx.beginPath();
  ctx.ellipse(50, 72, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#333333";
  ctx.beginPath();
  ctx.ellipse(50, 71, 5, 3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#2a2a2a";
  ctx.beginPath();
  ctx.moveTo(35, 82);
  ctx.quadraticCurveTo(50, 95, 65, 82);
  ctx.closePath();
  ctx.fill();
  
  ctx.fillStyle = "#FFFFF0";
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(38 + i * 5, 80);
    ctx.lineTo(40 + i * 5, 88);
    ctx.lineTo(42 + i * 5, 80);
    ctx.fill();
  }
  
  ctx.fillStyle = "#FF6B6B";
  ctx.beginPath();
  ctx.ellipse(50, 88, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawDetailedSlime(ctx) {
  const slimeGradient = ctx.createRadialGradient(50, 50, 5, 50, 50, 45);
  slimeGradient.addColorStop(0, "rgba(150, 255, 200, 0.9)");
  slimeGradient.addColorStop(0.5, "rgba(80, 200, 120, 0.8)");
  slimeGradient.addColorStop(1, "rgba(34, 139, 34, 0.7)");
  ctx.fillStyle = slimeGradient;
  
  ctx.beginPath();
  ctx.moveTo(15, 75);
  ctx.quadraticCurveTo(5, 45, 20, 30);
  ctx.quadraticCurveTo(35, 15, 50, 20);
  ctx.quadraticCurveTo(65, 15, 80, 30);
  ctx.quadraticCurveTo(95, 45, 85, 75);
  ctx.quadraticCurveTo(50, 90, 15, 75);
  ctx.fill();

  ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
  ctx.beginPath();
  ctx.ellipse(35, 35, 12, 8, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(65, 30, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.ellipse(38, 45, 10, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(62, 45, 10, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.arc(40, 48, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(64, 48, 5, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#FFFFFF";
  ctx.beginPath();
  ctx.arc(38, 45, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(62, 45, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#228B22";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(50, 62, 12, 0.3, Math.PI - 0.3);
  ctx.stroke();

  ctx.fillStyle = "rgba(34, 139, 34, 0.5)";
  ctx.beginPath();
  ctx.ellipse(25, 80, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(75, 82, 6, 4, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawDetailedOrc(ctx) {
  ctx.fillStyle = "#4a5d23";
  ctx.beginPath();
  ctx.moveTo(30, 65);
  ctx.lineTo(25, 100);
  ctx.lineTo(75, 100);
  ctx.lineTo(70, 65);
  ctx.closePath();
  ctx.fill();
  
  ctx.fillStyle = "#8B4513";
  ctx.fillRect(35, 70, 30, 10);
  ctx.fillStyle = "#FFD700";
  ctx.fillRect(47, 72, 6, 6);

  const skinGradient = ctx.createRadialGradient(50, 40, 5, 50, 40, 32);
  skinGradient.addColorStop(0, "#7CCD7C");
  skinGradient.addColorStop(0.7, "#65a30d");
  skinGradient.addColorStop(1, "#4d7c0f");
  ctx.fillStyle = skinGradient;
  ctx.beginPath();
  ctx.ellipse(50, 40, 30, 35, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#FFFFF0";
  ctx.beginPath();
  ctx.moveTo(32, 62);
  ctx.lineTo(28, 48);
  ctx.lineTo(36, 58);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(68, 62);
  ctx.lineTo(72, 48);
  ctx.lineTo(64, 58);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#FF4444";
  ctx.beginPath();
  ctx.ellipse(38, 35, 9, 11, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(62, 35, 9, 11, 0.1, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.arc(38, 37, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(62, 37, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#3d5c3d";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(28, 22);
  ctx.lineTo(42, 28);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(72, 22);
  ctx.lineTo(58, 28);
  ctx.stroke();

  ctx.fillStyle = "#3d5c3d";
  ctx.beginPath();
  ctx.ellipse(50, 52, 10, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#808080";
  ctx.fillRect(78, 30, 6, 65);
  ctx.fillStyle = "#606060";
  ctx.beginPath();
  ctx.moveTo(78, 30);
  ctx.lineTo(100, 15);
  ctx.lineTo(100, 45);
  ctx.lineTo(84, 40);
  ctx.closePath();
  ctx.fill();
}

function drawDetailedGhost(ctx) {
  const ghostGradient = ctx.createRadialGradient(50, 45, 10, 50, 45, 50);
  ghostGradient.addColorStop(0, "rgba(220, 220, 255, 0.9)");
  ghostGradient.addColorStop(0.5, "rgba(180, 180, 240, 0.7)");
  ghostGradient.addColorStop(1, "rgba(150, 150, 220, 0.4)");
  ctx.fillStyle = ghostGradient;
  
  ctx.beginPath();
  ctx.arc(50, 40, 32, Math.PI, 0);
  ctx.lineTo(82, 85);
  ctx.quadraticCurveTo(72, 75, 68, 90);
  ctx.quadraticCurveTo(60, 80, 55, 92);
  ctx.quadraticCurveTo(48, 82, 45, 92);
  ctx.quadraticCurveTo(40, 80, 32, 90);
  ctx.quadraticCurveTo(28, 75, 18, 85);
  ctx.lineTo(18, 40);
  ctx.fill();

  ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
  ctx.beginPath();
  ctx.ellipse(35, 30, 10, 6, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.ellipse(38, 40, 10, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(62, 40, 10, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#4169E1";
  ctx.beginPath();
  ctx.arc(40, 38, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(64, 38, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.ellipse(50, 60, 12, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(150, 150, 220, 0.3)";
  ctx.beginPath();
  ctx.ellipse(20, 50, 8, 15, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(80, 55, 8, 12, 0.3, 0, Math.PI * 2);
  ctx.fill();
}

function drawDetailedDemon(ctx) {
  const bodyGradient = ctx.createRadialGradient(50, 50, 10, 50, 50, 40);
  bodyGradient.addColorStop(0, "#8B0000");
  bodyGradient.addColorStop(0.6, "#5C0000");
  bodyGradient.addColorStop(1, "#2B0000");
  ctx.fillStyle = bodyGradient;
  ctx.beginPath();
  ctx.ellipse(50, 50, 35, 38, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#2B0000";
  ctx.beginPath();
  ctx.moveTo(28, 30);
  ctx.quadraticCurveTo(15, 0, 25, -5);
  ctx.quadraticCurveTo(35, 5, 35, 25);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(72, 30);
  ctx.quadraticCurveTo(85, 0, 75, -5);
  ctx.quadraticCurveTo(65, 5, 65, 25);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#FFD700";
  ctx.beginPath();
  ctx.ellipse(38, 42, 10, 12, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(62, 42, 10, 12, 0.1, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.ellipse(38, 44, 4, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(62, 44, 4, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#FF0000";
  ctx.beginPath();
  ctx.arc(37, 41, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(61, 41, 2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.moveTo(35, 72);
  ctx.quadraticCurveTo(50, 90, 65, 72);
  ctx.closePath();
  ctx.fill();
  
  ctx.fillStyle = "#FFFFF0";
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(38 + i * 5, 70);
    ctx.lineTo(40 + i * 5, 80);
    ctx.lineTo(42 + i * 5, 70);
    ctx.fill();
  }
  
  ctx.fillStyle = "#FF4500";
  ctx.beginPath();
  ctx.ellipse(50, 78, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#FF4500";
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(15 + i * 8, 60 + Math.sin(i) * 5, 4 + i, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(85 - i * 8, 60 + Math.sin(i) * 5, 4 + i, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDetailedTroll(ctx) {
  const skinGradient = ctx.createRadialGradient(50, 50, 10, 50, 50, 45);
  skinGradient.addColorStop(0, "#6B8E23");
  skinGradient.addColorStop(0.7, "#556B2F");
  skinGradient.addColorStop(1, "#3B5323");
  ctx.fillStyle = skinGradient;
  ctx.beginPath();
  ctx.ellipse(50, 50, 40, 45, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#3B5323";
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.ellipse(20 + i * 15, 15 + (i % 2) * 5, 5, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#FFFF00";
  ctx.beginPath();
  ctx.ellipse(35, 40, 8, 10, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(65, 40, 8, 10, 0.2, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.arc(35, 42, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(65, 42, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#4a5d23";
  ctx.beginPath();
  ctx.ellipse(50, 60, 15, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#2B3B13";
  ctx.beginPath();
  ctx.moveTo(30, 78);
  ctx.quadraticCurveTo(50, 100, 70, 78);
  ctx.closePath();
  ctx.fill();
  
  ctx.fillStyle = "#FFFFF0";
  ctx.beginPath();
  ctx.moveTo(35, 75);
  ctx.lineTo(32, 90);
  ctx.lineTo(40, 78);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(65, 75);
  ctx.lineTo(68, 90);
  ctx.lineTo(60, 78);
  ctx.fill();
}

function drawDetailedVampire(ctx) {
  ctx.fillStyle = "#1a1a2e";
  ctx.beginPath();
  ctx.moveTo(20, 50);
  ctx.quadraticCurveTo(10, 30, 25, 25);
  ctx.lineTo(50, 55);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(80, 50);
  ctx.quadraticCurveTo(90, 30, 75, 25);
  ctx.lineTo(50, 55);
  ctx.closePath();
  ctx.fill();
  
  ctx.fillStyle = "#4B0082";
  ctx.beginPath();
  ctx.moveTo(22, 48);
  ctx.quadraticCurveTo(15, 32, 27, 28);
  ctx.lineTo(48, 52);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(78, 48);
  ctx.quadraticCurveTo(85, 32, 73, 28);
  ctx.lineTo(52, 52);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#1a1a2e";
  ctx.beginPath();
  ctx.moveTo(35, 60);
  ctx.lineTo(25, 100);
  ctx.lineTo(75, 100);
  ctx.lineTo(65, 60);
  ctx.closePath();
  ctx.fill();

  const skinGradient = ctx.createRadialGradient(50, 38, 5, 50, 38, 25);
  skinGradient.addColorStop(0, "#F5F5F5");
  skinGradient.addColorStop(0.7, "#E8E8E8");
  skinGradient.addColorStop(1, "#D0D0D0");
  ctx.fillStyle = skinGradient;
  ctx.beginPath();
  ctx.ellipse(50, 38, 22, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#1a1a1a";
  ctx.beginPath();
  ctx.arc(50, 25, 24, Math.PI, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(26, 25);
  ctx.quadraticCurveTo(35, 35, 40, 38);
  ctx.lineTo(38, 32);
  ctx.quadraticCurveTo(32, 28, 26, 25);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(74, 25);
  ctx.quadraticCurveTo(65, 35, 60, 38);
  ctx.lineTo(62, 32);
  ctx.quadraticCurveTo(68, 28, 74, 25);
  ctx.fill();

  ctx.fillStyle = "#FF0000";
  ctx.beginPath();
  ctx.ellipse(40, 35, 6, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(60, 35, 6, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#000000";
  ctx.beginPath();
  ctx.ellipse(40, 36, 2, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(60, 36, 2, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#8B0000";
  ctx.beginPath();
  ctx.moveTo(42, 52);
  ctx.quadraticCurveTo(50, 58, 58, 52);
  ctx.quadraticCurveTo(50, 55, 42, 52);
  ctx.fill();
  
  ctx.fillStyle = "#FFFFF0";
  ctx.beginPath();
  ctx.moveTo(44, 52);
  ctx.lineTo(42, 60);
  ctx.lineTo(46, 53);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(56, 52);
  ctx.lineTo(58, 60);
  ctx.lineTo(54, 53);
  ctx.fill();
}

module.exports = {
  drawCharacterAvatar,
  drawEnemySprite,
  SKIN_COLORS,
  HAIR_COLORS,
  EYE_COLORS
};
