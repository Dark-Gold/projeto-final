const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("botinfo")
    .setDescription("Conheça o Denoxis"),

  async execute(interaction) {
    const { client } = interaction;
    const totalServers = client.guilds.cache.size;
    const totalUsers = client.guilds.cache.reduce((sum, guild) => sum + guild.memberCount, 0);

    let developerName = "o desenvolvedor";
    try {
      const app = await client.application.fetch();
      if (app.owner) {
        developerName = app.owner.username || app.owner.name || "o desenvolvedor";
      }
    } catch (e) {}

    const description = `Um espaço seguro para você.

Às vezes, tudo que precisamos é de alguém que escute sem julgar. Eu sou o **Denoxis** — um bot criado para oferecer **acolhimento emocional** quando você precisar.

**O que posso fazer por você:**
• Conversas privadas com IA especializada em apoio emocional
• Sistema de tickets para atendimento confidencial
• Economia e interações sociais para momentos de leveza

Criado por **${developerName}** · Hospedado na **Replit**
\`${totalServers} servidores\` · \`${totalUsers.toLocaleString()} usuários\``;

    const embed = new EmbedBuilder()
      .setColor(0x00CED1)
      .setAuthor({ name: client.user.username, iconURL: client.user.displayAvatarURL() })
      .setThumbnail(client.user.displayAvatarURL({ size: 512 }))
      .setDescription(description)
      .setFooter({ text: 'Respire. Estou aqui.', iconURL: client.user.displayAvatarURL() })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel('Adicionar')
        .setURL(`https://discord.com/oauth2/authorize?client_id=${client.user.id}&permissions=8&scope=bot%20applications.commands`)
        .setStyle(ButtonStyle.Link)
        .setEmoji('🤍'),
      new ButtonBuilder()
        .setLabel('Dashboard')
        .setURL('https://denoxisbot.replit.app')
        .setStyle(ButtonStyle.Link)
        .setEmoji('🌐')
    );

    await interaction.reply({ embeds: [embed], components: [row] });
  }
};
