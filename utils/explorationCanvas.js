const { createCanvas } = require("canvas");
const fs = require("fs");
const path = require("path");

const EXPLORE_DIR = path.join(__dirname, "../data/explorations");
if (!fs.existsSync(EXPLORE_DIR)) {
  fs.mkdirSync(EXPLORE_DIR, { recursive: true });
}

const SCENARIO_THEMES = {
  medieval: {
    skyTop: "#0a0a1a",
    skyMid: "#1a1a3a",
    skyBottom: "#2a3a5a",
    groundFar: "#1a2a1a",
    groundMid: "#0d1f0d",
    groundNear: "#081408",
    accent: "#ffd700",
    accent2: "#ff9500",
    water: "#1a4a6a",
    fog: "rgba(100, 150, 200, 0.15)",
    mood: "mystical"
  },
  espacial: {
    skyTop: "#000008",
    skyMid: "#050515",
    skyBottom: "#0a0a25",
    groundFar: "#15152a",
    groundMid: "#0d0d1f",
    groundNear: "#080812",
    accent: "#00ffff",
    accent2: "#ff00ff",
    water: "#1a1a4a",
    fog: "rgba(100, 100, 255, 0.1)",
    mood: "cosmic"
  },
  apocalipse: {
    skyTop: "#1a0808",
    skyMid: "#2a1515",
    skyBottom: "#3a2020",
    groundFar: "#1a1515",
    groundMid: "#151010",
    groundNear: "#0a0808",
    accent: "#ff4500",
    accent2: "#ff8c00",
    water: "#3a2a1a",
    fog: "rgba(255, 100, 50, 0.12)",
    mood: "desolate"
  },
  cyberpunk: {
    skyTop: "#05051a",
    skyMid: "#0a0a2a",
    skyBottom: "#15153a",
    groundFar: "#1a1a30",
    groundMid: "#151528",
    groundNear: "#0a0a18",
    accent: "#ff00ff",
    accent2: "#00ffff",
    water: "#1a1a3a",
    fog: "rgba(255, 0, 255, 0.08)",
    mood: "neon"
  },
  pirata: {
    skyTop: "#0a1a2a",
    skyMid: "#1a3a5a",
    skyBottom: "#2a5a7a",
    groundFar: "#1a4a6a",
    groundMid: "#0d3a54",
    groundNear: "#062a3d",
    accent: "#ffd700",
    accent2: "#ff8c00",
    water: "#0a3050",
    fog: "rgba(150, 200, 255, 0.15)",
    mood: "oceanic"
  }
};

function noise2D(x, y) {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

function smoothNoise(x, y, scale) {
  const sx = x / scale;
  const sy = y / scale;
  const x0 = Math.floor(sx);
  const y0 = Math.floor(sy);
  const fx = sx - x0;
  const fy = sy - y0;
  
  const v00 = noise2D(x0, y0);
  const v10 = noise2D(x0 + 1, y0);
  const v01 = noise2D(x0, y0 + 1);
  const v11 = noise2D(x0 + 1, y0 + 1);
  
  const i1 = v00 * (1 - fx) + v10 * fx;
  const i2 = v01 * (1 - fx) + v11 * fx;
  
  return i1 * (1 - fy) + i2 * fy;
}

function drawDetailedSky(ctx, width, height, theme) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height * 0.65);
  gradient.addColorStop(0, theme.skyTop);
  gradient.addColorStop(0.4, theme.skyMid);
  gradient.addColorStop(1, theme.skyBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  
  for (let i = 0; i < 150; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height * 0.5;
    const brightness = 0.3 + Math.random() * 0.7;
    const size = 0.5 + Math.random() * 1.5;
    
    if (Math.random() > 0.9) {
      ctx.fillStyle = `rgba(255, 255, 255, ${brightness})`;
      ctx.beginPath();
      for (let j = 0; j < 4; j++) {
        const angle = (j * Math.PI) / 2;
        const len = size * 2;
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = `rgba(255, 255, 255, ${brightness * 0.8})`;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawClouds(ctx, width, height, theme) {
  for (let layer = 0; layer < 3; layer++) {
    const y = 30 + layer * 40;
    const alpha = 0.08 - layer * 0.02;
    
    for (let i = 0; i < 8; i++) {
      const x = (i / 8) * width + Math.random() * 100 - 50;
      const cloudWidth = 80 + Math.random() * 120;
      const cloudHeight = 20 + Math.random() * 30;
      
      const cloudGrad = ctx.createRadialGradient(x, y, 0, x, y, cloudWidth);
      cloudGrad.addColorStop(0, `rgba(200, 220, 255, ${alpha})`);
      cloudGrad.addColorStop(0.5, `rgba(180, 200, 240, ${alpha * 0.5})`);
      cloudGrad.addColorStop(1, "rgba(180, 200, 240, 0)");
      
      ctx.fillStyle = cloudGrad;
      ctx.beginPath();
      ctx.ellipse(x, y, cloudWidth, cloudHeight, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawDetailedMoon(ctx, x, y, radius, theme) {
  for (let i = 3; i >= 0; i--) {
    const glowRadius = radius * (1 + i * 0.8);
    const alpha = 0.1 - i * 0.02;
    const glowGrad = ctx.createRadialGradient(x, y, 0, x, y, glowRadius);
    glowGrad.addColorStop(0, `rgba(255, 255, 200, ${alpha})`);
    glowGrad.addColorStop(1, "rgba(255, 255, 200, 0)");
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(x, y, glowRadius, 0, Math.PI * 2);
    ctx.fill();
  }
  
  const moonGrad = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, 0, x, y, radius);
  moonGrad.addColorStop(0, "#fffff0");
  moonGrad.addColorStop(0.5, "#f0f0d0");
  moonGrad.addColorStop(1, "#d0d0a0");
  ctx.fillStyle = moonGrad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "rgba(100, 100, 80, 0.3)";
  const craters = [[0.3, -0.2, 0.15], [-0.2, 0.3, 0.1], [0.1, 0.1, 0.08], [-0.3, -0.1, 0.12]];
  craters.forEach(([cx, cy, cr]) => {
    ctx.beginPath();
    ctx.arc(x + cx * radius, y + cy * radius, cr * radius, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawMountainRange(ctx, width, horizonY, layer, theme) {
  const configs = [
    { heightMult: 0.4, color: "rgba(20, 25, 35, 0.9)", detail: 3 },
    { heightMult: 0.3, color: "rgba(30, 35, 45, 0.8)", detail: 2 },
    { heightMult: 0.22, color: "rgba(40, 50, 60, 0.7)", detail: 1 }
  ];
  
  const config = configs[layer];
  ctx.fillStyle = config.color;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  
  let x = 0;
  while (x < width + 50) {
    const baseHeight = horizonY * config.heightMult;
    const variation = smoothNoise(x, layer * 100, 80);
    const height = baseHeight * (0.5 + variation * 0.8);
    
    const peakX = x + 30 + Math.random() * 60;
    
    if (config.detail >= 2) {
      const midX = (x + peakX) / 2;
      ctx.lineTo(midX, horizonY - height * 0.6);
    }
    
    ctx.lineTo(peakX, horizonY - height);
    
    if (config.detail >= 3 && Math.random() > 0.5) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
      ctx.lineTo(peakX + 10, horizonY - height * 0.85);
      ctx.fillStyle = config.color;
    }
    
    x = peakX + 20 + Math.random() * 40;
    ctx.lineTo(x, horizonY - height * 0.3);
  }
  
  ctx.lineTo(width, horizonY);
  ctx.closePath();
  ctx.fill();
}

function drawDetailedTree(ctx, x, y, height, variation) {
  const trunkWidth = height * 0.08;
  const trunkHeight = height * 0.35;
  
  const trunkGrad = ctx.createLinearGradient(x - trunkWidth, y, x + trunkWidth, y);
  trunkGrad.addColorStop(0, "#2a1a0a");
  trunkGrad.addColorStop(0.5, "#3a2515");
  trunkGrad.addColorStop(1, "#2a1a0a");
  ctx.fillStyle = trunkGrad;
  ctx.fillRect(x - trunkWidth / 2, y - trunkHeight, trunkWidth, trunkHeight);
  
  const layers = 4;
  for (let i = layers - 1; i >= 0; i--) {
    const layerY = y - trunkHeight - (i * height * 0.15);
    const layerWidth = (height * 0.4) * (1 - i * 0.15);
    const layerHeight = height * 0.25;
    
    const shade = 20 + i * 15 + variation * 10;
    const foliageGrad = ctx.createLinearGradient(x, layerY, x, layerY - layerHeight);
    foliageGrad.addColorStop(0, `rgb(${shade}, ${shade + 40}, ${shade})`);
    foliageGrad.addColorStop(1, `rgb(${shade - 10}, ${shade + 20}, ${shade - 10})`);
    
    ctx.fillStyle = foliageGrad;
    ctx.beginPath();
    ctx.moveTo(x - layerWidth, layerY);
    ctx.lineTo(x, layerY - layerHeight);
    ctx.lineTo(x + layerWidth, layerY);
    ctx.closePath();
    ctx.fill();
    
    ctx.fillStyle = `rgba(0, 0, 0, 0.2)`;
    ctx.beginPath();
    ctx.moveTo(x, layerY - layerHeight);
    ctx.lineTo(x + layerWidth, layerY);
    ctx.lineTo(x + layerWidth * 0.3, layerY);
    ctx.closePath();
    ctx.fill();
  }
}

function drawForestLayer(ctx, width, y, count, minHeight, maxHeight, alpha) {
  for (let i = 0; i < count; i++) {
    const x = (i / count) * width + (Math.random() - 0.5) * (width / count);
    const height = minHeight + Math.random() * (maxHeight - minHeight);
    const variation = Math.random();
    
    ctx.globalAlpha = alpha;
    drawDetailedTree(ctx, x, y, height, variation);
    ctx.globalAlpha = 1;
  }
}

function drawDetailedCastle(ctx, x, y, theme) {
  const baseWidth = 180;
  const baseHeight = 140;
  
  ctx.fillStyle = "#1a1825";
  ctx.fillRect(x - baseWidth / 2, y - baseHeight, baseWidth, baseHeight);
  
  const stoneGrad = ctx.createLinearGradient(x - baseWidth / 2, y, x + baseWidth / 2, y);
  stoneGrad.addColorStop(0, "#1a1825");
  stoneGrad.addColorStop(0.3, "#252535");
  stoneGrad.addColorStop(0.7, "#252535");
  stoneGrad.addColorStop(1, "#1a1825");
  ctx.fillStyle = stoneGrad;
  ctx.fillRect(x - baseWidth / 2, y - baseHeight, baseWidth, baseHeight);
  
  const towers = [
    { ox: -baseWidth / 2 - 15, h: 180 },
    { ox: baseWidth / 2 - 15, h: 180 },
    { ox: -30, h: 200 },
    { ox: 0, h: 220 }
  ];
  
  towers.forEach(tower => {
    const tx = x + tower.ox;
    const towerWidth = 35;
    
    const towerGrad = ctx.createLinearGradient(tx, y, tx + towerWidth, y);
    towerGrad.addColorStop(0, "#15121f");
    towerGrad.addColorStop(0.5, "#201a2a");
    towerGrad.addColorStop(1, "#15121f");
    ctx.fillStyle = towerGrad;
    ctx.fillRect(tx, y - tower.h, towerWidth, tower.h);
    
    ctx.fillStyle = "#252030";
    ctx.beginPath();
    ctx.moveTo(tx - 5, y - tower.h);
    ctx.lineTo(tx + towerWidth / 2, y - tower.h - 30);
    ctx.lineTo(tx + towerWidth + 5, y - tower.h);
    ctx.closePath();
    ctx.fill();
    
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(tx + i * 7, y - tower.h - 3, 5, 8);
    }
    
    ctx.fillStyle = theme.accent;
    ctx.shadowColor = theme.accent;
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.arc(tx + towerWidth / 2, y - tower.h * 0.6, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  });
  
  ctx.fillStyle = "#0a0810";
  ctx.beginPath();
  ctx.moveTo(x - 20, y);
  ctx.lineTo(x - 20, y - 50);
  ctx.arc(x, y - 50, 20, Math.PI, 0);
  ctx.lineTo(x + 20, y);
  ctx.closePath();
  ctx.fill();
  
  ctx.fillStyle = theme.accent;
  ctx.shadowColor = theme.accent;
  ctx.shadowBlur = 20;
  ctx.fillRect(x - 15, y - 45, 30, 35);
  ctx.shadowBlur = 0;
  
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 6; col++) {
      const winX = x - baseWidth / 2 + 20 + col * 25;
      const winY = y - baseHeight + 20 + row * 35;
      
      if (Math.abs(winX - x) > 25 || winY < y - 60) {
        ctx.fillStyle = Math.random() > 0.4 ? "rgba(255, 200, 100, 0.5)" : "rgba(50, 50, 80, 0.5)";
        ctx.fillRect(winX, winY, 8, 12);
      }
    }
  }
}

function drawGround(ctx, width, height, horizonY, theme) {
  const groundGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  groundGrad.addColorStop(0, theme.groundFar);
  groundGrad.addColorStop(0.4, theme.groundMid);
  groundGrad.addColorStop(1, theme.groundNear);
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, horizonY, width, height - horizonY);
  
  ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
  for (let i = 0; i < 20; i++) {
    const hx = Math.random() * width;
    const hy = horizonY + 10 + Math.random() * (height - horizonY - 20);
    const hw = 30 + Math.random() * 60;
    const hh = 3 + Math.random() * 5;
    
    ctx.beginPath();
    ctx.ellipse(hx, hy, hw, hh, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPath(ctx, width, height, horizonY) {
  ctx.fillStyle = "rgba(80, 60, 40, 0.4)";
  ctx.beginPath();
  ctx.moveTo(width * 0.4, height);
  ctx.quadraticCurveTo(width * 0.45, horizonY + 80, width * 0.5, horizonY + 20);
  ctx.lineTo(width * 0.52, horizonY + 20);
  ctx.quadraticCurveTo(width * 0.55, horizonY + 80, width * 0.6, height);
  ctx.closePath();
  ctx.fill();
}

function drawAtmosphericFog(ctx, width, height, horizonY, theme) {
  for (let i = 0; i < 8; i++) {
    const y = horizonY + i * 30;
    const alpha = 0.08 - i * 0.008;
    
    const fogGrad = ctx.createLinearGradient(0, y, 0, y + 60);
    fogGrad.addColorStop(0, `rgba(150, 180, 200, ${alpha})`);
    fogGrad.addColorStop(1, "rgba(150, 180, 200, 0)");
    ctx.fillStyle = fogGrad;
    ctx.fillRect(0, y, width, 60);
  }
}

function drawLightRays(ctx, width, height, theme) {
  const rayCount = 5;
  const sourceX = width * 0.75;
  const sourceY = height * 0.1;
  
  for (let i = 0; i < rayCount; i++) {
    const angle = -0.3 + (i / rayCount) * 0.6;
    const rayLength = height * 1.2;
    const rayWidth = 30 + Math.random() * 40;
    
    const rayGrad = ctx.createLinearGradient(
      sourceX, sourceY,
      sourceX + Math.sin(angle) * rayLength,
      sourceY + Math.cos(angle) * rayLength
    );
    rayGrad.addColorStop(0, "rgba(255, 255, 200, 0.08)");
    rayGrad.addColorStop(0.5, "rgba(255, 255, 200, 0.03)");
    rayGrad.addColorStop(1, "rgba(255, 255, 200, 0)");
    
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(sourceX, sourceY);
    ctx.lineTo(
      sourceX + Math.sin(angle - 0.05) * rayLength - rayWidth,
      sourceY + Math.cos(angle - 0.05) * rayLength
    );
    ctx.lineTo(
      sourceX + Math.sin(angle + 0.05) * rayLength + rayWidth,
      sourceY + Math.cos(angle + 0.05) * rayLength
    );
    ctx.closePath();
    ctx.fill();
  }
}

function drawFireflies(ctx, width, height, horizonY, theme) {
  for (let i = 0; i < 50; i++) {
    const x = Math.random() * width;
    const y = horizonY - 50 + Math.random() * (height - horizonY + 100);
    const size = 1.5 + Math.random() * 3;
    const brightness = 0.4 + Math.random() * 0.6;
    
    ctx.fillStyle = `rgba(255, 255, 150, ${brightness})`;
    ctx.shadowColor = "#ffff99";
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.shadowColor = "#ffffcc";
    ctx.shadowBlur = 25;
    ctx.beginPath();
    ctx.arc(x, y, size * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
}

function drawNeonBuildings(ctx, width, height, horizonY, theme) {
  const buildings = [];
  for (let i = 0; i < 20; i++) {
    buildings.push({
      x: (i / 20) * width - 20,
      width: 35 + Math.random() * 55,
      height: 100 + Math.random() * 180,
      neonColor: Math.random() > 0.5 ? theme.accent : theme.accent2
    });
  }
  
  buildings.sort((a, b) => a.height - b.height);
  
  buildings.forEach((b, idx) => {
    const bGrad = ctx.createLinearGradient(b.x, horizonY, b.x, horizonY - b.height);
    bGrad.addColorStop(0, "#15152a");
    bGrad.addColorStop(0.5, "#1a1a35");
    bGrad.addColorStop(1, "#0a0a18");
    ctx.fillStyle = bGrad;
    ctx.fillRect(b.x, horizonY - b.height, b.width - 3, b.height);
    
    ctx.strokeStyle = b.neonColor;
    ctx.lineWidth = 2;
    ctx.shadowColor = b.neonColor;
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.moveTo(b.x, horizonY - b.height);
    ctx.lineTo(b.x + b.width - 3, horizonY - b.height);
    ctx.stroke();
    
    if (Math.random() > 0.6) {
      ctx.beginPath();
      ctx.moveTo(b.x + b.width / 2, horizonY - b.height);
      ctx.lineTo(b.x + b.width / 2, horizonY - b.height - 20);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    
    const windowRows = Math.floor(b.height / 18);
    const windowCols = Math.floor(b.width / 10);
    
    for (let row = 0; row < windowRows; row++) {
      for (let col = 0; col < windowCols; col++) {
        const wx = b.x + 4 + col * 10;
        const wy = horizonY - b.height + 8 + row * 18;
        const lit = Math.random() > 0.35;
        
        ctx.fillStyle = lit ? "rgba(255, 220, 150, 0.7)" : "rgba(40, 40, 60, 0.5)";
        ctx.fillRect(wx, wy, 6, 10);
      }
    }
  });
  
  for (let i = 0; i < 15; i++) {
    const x = Math.random() * width;
    const y = horizonY - 50 - Math.random() * 150;
    const w = 60 + Math.random() * 100;
    const h = 20 + Math.random() * 30;
    const color = Math.random() > 0.5 ? theme.accent : theme.accent2;
    
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 30;
    ctx.globalAlpha = 0.15;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }
}

function drawCyberpunkRain(ctx, width, height) {
  ctx.strokeStyle = "rgba(100, 150, 255, 0.25)";
  ctx.lineWidth = 1;
  
  for (let i = 0; i < 200; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const length = 15 + Math.random() * 25;
    
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + length);
    ctx.stroke();
  }
  
  for (let i = 0; i < 10; i++) {
    const x = Math.random() * width;
    const y = height - 10 + Math.random() * 10;
    const radius = 20 + Math.random() * 40;
    
    const reflectGrad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    const color = Math.random() > 0.5 ? "255, 0, 255" : "0, 255, 255";
    reflectGrad.addColorStop(0, `rgba(${color}, 0.15)`);
    reflectGrad.addColorStop(1, `rgba(${color}, 0)`);
    ctx.fillStyle = reflectGrad;
    ctx.beginPath();
    ctx.ellipse(x, y, radius, radius * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDetailedOcean(ctx, width, height, horizonY, theme) {
  const oceanGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  oceanGrad.addColorStop(0, "#1a5070");
  oceanGrad.addColorStop(0.3, "#0d3a54");
  oceanGrad.addColorStop(1, "#051a2a");
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, horizonY, width, height - horizonY);
  
  for (let i = 0; i < 15; i++) {
    const y = horizonY + 15 + i * 18;
    const waveAlpha = 0.25 - i * 0.015;
    
    ctx.strokeStyle = `rgba(200, 230, 255, ${waveAlpha})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    
    for (let x = 0; x <= width; x += 3) {
      const waveY = y + Math.sin((x + i * 40) * 0.015) * (6 + i * 0.5);
      if (x === 0) ctx.moveTo(x, waveY);
      else ctx.lineTo(x, waveY);
    }
    ctx.stroke();
  }
  
  const moonX = width * 0.75;
  const reflectGrad = ctx.createLinearGradient(moonX, horizonY, moonX, height);
  reflectGrad.addColorStop(0, "rgba(255, 255, 200, 0.2)");
  reflectGrad.addColorStop(0.5, "rgba(255, 255, 200, 0.1)");
  reflectGrad.addColorStop(1, "rgba(255, 255, 200, 0)");
  ctx.fillStyle = reflectGrad;
  ctx.fillRect(moonX - 30, horizonY, 60, height - horizonY);
}

function drawDetailedShip(ctx, x, y, theme) {
  ctx.fillStyle = "#2a1810";
  ctx.beginPath();
  ctx.moveTo(x - 60, y);
  ctx.quadraticCurveTo(x - 70, y + 15, x - 55, y + 30);
  ctx.lineTo(x + 55, y + 30);
  ctx.quadraticCurveTo(x + 70, y + 15, x + 60, y);
  ctx.closePath();
  ctx.fill();
  
  ctx.fillStyle = "#3a2515";
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(x - 50 + i * 22, y + 5, 18, 3);
  }
  
  ctx.fillStyle = "#4a3020";
  ctx.fillRect(x - 4, y - 100, 8, 100);
  
  ctx.fillStyle = "#f5f5dc";
  ctx.beginPath();
  ctx.moveTo(x + 8, y - 95);
  ctx.quadraticCurveTo(x + 60, y - 60, x + 55, y - 20);
  ctx.lineTo(x + 8, y - 15);
  ctx.closePath();
  ctx.fill();
  
  ctx.fillStyle = "rgba(0, 0, 0, 0.1)";
  ctx.beginPath();
  ctx.moveTo(x + 8, y - 95);
  ctx.quadraticCurveTo(x + 40, y - 70, x + 35, y - 40);
  ctx.lineTo(x + 8, y - 40);
  ctx.closePath();
  ctx.fill();
  
  ctx.fillStyle = theme.accent;
  ctx.beginPath();
  ctx.moveTo(x - 60, y + 30);
  ctx.lineTo(x - 70, y + 50);
  ctx.lineTo(x + 70, y + 50);
  ctx.lineTo(x + 60, y + 30);
  ctx.closePath();
  ctx.fill();
}

function drawRuinsDetailed(ctx, width, height, horizonY, theme) {
  for (let i = 0; i < 12; i++) {
    const x = (i / 12) * width + (Math.random() - 0.5) * 50;
    const baseHeight = 40 + Math.random() * 100;
    const buildingWidth = 30 + Math.random() * 40;
    
    const ruinGrad = ctx.createLinearGradient(x, horizonY, x, horizonY - baseHeight);
    ruinGrad.addColorStop(0, "#2a2520");
    ruinGrad.addColorStop(1, "#1a1815");
    ctx.fillStyle = ruinGrad;
    
    ctx.beginPath();
    ctx.moveTo(x, horizonY);
    ctx.lineTo(x, horizonY - baseHeight * 0.7);
    ctx.lineTo(x + buildingWidth * 0.3, horizonY - baseHeight);
    ctx.lineTo(x + buildingWidth * 0.6, horizonY - baseHeight * 0.8);
    ctx.lineTo(x + buildingWidth, horizonY - baseHeight * 0.5);
    ctx.lineTo(x + buildingWidth, horizonY);
    ctx.closePath();
    ctx.fill();
    
    ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
    for (let j = 0; j < 3; j++) {
      const holeX = x + 5 + Math.random() * (buildingWidth - 15);
      const holeY = horizonY - 20 - Math.random() * (baseHeight * 0.5);
      const holeSize = 5 + Math.random() * 10;
      ctx.fillRect(holeX, holeY, holeSize, holeSize * 1.5);
    }
  }
  
  ctx.fillStyle = "rgba(255, 100, 50, 0.15)";
  for (let i = 0; i < 5; i++) {
    const fx = Math.random() * width;
    const fy = horizonY - 10 - Math.random() * 30;
    
    ctx.beginPath();
    ctx.arc(fx, fy, 20 + Math.random() * 30, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawEmbers(ctx, width, height, theme) {
  for (let i = 0; i < 80; i++) {
    const x = Math.random() * width;
    const y = height * 0.3 + Math.random() * height * 0.6;
    const size = 1 + Math.random() * 2.5;
    const brightness = 0.5 + Math.random() * 0.5;
    
    const emberColor = Math.random() > 0.5 ? theme.accent : theme.accent2;
    ctx.fillStyle = emberColor;
    ctx.globalAlpha = brightness;
    ctx.shadowColor = emberColor;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

function drawPlanets(ctx, width, height, theme) {
  const planets = [
    { x: width * 0.15, y: height * 0.12, r: 25, colors: ["#ff6b6b", "#c92a2a"], ring: false },
    { x: width * 0.5, y: height * 0.08, r: 40, colors: ["#845ef7", "#5f3dc4"], ring: true },
    { x: width * 0.85, y: height * 0.2, r: 18, colors: ["#69db7c", "#2f9e44"], ring: false }
  ];
  
  planets.forEach(planet => {
    if (planet.ring) {
      ctx.strokeStyle = "rgba(200, 200, 255, 0.3)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(planet.x, planet.y, planet.r * 1.8, planet.r * 0.4, 0.2, 0, Math.PI * 2);
      ctx.stroke();
    }
    
    const pGrad = ctx.createRadialGradient(
      planet.x - planet.r * 0.3, planet.y - planet.r * 0.3, 0,
      planet.x, planet.y, planet.r
    );
    pGrad.addColorStop(0, planet.colors[0]);
    pGrad.addColorStop(1, planet.colors[1]);
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(planet.x, planet.y, planet.r, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    ctx.beginPath();
    ctx.arc(planet.x + planet.r * 0.2, planet.y + planet.r * 0.1, planet.r, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawNebula(ctx, width, height, theme) {
  for (let i = 0; i < 5; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height * 0.5;
    const radius = 80 + Math.random() * 150;
    
    const color = Math.random() > 0.5 ? theme.accent : theme.accent2;
    const nebGrad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    nebGrad.addColorStop(0, color.replace(")", ", 0.15)").replace("rgb", "rgba"));
    nebGrad.addColorStop(0.5, color.replace(")", ", 0.05)").replace("rgb", "rgba"));
    nebGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    
    ctx.fillStyle = nebGrad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawVignette(ctx, width, height) {
  const vigGrad = ctx.createRadialGradient(
    width / 2, height / 2, height * 0.25,
    width / 2, height / 2, height * 0.9
  );
  vigGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
  vigGrad.addColorStop(0.6, "rgba(0, 0, 0, 0.15)");
  vigGrad.addColorStop(1, "rgba(0, 0, 0, 0.5)");
  ctx.fillStyle = vigGrad;
  ctx.fillRect(0, 0, width, height);
}

function drawSceneLabel(ctx, width, height, name, theme) {
  ctx.fillStyle = "rgba(0, 0, 0, 0.6)";
  const labelWidth = ctx.measureText(name).width + 30;
  
  ctx.beginPath();
  ctx.roundRect(15, height - 50, Math.max(labelWidth, 120), 35, 8);
  ctx.fill();
  
  ctx.font = "bold 14px 'Segoe UI', Arial, sans-serif";
  ctx.fillStyle = theme.accent;
  ctx.textAlign = "left";
  ctx.fillText(name, 25, height - 27);
}

function detectSceneType(sceneText) {
  if (!sceneText) return "default";
  const text = sceneText.toLowerCase();
  
  if (text.includes("caverna") || text.includes("gruta") || text.includes("subterr")) return "cave";
  if (text.includes("clareira") || text.includes("acampamento") || text.includes("fogueira")) return "clearing";
  if (text.includes("vila") || text.includes("aldeia") || text.includes("taverna")) return "village";
  if (text.includes("castelo") || text.includes("fortaleza") || text.includes("torre")) return "castle";
  if (text.includes("floresta") || text.includes("árvore") || text.includes("bosque")) return "forest";
  if (text.includes("montanha") || text.includes("pico") || text.includes("rochedo")) return "mountain";
  if (text.includes("rio") || text.includes("lago") || text.includes("água")) return "river";
  if (text.includes("ruína") || text.includes("templo") || text.includes("abandonad")) return "ruins";
  if (text.includes("caminho") || text.includes("estrada") || text.includes("trilha")) return "path";
  
  return "default";
}

function drawCave(ctx, width, height, theme) {
  ctx.fillStyle = "#0a0808";
  ctx.fillRect(0, 0, width, height);
  
  const caveGrad = ctx.createRadialGradient(width * 0.5, height * 0.4, 50, width * 0.5, height * 0.4, 350);
  caveGrad.addColorStop(0, "#2a2520");
  caveGrad.addColorStop(0.5, "#151210");
  caveGrad.addColorStop(1, "#050404");
  ctx.fillStyle = caveGrad;
  ctx.fillRect(0, 0, width, height);
  
  ctx.fillStyle = "#0a0808";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (let x = 0; x <= width; x += 30) {
    const y = 30 + Math.sin(x * 0.02) * 40 + Math.random() * 30;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, 0);
  ctx.closePath();
  ctx.fill();
  
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 30) {
    const y = height - 50 - Math.sin(x * 0.015) * 30 - Math.random() * 20;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
  
  for (let i = 0; i < 8; i++) {
    const sx = 50 + (i / 8) * (width - 100);
    const sHeight = 30 + Math.random() * 60;
    ctx.fillStyle = "#151210";
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx - 15, sHeight);
    ctx.lineTo(sx + 15, sHeight);
    ctx.closePath();
    ctx.fill();
  }
  
  for (let i = 0; i < 6; i++) {
    const sx = 80 + (i / 6) * (width - 160);
    const sHeight = 25 + Math.random() * 50;
    ctx.fillStyle = "#151210";
    ctx.beginPath();
    ctx.moveTo(sx, height);
    ctx.lineTo(sx - 12, height - sHeight);
    ctx.lineTo(sx + 12, height - sHeight);
    ctx.closePath();
    ctx.fill();
  }
  
  for (let i = 0; i < 5; i++) {
    const cx = 150 + Math.random() * (width - 300);
    const cy = 120 + Math.random() * (height - 240);
    const cr = 3 + Math.random() * 8;
    
    ctx.fillStyle = `rgba(100, 200, 255, ${0.3 + Math.random() * 0.4})`;
    ctx.shadowColor = "#66ccff";
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  
  const torchX = width * 0.7;
  const torchY = height * 0.35;
  
  const fireGrad = ctx.createRadialGradient(torchX, torchY, 0, torchX, torchY, 100);
  fireGrad.addColorStop(0, "rgba(255, 150, 50, 0.4)");
  fireGrad.addColorStop(0.5, "rgba(255, 100, 30, 0.15)");
  fireGrad.addColorStop(1, "rgba(255, 50, 0, 0)");
  ctx.fillStyle = fireGrad;
  ctx.beginPath();
  ctx.arc(torchX, torchY, 100, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#ff8030";
  ctx.shadowColor = "#ff6600";
  ctx.shadowBlur = 30;
  ctx.beginPath();
  ctx.arc(torchX, torchY, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

function drawClearing(ctx, width, height, theme) {
  drawDetailedSky(ctx, width, height, theme);
  drawClouds(ctx, width, height, theme);
  drawDetailedMoon(ctx, width * 0.75, height * 0.12, 25, theme);
  
  const horizonY = height * 0.5;
  
  ctx.fillStyle = "#1a2a1a";
  ctx.beginPath();
  ctx.ellipse(width * 0.5, horizonY + 50, width * 0.4, 80, 0, 0, Math.PI * 2);
  ctx.fill();
  
  const clearingGrad = ctx.createRadialGradient(width * 0.5, horizonY + 50, 0, width * 0.5, horizonY + 50, width * 0.35);
  clearingGrad.addColorStop(0, "#2a3a2a");
  clearingGrad.addColorStop(0.7, "#1a2a1a");
  clearingGrad.addColorStop(1, "#0d1f0d");
  ctx.fillStyle = clearingGrad;
  ctx.beginPath();
  ctx.ellipse(width * 0.5, horizonY + 50, width * 0.35, 60, 0, 0, Math.PI * 2);
  ctx.fill();
  
  for (let angle = 0; angle < Math.PI * 2; angle += 0.3) {
    const dist = width * 0.38 + Math.random() * 30;
    const tx = width * 0.5 + Math.cos(angle) * dist;
    const ty = horizonY + 50 + Math.sin(angle) * 40;
    const th = 80 + Math.random() * 60;
    
    drawDetailedTree(ctx, tx, ty, th, Math.random());
  }
  
  const fireX = width * 0.5;
  const fireY = horizonY + 40;
  
  const fireGlow = ctx.createRadialGradient(fireX, fireY, 0, fireX, fireY, 120);
  fireGlow.addColorStop(0, "rgba(255, 150, 50, 0.4)");
  fireGlow.addColorStop(0.5, "rgba(255, 100, 30, 0.2)");
  fireGlow.addColorStop(1, "rgba(255, 50, 0, 0)");
  ctx.fillStyle = fireGlow;
  ctx.beginPath();
  ctx.arc(fireX, fireY, 120, 0, Math.PI * 2);
  ctx.fill();
  
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const lx = fireX + Math.cos(angle) * 25;
    const ly = fireY + Math.sin(angle) * 10;
    ctx.fillStyle = "#3a2a1a";
    ctx.fillRect(lx - 3, ly - 2, 12, 4);
  }
  
  ctx.fillStyle = "#ff6030";
  ctx.shadowColor = "#ff4400";
  ctx.shadowBlur = 40;
  for (let i = 0; i < 5; i++) {
    const fx = fireX - 8 + Math.random() * 16;
    const fy = fireY - 5 - Math.random() * 25;
    const fs = 4 + Math.random() * 6;
    ctx.beginPath();
    ctx.arc(fx, fy, fs, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  
  for (let i = 0; i < 20; i++) {
    const ex = fireX - 30 + Math.random() * 60;
    const ey = fireY - 30 - Math.random() * 80;
    const es = 1 + Math.random() * 2;
    
    ctx.fillStyle = `rgba(255, ${150 + Math.random() * 100}, 50, ${0.5 + Math.random() * 0.5})`;
    ctx.beginPath();
    ctx.arc(ex, ey, es, 0, Math.PI * 2);
    ctx.fill();
  }
  
  drawGround(ctx, width, height, horizonY + 100, theme);
}

function drawVillage(ctx, width, height, theme) {
  drawDetailedSky(ctx, width, height, theme);
  drawClouds(ctx, width, height, theme);
  drawDetailedMoon(ctx, width * 0.8, height * 0.1, 25, theme);
  
  const horizonY = height * 0.55;
  drawMountainRange(ctx, width, horizonY, 2, theme);
  drawGround(ctx, width, height, horizonY, theme);
  drawPath(ctx, width, height, horizonY);
  
  const houses = [
    { x: width * 0.2, w: 70, h: 50 },
    { x: width * 0.4, w: 80, h: 60 },
    { x: width * 0.6, w: 65, h: 45 },
    { x: width * 0.8, w: 75, h: 55 }
  ];
  
  houses.forEach(house => {
    const hx = house.x;
    const hy = horizonY;
    
    ctx.fillStyle = "#3a3020";
    ctx.fillRect(hx - house.w / 2, hy - house.h, house.w, house.h);
    
    ctx.fillStyle = "#4a3525";
    ctx.beginPath();
    ctx.moveTo(hx - house.w / 2 - 10, hy - house.h);
    ctx.lineTo(hx, hy - house.h - 35);
    ctx.lineTo(hx + house.w / 2 + 10, hy - house.h);
    ctx.closePath();
    ctx.fill();
    
    ctx.fillStyle = "#5a4a30";
    ctx.fillRect(hx - 8, hy - 30, 16, 30);
    
    ctx.fillStyle = "rgba(255, 200, 100, 0.6)";
    ctx.fillRect(hx - house.w / 2 + 10, hy - house.h + 15, 12, 15);
    ctx.fillRect(hx + house.w / 2 - 22, hy - house.h + 15, 12, 15);
  });
  
  drawForestLayer(ctx, width, horizonY + 20, 4, 60, 100, 0.8);
  drawAtmosphericFog(ctx, width, height, horizonY, theme);
  drawFireflies(ctx, width, height, horizonY, theme);
}

function drawRiver(ctx, width, height, theme) {
  drawDetailedSky(ctx, width, height, theme);
  drawClouds(ctx, width, height, theme);
  drawDetailedMoon(ctx, width * 0.75, height * 0.12, 25, theme);
  
  const horizonY = height * 0.5;
  drawMountainRange(ctx, width, horizonY, 1, theme);
  drawForestLayer(ctx, width, horizonY - 10, 10, 40, 70, 0.5);
  
  const riverGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  riverGrad.addColorStop(0, "#1a4a6a");
  riverGrad.addColorStop(0.5, "#0d3a54");
  riverGrad.addColorStop(1, "#062a3d");
  ctx.fillStyle = riverGrad;
  
  ctx.beginPath();
  ctx.moveTo(0, horizonY + 30);
  ctx.quadraticCurveTo(width * 0.3, horizonY, width * 0.5, horizonY + 40);
  ctx.quadraticCurveTo(width * 0.7, horizonY + 80, width, horizonY + 20);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();
  
  for (let i = 0; i < 10; i++) {
    const y = horizonY + 30 + i * 20;
    ctx.strokeStyle = `rgba(200, 230, 255, ${0.2 - i * 0.015})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 5) {
      const wy = y + Math.sin((x + i * 30) * 0.02) * 5;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }
  
  const reflectGrad = ctx.createLinearGradient(width * 0.75, horizonY + 30, width * 0.75, height);
  reflectGrad.addColorStop(0, "rgba(255, 255, 200, 0.15)");
  reflectGrad.addColorStop(1, "rgba(255, 255, 200, 0)");
  ctx.fillStyle = reflectGrad;
  ctx.fillRect(width * 0.7, horizonY + 30, 80, height - horizonY - 30);
  
  drawForestLayer(ctx, width, horizonY + 20, 5, 80, 120, 1);
  drawAtmosphericFog(ctx, width, height, horizonY, theme);
}

async function generateExplorationImage(session) {
  const width = 900;
  const height = 400;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  
  let scenarioKey = "medieval";
  if (session.scenario && session.scenario.name) {
    const name = session.scenario.name.toLowerCase();
    if (name.includes("galáxia") || name.includes("nexus")) scenarioKey = "espacial";
    else if (name.includes("devastada") || name.includes("apocal")) scenarioKey = "apocalipse";
    else if (name.includes("neo tokyo") || name.includes("cyber")) scenarioKey = "cyberpunk";
    else if (name.includes("mar") || name.includes("pirat")) scenarioKey = "pirata";
  }
  
  const theme = SCENARIO_THEMES[scenarioKey];
  const horizonY = height * 0.55;
  
  const sceneType = detectSceneType(session.currentScene);
  
  if (scenarioKey === "medieval") {
    switch (sceneType) {
      case "cave":
        drawCave(ctx, width, height, theme);
        drawVignette(ctx, width, height);
        drawSceneLabel(ctx, width, height, "Caverna Misteriosa", theme);
        break;
        
      case "clearing":
        drawClearing(ctx, width, height, theme);
        drawVignette(ctx, width, height);
        drawSceneLabel(ctx, width, height, "Clareira na Floresta", theme);
        break;
        
      case "village":
        drawVillage(ctx, width, height, theme);
        drawVignette(ctx, width, height);
        drawSceneLabel(ctx, width, height, "Vila Pacífica", theme);
        break;
        
      case "river":
        drawRiver(ctx, width, height, theme);
        drawVignette(ctx, width, height);
        drawSceneLabel(ctx, width, height, "Margens do Rio", theme);
        break;
        
      case "forest":
        drawDetailedSky(ctx, width, height, theme);
        drawClouds(ctx, width, height, theme);
        drawDetailedMoon(ctx, width * 0.78, height * 0.12, 28, theme);
        drawForestLayer(ctx, width, horizonY - 40, 15, 60, 100, 0.4);
        drawForestLayer(ctx, width, horizonY - 10, 12, 80, 130, 0.6);
        drawGround(ctx, width, height, horizonY, theme);
        drawPath(ctx, width, height, horizonY);
        drawForestLayer(ctx, width, horizonY + 20, 8, 100, 160, 0.9);
        drawAtmosphericFog(ctx, width, height, horizonY, theme);
        drawFireflies(ctx, width, height, horizonY, theme);
        drawVignette(ctx, width, height);
        drawSceneLabel(ctx, width, height, "Floresta Densa", theme);
        break;
        
      case "mountain":
        drawDetailedSky(ctx, width, height, theme);
        drawClouds(ctx, width, height, theme);
        drawDetailedMoon(ctx, width * 0.78, height * 0.12, 28, theme);
        drawMountainRange(ctx, width, horizonY, 0, theme);
        drawMountainRange(ctx, width, horizonY, 1, theme);
        drawMountainRange(ctx, width, horizonY, 2, theme);
        drawGround(ctx, width, height, horizonY, theme);
        drawAtmosphericFog(ctx, width, height, horizonY, theme);
        drawVignette(ctx, width, height);
        drawSceneLabel(ctx, width, height, "Montanhas Geladas", theme);
        break;
        
      case "ruins":
        drawDetailedSky(ctx, width, height, theme);
        drawMountainRange(ctx, width, horizonY, 2, theme);
        drawRuinsDetailed(ctx, width, height, horizonY, theme);
        drawGround(ctx, width, height, horizonY, theme);
        drawAtmosphericFog(ctx, width, height, horizonY, theme);
        drawFireflies(ctx, width, height, horizonY, theme);
        drawVignette(ctx, width, height);
        drawSceneLabel(ctx, width, height, "Ruínas Antigas", theme);
        break;
        
      default:
        drawDetailedSky(ctx, width, height, theme);
        drawClouds(ctx, width, height, theme);
        drawDetailedMoon(ctx, width * 0.78, height * 0.12, 28, theme);
        drawLightRays(ctx, width, height, theme);
        drawMountainRange(ctx, width, horizonY, 0, theme);
        drawMountainRange(ctx, width, horizonY, 1, theme);
        drawMountainRange(ctx, width, horizonY, 2, theme);
        drawForestLayer(ctx, width, horizonY - 20, 12, 50, 80, 0.4);
        drawDetailedCastle(ctx, width * 0.5, horizonY, theme);
        drawForestLayer(ctx, width, horizonY, 8, 70, 110, 0.7);
        drawGround(ctx, width, height, horizonY, theme);
        drawPath(ctx, width, height, horizonY);
        drawForestLayer(ctx, width, horizonY + 30, 6, 90, 140, 1);
        drawAtmosphericFog(ctx, width, height, horizonY, theme);
        drawFireflies(ctx, width, height, horizonY, theme);
        drawVignette(ctx, width, height);
        drawSceneLabel(ctx, width, height, session.scenario?.name || "Aventura", theme);
    }
  } else {
    drawDetailedSky(ctx, width, height, theme);
    
    switch (scenarioKey) {
      
    case "espacial":
      drawNebula(ctx, width, height, theme);
      drawPlanets(ctx, width, height, theme);
      drawGround(ctx, width, height, horizonY, theme);
      break;
      
    case "apocalipse":
      drawClouds(ctx, width, height, theme);
      drawMountainRange(ctx, width, horizonY, 1, theme);
      drawRuinsDetailed(ctx, width, height, horizonY, theme);
      drawGround(ctx, width, height, horizonY, theme);
      drawEmbers(ctx, width, height, theme);
      drawAtmosphericFog(ctx, width, height, horizonY, theme);
      break;
      
    case "cyberpunk":
      drawNeonBuildings(ctx, width, height, horizonY, theme);
      drawCyberpunkRain(ctx, width, height);
      break;
      
    case "pirata":
      drawClouds(ctx, width, height, theme);
      drawDetailedMoon(ctx, width * 0.8, height * 0.1, 25, theme);
      drawDetailedOcean(ctx, width, height, horizonY, theme);
      drawDetailedShip(ctx, width * 0.35, horizonY + 40, theme);
      drawAtmosphericFog(ctx, width, height, horizonY, theme);
      break;
    }
    
    drawVignette(ctx, width, height);
    drawSceneLabel(ctx, width, height, session.scenario?.name || "Aventura", theme);
  }
  
  const filename = `explore_${session.userId}_${Date.now()}.png`;
  const filepath = path.join(EXPLORE_DIR, filename);
  
  const buffer = canvas.toBuffer("image/png");
  fs.writeFileSync(filepath, buffer);
  
  return filepath;
}

function cleanupOldExplorations(userId) {
  try {
    const files = fs.readdirSync(EXPLORE_DIR);
    const userFiles = files.filter(f => f.startsWith(`explore_${userId}_`));
    
    if (userFiles.length > 5) {
      userFiles.sort().slice(0, -5).forEach(f => {
        try { fs.unlinkSync(path.join(EXPLORE_DIR, f)); } catch (e) {}
      });
    }
  } catch (e) {}
}

module.exports = {
  generateExplorationImage,
  cleanupOldExplorations,
  SCENARIO_THEMES
};
