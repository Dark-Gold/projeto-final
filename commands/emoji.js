const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("emoji")
    .setDescription("Mostrar emoji em tamanho grande")
    .addStringOption(opt =>
      opt.setName("emoji")
        .setDescription("O emoji para ampliar")
        .setRequired(true)
    ),

  async execute(interaction) {
    const input = interaction.options.getString("emoji");

    const customEmojiMatch = input.match(/<?(a)?:?(\w+):(\d+)>?/);
    
    if (customEmojiMatch) {
      const animated = customEmojiMatch[1] === "a";
      const name = customEmojiMatch[2];
      const id = customEmojiMatch[3];
      const extension = animated ? "gif" : "png";
      const url = `https://cdn.discordapp.com/emojis/${id}.${extension}?size=512`;

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle(`Emoji: ${name}`)
        .setImage(url)
        .setFooter({ text: `ID: ${id}` });

      return interaction.reply({ embeds: [embed] });
    }

    const codePoint = [...input]
      .map(char => char.codePointAt(0).toString(16))
      .join("-");

    if (codePoint) {
      const twemojiUrl = `https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/${codePoint}.png`;

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle("Emoji")
        .setDescription(input)
        .setImage(twemojiUrl)
        .setFooter({ text: `Código: ${codePoint}` });

      return interaction.reply({ embeds: [embed] });
    }

    await interaction.reply({ content: "❌ Não consegui identificar este emoji.", ephemeral: true });
  }
};
