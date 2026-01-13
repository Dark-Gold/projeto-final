const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");

const DASHBOARD_URL = process.env.REPLIT_DEV_DOMAIN 
  ? `https://${process.env.REPLIT_DEV_DOMAIN}`
  : (process.env.REPLIT_DEPLOYMENT_URL || 'https://denoxisbot.replit.app');

module.exports = {
  data: new SlashCommandBuilder()
    .setName("botinfo")
    .setDescription("Conheça o Denoxis"),

  async execute(interaction) {
    const { client } = interaction;
    const totalServers = client.guilds.cache.size;
    const totalUsers = client.guilds.cache.reduce((sum, guild) => sum + guild.memberCount, 0);
    const totalCommands = client.commands?.size || 0;

    let developerName = "o desenvolvedor";
    try {
      const app = await client.application.fetch();
      if (app.owner) {
        developerName = app.owner.username || app.owner.name || "o desenvolvedor";
      }
    } catch (e) {}

    const embed = new EmbedBuilder()
      .setColor(0x00CED1)
      .setAuthor({ name: client.user.username, iconURL: client.user.displayAvatarURL() })
      .setThumbnail(client.user.displayAvatarURL({ size: 512 }))
      .setDescription(`Olá! Eu sou o **Denoxis**, um bot completo para o seu servidor.

**<:emoji_60:1460435316287475824> Acolhimento**
Conversas com IA para suporte emocional e tickets privados para atendimentos confidenciais.

**<:emoji_90:1460437482796613715> Economia**
Moeda global (Noxis), recompensas diárias, loja de itens, transferências entre usuários.

**<:emoji_70:1460435805062561823> Progressão**
Sistema de XP por servidor, níveis, títulos desbloqueáveis e rankings globais.

**💬 Social**
Casamento, perfis personalizados, abraços, beijos e outras interações.

**<:emoji_80:1460441919216947251> Moderação**
Warns, bans, kicks, anti-spam, anti-link, logs e moderação com IA.

**🎮 Diversão**
Histórias geradas por IA, avatar, banner, emoji ampliado e muito mais.`)
      .addFields(
        {
          name: '📊 Estatísticas',
          value: `\`${totalServers}\` servidores · \`${totalUsers.toLocaleString()}\` usuários · \`${totalCommands}\` comandos`,
          inline: false
        },
        {
          name: '👨‍💻 Desenvolvedor',
          value: `**${developerName}** · Hospedado na **Replit**`,
          inline: false
        }
      )
      .setFooter({ text: 'Denoxis', iconURL: client.user.displayAvatarURL() })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel('Adicionar')
        .setURL(`https://discord.com/oauth2/authorize?client_id=${client.user.id}&permissions=8&scope=bot%20applications.commands`)
        .setStyle(ButtonStyle.Link)
        .setEmoji('➕'),
      new ButtonBuilder()
        .setLabel('Dashboard')
        .setURL(DASHBOARD_URL)
        .setStyle(ButtonStyle.Link)
        .setEmoji('🌐')
    );

    await interaction.reply({ embeds: [embed], components: [row] });
  }
};
