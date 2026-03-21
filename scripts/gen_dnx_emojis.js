const { createCanvas } = require("canvas");
const fs = require("fs");
const path = require("path");

const OUT = "/tmp/dnx_emojis";
const SIZE = 128;
const HALF = SIZE / 2;

// ──────────────────────────────────────────────
// Paleta do Denoxis
// ──────────────────────────────────────────────
const BG   = "#0d1117";
const TEAL = "#00e5ff";
const CYAN = "#06b6d4";
const PURP = "#9B59B6";
const GOLD = "#FFD700";
const GREE = "#57F287";
const RED  = "#ED4245";
const ORAN = "#f97316";
const PINK = "#ec4899";
const BLUE = "#3498DB";
const GRAY = "#94a3b8";
const YELL = "#FEE75C";

function base(ctx, glowColor = TEAL) {
  // fundo arredondado
  const r = 22;
  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.beginPath();
  ctx.moveTo(r, 0); ctx.lineTo(SIZE - r, 0);
  ctx.quadraticCurveTo(SIZE, 0, SIZE, r);
  ctx.lineTo(SIZE, SIZE - r);
  ctx.quadraticCurveTo(SIZE, SIZE, SIZE - r, SIZE);
  ctx.lineTo(r, SIZE);
  ctx.quadraticCurveTo(0, SIZE, 0, SIZE - r);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath();

  // gradiente fundo
  const grd = ctx.createRadialGradient(HALF, HALF, 10, HALF, HALF, HALF);
  grd.addColorStop(0, "#151c26");
  grd.addColorStop(1, "#0a0e14");
  ctx.fillStyle = grd;
  ctx.fill();

  // borda brilho
  ctx.save();
  ctx.strokeStyle = glowColor + "50";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

function save(canvas, name) {
  const buf = canvas.toBuffer("image/png");
  fs.writeFileSync(path.join(OUT, `${name}.png`), buf);
}

function make(name, glowColor, drawFn) {
  const canvas = createCanvas(SIZE, SIZE);
  const ctx = canvas.getContext("2d");
  base(ctx, glowColor);
  drawFn(ctx);
  save(canvas, name);
  console.log("✅", name);
}

// ──────────────────────────────────────────────
// Helpers de desenho
// ──────────────────────────────────────────────
function circle(ctx, x, y, r, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function ring(ctx, x, y, r, lineW, color) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineW;
  ctx.stroke();
  ctx.restore();
}

function line(ctx, x1, y1, x2, y2, w, color, cap = "round") {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = cap;
  ctx.stroke();
  ctx.restore();
}

function rect(ctx, x, y, w, h, color, radius = 4) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

// ──────────────────────────────────────────────
// 1. success
// ──────────────────────────────────────────────
make("dnx_success", GREE, ctx => {
  circle(ctx, HALF, HALF, 40, GREE + "25");
  ring(ctx, HALF, HALF, 36, 6, GREE);
  ctx.save();
  ctx.strokeStyle = GREE;
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(44, 66);
  ctx.lineTo(56, 79);
  ctx.lineTo(85, 50);
  ctx.stroke();
  ctx.restore();
});

// ──────────────────────────────────────────────
// 2. error
// ──────────────────────────────────────────────
make("dnx_error", RED, ctx => {
  circle(ctx, HALF, HALF, 40, RED + "25");
  ring(ctx, HALF, HALF, 36, 6, RED);
  line(ctx, 44, 44, 84, 84, 9, RED);
  line(ctx, 84, 44, 44, 84, 9, RED);
});

// ──────────────────────────────────────────────
// 3. coins (Dnx)
// ──────────────────────────────────────────────
make("dnx_coins", GOLD, ctx => {
  circle(ctx, HALF, HALF, 40, GOLD + "30");
  circle(ctx, HALF, HALF, 36, GOLD);
  circle(ctx, HALF, HALF, 28, "#b8860b");
  // letra D
  ctx.save();
  ctx.fillStyle = GOLD;
  ctx.font = "bold 32px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("D", HALF, HALF + 1);
  ctx.restore();
});

// ──────────────────────────────────────────────
// 4. vip (coroa)
// ──────────────────────────────────────────────
make("dnx_vip", GOLD, ctx => {
  ctx.save();
  ctx.fillStyle = GOLD;
  ctx.strokeStyle = GOLD + "80";
  ctx.lineWidth = 3;
  // coroa
  const pts = [
    [28, 85], [28, 55], [46, 70], [64, 38], [82, 70], [100, 55], [100, 85]
  ];
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  pts.forEach(([x,y]) => ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fill();
  // bolinhas no topo
  [[28,55],[64,38],[100,55]].forEach(([x,y]) => circle(ctx, x, y, 6, GOLD));
  ctx.restore();
});

// ──────────────────────────────────────────────
// 5. info
// ──────────────────────────────────────────────
make("dnx_info", TEAL, ctx => {
  circle(ctx, HALF, HALF, 40, TEAL + "20");
  ring(ctx, HALF, HALF, 36, 6, TEAL);
  // ponto
  circle(ctx, HALF, 44, 5, TEAL);
  // barra
  rect(ctx, HALF - 5, 56, 10, 24, TEAL, 3);
});

// ──────────────────────────────────────────────
// 6. ban (martelo)
// ──────────────────────────────────────────────
make("dnx_ban", RED, ctx => {
  ctx.save();
  ctx.fillStyle = RED;
  // cabo
  ctx.save();
  ctx.translate(HALF, HALF);
  ctx.rotate(-Math.PI / 4);
  rect(ctx, -6, 4, 12, 38, RED, 3);
  // cabeça do martelo
  rect(ctx, -20, -22, 40, 22, RED, 5);
  ctx.restore();
  ctx.restore();
  // reflexo
  circle(ctx, 80, 48, 6, "#ff6b6b60");
});

// ──────────────────────────────────────────────
// 7. kick
// ──────────────────────────────────────────────
make("dnx_kick", ORAN, ctx => {
  // bota estilizada
  ctx.save();
  ctx.fillStyle = ORAN;
  ctx.beginPath();
  ctx.moveTo(35, 40);
  ctx.lineTo(65, 40);
  ctx.lineTo(65, 75);
  ctx.lineTo(88, 75);
  ctx.lineTo(88, 92);
  ctx.lineTo(35, 92);
  ctx.closePath();
  ctx.fill();
  // brilho
  ctx.fillStyle = "#fff3";
  ctx.beginPath();
  ctx.moveTo(38, 43);
  ctx.lineTo(55, 43);
  ctx.lineTo(55, 55);
  ctx.lineTo(38, 55);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
});

// ──────────────────────────────────────────────
// 8. mute (speaker com X)
// ──────────────────────────────────────────────
make("dnx_mute", RED, ctx => {
  ctx.save();
  ctx.fillStyle = RED;
  // corpo do speaker
  ctx.beginPath();
  ctx.moveTo(35, 50); ctx.lineTo(52, 50); ctx.lineTo(68, 35);
  ctx.lineTo(68, 93); ctx.lineTo(52, 78); ctx.lineTo(35, 78);
  ctx.closePath();
  ctx.fill();
  // X
  line(ctx, 78, 48, 98, 68, 8, RED);
  line(ctx, 98, 48, 78, 68, 8, RED);
  ctx.restore();
});

// ──────────────────────────────────────────────
// 9. warn (triângulo !)
// ──────────────────────────────────────────────
make("dnx_warn", YELL, ctx => {
  ctx.save();
  ctx.fillStyle = YELL;
  ctx.beginPath();
  ctx.moveTo(64, 22);
  ctx.lineTo(108, 97);
  ctx.lineTo(20, 97);
  ctx.closePath();
  ctx.fill();
  // !
  ctx.fillStyle = "#1a1a2e";
  rect(ctx, 59, 44, 10, 32, "#1a1a2e", 4);
  circle(ctx, 64, 86, 5, "#1a1a2e");
  ctx.restore();
});

// ──────────────────────────────────────────────
// 10. clear (vassoura)
// ──────────────────────────────────────────────
make("dnx_clear", CYAN, ctx => {
  ctx.save();
  // cabo
  ctx.strokeStyle = CYAN;
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(80, 30);
  ctx.lineTo(45, 90);
  ctx.stroke();
  // cerdas
  ctx.fillStyle = CYAN;
  ctx.beginPath();
  ctx.moveTo(30, 82);
  ctx.lineTo(60, 68);
  ctx.lineTo(65, 100);
  ctx.lineTo(28, 100);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
});

// ──────────────────────────────────────────────
// 11. lock
// ──────────────────────────────────────────────
make("dnx_lock", TEAL, ctx => {
  // arco
  ring(ctx, 64, 54, 22, 9, TEAL);
  ctx.save();
  ctx.fillStyle = BG;
  rect(ctx, 34, 54, 60, 8, BG);
  ctx.restore();
  // corpo
  ctx.save();
  ctx.fillStyle = TEAL;
  ctx.beginPath();
  ctx.roundRect(34, 62, 60, 44, 8);
  ctx.fill();
  // buraco da chave
  circle(ctx, HALF, 80, 8, BG);
  rect(ctx, HALF - 4, 80, 8, 14, BG, 2);
  ctx.restore();
});

// ──────────────────────────────────────────────
// 12. unlock
// ──────────────────────────────────────────────
make("dnx_unlock", GREE, ctx => {
  // arco aberto (lado esquerdo)
  ctx.save();
  ctx.strokeStyle = GREE;
  ctx.lineWidth = 9;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(50, 50, 22, Math.PI, Math.PI * 1.9);
  ctx.stroke();
  ctx.restore();
  // corpo
  ctx.save();
  ctx.fillStyle = GREE;
  ctx.beginPath();
  ctx.roundRect(34, 62, 60, 44, 8);
  ctx.fill();
  circle(ctx, HALF, 80, 8, BG);
  rect(ctx, HALF - 4, 80, 8, 14, BG, 2);
  ctx.restore();
});

// ──────────────────────────────────────────────
// 13. rank (troféu)
// ──────────────────────────────────────────────
make("dnx_rank", GOLD, ctx => {
  ctx.save();
  ctx.fillStyle = GOLD;
  // copo
  ctx.beginPath();
  ctx.moveTo(40, 28); ctx.lineTo(88, 28);
  ctx.quadraticCurveTo(92, 28, 92, 32);
  ctx.lineTo(92, 62);
  ctx.quadraticCurveTo(92, 82, 64, 86);
  ctx.quadraticCurveTo(36, 82, 36, 62);
  ctx.lineTo(36, 32);
  ctx.quadraticCurveTo(36, 28, 40, 28);
  ctx.closePath();
  ctx.fill();
  // alças
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(40, 36); ctx.quadraticCurveTo(26, 36, 26, 52); ctx.quadraticCurveTo(26, 68, 40, 68);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(88, 36); ctx.quadraticCurveTo(102, 36, 102, 52); ctx.quadraticCurveTo(102, 68, 88, 68);
  ctx.stroke();
  // base
  rect(ctx, 50, 86, 28, 8, GOLD, 2);
  rect(ctx, 40, 94, 48, 8, GOLD, 4);
  // estrela
  circle(ctx, HALF, 56, 14, "#b8860b");
  ctx.fillStyle = GOLD;
  ctx.font = "bold 18px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("1", HALF, 57);
  ctx.restore();
});

// ──────────────────────────────────────────────
// 14. levelup (seta para cima)
// ──────────────────────────────────────────────
make("dnx_levelup", TEAL, ctx => {
  ctx.save();
  ctx.strokeStyle = TEAL;
  ctx.fillStyle = TEAL;
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // seta
  ctx.beginPath();
  ctx.moveTo(64, 24);
  ctx.lineTo(94, 58);
  ctx.moveTo(64, 24);
  ctx.lineTo(34, 58);
  ctx.stroke();
  // barra
  ctx.beginPath();
  ctx.moveTo(64, 24);
  ctx.lineTo(64, 98);
  ctx.stroke();
  ctx.restore();
  // brilho no topo
  circle(ctx, 64, 30, 8, TEAL + "60");
});

// ──────────────────────────────────────────────
// 15. xp (estrela)
// ──────────────────────────────────────────────
make("dnx_xp", PURP, ctx => {
  ctx.save();
  ctx.fillStyle = PURP;
  const spikes = 5, outer = 42, inner = 18;
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(HALF + Math.cos(rot) * outer, HALF + Math.sin(rot) * outer);
    rot += step;
    ctx.lineTo(HALF + Math.cos(rot) * inner, HALF + Math.sin(rot) * inner);
    rot += step;
  }
  ctx.closePath();
  ctx.fill();
  circle(ctx, HALF, HALF, 14, "#c084fc");
  ctx.restore();
});

// ──────────────────────────────────────────────
// 16. profile (pessoa)
// ──────────────────────────────────────────────
make("dnx_profile", TEAL, ctx => {
  ctx.save();
  ctx.fillStyle = TEAL;
  // cabeça
  circle(ctx, HALF, 44, 22, TEAL);
  // corpo
  ctx.beginPath();
  ctx.arc(HALF, 130, 46, Math.PI, 0);
  ctx.fill();
  ctx.restore();
});

// ──────────────────────────────────────────────
// 17. work (chave de boca)
// ──────────────────────────────────────────────
make("dnx_work", ORAN, ctx => {
  ctx.save();
  ctx.strokeStyle = ORAN;
  ctx.lineWidth = 10;
  ctx.lineCap = "round";
  // cabo
  ctx.beginPath();
  ctx.moveTo(80, 80);
  ctx.lineTo(40, 40);
  ctx.stroke();
  // garfo
  ctx.fillStyle = ORAN;
  ctx.beginPath();
  ctx.arc(36, 36, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = BG;
  ctx.beginPath();
  ctx.arc(36, 36, 10, 0, Math.PI * 2);
  ctx.fill();
  // ponta
  ctx.strokeStyle = ORAN;
  ctx.lineWidth = 12;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(78, 80);
  ctx.lineTo(95, 97);
  ctx.stroke();
  ctx.restore();
});

// ──────────────────────────────────────────────
// 18. pay (moeda com seta)
// ──────────────────────────────────────────────
make("dnx_pay", GREE, ctx => {
  circle(ctx, HALF, HALF, 38, GREE + "25");
  circle(ctx, HALF, HALF, 34, GREE);
  circle(ctx, HALF, HALF, 26, "#166534");
  ctx.save();
  ctx.fillStyle = GREE;
  ctx.font = "bold 26px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("$", HALF, HALF + 1);
  // seta
  ctx.strokeStyle = GREE;
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(85, 40);
  ctx.lineTo(105, 28);
  ctx.moveTo(93, 20);
  ctx.lineTo(105, 28);
  ctx.lineTo(97, 40);
  ctx.stroke();
  ctx.restore();
});

// ──────────────────────────────────────────────
// 19. gift (caixa presente)
// ──────────────────────────────────────────────
make("dnx_gift", PINK, ctx => {
  ctx.save();
  ctx.fillStyle = PINK;
  // caixa
  ctx.beginPath();
  ctx.roundRect(28, 60, 72, 48, 6);
  ctx.fill();
  // tampa
  ctx.beginPath();
  ctx.roundRect(24, 46, 80, 18, 5);
  ctx.fill();
  // laço vertical
  rect(ctx, 58, 46, 12, 62, "#ff9dc8", 2);
  // laço horizontal
  rect(ctx, 24, 52, 80, 8, "#ff9dc8", 2);
  // laço topo esquerdo
  ctx.strokeStyle = PINK;
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(52, 46, 14, 0, Math.PI, true);
  ctx.stroke();
  // laço topo direito
  ctx.beginPath();
  ctx.arc(76, 46, 14, 0, Math.PI, true);
  ctx.stroke();
  ctx.restore();
});

// ──────────────────────────────────────────────
// 20. ticket
// ──────────────────────────────────────────────
make("dnx_ticket", PURP, ctx => {
  ctx.save();
  ctx.fillStyle = PURP;
  // corpo do ticket
  ctx.beginPath();
  ctx.roundRect(20, 44, 88, 48, 8);
  ctx.fill();
  // entalhe esquerdo
  ctx.fillStyle = BG;
  circle(ctx, 20, 68, 10, BG);
  // entalhe direito
  circle(ctx, 108, 68, 10, BG);
  // linha tracejada
  ctx.strokeStyle = "#fff4";
  ctx.lineWidth = 3;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(20, 68); ctx.lineTo(108, 68);
  ctx.stroke();
  ctx.setLineDash([]);
  // texto ★
  ctx.fillStyle = "#fff";
  ctx.font = "bold 20px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("★ VIP", HALF, 56);
  ctx.restore();
});

// ──────────────────────────────────────────────
// 21. settings (engrenagem)
// ──────────────────────────────────────────────
make("dnx_settings", TEAL, ctx => {
  ctx.save();
  ctx.fillStyle = TEAL;
  const teeth = 8, R = 44, r = 34, notch = 10;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const angle = (i * Math.PI) / teeth;
    const rad = i % 2 === 0 ? R : r;
    const x = HALF + Math.cos(angle) * rad;
    const y = HALF + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  circle(ctx, HALF, HALF, 18, BG);
  circle(ctx, HALF, HALF, 10, TEAL);
  ctx.restore();
});

// ──────────────────────────────────────────────
// 22. cooldown (ampulheta)
// ──────────────────────────────────────────────
make("dnx_cooldown", ORAN, ctx => {
  ctx.save();
  ctx.fillStyle = ORAN;
  // barra topo
  rect(ctx, 28, 24, 72, 10, ORAN, 4);
  // barra base
  rect(ctx, 28, 94, 72, 10, ORAN, 4);
  // triângulo superior
  ctx.beginPath();
  ctx.moveTo(32, 34); ctx.lineTo(96, 34); ctx.lineTo(64, 64);
  ctx.closePath(); ctx.fill();
  // triângulo inferior (areia caída)
  ctx.fillStyle = ORAN + "70";
  ctx.beginPath();
  ctx.moveTo(64, 64); ctx.lineTo(96, 94); ctx.lineTo(32, 94);
  ctx.closePath(); ctx.fill();
  // areia no topo
  ctx.fillStyle = ORAN;
  ctx.beginPath();
  ctx.moveTo(32, 34); ctx.lineTo(96, 34); ctx.lineTo(78, 52); ctx.lineTo(50, 52);
  ctx.closePath(); ctx.fill();
  ctx.restore();
});

// ──────────────────────────────────────────────
// 23. premium (diamante)
// ──────────────────────────────────────────────
make("dnx_premium", PURP, ctx => {
  ctx.save();
  const grd = ctx.createLinearGradient(HALF, 20, HALF, 108);
  grd.addColorStop(0, "#c084fc");
  grd.addColorStop(1, PURP);
  ctx.fillStyle = grd;
  // topo
  ctx.beginPath();
  ctx.moveTo(30, 52); ctx.lineTo(50, 22); ctx.lineTo(78, 22); ctx.lineTo(98, 52);
  ctx.closePath(); ctx.fill();
  // base
  ctx.beginPath();
  ctx.moveTo(28, 56); ctx.lineTo(64, 108); ctx.lineTo(100, 56);
  ctx.closePath(); ctx.fill();
  // reflexo
  ctx.fillStyle = "#fff3";
  ctx.beginPath();
  ctx.moveTo(48, 28); ctx.lineTo(60, 48); ctx.lineTo(44, 48);
  ctx.closePath(); ctx.fill();
  ctx.restore();
});

// ──────────────────────────────────────────────
// 24. giveaway (confete + presente)
// ──────────────────────────────────────────────
make("dnx_giveaway", CYAN, ctx => {
  ctx.save();
  // confetes
  const cols = [PINK, GOLD, CYAN, GREE, PURP];
  [[30,28,0.5],[90,22,0.7],[24,50,0.4],[100,46,0.6],[50,18,0.8],[80,40,0.5]].forEach(([x,y,r],i) => {
    rect(ctx, x-5, y-4, 10, 8, cols[i % cols.length], 2);
  });
  // caixa
  ctx.fillStyle = CYAN;
  ctx.beginPath();
  ctx.roundRect(32, 62, 64, 44, 6);
  ctx.fill();
  // tampa
  ctx.beginPath();
  ctx.roundRect(28, 50, 72, 16, 4);
  ctx.fill();
  // laço
  rect(ctx, 60, 50, 8, 56, "#a5f3fc", 2);
  rect(ctx, 28, 56, 72, 6, "#a5f3fc", 2);
  ctx.restore();
});

// ──────────────────────────────────────────────
// 25. mod (escudo)
// ──────────────────────────────────────────────
make("dnx_mod", BLUE, ctx => {
  ctx.save();
  const grd = ctx.createLinearGradient(HALF, 22, HALF, 108);
  grd.addColorStop(0, "#60a5fa");
  grd.addColorStop(1, BLUE);
  ctx.fillStyle = grd;
  ctx.beginPath();
  ctx.moveTo(64, 22);
  ctx.lineTo(100, 36);
  ctx.lineTo(100, 66);
  ctx.quadraticCurveTo(100, 108, 64, 112);
  ctx.quadraticCurveTo(28, 108, 28, 66);
  ctx.lineTo(28, 36);
  ctx.closePath();
  ctx.fill();
  // check
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(44, 68); ctx.lineTo(57, 82); ctx.lineTo(85, 52);
  ctx.stroke();
  ctx.restore();
});

// ──────────────────────────────────────────────
// 26. story (livro aberto)
// ──────────────────────────────────────────────
make("dnx_story", TEAL, ctx => {
  ctx.save();
  ctx.fillStyle = TEAL;
  // página esquerda
  ctx.beginPath();
  ctx.roundRect(22, 32, 42, 64, [6, 0, 0, 6]);
  ctx.fill();
  // página direita
  ctx.fillStyle = CYAN;
  ctx.beginPath();
  ctx.roundRect(64, 32, 42, 64, [0, 6, 6, 0]);
  ctx.fill();
  // linhas na página
  [[70,50],[70,62],[70,74],[70,86]].forEach(([x,y]) => {
    rect(ctx, x, y, 28, 4, "#fff3", 2);
  });
  [[28,50],[28,62],[28,74],[28,86]].forEach(([x,y]) => {
    rect(ctx, x, y, 28, 4, "#fff3", 2);
  });
  // lombada
  rect(ctx, 61, 28, 6, 72, "#0a7a8a", 2);
  ctx.restore();
});

// ──────────────────────────────────────────────
// 27. leaderboard (barras)
// ──────────────────────────────────────────────
make("dnx_leaderboard", GOLD, ctx => {
  ctx.save();
  // 1° lugar (maior, centro)
  ctx.fillStyle = GOLD;
  rect(ctx, 50, 34, 28, 68, GOLD, 4);
  // 2° lugar (esquerda)
  ctx.fillStyle = GRAY;
  rect(ctx, 20, 54, 26, 48, GRAY, 4);
  // 3° lugar (direita)
  ctx.fillStyle = "#c97c2e";
  rect(ctx, 82, 66, 26, 36, "#c97c2e", 4);
  // base
  rect(ctx, 14, 100, 100, 6, TEAL, 3);
  // textos posição
  ctx.fillStyle = BG;
  ctx.font = "bold 14px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("1", 64, 50);
  ctx.fillStyle = "#0d1117";
  ctx.fillText("2", 33, 68);
  ctx.fillText("3", 95, 78);
  ctx.restore();
});

// ──────────────────────────────────────────────
// 28. slowmode (caracol/relógio)
// ──────────────────────────────────────────────
make("dnx_slowmode", CYAN, ctx => {
  // relógio
  circle(ctx, HALF, HALF, 40, CYAN + "25");
  ring(ctx, HALF, HALF, 36, 6, CYAN);
  // ponteiros
  line(ctx, HALF, HALF, HALF, 35, 6, CYAN);
  line(ctx, HALF, HALF, 82, 68, 5, CYAN);
  // centro
  circle(ctx, HALF, HALF, 5, CYAN);
  // marcadores
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    const x1 = HALF + Math.cos(a) * 33;
    const y1 = HALF + Math.sin(a) * 33;
    const x2 = HALF + Math.cos(a) * 28;
    const y2 = HALF + Math.sin(a) * 28;
    line(ctx, x1, y1, x2, y2, 3, CYAN + "80");
  }
});

console.log("\n🎉 Todos os 28 emojis gerados em", OUT);
