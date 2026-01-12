const { SlashCommandBuilder, EmbedBuilder, AttachmentBuilder } = require("discord.js");
const { createCanvas, loadImage } = require("canvas");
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
  return (minutes / 60).toFixed(2);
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

async function generateStatsCard(user, member, stats, guildName, messageRank, voiceRank) {
  const canvas = createCanvas(500, 380);
  const ctx = canvas.getContext("2d");

  const gradient = ctx.createLinearGradient(0, 0, 500, 380);
  gradient.addColorStop(0, "#1a1a2e");
  gradient.addColorStop(1, "#16213e");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 500, 380);

  ctx.strokeStyle = "#2a2a4e";
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, 480, 360);

  try {
    const avatar = await loadImage(user.displayAvatarURL({ extension: "png", size: 64 }));
    ctx.save();
    ctx.beginPath();
    ctx.arc(50, 50, 25, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(avatar, 25, 25, 50, 50);
    ctx.restore();
  } catch (e) {
    ctx.fillStyle = "#5865F2";
    ctx.beginPath();
    ctx.arc(50, 50, 25, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 18px Arial";
  ctx.fillText(user.username, 85, 45);
  
  ctx.fillStyle = "#888888";
  ctx.font = "12px Arial";
  ctx.fillText(guildName, 85, 62);

  const createdOn = member.guild.createdAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const joinedOn = member.joinedAt?.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) || "Unknown";

  ctx.fillStyle = "#444466";
  ctx.fillRect(300, 25, 85, 22);
  ctx.fillRect(395, 25, 85, 22);
  
  ctx.fillStyle = "#888888";
  ctx.font = "9px Arial";
  ctx.fillText("Created On", 310, 35);
  ctx.fillText("Joined On", 405, 35);
  
  ctx.fillStyle = "#ffffff";
  ctx.font = "9px Arial";
  ctx.fillText(createdOn, 310, 44);
  ctx.fillText(joinedOn, 405, 44);

  ctx.fillStyle = "#2a2a4e";
  ctx.fillRect(20, 85, 140, 60);
  ctx.fillStyle = "#888888";
  ctx.font = "bold 11px Arial";
  ctx.fillText("Server Ranks", 30, 100);
  ctx.font = "11px Arial";
  
  ctx.fillStyle = "#5865F2";
  ctx.fillRect(30, 110, 55, 20);
  ctx.fillStyle = "#ffffff";
  ctx.font = "10px Arial";
  ctx.fillText("Message", 35, 123);
  ctx.fillStyle = "#00ff88";
  ctx.fillText(`#${messageRank}`, 100, 123);
  
  ctx.fillStyle = "#5865F2";
  ctx.fillRect(30, 132, 55, 20);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("Voice", 35, 145);
  ctx.fillStyle = "#00ff88";
  ctx.fillText(`#${voiceRank}`, 100, 145);

  const msg1d = getMessagesInPeriod(stats.messages?.daily || [], 1);
  const msg7d = getMessagesInPeriod(stats.messages?.daily || [], 7);
  const msg30d = getMessagesInPeriod(stats.messages?.daily || [], 30);

  ctx.fillStyle = "#2a2a4e";
  ctx.fillRect(175, 85, 140, 60);
  ctx.fillStyle = "#888888";
  ctx.font = "bold 11px Arial";
  ctx.fillText("Messages", 185, 100);
  
  ctx.fillStyle = "#ffffff";
  ctx.font = "10px Arial";
  ctx.fillText(`1d   ${formatNumber(msg1d)} messages`, 185, 118);
  ctx.fillText(`7d   ${formatNumber(msg7d)} messages`, 185, 133);
  ctx.fillText(`30d  ${formatNumber(msg30d)} messages`, 185, 148);

  const voice1d = getVoiceInPeriod(stats.voice?.daily || [], 1);
  const voice7d = getVoiceInPeriod(stats.voice?.daily || [], 7);
  const voice30d = getVoiceInPeriod(stats.voice?.daily || [], 30);

  ctx.fillStyle = "#2a2a4e";
  ctx.fillRect(330, 85, 150, 60);
  ctx.fillStyle = "#888888";
  ctx.font = "bold 11px Arial";
  ctx.fillText("Voice Activity", 340, 100);
  
  ctx.fillStyle = "#ffffff";
  ctx.font = "10px Arial";
  ctx.fillText(`1d   ${formatHours(voice1d)} hours`, 340, 118);
  ctx.fillText(`7d   ${formatHours(voice7d)} hours`, 340, 133);
  ctx.fillText(`30d  ${formatHours(voice30d)} hours`, 340, 148);

  const channels = Object.entries(stats.channels || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  
  const voiceChans = Object.entries(stats.voiceChannels || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  ctx.fillStyle = "#2a2a4e";
  ctx.fillRect(20, 160, 230, 90);
  ctx.fillStyle = "#888888";
  ctx.font = "bold 11px Arial";
  ctx.fillText("Top Channels & Applications", 30, 178);
  
  ctx.fillStyle = "#ffffff";
  ctx.font = "10px Arial";
  let y = 195;
  channels.forEach(([name, count]) => {
    ctx.fillText(`# ${name.slice(0, 15)}...`, 30, y);
    ctx.fillText(`${formatNumber(count)} messages`, 140, y);
    y += 18;
  });
  voiceChans.forEach(([name, mins]) => {
    ctx.fillText(`🔊 ${name.slice(0, 15)}...`, 30, y);
    ctx.fillText(`${formatHours(mins)} hours`, 140, y);
    y += 18;
  });

  ctx.fillStyle = "#2a2a4e";
  ctx.fillRect(260, 160, 220, 90);
  ctx.fillStyle = "#888888";
  ctx.font = "bold 11px Arial";
  ctx.fillText("Charts", 270, 178);
  
  ctx.fillStyle = "#00ff88";
  ctx.fillRect(330, 172, 8, 8);
  ctx.fillStyle = "#ffffff";
  ctx.font = "9px Arial";
  ctx.fillText("Message", 342, 179);
  
  ctx.fillStyle = "#ff6b9d";
  ctx.fillRect(395, 172, 8, 8);
  ctx.fillText("Voice", 407, 179);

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

  ctx.strokeStyle = "#00ff88";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  dailyData.forEach((d, i) => {
    const x = 270 + (i * 6);
    const h = (d.msgs / maxMsg) * 50;
    const y = 240 - h;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  ctx.strokeStyle = "#ff6b9d";
  ctx.beginPath();
  dailyData.forEach((d, i) => {
    const x = 270 + (i * 6);
    const h = (d.voice / maxVoice) * 50;
    const y = 240 - h;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  ctx.fillStyle = "#666666";
  ctx.font = "9px Arial";
  ctx.fillText("Server Lookback: Last 30 days — Timezone: UTC", 20, 270);
  
  ctx.fillStyle = "#5865F2";
  ctx.font = "bold 10px Arial";
  ctx.fillText("Powered by Denoxis", 380, 270);

  return canvas.toBuffer();
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("stats")
    .setDescription("Ver estatísticas de atividade no servidor")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("Usuário para ver estatísticas")
        .setRequired(false)
    ),

  async execute(interaction) {
    await interaction.deferReply();

    const target = interaction.options.getUser("usuario") || interaction.user;
    const member = interaction.guild.members.cache.get(target.id);

    if (!member) {
      return interaction.editReply({ content: "❌ Usuário não encontrado no servidor." });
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

      const attachment = new AttachmentBuilder(buffer, { name: "stats.png" });
      await interaction.editReply({ files: [attachment] });

    } catch (err) {
      console.error("Erro ao gerar card de stats:", err);
      
      const msg1d = getMessagesInPeriod(stats.messages?.daily || [], 1);
      const msg7d = getMessagesInPeriod(stats.messages?.daily || [], 7);
      const msg30d = getMessagesInPeriod(stats.messages?.daily || [], 30);
      const voice30d = getVoiceInPeriod(stats.voice?.daily || [], 30);

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle(`📊 Estatísticas de ${target.username}`)
        .setThumbnail(target.displayAvatarURL())
        .addFields(
          { name: "🏆 Ranking", value: `Mensagens: #${messageRank}\nVoz: #${voiceRank}`, inline: true },
          { name: "💬 Mensagens", value: `1d: ${msg1d}\n7d: ${msg7d}\n30d: ${msg30d}`, inline: true },
          { name: "🔊 Voz (30d)", value: `${formatHours(voice30d)} horas`, inline: true }
        )
        .setFooter({ text: "Últimos 30 dias" })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    }
  }
};
