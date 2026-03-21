const { createCanvas } = require("canvas");
const fs = require("fs");

const SIZE = 128, HALF = 64;
const TEAL = "#00e5ff";
const PINK = "#ec4899";
const CYAN = "#06b6d4";
const PURP = "#9B59B6";
const GOLD = "#FFD700";

function make(name, drawFn) {
  const canvas = createCanvas(SIZE, SIZE);
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, SIZE, SIZE);
  drawFn(ctx);
  fs.mkdirSync("/tmp/dnx_emojis", { recursive: true });
  fs.writeFileSync("/tmp/dnx_emojis/" + name + ".png", canvas.toBuffer("image/png"));
  console.log("✅", name);
}

// dnx_social — duas pessoas lado a lado (comunidade)
make("dnx_social", ctx => {
  // pessoa da esquerda (menor, atrás)
  ctx.fillStyle = TEAL + "bb";
  ctx.beginPath(); ctx.arc(46, 44, 16, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(46, 96, 32, Math.PI, 0); ctx.fill();

  // pessoa da direita (maior, frente)
  ctx.fillStyle = TEAL;
  ctx.beginPath(); ctx.arc(76, 40, 20, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(76, 96, 38, Math.PI, 0); ctx.fill();

  // coração entre eles
  ctx.fillStyle = PINK;
  const hx = 57, hy = 50, hs = 7;
  ctx.beginPath();
  ctx.moveTo(hx, hy + hs * 0.4);
  ctx.bezierCurveTo(hx, hy - hs * 0.5, hx - hs, hy - hs * 0.5, hx - hs, hy);
  ctx.bezierCurveTo(hx - hs, hy + hs * 0.6, hx, hy + hs * 1.2, hx, hy + hs * 1.2);
  ctx.bezierCurveTo(hx, hy + hs * 1.2, hx + hs, hy + hs * 0.6, hx + hs, hy);
  ctx.bezierCurveTo(hx + hs, hy - hs * 0.5, hx, hy - hs * 0.5, hx, hy + hs * 0.4);
  ctx.fill();
});

// dnx_diversao — poppers de festa + estrelas
make("dnx_diversao", ctx => {
  // confetes espalhados
  const confColors = [TEAL, PINK, GOLD, PURP, CYAN];
  const confetti = [
    [22, 28, 18], [95, 22, -25], [105, 70, 30], [18, 80, -15],
    [75, 18, 45], [38, 100, -30], [100, 95, 20]
  ];
  confetti.forEach(([x, y, angle], i) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.fillStyle = confColors[i % confColors.length];
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  });

  // popper (cone) principal
  ctx.save();
  ctx.translate(HALF, HALF + 8);
  ctx.rotate((-40 * Math.PI) / 180);

  // corpo do cone
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-22, 38);
  ctx.lineTo(22, 38);
  ctx.closePath();
  ctx.fill();

  // listras no cone
  ctx.strokeStyle = "#b8860b";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-6, 12); ctx.lineTo(6, 12); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-12, 24); ctx.lineTo(12, 24); ctx.stroke();

  // boca do popper
  ctx.fillStyle = TEAL;
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // estrelas saindo do popper
  [[38, 22, 10, TEAL], [70, 14, 7, PINK], [88, 38, 8, GOLD]].forEach(([x, y, r, color]) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const outerA = (i * 4 * Math.PI) / 5 - Math.PI / 2;
      const innerA = outerA + (2 * Math.PI) / 10;
      ctx.lineTo(x + Math.cos(outerA) * r, y + Math.sin(outerA) * r);
      ctx.lineTo(x + Math.cos(innerA) * (r * 0.42), y + Math.sin(innerA) * (r * 0.42));
    }
    ctx.closePath();
    ctx.fill();
  });
});

console.log("\n🎉 Dois emojis gerados!");
