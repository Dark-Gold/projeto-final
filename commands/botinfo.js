const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, version: djsVersion } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("botinfo")
    .setDescription("Ver informações sobre o Denoxis"),

  async execute(interaction) {
    const client = interaction.client;
    
    const totalUsers = client.guilds.cache.reduce((acc, guild) => acc + guild.memberCount, 0);
    const totalServers = client.guilds.cache.size;

    const embed = new EmbedBuilder()
      .setColor(0x00CED1)
      .setAuthor({ 
        name: '╭── ･ ｡ﾟ☆: *.☽ .* :☆ﾟ. ──╮', 
        iconURL: client.user.displayAvatarURL() 
      })
      .setTitle(`${client.user.username}`)
      .setThumbnail(client.user.displayAvatarURL({ size: 512 }))
      .setDescription(`
> *Seu companheiro de suporte emocional*

╭─────────────────────╮
│ 💫 **Sobre Mim**
│ 
│ Olá! Sou o **Denoxis**, um bot
│ focado em **bem-estar emocional**,
│ **economia** e **diversão**!
│ 
│ Estou aqui para te ouvir e
│ te ajudar sempre que precisar.
╰─────────────────────╯

╭─────────────────────╮
│ 📊 **Estatísticas**
│
│ 🏠 **Servidores:** \`${totalServers.toLocaleString()}\`
│ 👥 **Usuários:** \`${totalUsers.toLocaleString()}\`
│ 📦 **Discord.js:** \`v${djsVersion}\`
╰─────────────────────╯

╭─────────────────────╮
│ 💜 **Créditos**
│
│ 👨‍💻 **Dev:** luizzz.md
│ ☁️ **Host:** Replit
╰─────────────────────╯
      `)
      .setImage('https://i.imgur.com/AfFp7pu.png')
      .setFooter({ 
        text: '☆ﾟ.*･｡ﾟ Denoxis ☆ﾟ.*･｡ﾟ', 
        iconURL: client.user.displayAvatarURL() 
      })
      .setTimestamp();

    const row = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setLabel('Adicionar')
          .setStyle(ButtonStyle.Link)
          .setURL(`https://discord.com/oauth2/authorize?client_id=${client.user.id}&permissions=8&scope=bot%20applications.commands`)
          .setEmoji('➕'),
        new ButtonBuilder()
          .setLabel('Dashboard')
          .setStyle(ButtonStyle.Link)
          .setURL(`https://denoxisbot.replit.app`)
          .setEmoji('🌐')
      );

    await interaction.reply({ embeds: [embed], components: [row] });
  }
};
