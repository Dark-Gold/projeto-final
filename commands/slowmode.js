const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("slowmode")
    .setDescription("Definir modo lento no canal")
    .addIntegerOption(opt =>
      opt.setName("segundos")
        .setDescription("Intervalo entre mensagens (0 = desativar)")
        .setRequired(true)
        .setMinValue(0)
        .setMaxValue(21600)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  async execute(interaction) {
    const seconds = interaction.options.getInteger("segundos");

    if (seconds === null || seconds === undefined) {
      return interaction.reply({ content: "❌ Informe os segundos. Uso: `d.slowmode <segundos>`", ephemeral: true });
    }

    try {
      await interaction.channel.setRateLimitPerUser(seconds, `Definido por: ${interaction.user.tag}`);

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle("⏱️ Modo Lento")
        .addFields(
          { name: "Canal", value: `<#${interaction.channel.id}>`, inline: true },
          { name: "Intervalo", value: seconds === 0 ? "Desativado" : `${seconds} segundos`, inline: true },
          { name: "Moderador", value: interaction.user.tag, inline: true }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

    } catch (err) {
      console.error("Erro ao definir slowmode:", err);
      await interaction.reply({ content: "❌ Erro ao definir modo lento.", ephemeral: true });
    }
  }
};
