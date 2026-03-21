const { SlashCommandBuilder, EmbedBuilder, AttachmentBuilder } = require("discord.js");
const { createCanvas, loadImage } = require("canvas");
const { getEmoji } = require("../utils/emojis");
const fs = require("fs");

const STATS_FILE = "./userstats.json";

function loadStats() {
  try {
    if (fs.existsSync(STATS_FILE)) {
      return JSON.parse(fs.readFileSync(STATS_FILE, "utf8"));
    }
  } catch (e) {}
  return {};
}

function getUserStats(guildId, userId) {
  const stats = loadStats();
  return stats[guildId]?.[userId] || {
    messages: { total: 0, daily: [] },
    voice: { total: 0, daily: [] },
    channels: {},
    voiceChannels: {}
  };
}

function getMessagesInPeriod(daily, days) {
  const now = Date.now();
  const cutoff = now - days * 24 * 60 * 60 * 1000;
  return daily.filter(d => d.time > cutoff).reduce((sum, d) => sum + d.count, 0);
}

function getVoiceInPeriod(daily, days) {
  const now = Date.now();
  const cutoff = now - days * 24 * 60 * 60 * 1000;
  return daily.filter(d => d.time > cutoff).reduce((sum, d) => sum + d.minutes, 0);
}

function formatNumber(num) {
  if (num >= 1000) return (num / 1000).toFixed(1) + "k";
  return num.toString();
}

function formatHours(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}min`;
  return `${h}h ${m}min`;
}

function getUserRank(guildId, userId, type) {
  const stats = loadStats();
  const guildStats = stats[guildId] || {};
  
  const users = Object.entries(guildStats).map(([uid, data]) => ({
    id: uid,
    value: type === "message" ? data.messages?.total || 0 : data.voice?.total || 0
  })).sort((a, b) => b.value - a.value);
  
  const rank = users.findIndex(u => u.id === userId) + 1;
  return rank || users.length + 1;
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
  ctx.fill();
}

async function generateStatsCard(user, member, stats, guildName, messageRank, voiceRank) {
  const canvas = createCanvas(520, 340);
  const ctx = canvas.getContext("2d");

  const gradient = ctx.createLinearGradient(0, 0, 520, 340);
  gradient.addColorStop(0, "#0f0f1a");
  gradient.addColorStop(0.5, "#1a1a2e");
  gradient.addColorStop(1, "#0f0f1a");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 520, 340);

  ctx.strokeStyle = "#6c5ce7";
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 516, 336);
  
  ctx.strokeStyle = "#a29bfe33";
  ctx.lineWidth = 1;
  ctx.strokeRect(8, 8, 504, 324);

  try {
    const avatar = await loadImage(user.displayAvatarURL({ extension: "png", size: 128 }));
    
    ctx.save();
    ctx.shadowColor = "#6c5ce7";
    ctx.shadowBlur = 15;
    ctx.beginPath();
    ctx.arc(60, 55, 35, 0, Math.PI * 2);
    ctx.fillStyle = "#6c5ce7";
    ctx.fill();
    ctx.restore();
    
    ctx.save();
    ctx.beginPath();
    ctx.arc(60, 55, 32, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(avatar, 28, 23, 64, 64);
    ctx.restore();
  } catch (e) {
    ctx.fillStyle = "#6c5ce7";
    ctx.beginPath();
    ctx.arc(60, 55, 32, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 20px Arial, sans-serif";
  ctx.fillText(user.username, 110, 50);
  
  ctx.fillStyle = "#a29bfe";
  ctx.font = "13px Arial, sans-serif";
  const displayGuild = guildName.length > 25 ? guildName.slice(0, 22) + "..." : guildName;
  ctx.fillText(displayGuild, 110, 70);

  const joinedOn = member.joinedAt?.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" }) || "---";
  
  ctx.fillStyle = "#2d2d44";
  roundRect(ctx, 340, 30, 160, 50, 8);
  
  ctx.fillStyle = "#888";
  ctx.font = "10px Arial";
  ctx.fillText("Entrou em", 355, 50);
  ctx.fillStyle = "#fff";
  ctx.font = "bold 14px Arial";
  ctx.fillText(joinedOn, 355, 68);

  ctx.fillStyle = "#1e1e32";
  roundRect(ctx, 20, 100, 150, 80, 10);
  
  ctx.fillStyle = "#a29bfe";
  ctx.font = "bold 12px Arial";
  ctx.fillText("Ranking no Servidor", 35, 122);
  
  ctx.fillStyle = "#6c5ce7";
  roundRect(ctx, 35, 135, 55, 25, 5);
  ctx.fillStyle = "#fff";
  ctx.font = "11px Arial";
  ctx.fillText("Msgs", 45, 152);
  ctx.fillStyle = "#00d4aa";
  ctx.font = "bold 14px Arial";
  ctx.fillText(`#${messageRank}`, 100, 152);
  
  ctx.fillStyle = "#6c5ce7";
  roundRect(ctx, 35, 162, 55, 25, 5);
  ctx.fillStyle = "#fff";
  ctx.font = "11px Arial";
  ctx.fillText("Voz", 50, 179);
  ctx.fillStyle = "#00d4aa";
  ctx.font = "bold 14px Arial";
  ctx.fillText(`#${voiceRank}`, 100, 179);

  const msg1d = getMessagesInPeriod(stats.messages?.daily || [], 1);
  const msg7d = getMessagesInPeriod(stats.messages?.daily || [], 7);
  const msg30d = getMessagesInPeriod(stats.messages?.daily || [], 30);

  ctx.fillStyle = "#1e1e32";
  roundRect(ctx, 185, 100, 150, 80, 10);
  
  ctx.fillStyle = "#a29bfe";
  ctx.font = "bold 12px Arial";
  ctx.fillText("Mensagens", 210, 122);
  
  ctx.fillStyle = "#ccc";
  ctx.font = "11px Arial";
  ctx.fillText(`Hoje:    ${formatNumber(msg1d)}`, 200, 142);
  ctx.fillText(`7 dias:  ${formatNumber(msg7d)}`, 200, 158);
  ctx.fillText(`30 dias: ${formatNumber(msg30d)}`, 200, 174);

  const voice1d = getVoiceInPeriod(stats.voice?.daily || [], 1);
  const voice7d = getVoiceInPeriod(stats.voice?.daily || [], 7);
  const voice30d = getVoiceInPeriod(stats.voice?.daily || [], 30);

  ctx.fillStyle = "#1e1e32";
  roundRect(ctx, 350, 100, 150, 80, 10);
  
  ctx.fillStyle = "#a29bfe";
  ctx.font = "bold 12px Arial";
  ctx.fillText("Tempo em Voz", 375, 122);
  
  ctx.fillStyle = "#ccc";
  ctx.font = "11px Arial";
  ctx.fillText(`Hoje:    ${formatHours(voice1d)}`, 365, 142);
  ctx.fillText(`7 dias:  ${formatHours(voice7d)}`, 365, 158);
  ctx.fillText(`30 dias: ${formatHours(voice30d)}`, 365, 174);

  const channels = Object.entries(stats.channels || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  
  const voiceChans = Object.entries(stats.voiceChannels || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2);

  ctx.fillStyle = "#1e1e32";
  roundRect(ctx, 20, 195, 240, 100, 10);
  
  ctx.fillStyle = "#a29bfe";
  ctx.font = "bold 12px Arial";
  ctx.fillText("Canais Mais Usados", 35, 217);
  
  ctx.fillStyle = "#ccc";
  ctx.font = "10px Arial";
  let y = 235;
  
  if (channels.length === 0 && voiceChans.length === 0) {
    ctx.fillStyle = "#666";
    ctx.fillText("Nenhum dado ainda...", 35, y);
  } else {
    channels.forEach(([name, count]) => {
      const displayName = name.length > 18 ? name.slice(0, 15) + "..." : name;
      ctx.fillStyle = "#888";
      ctx.fillText(`#`, 35, y);
      ctx.fillStyle = "#ccc";
      ctx.fillText(`${displayName}`, 45, y);
      ctx.fillStyle = "#00d4aa";
      ctx.fillText(`${formatNumber(count)} msgs`, 170, y);
      y += 16;
    });
    voiceChans.forEach(([name, mins]) => {
      const displayName = name.length > 18 ? name.slice(0, 15) + "..." : name;
      ctx.fillStyle = "#ff9f43";
      ctx.fillText(`♪`, 35, y);
      ctx.fillStyle = "#ccc";
      ctx.fillText(`${displayName}`, 48, y);
      ctx.fillStyle = "#ff9f43";
      ctx.fillText(`${formatHours(mins)}`, 170, y);
      y += 16;
    });
  }

  ctx.fillStyle = "#1e1e32";
  roundRect(ctx, 275, 195, 225, 100, 10);
  
  ctx.fillStyle = "#a29bfe";
  ctx.font = "bold 12px Arial";
  ctx.fillText("Atividade (30 dias)", 290, 217);
  
  ctx.fillStyle = "#00d4aa";
  ctx.fillRect(410, 210, 10, 10);
  ctx.fillStyle = "#888";
  ctx.font = "9px Arial";
  ctx.fillText("Msgs", 423, 218);
  
  ctx.fillStyle = "#ff9f43";
  ctx.fillRect(455, 210, 10, 10);
  ctx.fillText("Voz", 468, 218);

  const dailyData = [];
  for (let i = 29; i >= 0; i--) {
    const dayStart = Date.now() - (i + 1) * 24 * 60 * 60 * 1000;
    const dayEnd = Date.now() - i * 24 * 60 * 60 * 1000;
    
    const msgs = (stats.messages?.daily || [])
      .filter(d => d.time >= dayStart && d.time < dayEnd)
      .reduce((sum, d) => sum + d.count, 0);
    
    const voice = (stats.voice?.daily || [])
      .filter(d => d.time >= dayStart && d.time < dayEnd)
      .reduce((sum, d) => sum + d.minutes, 0);
    
    dailyData.push({ msgs, voice });
  }

  const maxMsg = Math.max(...dailyData.map(d => d.msgs), 1);
  const maxVoice = Math.max(...dailyData.map(d => d.voice), 1);

  ctx.strokeStyle = "#00d4aa";
  ctx.lineWidth = 2;
  ctx.beginPath();
  dailyData.forEach((d, i) => {
    const x = 290 + (i * 6.5);
    const h = (d.msgs / maxMsg) * 55;
    const yPos = 285 - h;
    if (i === 0) ctx.moveTo(x, yPos);
    else ctx.lineTo(x, yPos);
  });
  ctx.stroke();

  ctx.strokeStyle = "#ff9f43";
  ctx.beginPath();
  dailyData.forEach((d, i) => {
    const x = 290 + (i * 6.5);
    const h = (d.voice / maxVoice) * 55;
    const yPos = 285 - h;
    if (i === 0) ctx.moveTo(x, yPos);
    else ctx.lineTo(x, yPos);
  });
  ctx.stroke();

  ctx.fillStyle = "#555";
  ctx.font = "9px Arial";
  ctx.fillText("Dados dos últimos 30 dias", 20, 315);
  
  ctx.fillStyle = "#6c5ce7";
  ctx.font = "bold 11px Arial";
  ctx.fillText("Denoxis", 460, 315);

  return canvas.toBuffer();
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("stats")
    .setDescription("📊 Ver estatísticas de atividade no servidor")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("🎯 Usuário para ver estatísticas (padrão: você mesmo)")
        .setRequired(false)
    ),

  async execute(interaction) {
    await interaction.deferReply();

    const target = interaction.options.getUser("usuario") || interaction.user;
    const member = interaction.guild.members.cache.get(target.id);

    if (!member) {
      return interaction.editReply({ content: `${getEmoji("error")} | Usuário não encontrado no servidor.` });
    }

    const stats = getUserStats(interaction.guild.id, target.id);
    const messageRank = getUserRank(interaction.guild.id, target.id, "message");
    const voiceRank = getUserRank(interaction.guild.id, target.id, "voice");

    try {
      const buffer = await generateStatsCard(
        target, 
        member, 
        stats, 
        interaction.guild.name,
        messageRank,
        voiceRank
      );

      const attachment = new AttachmentBuilder(buffer, { name: "estatisticas.png" });
      await interaction.editReply({ files: [attachment] });

    } catch (err) {
      console.error("Erro ao gerar card de stats:", err);
      
      const msg1d = getMessagesInPeriod(stats.messages?.daily || [], 1);
      const msg7d = getMessagesInPeriod(stats.messages?.daily || [], 7);
      const msg30d = getMessagesInPeriod(stats.messages?.daily || [], 30);
      const voice30d = getVoiceInPeriod(stats.voice?.daily || [], 30);

      const embed = new EmbedBuilder()
        .setColor(0x6c5ce7)
        .setTitle(`📊 Estatísticas de ${target.username}`)
        .setThumbnail(target.displayAvatarURL())
        .addFields(
          { name: "🏆 Ranking", value: `Mensagens: #${messageRank}\nVoz: #${voiceRank}`, inline: true },
          { name: "💬 Mensagens", value: `Hoje: ${msg1d}\n7 dias: ${msg7d}\n30 dias: ${msg30d}`, inline: true },
          { name: "🔊 Voz (30d)", value: `${formatHours(voice30d)}`, inline: true }
        )
        .setFooter({ text: "Dados dos últimos 30 dias" })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    }
  }
};
