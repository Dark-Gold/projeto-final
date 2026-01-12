const { SlashCommandBuilder, EmbedBuilder, version: djsVersion } = require("discord.js");
const os = require("os");

function formatUptime(ms) {
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  const parts = [];
  if (days > 0) parts.push(`${days} ${days === 1 ? 'dia' : 'dias'}`);
  if (hours % 24 > 0) parts.push(`${hours % 24} ${hours % 24 === 1 ? 'hora' : 'horas'}`);
  if (minutes % 60 > 0) parts.push(`${minutes % 60} ${minutes % 60 === 1 ? 'minuto' : 'minutos'}`);
  if (seconds % 60 > 0) parts.push(`${seconds % 60} ${seconds % 60 === 1 ? 'segundo' : 'segundos'}`);
  
  return parts.slice(0, 2).join(', ') || '0 segundos';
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
    const totalCommands = client.commands?.size || 0;
    
    const memUsage = process.memoryUsage();
    const uptime = formatUptime(client.uptime);
    const cpuUsage = (os.loadavg()[0] * 100 / os.cpus().length).toFixed(2);
    const cpuModel = os.cpus()[0]?.model || 'Desconhecido';

    const botInfo = [
      `<:dev:1234567890> • **Developer:** luizzz.md`,
      `🌐 • **Servidores:** ${client.guilds.cache.size}`,
      `👥 • **Usuários:** ${totalUsers.toLocaleString()}`,
      `📜 • **Total de comandos:** ${totalCommands}`,
      `🏓 • **Latência:** ${client.ws.ping}ms`,
      `⏱️ • **Online há:** ${uptime}`,
      `🔗 • **Me adicione:** [Aqui](https://discord.com/oauth2/authorize?client_id=${client.user.id}&permissions=8&scope=bot%20applications.commands)`
    ].join('\n');

    const packagesInfo = [
      `📦 • **Express:** v4.21.2`,
      `<:discord:1234567890> • **Discord.js:** v${djsVersion}`,
      `🟢 • **NodeJS:** ${process.version}`
    ].join('\n');

    const hostInfo = [
      `💻 • **Editor Code:** Replit`,
      `🖥️ • **Host:** Replit`,
      `📊 • **CPU Usada:** %${cpuUsage}`,
      `🔧 • **CPU Modelo:** ${cpuModel}`,
      `🐧 • **CPU Plataforma:** ${os.platform()}`,
      `💾 • **RAM Usada:** ${formatMemory(memUsage.heapUsed)}`,
      `📈 • **Memória Total:** ${formatMemory(os.totalmem())}`
    ].join('\n');

    const embed = new EmbedBuilder()
      .setColor(0x00CED1)
      .setAuthor({ 
        name: client.user.username, 
        iconURL: client.user.displayAvatarURL() 
      })
      .setThumbnail(client.user.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: '( 🤖 ) Bot Info', value: botInfo, inline: false },
        { name: '( 📦 ) Packages', value: packagesInfo, inline: false },
        { name: '( 🖥️ ) Host Info', value: hostInfo, inline: false }
      )
      .setFooter({ text: `Denoxis • Seu assistente emocional`, iconURL: client.user.displayAvatarURL() })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }
};
