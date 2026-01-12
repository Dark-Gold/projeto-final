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

    const story = `Olá, eu me chamo **Denoxis**! 💜

Eu sou um bot criado para trazer acolhimento e alegria para o seu servidor. Quando você precisar de alguém para conversar, estarei aqui — com todo carinho e sem julgamentos.

Além do suporte emocional, eu também trago diversão! Tenho um sistema de **economia global**, comandos **sociais** como casamento e abraços, e várias outras formas de interagir com seus amigos. 🌟

Atualmente estou espalhando carinho em **${totalServers.toLocaleString()} servidores** com **${totalCommands} comandos** e ajudando **${totalUsers.toLocaleString()} usuários** a terem dias melhores.

Fui desenvolvido com muito amor pelo **${developerName}** e estou sempre online graças à **Replit**! ☁️

Vamos juntos transformar seu servidor em um lugar mais acolhedor? 💫`;

    const embed = new EmbedBuilder()
      .setColor(0x00CED1)
      .setAuthor({ name: 'Olá, eu sou o Denoxis!', iconURL: client.user.displayAvatarURL() })
      .setThumbnail(client.user.displayAvatarURL({ size: 512 }))
      .setDescription(story)
      .setFooter({ text: 'Denoxis • Sempre ao seu lado', iconURL: client.user.displayAvatarURL() })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel('Me Adicione')
        .setURL(`https://discord.com/oauth2/authorize?client_id=${client.user.id}&permissions=8&scope=bot%20applications.commands`)
        .setStyle(ButtonStyle.Link)
        .setEmoji('💜'),
      new ButtonBuilder()
        .setLabel('Dashboard')
        .setURL('https://denoxisbot.replit.app')
        .setStyle(ButtonStyle.Link)
        .setEmoji('🌐')
    );

    await interaction.reply({ embeds: [embed], components: [row] });
  }
};
