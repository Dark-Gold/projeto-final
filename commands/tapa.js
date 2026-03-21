const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

const gifs = [
  "https://media.tenor.com/hVuuPHbPM_QAAAAC/slap-cat.gif",
  "https://media.tenor.com/bwKeqCFRNBcAAAAC/slap.gif",
  "https://media.tenor.com/D0WfN0VJfvYAAAAC/peach-and-goma-slap.gif",
  "https://media.tenor.com/WjWyrm1XPawAAAAC/slap-face-slap.gif",
  "https://media.tenor.com/5XhvMmCBz0UAAAAC/peach-goma.gif"
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName("tapa")
    .setDescription("👋 Dar um tapa em alguém")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("👋 Mencione o usuário que vai levar o tapa")
        .setRequired(true)
    ),

  async execute(interaction) {
    const target = interaction.options.getUser("usuario");
    
    if (!target) {
      return interaction.reply({ content: `${getEmoji("error")} | Mencione alguém para dar um tapa. Uso: \`d.tapa @usuario\``, ephemeral: true });
    }

    const gif = gifs[Math.floor(Math.random() * gifs.length)];

    if (target.id === interaction.user.id) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não pode se bater!`, ephemeral: true });
    }

    const embed = new EmbedBuilder()
      .setColor(0xED4245)
      .setDescription(`${getEmoji("tapa")} | **${interaction.user.username}** deu um tapa em **${target.username}**! 👋`)
      .setImage(gif);

    await interaction.reply({ embeds: [embed] });
  }
};
