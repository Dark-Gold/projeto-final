const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("moeda")
    .setDescription("🪙 Jogar cara ou coroa"),

  async execute(interaction) {
    const result = Math.random() < 0.5 ? "cara" : "coroa";
    const emoji = result === "cara" ? "🪙" : "💿";

    const embed = new EmbedBuilder()
      .setColor(0xFFD700)
      .setTitle(`${getEmoji('diversao') || '🪙'} Cara ou Coroa`)
      .setDescription(`A moeda caiu em... **${result.toUpperCase()}!** ${emoji}`)
      .setFooter({ text: `Jogado por ${interaction.user.username}` });

    await interaction.reply({ embeds: [embed] });
  }
};
