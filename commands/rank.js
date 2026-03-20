const { SlashCommandBuilder, AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { createCanvas, loadImage } = require("canvas");
const fs = require("fs");
const { getEmoji } = require("../utils/emojis");

function loadXP() {
  if (!fs.existsSync("./xp.json")) return {};
  return JSON.parse(fs.readFileSync("./xp.json", "utf8"));
}

function formatNumber(num) {
  if (num >= 1000000) return (num / 1000000).toFixed(1).replace(".", ",") + "M";
  if (num >= 1000) return (num / 1000).toFixed(1).replace(".", ",") + "K";
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

function roundRect(ctx, x, y, width, height, radius) {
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

async function createRankImage(guild, users, page) {
  const width = 600;
  const height = 520;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  const bgGradient = ctx.createLinearGradient(0, 0, width, height);
  bgGradient.addColorStop(0, "#1a1a35");
  bgGradient.addColorStop(0.5, "#2d2d5a");
  bgGradient.addColorStop(1, "#1a1a35");
  ctx.fillStyle = bgGradient;
  roundRect(ctx, 0, 0, width, height, 20);
  ctx.fill();

  ctx.strokeStyle = "rgba(88, 101, 242, 0.4)";
  ctx.lineWidth = 3;
  roundRect(ctx, 3, 3, width - 6, height - 6, 18);
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 255, 255, 0.03)";
  for (let i = 0; i < 15; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const size = 20 + Math.random() * 30;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }

  const headerGradient = ctx.createLinearGradient(0, 0, width, 70);
  headerGradient.addColorStop(0, "#5865f2");
  headerGradient.addColorStop(1, "#7c3aed");
  ctx.fillStyle = headerGradient;
  roundRect(ctx, 15, 15, width - 30, 70, 15);
  ctx.fill();

  try {
    const iconURL = guild.iconURL({ extension: "png", size: 64 });
    if (iconURL) {
      const icon = await loadImage(iconURL);
      ctx.save();
      ctx.beginPath();
      ctx.arc(55, 50, 22, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(icon, 33, 28, 44, 44);
      ctx.restore();
    }
  } catch (e) {}

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 22px Arial";
  ctx.fillText(guild.name, 90, 45);

  ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
  ctx.font = "14px Arial";
  ctx.fillText(`#${formatNumber(guild.memberCount)} membros`, 90, 65);

  ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
  ctx.font = "bold 12px Arial";
  ctx.textAlign = "right";
  ctx.fillText(`Página ${page}`, width - 30, 55);
  ctx.textAlign = "left";

  const startY = 105;
  const cardHeight = 75;
  const cardSpacing = 8;

  const positionColors = {
    1: { bg: "rgba(255, 215, 0, 0.15)", border: "#FFD700", text: "#FFD700" },
    2: { bg: "rgba(192, 192, 192, 0.15)", border: "#C0C0C0", text: "#C0C0C0" },
    3: { bg: "rgba(205, 127, 50, 0.15)", border: "#CD7F32", text: "#CD7F32" },
    default: { bg: "rgba(88, 101, 242, 0.1)", border: "rgba(88, 101, 242, 0.3)", text: "#ffffff" }
  };

  for (let i = 0; i < users.length; i++) {
    const user = users[i];
    const y = startY + i * (cardHeight + cardSpacing);
    const position = (page - 1) * 5 + i + 1;
    
    const colors = positionColors[position] || positionColors.default;

    ctx.fillStyle = colors.bg;
    roundRect(ctx, 15, y, width - 30, cardHeight, 12);
    ctx.fill();

    ctx.strokeStyle = colors.border;
    ctx.lineWidth = 1.5;
    roundRect(ctx, 15, y, width - 30, cardHeight, 12);
    ctx.stroke();

    try {
      const avatar = await loadImage(user.avatarURL);
      ctx.save();
      ctx.beginPath();
      ctx.arc(55, y + cardHeight / 2, 25, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(avatar, 30, y + cardHeight / 2 - 25, 50, 50);
      ctx.restore();

      ctx.strokeStyle = colors.border;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(55, y + cardHeight / 2, 26, 0, Math.PI * 2);
      ctx.stroke();
    } catch (e) {
      ctx.fillStyle = colors.border;
      ctx.beginPath();
      ctx.arc(55, y + cardHeight / 2, 25, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = colors.text;
    ctx.font = "bold 20px Arial";
    ctx.fillText(`#${position}`, 95, y + 30);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 16px Arial";
    const displayName = user.username.length > 18 ? user.username.substring(0, 18) + "..." : user.username;
    ctx.fillText(displayName, 135, y + 30);

    ctx.fillStyle = "rgba(255, 255, 255, 0.5)";
    ctx.font = "11px Arial";
    ctx.fillText(`ID: ${user.id}`, 95, y + 48);

    ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
    ctx.font = "12px Arial";
    const totalXP = (user.level - 1) * (user.level * 100 + 50) + user.xp;
    ctx.fillText(`XP Total: ${formatNumber(totalXP)} // Nível: ${formatNumber(user.level)}`, 95, y + 65);

    ctx.fillStyle = "#5865f2";
    ctx.font = "bold 24px Arial";
    ctx.textAlign = "right";
    ctx.fillText(`Lv.${user.level}`, width - 30, y + 45);
    ctx.textAlign = "left";
  }

  ctx.fillStyle = "rgba(255, 255, 255, 0.4)";
  ctx.font = "bold 11px Arial";
  ctx.textAlign = "center";
  ctx.fillText("DENOXIS • Sistema de Níveis", width / 2, height - 12);
  ctx.textAlign = "left";

  return canvas.toBuffer("image/png");
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("rank")
    .setDescription("Veja o ranking dos membros com mais XP no servidor")
    .addIntegerOption(option =>
      option.setName("pagina")
        .setDescription("Número da página")
        .setRequired(false)
        .setMinValue(1)
    ),

  async execute(interaction) {
    await interaction.deferReply();

    const xpData = loadXP();
    const guildId = interaction.guild.id;
    const guildXP = xpData[guildId] || {};

    const sorted = Object.entries(guildXP)
      .map(([id, data]) => ({
        id,
        username: data.username || "Usuário",
        xp: data.xp || 0,
        level: data.level || 1,
        avatarURL: `https://cdn.discordapp.com/embed/avatars/${parseInt(id) % 5}.png`
      }))
      .sort((a, b) => {
        const aTotal = (a.level - 1) * (a.level * 100 + 50) + a.xp;
        const bTotal = (b.level - 1) * (b.level * 100 + 50) + b.xp;
        return bTotal - aTotal;
      });

    if (sorted.length === 0) {
      return interaction.editReply(`${getEmoji("error")} | Nenhum usuário com XP neste servidor.`);
    }

    for (const user of sorted) {
      try {
        const member = await interaction.guild.members.fetch(user.id);
        user.avatarURL = member.user.displayAvatarURL({ extension: "png", size: 128 });
        user.username = member.user.username;
      } catch (e) {}
    }

    const page = interaction.options.getInteger("pagina") || 1;
    const perPage = 5;
    const maxPages = Math.ceil(sorted.length / perPage);
    const currentPage = Math.min(Math.max(page, 1), maxPages);
    
    const startIndex = (currentPage - 1) * perPage;
    const pageUsers = sorted.slice(startIndex, startIndex + perPage);

    try {
      const buffer = await createRankImage(interaction.guild, pageUsers, currentPage);
      const attachment = new AttachmentBuilder(buffer, { name: "ranking.png" });

      const row = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`rank_prev_${currentPage}`)
            .setLabel("◀")
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(currentPage <= 1),
          new ButtonBuilder()
            .setCustomId(`rank_next_${currentPage}`)
            .setLabel("▶")
            .setStyle(ButtonStyle.Primary)
            .setDisabled(currentPage >= maxPages)
        );

      await interaction.editReply({ 
        files: [attachment],
        components: maxPages > 1 ? [row] : []
      });

    } catch (err) {
      console.error("Erro ao criar ranking:", err);
      await interaction.editReply({ content: `${getEmoji("error")} | Erro ao gerar o ranking.` });
    }
  },

  async handlePagination(interaction, page) {
    await interaction.deferUpdate();

    const xpData = loadXP();
    const guildId = interaction.guild.id;
    const guildXP = xpData[guildId] || {};

    const sorted = Object.entries(guildXP)
      .map(([id, data]) => ({
        id,
        username: data.username || "Usuário",
        xp: data.xp || 0,
        level: data.level || 1,
        avatarURL: `https://cdn.discordapp.com/embed/avatars/${parseInt(id) % 5}.png`
      }))
      .sort((a, b) => {
        const aTotal = (a.level - 1) * (a.level * 100 + 50) + a.xp;
        const bTotal = (b.level - 1) * (b.level * 100 + 50) + b.xp;
        return bTotal - aTotal;
      });

    for (const user of sorted) {
      try {
        const member = await interaction.guild.members.fetch(user.id);
        user.avatarURL = member.user.displayAvatarURL({ extension: "png", size: 128 });
        user.username = member.user.username;
      } catch (e) {}
    }

    const perPage = 5;
    const maxPages = Math.ceil(sorted.length / perPage);
    const currentPage = Math.min(Math.max(page, 1), maxPages);
    
    const startIndex = (currentPage - 1) * perPage;
    const pageUsers = sorted.slice(startIndex, startIndex + perPage);

    try {
      const buffer = await createRankImage(interaction.guild, pageUsers, currentPage);
      const attachment = new AttachmentBuilder(buffer, { name: "ranking.png" });

      const row = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`rank_prev_${currentPage}`)
            .setLabel("◀")
            .setStyle(ButtonStyle.Secondary)
            .setDisabled(currentPage <= 1),
          new ButtonBuilder()
            .setCustomId(`rank_next_${currentPage}`)
            .setLabel("▶")
            .setStyle(ButtonStyle.Primary)
            .setDisabled(currentPage >= maxPages)
        );

      await interaction.editReply({ 
        files: [attachment],
        components: maxPages > 1 ? [row] : []
      });

    } catch (err) {
      console.error("Erro ao criar ranking paginação:", err);
    }
  }
};
