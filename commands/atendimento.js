const {
  SlashCommandBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits
} = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("atendimento")
    .setDescription("🧠 Abrir atendimento emocional privado")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  async execute(interaction) {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        // 🔑 ESTE ID TEM QUE BATER COM O INDEX
        .setCustomId("abrir_ticket_atendimento")
        .setLabel("🧠 Abrir atendimento")
        .setStyle(ButtonStyle.Primary)
    );

    await interaction.reply({
      content:
        "🧠 **Atendimento emocional**\n\n" +
        "Clique no botão abaixo para iniciar um atendimento privado com o assistente emocional.",
      components: [row]
    });
  }
};