const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("emoji")
    .setDescription("😄 Mostrar emoji em tamanho grande")
    .addStringOption(opt =>
      opt.setName("emoji")
        .setDescription("😄 Emoji customizado do servidor para ampliar (ex: :nome_do_emoji:)")
        .setRequired(true)
    ),

  async execute(interaction) {
    try {
      const input = interaction.options.getString("emoji");

      if (!input) {
        return interaction.reply({ content: `${getEmoji("error")} | Forneça um emoji. Uso: \`d.emoji :emoji:\``, ephemeral: true });
      }

      const customEmojiMatch = input.match(/<(a)?:(\w+):(\d+)>/);
      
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

      await interaction.reply({ 
        content: `${getEmoji("error")} | Use um emoji customizado do servidor (ex: :emoji:). Emojis padrão não são suportados.`, 
        flags: 64 
      });
    } catch (error) {
      console.error("Erro emoji:", error);
      if (!interaction.replied) {
        await interaction.reply({ content: `${getEmoji("error")} | Erro ao processar o emoji.`, flags: 64 });
      }
    }
  }
};
