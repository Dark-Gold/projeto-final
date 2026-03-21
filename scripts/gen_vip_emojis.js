const { createCanvas } = require("canvas");
const fs = require("fs");

const SIZE = 128, HALF = 64;
const GOLD = "#FFD700";
const PURP = "#9B59B6";
const TEAL = "#00e5ff";
const CYAN = "#06b6d4";

function make(name, drawFn) {
  const canvas = createCanvas(SIZE, SIZE);
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, SIZE, SIZE);
  drawFn(ctx);
  fs.mkdirSync("/tmp/dnx_emojis", { recursive: true });
  fs.writeFileSync("/tmp/dnx_emojis/" + name + ".png", canvas.toBuffer("image/png"));
  console.log("✅", name);
}

function circle(ctx, x, y, r, color, alpha = 1) {
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color; ctx.fill(); ctx.restore();
}

function star(ctx, x, y, r1, r2, points, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? r1 : r2;
    i === 0 ? ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
             : ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  ctx.closePath(); ctx.fill();
}

// dnx_vipconfig — coroa com engrenagem pequena
make("dnx_vipconfig", ctx => {
  // coroa dourada
  ctx.fillStyle = GOLD;
  const pts = [[24,90],[24,52],[44,68],[64,30],[84,68],[104,52],[104,90]];
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  pts.forEach(([x,y]) => ctx.lineTo(x,y));
  ctx.closePath(); ctx.fill();
  // base da coroa
  ctx.beginPath(); ctx.roundRect(20,88,88,14,4); ctx.fill();
  // bolinhas no topo
  [[24,52],[64,30],[104,52]].forEach(([x,y]) => circle(ctx,x,y,7,GOLD));
  // brilhos (gems) na coroa
  [[38,76],[64,76],[90,76]].forEach(([x,y]) => circle(ctx,x,y,5,"#b8860b"));
  // engrenagem pequena (canto inferior direito)
  ctx.save();
  ctx.translate(96,96);
  ctx.fillStyle = TEAL;
  const teeth = 6, R = 16, r = 11;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const angle = (i * Math.PI) / teeth;
    const rad = i % 2 === 0 ? R : r;
    const x = Math.cos(angle) * rad, y = Math.sin(angle) * rad;
    i === 0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y);
  }
  ctx.closePath(); ctx.fill();
  circle(ctx,0,0,7,"rgba(0,0,0,0.5)");
  circle(ctx,0,0,3.5,TEAL);
  ctx.restore();
});

// dnx_meuvip — pessoa com coroa
make("dnx_meuvip", ctx => {
  // coroa topo
  ctx.fillStyle = GOLD;
  const pts = [[38,46],[38,26],[50,36],[64,18],[78,36],[90,26],[90,46]];
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  pts.forEach(([x,y]) => ctx.lineTo(x,y));
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.roundRect(35,44,58,8,3); ctx.fill();
  [[38,26],[64,18],[90,26]].forEach(([x,y]) => circle(ctx,x,y,5,GOLD));

  // pessoa abaixo
  ctx.fillStyle = PURP;
  circle(ctx, 64, 72, 20, PURP);
  ctx.beginPath(); ctx.arc(64, 115, 38, Math.PI, 0); ctx.fill();

  // estrela no peito
  star(ctx, 64, 72, 8, 4, 5, GOLD);
});

// dnx_palette — paleta de cores circular
make("dnx_palette", ctx => {
  const slices = 8;
  const colors = ["#ED4245","#EB459E","#9B59B6","#3498DB","#1ABC9C","#57F287","#FEE75C","#E67E22"];
  for (let i = 0; i < slices; i++) {
    const start = (i / slices) * Math.PI * 2 - Math.PI / 2;
    const end = ((i + 1) / slices) * Math.PI * 2 - Math.PI / 2;
    ctx.fillStyle = colors[i];
    ctx.beginPath();
    ctx.moveTo(HALF, HALF);
    ctx.arc(HALF, HALF, 52, start, end);
    ctx.closePath();
    ctx.fill();
  }
  // buraco central (paleta)
  circle(ctx, HALF, HALF, 20, "rgba(0,0,0,0.6)");
  // alça da paleta
  ctx.fillStyle = "#7B3F00";
  ctx.beginPath(); ctx.roundRect(78, 88, 16, 28, 6); ctx.fill();
  // highlight brilho
  circle(ctx, 50, 38, 8, "rgba(255,255,255,0.3)");
});

console.log("\n🎉 3 emojis VIP gerados!");
