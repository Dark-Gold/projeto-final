const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

const gifs = [
  "https://media.tenor.com/DJIVdRNMXd8AAAAC/anime-kiss.gif",
  "https://media.tenor.com/xBnMbC0FKeMAAAAC/lovely-kiss-on-the-lips.gif",
  "https://media.tenor.com/4-d3UoFHMwQAAAAC/cats-kiss.gif",
  "https://media.tenor.com/lXWuS_ZfhWEAAAAC/milk-and-mocha-kiss.gif",
  "https://media.tenor.com/UhGRVG5EY3AAAAAC/cat-kiss.gif"
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName("beijar")
    .setDescription("💋 Beijar alguém")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("💋 Mencione o usuário que vai receber o beijo")
        .setRequired(true)
    ),

  async execute(interaction) {
    const target = interaction.options.getUser("usuario");
    
    if (!target) {
      return interaction.reply({ content: `${getEmoji("error")} | Mencione alguém para beijar. Uso: \`d.beijar @usuario\``, ephemeral: true });
    }

    const gif = gifs[Math.floor(Math.random() * gifs.length)];

    if (target.id === interaction.user.id) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não pode se beijar!`, ephemeral: true });
    }

    const embed = new EmbedBuilder()
      .setColor(0xFF69B4)
      .setDescription(`${getEmoji("kiss")} | **${interaction.user.username}** beijou **${target.username}**!`)
      .setImage(gif);

    await interaction.reply({ embeds: [embed] });
  }
};
