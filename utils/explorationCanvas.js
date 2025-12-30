const { createCanvas } = require("canvas");
const fs = require("fs");
const path = require("path");

const EXPLORE_DIR = path.join(__dirname, "../data/explorations");
if (!fs.existsSync(EXPLORE_DIR)) {
  fs.mkdirSync(EXPLORE_DIR, { recursive: true });
}

const SCENARIO_THEMES = {
  medieval: {
    sky: ["#1a1a2e", "#16213e", "#0f3460"],
    ground: ["#2d5016", "#1a3d0c", "#0d2606"],
    accent: "#ffd700",
    features: ["castle", "trees", "mountains"],
    particles: "fireflies",
    mood: "mystical"
  },
  espacial: {
    sky: ["#0a0a1a", "#0d1b2a", "#1b263b"],
    ground: ["#1f1f3d", "#15152b", "#0a0a1a"],
    accent: "#00ffff",
    features: ["stars", "planets", "nebula"],
    particles: "stars",
    mood: "cosmic"
  },
  apocalipse: {
    sky: ["#2d1f1f", "#3d2626", "#4a2c2c"],
    ground: ["#1a1a1a", "#252525", "#333333"],
    accent: "#ff6b35",
    features: ["ruins", "smoke", "wasteland"],
    particles: "embers",
    mood: "desolate"
  },
  cyberpunk: {
    sky: ["#0a0a1f", "#1a0a2e", "#2a1a3e"],
    ground: ["#1a1a2e", "#252540", "#1f1f35"],
    accent: "#ff00ff",
    features: ["buildings", "neon", "holograms"],
    particles: "rain",
    mood: "neon"
  },
  pirata: {
    sky: ["#1a3d5c", "#2d5a7b", "#3d7a9c"],
    ground: ["#1a4d6e", "#0d3a54", "#062a3d"],
    accent: "#ffd700",
    features: ["waves", "ship", "islands"],
    particles: "mist",
    mood: "oceanic"
  }
};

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

function drawSky(ctx, width, height, colors, mood) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height * 0.7);
  colors.forEach((color, i) => {
    gradient.addColorStop(i / (colors.length - 1), color);
  });
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
  
  if (mood === "cosmic" || mood === "mystical") {
    for (let i = 0; i < 80; i++) {
      const x = Math.random() * width;
      const y = Math.random() * height * 0.6;
      const size = Math.random() * 2 + 0.5;
      const alpha = Math.random() * 0.8 + 0.2;
      
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawMoon(ctx, x, y, radius, accent) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius * 2);
  gradient.addColorStop(0, "rgba(255, 255, 200, 0.3)");
  gradient.addColorStop(0.5, "rgba(255, 255, 200, 0.1)");
  gradient.addColorStop(1, "rgba(255, 255, 200, 0)");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(x, y, radius * 2, 0, Math.PI * 2);
  ctx.fill();
  
  const moonGradient = ctx.createRadialGradient(x - radius * 0.3, y - radius * 0.3, 0, x, y, radius);
  moonGradient.addColorStop(0, "#ffffd0");
  moonGradient.addColorStop(0.8, "#e0e0a0");
  moonGradient.addColorStop(1, "#c0c080");
  ctx.fillStyle = moonGradient;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawMountains(ctx, width, height, horizonY, colors) {
  const layers = [
    { heightMult: 0.35, offset: 0, color: "rgba(30, 30, 50, 0.8)" },
    { heightMult: 0.28, offset: 50, color: "rgba(40, 40, 60, 0.7)" },
    { heightMult: 0.22, offset: 100, color: "rgba(50, 50, 70, 0.6)" }
  ];
  
  layers.forEach(layer => {
    ctx.fillStyle = layer.color;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    
    let x = 0;
    while (x < width + 100) {
      const peakHeight = height * layer.heightMult * (0.6 + Math.random() * 0.4);
      const peakX = x + 50 + Math.random() * 80;
      
      ctx.lineTo(peakX, horizonY - peakHeight);
      x = peakX + 50 + Math.random() * 80;
      ctx.lineTo(x, horizonY - peakHeight * 0.3);
    }
    
    ctx.lineTo(width, horizonY);
    ctx.closePath();
    ctx.fill();
  });
}

function drawForest(ctx, width, height, horizonY) {
  for (let layer = 0; layer < 3; layer++) {
    const alpha = 0.4 + layer * 0.2;
    const treeHeight = 60 + layer * 30;
    const y = horizonY - layer * 15;
    
    for (let i = 0; i < 20; i++) {
      const x = (i / 20) * width + Math.random() * 40 - 20;
      const h = treeHeight * (0.7 + Math.random() * 0.3);
      
      ctx.fillStyle = `rgba(20, ${40 + layer * 20}, 20, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 20, y);
      ctx.lineTo(x - 5, y - h);
      ctx.lineTo(x + 5, y - h);
      ctx.lineTo(x + 20, y);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawCastle(ctx, x, y, accent) {
  ctx.fillStyle = "#1a1a2e";
  ctx.fillRect(x - 60, y - 120, 120, 120);
  
  ctx.fillRect(x - 80, y - 160, 30, 160);
  ctx.fillRect(x + 50, y - 160, 30, 160);
  ctx.fillRect(x - 20, y - 180, 40, 180);
  
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(x - 80 + i * 10, y - 170, 8, 10);
    ctx.fillRect(x + 50 + i * 10, y - 170, 8, 10);
  }
  
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(x - 65, y - 140, 4, 0, Math.PI * 2);
  ctx.arc(x + 65, y - 140, 4, 0, Math.PI * 2);
  ctx.arc(x, y - 160, 6, 0, Math.PI * 2);
  ctx.fill();
  
  ctx.fillStyle = "#0a0a15";
  ctx.beginPath();
  ctx.moveTo(x - 15, y);
  ctx.lineTo(x - 15, y - 50);
  ctx.arc(x, y - 50, 15, Math.PI, 0);
  ctx.lineTo(x + 15, y);
  ctx.closePath();
  ctx.fill();
}

function drawNeonCity(ctx, width, height, horizonY, accent) {
  const buildings = [];
  for (let i = 0; i < 15; i++) {
    buildings.push({
      x: (i / 15) * width,
      width: 40 + Math.random() * 60,
      height: 80 + Math.random() * 150
    });
  }
  
  buildings.forEach((b, i) => {
    const buildingGradient = ctx.createLinearGradient(b.x, horizonY, b.x, horizonY - b.height);
    buildingGradient.addColorStop(0, "#1a1a2e");
    buildingGradient.addColorStop(1, "#0a0a15");
    ctx.fillStyle = buildingGradient;
    ctx.fillRect(b.x, horizonY - b.height, b.width - 5, b.height);
    
    const neonColor = i % 2 === 0 ? accent : "#00ffff";
    ctx.strokeStyle = neonColor;
    ctx.lineWidth = 2;
    ctx.shadowColor = neonColor;
    ctx.shadowBlur = 15;
    
    ctx.beginPath();
    ctx.moveTo(b.x, horizonY - b.height);
    ctx.lineTo(b.x + b.width - 5, horizonY - b.height);
    ctx.stroke();
    
    ctx.shadowBlur = 0;
    
    for (let row = 0; row < 6; row++) {
      for (let col = 0; col < 3; col++) {
        const winX = b.x + 5 + col * 12;
        const winY = horizonY - b.height + 10 + row * 20;
        if (winY < horizonY - 10) {
          ctx.fillStyle = Math.random() > 0.3 ? "rgba(255, 200, 100, 0.6)" : "rgba(100, 100, 150, 0.3)";
          ctx.fillRect(winX, winY, 8, 12);
        }
      }
    }
  });
  
  ctx.fillStyle = accent;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 20;
  ctx.fillRect(width * 0.3, horizonY - 200, 3, 50);
  ctx.fillRect(width * 0.7, horizonY - 180, 3, 40);
  ctx.shadowBlur = 0;
}

function drawOcean(ctx, width, height, horizonY) {
  const oceanGradient = ctx.createLinearGradient(0, horizonY, 0, height);
  oceanGradient.addColorStop(0, "#1a4d6e");
  oceanGradient.addColorStop(0.5, "#0d3a54");
  oceanGradient.addColorStop(1, "#062a3d");
  ctx.fillStyle = oceanGradient;
  ctx.fillRect(0, horizonY, width, height - horizonY);
  
  for (let i = 0; i < 8; i++) {
    const y = horizonY + 20 + i * 25;
    const alpha = 0.3 - i * 0.03;
    
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    
    for (let x = 0; x < width; x += 5) {
      const waveY = y + Math.sin((x + i * 50) * 0.02) * 8;
      if (x === 0) ctx.moveTo(x, waveY);
      else ctx.lineTo(x, waveY);
    }
    ctx.stroke();
  }
}

function drawShip(ctx, x, y) {
  ctx.fillStyle = "#3d2617";
  ctx.beginPath();
  ctx.moveTo(x - 40, y);
  ctx.lineTo(x - 50, y + 20);
  ctx.lineTo(x + 50, y + 20);
  ctx.lineTo(x + 40, y);
  ctx.closePath();
  ctx.fill();
  
  ctx.fillStyle = "#5c3d2e";
  ctx.fillRect(x - 3, y - 80, 6, 80);
  
  ctx.fillStyle = "#f5f5dc";
  ctx.beginPath();
  ctx.moveTo(x + 5, y - 75);
  ctx.lineTo(x + 45, y - 40);
  ctx.lineTo(x + 5, y - 10);
  ctx.closePath();
  ctx.fill();
}

function drawRuins(ctx, width, height, horizonY) {
  for (let i = 0; i < 8; i++) {
    const x = (i / 8) * width + Math.random() * 50;
    const baseHeight = 30 + Math.random() * 80;
    
    ctx.fillStyle = "#2a2a2a";
    ctx.fillRect(x, horizonY - baseHeight, 25, baseHeight);
    
    ctx.fillStyle = "#1a1a1a";
    for (let j = 0; j < 3; j++) {
      const chunkY = horizonY - baseHeight + j * 25;
      const chunkWidth = 5 + Math.random() * 10;
      if (Math.random() > 0.5) {
        ctx.fillRect(x + 25, chunkY, chunkWidth, 15);
      }
    }
  }
  
  ctx.fillStyle = "rgba(100, 80, 60, 0.3)";
  for (let i = 0; i < 20; i++) {
    const x = Math.random() * width;
    const y = horizonY - Math.random() * 20;
    ctx.beginPath();
    ctx.arc(x, y, 10 + Math.random() * 20, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawParticles(ctx, width, height, type, accent) {
  switch (type) {
    case "fireflies":
      for (let i = 0; i < 30; i++) {
        const x = Math.random() * width;
        const y = height * 0.3 + Math.random() * height * 0.5;
        const size = 2 + Math.random() * 3;
        
        ctx.fillStyle = `rgba(255, 255, 150, ${0.3 + Math.random() * 0.5})`;
        ctx.shadowColor = "#ffff99";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      break;
      
    case "stars":
      for (let i = 0; i < 5; i++) {
        const x = Math.random() * width;
        const y = Math.random() * height * 0.5;
        const size = 3 + Math.random() * 4;
        
        ctx.fillStyle = `rgba(100, 200, 255, ${0.5 + Math.random() * 0.5})`;
        ctx.shadowColor = "#66ccff";
        ctx.shadowBlur = 15;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      break;
      
    case "embers":
      for (let i = 0; i < 40; i++) {
        const x = Math.random() * width;
        const y = height * 0.2 + Math.random() * height * 0.6;
        const size = 1 + Math.random() * 2;
        
        ctx.fillStyle = `rgba(255, ${100 + Math.random() * 100}, 50, ${0.4 + Math.random() * 0.4})`;
        ctx.shadowColor = "#ff6600";
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      break;
      
    case "rain":
      ctx.strokeStyle = "rgba(150, 200, 255, 0.3)";
      ctx.lineWidth = 1;
      for (let i = 0; i < 100; i++) {
        const x = Math.random() * width;
        const y = Math.random() * height;
        const length = 10 + Math.random() * 20;
        
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 3, y + length);
        ctx.stroke();
      }
      break;
      
    case "mist":
      for (let i = 0; i < 15; i++) {
        const x = Math.random() * width;
        const y = height * 0.5 + Math.random() * height * 0.3;
        const radius = 50 + Math.random() * 100;
        
        const mistGradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
        mistGradient.addColorStop(0, "rgba(200, 220, 255, 0.15)");
        mistGradient.addColorStop(1, "rgba(200, 220, 255, 0)");
        ctx.fillStyle = mistGradient;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
  }
}

function drawGround(ctx, width, height, horizonY, colors, mood) {
  const groundGradient = ctx.createLinearGradient(0, horizonY, 0, height);
  colors.forEach((color, i) => {
    groundGradient.addColorStop(i / (colors.length - 1), color);
  });
  ctx.fillStyle = groundGradient;
  ctx.fillRect(0, horizonY, width, height - horizonY);
  
  if (mood === "mystical" || mood === "desolate") {
    ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    ctx.beginPath();
    ctx.ellipse(width / 2, height - 20, width * 0.8, 40, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawVignette(ctx, width, height) {
  const vignetteGradient = ctx.createRadialGradient(
    width / 2, height / 2, height * 0.3,
    width / 2, height / 2, height * 0.9
  );
  vignetteGradient.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignetteGradient.addColorStop(0.7, "rgba(0, 0, 0, 0.2)");
  vignetteGradient.addColorStop(1, "rgba(0, 0, 0, 0.6)");
  ctx.fillStyle = vignetteGradient;
  ctx.fillRect(0, 0, width, height);
}

function drawSceneTitle(ctx, width, height, scenarioName, accent) {
  ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
  drawRoundedRect(ctx, 20, height - 60, 200, 40, 10);
  ctx.fill();
  
  ctx.font = "bold 16px Arial";
  ctx.fillStyle = accent;
  ctx.textAlign = "left";
  ctx.fillText(scenarioName, 35, height - 35);
}

async function generateExplorationImage(session) {
  const width = 900;
  const height = 400;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  
  let scenarioKey = "medieval";
  for (const [key, val] of Object.entries(SCENARIO_THEMES)) {
    if (session.scenario && session.scenario.name) {
      if (session.scenario.name.toLowerCase().includes(key) || 
          (key === "medieval" && session.scenario.name.includes("Eldoria")) ||
          (key === "espacial" && session.scenario.name.includes("Galáxia")) ||
          (key === "apocalipse" && session.scenario.name.includes("Devastada")) ||
          (key === "cyberpunk" && session.scenario.name.includes("Neo Tokyo")) ||
          (key === "pirata" && session.scenario.name.includes("Mar"))) {
        scenarioKey = key;
        break;
      }
    }
  }
  
  const theme = SCENARIO_THEMES[scenarioKey];
  const horizonY = height * 0.55;
  
  drawSky(ctx, width, height, theme.sky, theme.mood);
  
  if (theme.mood !== "oceanic") {
    drawMoon(ctx, width * 0.8, height * 0.15, 30, theme.accent);
  }
  
  switch (scenarioKey) {
    case "medieval":
      drawMountains(ctx, width, height, horizonY, theme.ground);
      drawForest(ctx, width, height, horizonY);
      drawCastle(ctx, width * 0.5, horizonY, theme.accent);
      drawGround(ctx, width, height, horizonY, theme.ground, theme.mood);
      break;
      
    case "espacial":
      for (let i = 0; i < 3; i++) {
        const px = 100 + i * 300;
        const py = 50 + i * 30;
        const pr = 15 + i * 10;
        const planetGradient = ctx.createRadialGradient(px - pr * 0.3, py - pr * 0.3, 0, px, py, pr);
        const colors = [["#ff6b6b", "#c92a2a"], ["#4dabf7", "#1971c2"], ["#69db7c", "#2f9e44"]];
        planetGradient.addColorStop(0, colors[i][0]);
        planetGradient.addColorStop(1, colors[i][1]);
        ctx.fillStyle = planetGradient;
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      drawGround(ctx, width, height, horizonY, theme.ground, theme.mood);
      break;
      
    case "apocalipse":
      drawRuins(ctx, width, height, horizonY);
      drawGround(ctx, width, height, horizonY, theme.ground, theme.mood);
      break;
      
    case "cyberpunk":
      drawNeonCity(ctx, width, height, horizonY, theme.accent);
      break;
      
    case "pirata":
      drawOcean(ctx, width, height, horizonY);
      drawShip(ctx, width * 0.3, horizonY + 30);
      break;
  }
  
  drawParticles(ctx, width, height, theme.particles, theme.accent);
  
  drawVignette(ctx, width, height);
  
  drawSceneTitle(ctx, width, height, session.scenario?.name || "Aventura", theme.accent);
  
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
      userFiles
        .sort()
        .slice(0, -5)
        .forEach(f => {
          try {
            fs.unlinkSync(path.join(EXPLORE_DIR, f));
          } catch (e) {}
        });
    }
  } catch (e) {}
}

module.exports = {
  generateExplorationImage,
  cleanupOldExplorations,
  SCENARIO_THEMES
};
