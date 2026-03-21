const { createCanvas } = require("canvas");
const fs = require("fs");

const SIZE = 128, HALF = 64;
const canvas = createCanvas(SIZE, SIZE);
const ctx = canvas.getContext("2d");
const T = "#00e5ff";

// fundo arredondado escuro
const r = 22;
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
const grd = ctx.createRadialGradient(HALF, HALF, 10, HALF, HALF, HALF);
grd.addColorStop(0, "#151c26");
grd.addColorStop(1, "#0a0e14");
ctx.fillStyle = grd;
ctx.fill();
ctx.strokeStyle = T + "50";
ctx.lineWidth = 2.5;
ctx.stroke();

// prédio principal
ctx.fillStyle = T;
ctx.beginPath(); ctx.roundRect(36, 52, 56, 62, [4, 4, 0, 0]); ctx.fill();

// topo triangular
ctx.beginPath();
ctx.moveTo(64, 22); ctx.lineTo(34, 52); ctx.lineTo(94, 52);
ctx.closePath(); ctx.fill();

// janelas escuras
ctx.fillStyle = "#0a0e14";
[[45, 62, 11, 11], [72, 62, 11, 11], [45, 80, 11, 11], [72, 80, 11, 11]].forEach(([x, y, w, h]) => {
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 2); ctx.fill();
});

// porta
ctx.beginPath(); ctx.roundRect(57, 94, 14, 20, 2); ctx.fill();

// ponto no topo (antena)
ctx.fillStyle = T;
ctx.beginPath(); ctx.arc(64, 36, 5, 0, Math.PI * 2); ctx.fill();
ctx.strokeStyle = T + "80"; ctx.lineWidth = 2;
ctx.beginPath(); ctx.moveTo(64, 22); ctx.lineTo(64, 14); ctx.stroke();

// prédio esquerdo
ctx.fillStyle = T + "90";
ctx.beginPath(); ctx.roundRect(16, 74, 20, 40, [3, 3, 0, 0]); ctx.fill();
ctx.fillStyle = "#0a0e14";
ctx.beginPath(); ctx.roundRect(20, 80, 5, 5, 1); ctx.fill();
ctx.beginPath(); ctx.roundRect(29, 80, 5, 5, 1); ctx.fill();

// prédio direito
ctx.fillStyle = T + "90";
ctx.beginPath(); ctx.roundRect(92, 80, 20, 34, [3, 3, 0, 0]); ctx.fill();
ctx.fillStyle = "#0a0e14";
ctx.beginPath(); ctx.roundRect(96, 86, 5, 5, 1); ctx.fill();
ctx.beginPath(); ctx.roundRect(105, 86, 5, 5, 1); ctx.fill();

// linha do chão
ctx.fillStyle = T + "55";
ctx.beginPath(); ctx.roundRect(12, 113, 104, 4, 2); ctx.fill();

fs.writeFileSync("/tmp/dnx_emojis/dnx_serverinfo.png", canvas.toBuffer("image/png"));
console.log("✅ dnx_serverinfo.png gerado");
