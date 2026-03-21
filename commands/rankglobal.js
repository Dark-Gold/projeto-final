const { SlashCommandBuilder, AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { createCanvas, loadImage } = require("canvas");
const { getEmoji } = require("../utils/emojis");
const fs = require("fs");

function loadEconomy() {
  try {
    if (fs.existsSync("./economy.json")) {
      return JSON.parse(fs.readFileSync("./economy.json", "utf8"));
    }
  } catch (e) {}
  return {};
}

function loadXP() {
  try {
    if (fs.existsSync("./xp.json")) {
      return JSON.parse(fs.readFileSync("./xp.json", "utf8"));
    }
  } catch (e) {}
  return {};
}

function formatNumber(num) {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
  if (num >= 1000) return (num / 1000).toFixed(1) + "K";
  return num.toString();
}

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

async function createRankingCanvas(users, type, client) {
  const width = 700;
  const height = 500;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  const gradient = ctx.createLinearGradient(0, 0, width, height);
  if (type === "noxis") {
    gradient.addColorStop(0, "#1a1a2e");
    gradient.addColorStop(0.5, "#16213e");
    gradient.addColorStop(1, "#0f3460");
  } else {
    gradient.addColorStop(0, "#1a1a2e");
    gradient.addColorStop(0.5, "#2d1b4e");
    gradient.addColorStop(1, "#1a1a2e");
  }
  ctx.fillStyle = gradient;
  roundRect(ctx, 0, 0, width, height, 20);
  ctx.fill();

  ctx.strokeStyle = type === "noxis" ? "#FFD700" : "#9B59B6";
  ctx.lineWidth = 3;
  roundRect(ctx, 0, 0, width, height, 20);
  ctx.stroke();

  const titleGradient = ctx.createLinearGradient(0, 30, 400, 30);
  if (type === "noxis") {
    titleGradient.addColorStop(0, "#FFD700");
    titleGradient.addColorStop(1, "#FFA500");
  } else {
    titleGradient.addColorStop(0, "#9B59B6");
    titleGradient.addColorStop(1, "#E91E63");
  }
  ctx.fillStyle = titleGradient;
  ctx.font = "bold 28px Arial";
  ctx.textAlign = "center";
  const title = type === "noxis" ? "RANKING GLOBAL - RIQUEZA" : "RANKING GLOBAL - NÍVEL";
  ctx.fillText(title, width / 2, 45);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(50, 65);
  ctx.lineTo(width - 50, 65);
  ctx.stroke();

  const medalColors = ["#FFD700", "#C0C0C0", "#CD7F32"];
  const rowColors = [
    "rgba(255, 215, 0, 0.15)",
    "rgba(192, 192, 192, 0.12)",
    "rgba(205, 127, 50, 0.12)",
    "rgba(88, 101, 242, 0.08)",
    "rgba(88, 101, 242, 0.08)"
  ];

  const startY = 85;
  const rowHeight = 75;

  for (let i = 0; i < Math.min(users.length, 5); i++) {
    const user = users[i];
    const y = startY + (i * rowHeight);

    ctx.fillStyle = rowColors[i] || "rgba(255, 255, 255, 0.05)";
    roundRect(ctx, 20, y, width - 40, rowHeight - 10, 12);
    ctx.fill();

    if (i < 3) {
      ctx.strokeStyle = medalColors[i];
      ctx.lineWidth = 2;
      roundRect(ctx, 20, y, width - 40, rowHeight - 10, 12);
      ctx.stroke();
    }

    ctx.textAlign = "left";
    
    const medalX = 45;
    const medalY = y + 32;
    const medalSize = 28;
    
    if (i < 3) {
      ctx.beginPath();
      ctx.arc(medalX, medalY, medalSize / 2, 0, Math.PI * 2);
      ctx.fillStyle = medalColors[i];
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.3)";
      ctx.lineWidth = 2;
      ctx.stroke();
      
      ctx.fillStyle = "#000000";
      ctx.font = "bold 16px Arial";
      ctx.textAlign = "center";
      ctx.fillText(`${i + 1}`, medalX, medalY + 6);
      ctx.textAlign = "left";
    } else {
      ctx.fillStyle = "#72767d";
      ctx.font = "bold 22px Arial";
      ctx.textAlign = "center";
      ctx.fillText(`#${i + 1}`, medalX, medalY + 6);
      ctx.textAlign = "left";
    }

    let avatarImg = null;
    let username = user.username || `User`;
    try {
      const fetchedUser = await client.users.fetch(user.id);
      username = fetchedUser.username;
      if (fetchedUser.avatar) {
        const avatarUrl = fetchedUser.displayAvatarURL({ extension: "png", size: 64 });
        avatarImg = await loadImage(avatarUrl);
      }
    } catch (e) {}

    const avatarX = 90;
    const avatarY = y + 10;
    const avatarSize = 45;

    if (avatarImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize/2, avatarY + avatarSize/2, avatarSize/2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(avatarImg, avatarX, avatarY, avatarSize, avatarSize);
      ctx.restore();
    } else {
      ctx.fillStyle = "#5865F2";
      ctx.beginPath();
      ctx.arc(avatarX + avatarSize/2, avatarY + avatarSize/2, avatarSize/2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 20px Arial";
      ctx.textAlign = "center";
      ctx.fillText(username.charAt(0).toUpperCase(), avatarX + avatarSize/2, avatarY + avatarSize/2 + 7);
    }

    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 20px Arial";
    ctx.fillText(username, 150, y + 35);

    ctx.fillStyle = "#b9bbbe";
    ctx.font = "14px Arial";
    if (type === "noxis") {
      ctx.fillText(`Total em Noxis`, 150, y + 55);
    } else {
      ctx.fillText(`Nível ${user.level} • ${formatNumber(user.totalXP)} XP total`, 150, y + 55);
    }

    ctx.textAlign = "right";
    if (type === "noxis") {
      const valueGradient = ctx.createLinearGradient(width - 150, y + 40, width - 40, y + 40);
      valueGradient.addColorStop(0, "#FFD700");
      valueGradient.addColorStop(1, "#FFA500");
      ctx.fillStyle = valueGradient;
      ctx.font = "bold 26px Arial";
      ctx.fillText(`${formatNumber(user.total)} Noxis`, width - 40, y + 45);
    } else {
      const valueGradient = ctx.createLinearGradient(width - 150, y + 40, width - 40, y + 40);
      valueGradient.addColorStop(0, "#9B59B6");
      valueGradient.addColorStop(1, "#E91E63");
      ctx.fillStyle = valueGradient;
      ctx.font = "bold 26px Arial";
      ctx.fillText(`Nv. ${user.level}`, width - 40, y + 45);
    }
  }

  ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
  ctx.font = "11px Arial";
  ctx.textAlign = "right";
  ctx.fillText("DENOXIS", width - 25, height - 15);

  return canvas.toBuffer("image/png");
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("rankglobal")
    .setDescription("🌍 Veja o ranking global de Noxis e XP"),

  async execute(interaction) {
    await interaction.deferReply();

    const economy = loadEconomy();
    const xpData = loadXP();

    const noxisRanking = Object.entries(economy)
      .map(([id, data]) => ({
        id,
        total: (data.money || 0) + (data.balance || 0)
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);

    const xpUsers = {};
    for (const guildId in xpData) {
      for (const userId in xpData[guildId]) {
        const userData = xpData[guildId][userId];
        if (!xpUsers[userId]) {
          xpUsers[userId] = { level: 0, xp: 0, username: userData.username };
        }
        if (userData.level > xpUsers[userId].level) {
          xpUsers[userId].level = userData.level;
          xpUsers[userId].xp = userData.xp;
          xpUsers[userId].username = userData.username;
        }
      }
    }

    const xpRanking = Object.entries(xpUsers)
      .map(([id, data]) => ({
        id,
        level: data.level || 1,
        xp: data.xp || 0,
        username: data.username,
        totalXP: (data.level * 100 + 50) * (data.level - 1) + data.xp
      }))
      .sort((a, b) => b.totalXP - a.totalXP)
      .slice(0, 5);

    const row = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId("global_noxis")
          .setLabel("Riqueza (₦)")
          .setEmoji("💰")
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId("global_xp")
          .setLabel("Nível (XP)")
          .setEmoji("⭐")
          .setStyle(ButtonStyle.Secondary)
      );

    const noxisBuffer = await createRankingCanvas(noxisRanking, "noxis", interaction.client);
    const attachment = new AttachmentBuilder(noxisBuffer, { name: "ranking.png" });

    const response = await interaction.editReply({ files: [attachment], components: [row] });

    const collector = response.createMessageComponentCollector({ time: 60000 });

    collector.on("collect", async (i) => {
      if (i.user.id !== interaction.user.id) {
        return i.reply({ content: `${getEmoji("error")} Apenas quem usou o comando pode interagir!`, ephemeral: true });
      }

      await i.deferUpdate();

      const newRow = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId("global_noxis")
            .setLabel("Riqueza (₦)")
            .setEmoji("💰")
            .setStyle(i.customId === "global_noxis" ? ButtonStyle.Primary : ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId("global_xp")
            .setLabel("Nível (XP)")
            .setEmoji("⭐")
            .setStyle(i.customId === "global_xp" ? ButtonStyle.Primary : ButtonStyle.Secondary)
        );

      const type = i.customId === "global_noxis" ? "noxis" : "xp";
      const data = type === "noxis" ? noxisRanking : xpRanking;
      const buffer = await createRankingCanvas(data, type, interaction.client);
      const newAttachment = new AttachmentBuilder(buffer, { name: "ranking.png" });

      await i.editReply({ files: [newAttachment], components: [newRow] });
    });

    collector.on("end", async () => {
      try {
        await response.edit({ components: [] });
      } catch (e) {}
    });
  }
};
