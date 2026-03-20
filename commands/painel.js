const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder
} = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("painel")
    .setDescription("🧠 Abrir painel de atendimento emocional"),

  async execute(interaction) {
    const embed = new EmbedBuilder()
      .setTitle("🧠 Atendimento Emocional")
      .setDescription(
        "Se você precisa conversar de forma privada,\n" +
        "desabafar ou organizar seus pensamentos,\n" +
        "clique no botão abaixo.\n\n" +
        `${getEmoji("warn")} *Este atendimento não substitui um profissional de saúde mental.*`
      )
      .setColor("#1E88E5");

    const button = new ButtonBuilder()
      // 🔑 ID CORRETO (bate com o index)
      .setCustomId("abrir_ticket_atendimento")
      .setLabel("🧠 Abrir atendimento")
      .setStyle(ButtonStyle.Primary);

    const row = new ActionRowBuilder().addComponents(button);

    await interaction.reply({
      embeds: [embed],
      components: [row]
    });
  }
};