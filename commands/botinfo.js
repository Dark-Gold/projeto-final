const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require("discord.js");

const DASHBOARD_URL = process.env.REPLIT_DEV_DOMAIN
  ? `https://${process.env.REPLIT_DEV_DOMAIN}`
  : (process.env.REPLIT_DEPLOYMENT_URL || "https://denoxisbot.replit.app");

/* ================= UPTIME ================= */
function formatUptime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);

  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);

  return parts.join(" ") || "menos de 1 minuto";
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("botinfo")
    .setDescription("Conheça o Denoxis"),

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
        developerName =
          app.owner.username ||
          app.owner.name ||
          developerName;
      }
    } catch {}

    const embed = new EmbedBuilder()
      .setColor(0x00CED1)
      .setAuthor({
        name: client.user.username,
        iconURL: client.user.displayAvatarURL()
      })
      .setThumbnail(client.user.displayAvatarURL({ size: 512 }))
      .setDescription(
`<:emoji_36:1455384544072040488> Olá! Eu sou o **Denoxis**, um bot completo para o seu servidor, Fui desenvolvido por **${developerName}**, estou online há **${uptime}**, presente em **${totalServers} servidores**, atendendo **${totalUsers.toLocaleString()} usuários** e oferecendo **${totalCommands} comandos**.

**<:emoji_50:1461215957170262057> Abaixo estão meus principais sistemas:**

**<:emoji_60:1460435316287475824> Acolhimento**
Conversas com IA para suporte emocional e tickets privados para atendimentos confidenciais.

**<:emoji_90:1460437482796613715> Economia**
Moeda global (Noxis), recompensas diárias, loja de itens e transferências entre usuários.

**<:emoji_70:1460435805062561823> Progressão**
Sistema de XP por servidor, níveis, títulos desbloqueáveis e rankings globais.

**<:emoji_58:1461375383609020656> Social**
Casamento, perfis personalizados, abraços, beijos e outras interações.

**<:emoji_80:1460441919216947251> Moderação**
Warns, bans, kicks, anti-spam, anti-link, logs e moderação com IA.`
      )
      .setFooter({
        text: "Denoxis",
        iconURL: client.user.displayAvatarURL()
      })
      .setTimestamp();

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