const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, version: djsVersion } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("botinfo")
    .setDescription("Ver informações sobre o Denoxis"),

  async execute(interaction) {
    const client = interaction.client;
    
    const totalUsers = client.guilds.cache.reduce((acc, guild) => acc + guild.memberCount, 0);
    const totalServers = client.guilds.cache.size;

    const description = `✨ | **Denoxis**

Olá! Eu sou o **Denoxis**, um bot de suporte emocional e entretenimento! Estou aqui para te ajudar com **apoio emocional**, **economia**, **diversão** e muito mais!

💜 Meu desenvolvedor é **luizzz.md**

🏠 Estou sendo hospedado pela **Replit**!

• Fui desenvolvido com **Discord.js** v${djsVersion}
• Atualmente estou em **${totalServers.toLocaleString()}** servidores
• Ajudo **${totalUsers.toLocaleString()}** usuários!

💡 *Estou sempre online graças à Replit!*`;

    const embed = new EmbedBuilder()
      .setColor(0x00CED1)
      .setAuthor({ 
        name: client.user.username, 
        iconURL: client.user.displayAvatarURL() 
      })
      .setThumbnail(client.user.displayAvatarURL({ size: 256 }))
      .setDescription(description)
      .setFooter({ text: 'Denoxis • Seu assistente emocional', iconURL: client.user.displayAvatarURL() })
      .setTimestamp();

    const row = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setLabel('Me Adicione')
          .setStyle(ButtonStyle.Link)
          .setURL(`https://discord.com/oauth2/authorize?client_id=${client.user.id}&permissions=8&scope=bot%20applications.commands`)
          .setEmoji('🤖'),
        new ButtonBuilder()
          .setLabel('Comandos')
          .setStyle(ButtonStyle.Link)
          .setURL(`https://denoxisbot.replit.app/comandos`)
          .setEmoji('📜')
      );

    await interaction.reply({ embeds: [embed], components: [row] });
  }
};
