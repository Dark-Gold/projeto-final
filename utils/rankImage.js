const { createCanvas, loadImage } = require("canvas");

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function formatNumber(num) {
  if (num >= 1000000) return (num / 1000000).toFixed(1).replace(".", ",") + "M";
  if (num >= 1000) return (num / 1000).toFixed(1).replace(".", ",") + "K";
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function xpForLevel(level) {
  return level * 100;
}

async function createRankImage(guild, users, page) {
  const W = 700;
  const H = 96 + users.length * 96 + 44;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  // === BACKGROUND ===
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#0f0f23");
  bg.addColorStop(0.5, "#1a1440");
  bg.addColorStop(1, "#0f0f23");
  ctx.fillStyle = bg;
  roundRect(ctx, 0, 0, W, H, 22);
  ctx.fill();

  // Outer border
  const borderGrad = ctx.createLinearGradient(0, 0, W, H);
  borderGrad.addColorStop(0, "rgba(124, 58, 237, 0.7)");
  borderGrad.addColorStop(1, "rgba(88, 101, 242, 0.7)");
  ctx.strokeStyle = borderGrad;
  ctx.lineWidth = 2.5;
  roundRect(ctx, 1.5, 1.5, W - 3, H - 3, 21);
  ctx.stroke();

  // Subtle stars / particles
  const rng = { v: 42 };
  function rand() { rng.v = (rng.v * 1664525 + 1013904223) & 0xffffffff; return (rng.v >>> 0) / 4294967296; }
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  for (let i = 0; i < 28; i++) {
    const sx = rand() * W;
    const sy = rand() * H;
    const sr = 0.7 + rand() * 1.4;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // === HEADER ===
  const headerH = 76;
  const headerGrad = ctx.createLinearGradient(0, 0, W, headerH);
  headerGrad.addColorStop(0, "#5865f2");
  headerGrad.addColorStop(0.5, "#7c3aed");
  headerGrad.addColorStop(1, "#5865f2");
  ctx.fillStyle = headerGrad;
  roundRect(ctx, 12, 12, W - 24, headerH, 14);
  ctx.fill();

  // Troféu desenhado em canvas (sem emoji)
  const tx = 28, ty = 18;
  ctx.fillStyle = "#FFD700";
  // Corpo do troféu
  ctx.beginPath();
  ctx.arc(tx + 12, ty + 12, 11, Math.PI, 0);
  ctx.lineTo(tx + 23, ty + 22);
  ctx.lineTo(tx + 1, ty + 22);
  ctx.closePath();
  ctx.fill();
  // Base
  ctx.fillRect(tx + 7, ty + 22, 10, 4);
  ctx.fillRect(tx + 4, ty + 26, 16, 3);
  // Alças
  ctx.strokeStyle = "#FFD700";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(tx + 2, ty + 12, 5, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(tx + 22, ty + 12, 5, Math.PI * 1.5, Math.PI * 0.5);
  ctx.stroke();

  // "RANKING DE XP" title
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 20px Arial";
  ctx.textAlign = "left";
  ctx.fillText("RANKING DE XP", 72, 44);

  // Server name + members
  let serverInfo = guild.name;
  if (serverInfo.length > 22) serverInfo = serverInfo.substring(0, 22) + "…";
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.font = "13px Arial";
  ctx.fillText(`${serverInfo}  •  ${formatNumber(guild.memberCount)} membros`, 72, 64);

  // Page badge (top-right)
  const pageTxt = `Página ${page}`;
  ctx.font = "bold 12px Arial";
  ctx.textAlign = "right";
  const pageW = ctx.measureText(pageTxt).width + 18;
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  roundRect(ctx, W - 24 - pageW, 28, pageW, 24, 8);
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillText(pageTxt, W - 24 - 9 + 2, 44);
  ctx.textAlign = "left";

  // Guild icon
  try {
    const iconURL = guild.iconURL({ extension: "png", size: 64 });
    if (iconURL) {
      const icon = await loadImage(iconURL);
      ctx.save();
      ctx.beginPath();
      ctx.arc(W - 46, 50, 18, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(icon, W - 64, 32, 36, 36);
      ctx.restore();
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(W - 46, 50, 18, 0, Math.PI * 2);
      ctx.stroke();
    }
  } catch (e) {}

  // === MEDAL CONFIGS ===
  const MEDALS = {
    1: { label: "1", ring: "#FFD700", glow: "rgba(255,215,0,0.35)", badge: ["#7d6200", "#FFD700"], text: "#FFD700" },
    2: { label: "2", ring: "#C0C0C0", glow: "rgba(192,192,192,0.30)", badge: ["#444", "#C0C0C0"], text: "#C0C0C0" },
    3: { label: "3", ring: "#CD7F32", glow: "rgba(205,127,50,0.30)", badge: ["#5a3200", "#CD7F32"], text: "#CD7F32" },
  };
  const DEFAULT_COLORS = { ring: "#5865f2", glow: "rgba(88,101,242,0.2)", text: "#a5b4fc" };

  // === USER CARDS ===
  const cardStartY = 100;
  const cardH = 82;
  const cardGap = 10;

  for (let i = 0; i < users.length; i++) {
    const user = users[i];
    const pos = (page - 1) * 5 + i + 1;
    const y = cardStartY + i * (cardH + cardGap);
    const medal = MEDALS[pos] || null;
    const col = medal || DEFAULT_COLORS;

    // Card background
    const cardBg = ctx.createLinearGradient(12, y, W - 12, y + cardH);
    if (medal) {
      cardBg.addColorStop(0, col.glow);
      cardBg.addColorStop(1, "rgba(15,15,35,0.8)");
    } else {
      cardBg.addColorStop(0, "rgba(88,101,242,0.08)");
      cardBg.addColorStop(1, "rgba(15,15,35,0.6)");
    }
    ctx.fillStyle = cardBg;
    roundRect(ctx, 12, y, W - 24, cardH, 14);
    ctx.fill();

    // Card border
    ctx.strokeStyle = medal ? col.ring : "rgba(88,101,242,0.25)";
    ctx.lineWidth = medal ? 1.8 : 1.2;
    roundRect(ctx, 12, y, W - 24, cardH, 14);
    ctx.stroke();

    // === RANK BADGE (left) ===
    const badgeX = 28;
    const badgeY = y + cardH / 2;
    if (medal) {
      // Gradient pill
      const badgeGrad = ctx.createLinearGradient(badgeX - 18, badgeY - 14, badgeX + 18, badgeY + 14);
      badgeGrad.addColorStop(0, medal.badge[0]);
      badgeGrad.addColorStop(1, medal.badge[1]);
      ctx.fillStyle = badgeGrad;
      roundRect(ctx, badgeX - 18, badgeY - 16, 36, 32, 10);
      ctx.fill();
      ctx.font = "bold 22px Arial";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff";
      ctx.fillText(medal.label, badgeX, badgeY + 8);
      ctx.textAlign = "left";
    } else {
      ctx.fillStyle = "rgba(255,255,255,0.07)";
      roundRect(ctx, badgeX - 18, badgeY - 16, 36, 32, 10);
      ctx.fill();
      ctx.fillStyle = col.text;
      ctx.font = "bold 17px Arial";
      ctx.textAlign = "center";
      ctx.fillText(`#${pos}`, badgeX, badgeY + 6);
      ctx.textAlign = "left";
    }

    // === AVATAR ===
    const avatarX = 82;
    const avatarY = y + cardH / 2;
    const avatarR = 26;

    // Glow ring
    if (medal) {
      ctx.shadowColor = col.ring;
      ctx.shadowBlur = 10;
    }
    ctx.strokeStyle = col.ring || col.text;
    ctx.lineWidth = medal ? 3 : 2;
    ctx.beginPath();
    ctx.arc(avatarX, avatarY, avatarR + 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;

    try {
      const avatar = await loadImage(user.avatarURL);
      ctx.save();
      ctx.beginPath();
      ctx.arc(avatarX, avatarY, avatarR, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(avatar, avatarX - avatarR, avatarY - avatarR, avatarR * 2, avatarR * 2);
      ctx.restore();
    } catch (e) {
      ctx.fillStyle = col.ring || "#5865f2";
      ctx.beginPath();
      ctx.arc(avatarX, avatarY, avatarR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 18px Arial";
      ctx.textAlign = "center";
      const safeChar = user.username.replace(/[^\x20-\x7E]/g, '').charAt(0).toUpperCase() || '?';
      ctx.fillText(safeChar, avatarX, avatarY + 6);
      ctx.textAlign = "left";
    }

    // === TEXT INFO ===
    const textX = avatarX + avatarR + 14;
    const nameMaxWidth = 220;

    // Username
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 17px Arial";
    let name = user.username;
    while (ctx.measureText(name).width > nameMaxWidth && name.length > 3) {
      name = name.slice(0, -1);
    }
    if (name !== user.username) name += "…";
    ctx.fillText(name, textX, y + 34);

    // Level label
    ctx.fillStyle = col.text || "#a5b4fc";
    ctx.font = "bold 12px Arial";
    ctx.fillText(`Nível ${user.level}`, textX, y + 52);

    // XP label
    const xpNeeded = xpForLevel(user.level);
    const xpCurrent = user.xp;
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.font = "11px Arial";
    ctx.fillText(`${formatNumber(xpCurrent)} / ${formatNumber(xpNeeded)} XP`, textX + 52, y + 52);

    // === XP BAR ===
    const barX = textX;
    const barY = y + 61;
    const barW = 240;
    const barH2 = 7;
    const progress = Math.min(xpCurrent / xpNeeded, 1);

    // Track
    ctx.fillStyle = "rgba(255,255,255,0.1)";
    roundRect(ctx, barX, barY, barW, barH2, barH2 / 2);
    ctx.fill();

    // Fill
    if (progress > 0) {
      const barGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
      if (medal && pos === 1) {
        barGrad.addColorStop(0, "#FFD700");
        barGrad.addColorStop(1, "#ff9d00");
      } else if (medal && pos === 2) {
        barGrad.addColorStop(0, "#9b9b9b");
        barGrad.addColorStop(1, "#e0e0e0");
      } else if (medal && pos === 3) {
        barGrad.addColorStop(0, "#CD7F32");
        barGrad.addColorStop(1, "#e8a060");
      } else {
        barGrad.addColorStop(0, "#5865f2");
        barGrad.addColorStop(1, "#7c3aed");
      }
      ctx.fillStyle = barGrad;
      roundRect(ctx, barX, barY, Math.max(barW * progress, barH2), barH2, barH2 / 2);
      ctx.fill();
    }

    // === LEVEL BADGE (right) ===
    const lvBadgeX = W - 36;
    const lvBadgeY = y + cardH / 2;
    const lvTxt = `Lv.${user.level}`;
    ctx.font = "bold 14px Arial";
    ctx.textAlign = "right";
    const lvW = ctx.measureText(lvTxt).width + 22;
    const lvBadgeGrad = ctx.createLinearGradient(lvBadgeX - lvW, lvBadgeY - 14, lvBadgeX, lvBadgeY + 14);
    lvBadgeGrad.addColorStop(0, medal ? medal.badge[0] : "rgba(88,101,242,0.4)");
    lvBadgeGrad.addColorStop(1, medal ? medal.badge[1] : "rgba(124,58,237,0.4)");
    ctx.fillStyle = lvBadgeGrad;
    roundRect(ctx, lvBadgeX - lvW, lvBadgeY - 15, lvW, 30, 10);
    ctx.fill();
    ctx.strokeStyle = medal ? col.ring : "rgba(88,101,242,0.5)";
    ctx.lineWidth = 1.2;
    roundRect(ctx, lvBadgeX - lvW, lvBadgeY - 15, lvW, 30, 10);
    ctx.stroke();
    ctx.fillStyle = medal ? col.text : "#a5b4fc";
    ctx.font = "bold 14px Arial";
    ctx.fillText(lvTxt, lvBadgeX - 11, lvBadgeY + 5);
    ctx.textAlign = "left";
  }

  // === FOOTER ===
  const footerY = cardStartY + users.length * (cardH + cardGap) + 14;
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.font = "bold 11px Arial";
  ctx.textAlign = "center";
  ctx.fillText("DENOXIS  •  Sistema de Níveis e XP", W / 2, footerY);
  ctx.textAlign = "left";

  return canvas.toBuffer("image/png");
}

module.exports = { createRankImage };
