const { SlashCommandBuilder, EmbedBuilder, version: djsVersion } = require("discord.js");
const os = require("os");

function formatUptime(ms) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
  if (hours > 0) return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

function formatMemory(bytes) {
  const mb = bytes / 1024 / 1024;
  return `${mb.toFixed(2)} MB`;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("botinfo")
    .setDescription("Ver informações e estatísticas do bot"),

  async execute(interaction) {
    const client = interaction.client;
    
    const totalUsers = client.guilds.cache.reduce((acc, guild) => acc + guild.memberCount, 0);
    const totalChannels = client.channels.cache.size;
    const totalCommands = client.commands?.size || 0;
    
    const memUsage = process.memoryUsage();
    const uptime = formatUptime(client.uptime);

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({ 
        name: client.user.username, 
        iconURL: client.user.displayAvatarURL() 
      })
      .setThumbnail(client.user.displayAvatarURL({ size: 256 }))
      .setTitle("📊 Informações do Bot")
      .addFields(
        { name: "🤖 Nome", value: client.user.tag, inline: true },
        { name: "🆔 ID", value: client.user.id, inline: true },
        { name: "⏱️ Uptime", value: uptime, inline: true },
        { name: "🌐 Servidores", value: `${client.guilds.cache.size}`, inline: true },
        { name: "👥 Usuários", value: `${totalUsers.toLocaleString()}`, inline: true },
        { name: "💬 Canais", value: `${totalChannels}`, inline: true },
        { name: "📜 Comandos", value: `${totalCommands}`, inline: true },
        { name: "🏓 Latência", value: `${client.ws.ping}ms`, inline: true },
        { name: "💾 Memória", value: formatMemory(memUsage.heapUsed), inline: true },
        { name: "📦 Discord.js", value: `v${djsVersion}`, inline: true },
        { name: "🟢 Node.js", value: process.version, inline: true },
        { name: "💻 Sistema", value: `${os.platform()} ${os.arch()}`, inline: true }
      )
      .setFooter({ text: "Denoxis - Seu assistente emocional" })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }
};
