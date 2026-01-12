const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");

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

**O que posso oferecer:**
• Suporte emocional através de conversas com IA
• Tickets privados para atendimentos confidenciais
• Sistema de economia global com moeda própria
• Rankings de XP e níveis para engajar sua comunidade
• Comandos sociais e de diversão para momentos de descontração`)
      .addFields(
        { 
          name: '💰 Economia', 
          value: 'Noxis, daily, loja e transferências', 
          inline: true 
        },
        { 
          name: '⭐ XP e Níveis', 
          value: 'Rankings locais e globais', 
          inline: true 
        },
        { 
          name: '💬 Social', 
          value: 'Casamento, abraços e perfis', 
          inline: true 
        },
        { 
          name: '🎮 Diversão', 
          value: 'Comandos interativos', 
          inline: true 
        },
        { 
          name: '🛡️ Moderação', 
          value: 'Warns, bans e logs', 
          inline: true 
        },
        { 
          name: '💜 Apoio', 
          value: 'Atendimento emocional', 
          inline: true 
        },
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
        .setURL('https://denoxisbot.replit.app')
        .setStyle(ButtonStyle.Link)
        .setEmoji('🌐')
    );

    await interaction.reply({ embeds: [embed], components: [row] });
  }
};
