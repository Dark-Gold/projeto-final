const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require("discord.js");
const { getEmoji } = require("../utils/emojis");

const DASHBOARD_URL = process.env.REPLIT_DEV_DOMAIN
  ? `https://${process.env.REPLIT_DEV_DOMAIN}`
  : (process.env.REPLIT_DEPLOYMENT_URL || "https://denoxisbot.replit.app");

function formatUptime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);

  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);

  return parts.join(" ") || "< 1m";
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("botinfo")
    .setDescription("🤖 Conheça o Denoxis"),

  async execute(interaction) {
    const { client } = interaction;

    const totalServers = client.guilds.cache.size;
    const totalUsers = client.guilds.cache.reduce(
      (sum, guild) => sum + guild.memberCount,
      0
    );
    const totalCommands = client.commands?.size || 0;
    const uptime = formatUptime(client.uptime);

    let developerName = "Denoxis Team";
    try {
      const app = await client.application.fetch();
      if (app.owner) {
        developerName = app.owner.username || app.owner.name || developerName;
      }
    } catch {}

    const embed = new EmbedBuilder()
      .setColor(0x00D9B8)
      .setAuthor({
        name: "Denoxis",
        iconURL: client.user.displayAvatarURL()
      })
      .setThumbnail(client.user.displayAvatarURL({ size: 512 }))
      .setDescription(
`${getEmoji("denoxis")} **Denoxis**
Olá! Eu sou o **Denoxis**, um bot completo para o seu servidor.

${getEmoji("acolhimento")} **Acolhimento**
Conversas com IA para suporte emocional e tickets privados para atendimentos confidenciais.

${getEmoji("economia")} **Economia**
Moeda global (Noxis), recompensas diárias, loja de itens, transferências entre usuários.

${getEmoji("progressao")} **Progressão**
Sistema de XP por servidor, níveis, títulos desbloqueáveis e rankings globais.

${getEmoji("social")} **Social**
Casamento, perfis personalizados, abraços, beijos e outras interações.

${getEmoji("moderacao")} **Moderação**
Warns, bans, kicks, anti-spam, anti-link, logs e moderação com IA.

${getEmoji("diversao")} **Diversão**
Histórias geradas por IA, avatar, banner, emoji ampliado e muito mais.

${getEmoji("stats")} **Estatísticas**
${totalServers} servidores · ${totalUsers.toLocaleString()} usuários · ${totalCommands} comandos

${getEmoji("dev")} **Desenvolvedor**
${developerName} · Hospedado na Replit`)
      .setFooter({
        text: `Denoxis | Hoje às ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`,
        iconURL: client.user.displayAvatarURL()
      });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel("Adicionar")
        .setStyle(ButtonStyle.Link)
        .setEmoji("➕")
        .setURL(
          `https://discord.com/oauth2/authorize?client_id=${client.user.id}&permissions=8&scope=bot%20applications.commands`
        ),
      new ButtonBuilder()
        .setLabel("Dashboard")
        .setStyle(ButtonStyle.Link)
        .setEmoji("🌐")
        .setURL(DASHBOARD_URL)
    );

    await interaction.reply({
      embeds: [embed],
      components: [row]
    });
  }
};
