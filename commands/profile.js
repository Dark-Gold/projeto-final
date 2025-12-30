const { SlashCommandBuilder, AttachmentBuilder } = require("discord.js");
const { createCanvas, loadImage, registerFont } = require("canvas");
const fs = require("fs");
const path = require("path");

const XP_FILE = "./xp.json";
const ECONOMY_FILE = "./economy.json";

function loadXP() {
  if (!fs.existsSync(XP_FILE)) return {};
  return JSON.parse(fs.readFileSync(XP_FILE, "utf8"));
}

function loadEconomy() {
  if (!fs.existsSync(ECONOMY_FILE)) return {};
  return JSON.parse(fs.readFileSync(ECONOMY_FILE, "utf8"));
}

function getTitle(level) {
  if (level >= 200) return { name: "Lenda Viva", emoji: "👑" };
  if (level >= 140) return { name: "Mestre Supremo", emoji: "⚜️" };
  if (level >= 110) return { name: "Grande Sábio", emoji: "🔮" };
  if (level >= 90) return { name: "Guerreiro", emoji: "⚔️" };
  if (level >= 70) return { name: "Guardião", emoji: "🛡️" };
  if (level >= 40) return { name: "Aventureiro", emoji: "🗺️" };
  if (level >= 20) return { name: "Aprendiz", emoji: "📚" };
  if (level >= 10) return { name: "Explorador", emoji: "🧭" };
  if (level >= 5) return { name: "Novato", emoji: "🌱" };
  return { name: "Iniciante", emoji: "✨" };
}

function calculateXPForLevel(level) {
  return level * 100;
}

function getRankInGuild(guildXP, userId) {
  const sorted = Object.entries(guildXP)
    .map(([id, data]) => ({ id, xp: data.xp || 0, level: data.level || 1 }))
    .sort((a, b) => (b.level * 1000 + b.xp) - (a.level * 1000 + a.xp));
  
  const rank = sorted.findIndex(u => u.id === userId) + 1;
  return rank || sorted.length + 1;
}

async function createProfileCard(user, userData, economyData, rank, guildName) {
  const width = 600;
  const height = 300;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");

  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, "#1a1a2e");
  gradient.addColorStop(0.5, "#16213e");
  gradient.addColorStop(1, "#0f0f23");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "#5865f2";
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, width - 20, height - 20);

  const level = userData.level || 1;
  const currentXP = userData.xp || 0;
  const xpNeeded = calculateXPForLevel(level);
  const title = getTitle(level);
  const totalMoney = (economyData.money || 0) + (economyData.balance || 0);

  try {
    const avatarURL = user.displayAvatarURL({ extension: "png", size: 128 });
    const avatar = await loadImage(avatarURL);
    
    ctx.save();
    ctx.beginPath();
    ctx.arc(90, 100, 55, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(avatar, 35, 45, 110, 110);
    ctx.restore();

    ctx.strokeStyle = "#5865f2";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(90, 100, 57, 0, Math.PI * 2);
    ctx.stroke();
  } catch (e) {
    ctx.fillStyle = "#5865f2";
    ctx.beginPath();
    ctx.arc(90, 100, 55, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 28px Arial";
  ctx.fillText(user.username, 170, 60);

  ctx.fillStyle = "#b9bbbe";
  ctx.font = "16px Arial";
  ctx.fillText(`${title.name}`, 170, 85);

  ctx.fillStyle = "#43b581";
  ctx.font = "bold 18px Arial";
  ctx.fillText(`Nível ${level}`, 170, 120);

  ctx.fillStyle = "#ffffff";
  ctx.font = "14px Arial";
  ctx.fillText(`${currentXP} / ${xpNeeded} XP`, 270, 120);

  const barX = 170;
  const barY = 135;
  const barWidth = 380;
  const barHeight = 20;
  const progress = Math.min(currentXP / xpNeeded, 1);

  ctx.fillStyle = "#40444b";
  ctx.beginPath();
  ctx.roundRect(barX, barY, barWidth, barHeight, 10);
  ctx.fill();

  const progressGradient = ctx.createLinearGradient(barX, barY, barX + barWidth * progress, barY);
  progressGradient.addColorStop(0, "#5865f2");
  progressGradient.addColorStop(1, "#43b581");
  ctx.fillStyle = progressGradient;
  ctx.beginPath();
  ctx.roundRect(barX, barY, barWidth * progress, barHeight, 10);
  ctx.fill();

  ctx.fillStyle = "#faa61a";
  ctx.font = "bold 20px Arial";
  ctx.fillText(`💰 ${totalMoney.toLocaleString()} moedas`, 170, 195);

  ctx.fillStyle = "#5865f2";
  ctx.font = "bold 20px Arial";
  ctx.fillText(`🏆 #${rank} no servidor`, 400, 195);

  ctx.fillStyle = "#72767d";
  ctx.font = "12px Arial";
  ctx.fillText(guildName, 170, 220);

  ctx.fillStyle = "#23272a";
  ctx.fillRect(30, 175, 120, 35);
  ctx.strokeStyle = "#5865f2";
  ctx.lineWidth = 2;
  ctx.strokeRect(30, 175, 120, 35);
  
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 14px Arial";
  ctx.textAlign = "center";
  ctx.fillText("Sobre Mim", 90, 197);
  ctx.textAlign = "left";

  ctx.fillStyle = "#5865f2";
  ctx.font = "bold 16px Arial";
  ctx.fillText("DENOXIS", width - 90, height - 20);

  return canvas.toBuffer("image/png");
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("profile")
    .setDescription("Veja seu perfil ou de outro membro")
    .addUserOption(option =>
      option
        .setName("usuario")
        .setDescription("Usuário para ver o perfil")
        .setRequired(false)
    ),

  async execute(interaction) {
    await interaction.deferReply();

    const targetUser = interaction.options.getUser("usuario") || interaction.user;
    
    const xpData = loadXP();
    const economyData = loadEconomy();
    
    const guildXP = xpData[interaction.guild.id] || {};
    const userXP = guildXP[targetUser.id] || { xp: 0, level: 1 };
    const userEconomy = economyData[targetUser.id] || { money: 0, balance: 0 };
    
    const rank = getRankInGuild(guildXP, targetUser.id);

    try {
      const buffer = await createProfileCard(
        targetUser,
        userXP,
        userEconomy,
        rank,
        interaction.guild.name
      );

      const attachment = new AttachmentBuilder(buffer, { name: "profile.png" });
      await interaction.editReply({ files: [attachment] });
    } catch (err) {
      console.error("Erro ao criar profile:", err);
      await interaction.editReply({ content: "❌ Erro ao gerar o perfil." });
    }
  }
};
