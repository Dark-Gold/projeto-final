const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

const gifs = [
  "https://media.tenor.com/OXCV_qL-V60AAAAC/mochi-peachcat-mochi.gif",
  "https://media.tenor.com/IH9s4ArVvXIAAAAC/cat-hug.gif",
  "https://media.tenor.com/YJcxCjxDmeYAAAAC/hug-love.gif",
  "https://media.tenor.com/9e1aE_xBLCsAAAAC/milk-and-mocha-hug.gif",
  "https://media.tenor.com/8Fh8lmv_f9wAAAAC/kawaii-cute.gif"
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName("abraco")
    .setDescription("🤗 Dar um abraço em alguém")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("🤗 Mencione o usuário que vai receber o abraço")
        .setRequired(true)
    ),

  async execute(interaction) {
    const target = interaction.options.getUser("usuario");
    
    if (!target) {
      return interaction.reply({ content: `${getEmoji('error')} | Mencione alguém para abraçar. Uso: \`d.abraco @usuario\``, ephemeral: true });
    }

    const gif = gifs[Math.floor(Math.random() * gifs.length)];

    let description;
    if (target.id === interaction.user.id) {
      description = `${getEmoji('hug')} | **${interaction.user.username}** deu um abraço em si mesmo...`;
    } else {
      description = `${getEmoji('hug')} | **${interaction.user.username}** deu um abraço em **${target.username}**!`;
    }

    const embed = new EmbedBuilder()
      .setColor(0xFF69B4)
      .setDescription(description)
      .setImage(gif);

    await interaction.reply({ embeds: [embed] });
  }
};
