const { createCanvas } = require("canvas");
const fs = require("fs");

const SIZE = 128, HALF = 64;
const canvas = createCanvas(SIZE, SIZE);
const ctx = canvas.getContext("2d");
const T = "#00e5ff";

// fundo TRANSPARENTE — sem preenchimento de fundo

// prédio principal
ctx.fillStyle = T;
ctx.beginPath(); ctx.roundRect(36, 52, 56, 62, [4, 4, 0, 0]); ctx.fill();

// topo triangular
ctx.beginPath();
ctx.moveTo(64, 22); ctx.lineTo(34, 52); ctx.lineTo(94, 52);
ctx.closePath(); ctx.fill();

// janelas com cor escura semi-transparente
ctx.fillStyle = "rgba(0,0,0,0.55)";
[[45, 62, 11, 11], [72, 62, 11, 11], [45, 80, 11, 11], [72, 80, 11, 11]].forEach(([x, y, w, h]) => {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 2); ctx.fill();
});

// porta
ctx.beginPath(); ctx.roundRect(57, 94, 14, 20, 2); ctx.fill();

// antena
ctx.strokeStyle = T + "cc";
ctx.lineWidth = 3;
ctx.lineCap = "round";
ctx.beginPath(); ctx.moveTo(64, 22); ctx.lineTo(64, 12); ctx.stroke();

// ponto no topo
ctx.fillStyle = T;
ctx.beginPath(); ctx.arc(64, 10, 4, 0, Math.PI * 2); ctx.fill();

// prédio esquerdo
ctx.fillStyle = T + "bb";
ctx.beginPath(); ctx.roundRect(14, 76, 22, 38, [3, 3, 0, 0]); ctx.fill();
ctx.fillStyle = "rgba(0,0,0,0.45)";
ctx.beginPath(); ctx.roundRect(18, 83, 6, 6, 1); ctx.fill();
ctx.beginPath(); ctx.roundRect(28, 83, 6, 6, 1); ctx.fill();

// prédio direito
ctx.fillStyle = T + "bb";
ctx.beginPath(); ctx.roundRect(92, 82, 22, 32, [3, 3, 0, 0]); ctx.fill();
ctx.fillStyle = "rgba(0,0,0,0.45)";
ctx.beginPath(); ctx.roundRect(96, 89, 6, 6, 1); ctx.fill();
ctx.beginPath(); ctx.roundRect(106, 89, 6, 6, 1); ctx.fill();

// linha do chão
ctx.fillStyle = T + "88";
ctx.beginPath(); ctx.roundRect(10, 114, 108, 5, 2); ctx.fill();

fs.mkdirSync("/tmp/dnx_emojis", { recursive: true });
fs.writeFileSync("/tmp/dnx_emojis/dnx_serverinfo.png", canvas.toBuffer("image/png"));
console.log("✅ dnx_serverinfo.png gerado (fundo transparente)");
