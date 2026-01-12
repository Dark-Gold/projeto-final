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

    const description = `Olá! Eu sou o **Denoxis**, um bot completo para o seu servidor.

**🎯 O que eu faço:**
• 💰 **Economia** — Noxis, recompensas diárias e loja
• ⭐ **XP e Níveis** — Rankings locais e globais
• 💬 **Social** — Casamento, abraços, perfis
• 🎮 **Diversão** — Comandos interativos
• 🛡️ **Moderação** — Ferramentas para seu servidor
• 💜 **Apoio** — Atendimento emocional com IA

Desenvolvido por **${developerName}** · Hospedado na **Replit**

\`${totalServers} servidores\` · \`${totalUsers.toLocaleString()} usuários\` · \`${totalCommands} comandos\``;

    const embed = new EmbedBuilder()
      .setColor(0x00CED1)
      .setAuthor({ name: client.user.username, iconURL: client.user.displayAvatarURL() })
      .setThumbnail(client.user.displayAvatarURL({ size: 512 }))
      .setDescription(description)
      .setFooter({ text: 'Denoxis • Seu bot multifuncional', iconURL: client.user.displayAvatarURL() })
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
