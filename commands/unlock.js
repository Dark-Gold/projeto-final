const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("unlock")
    .setDescription("Destrancar o canal (permitir mensagens)")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  async execute(interaction) {
    try {
      await interaction.channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
        SendMessages: null
      });

      const embed = new EmbedBuilder()
        .setColor(0x57F287)
        .setTitle("🔓 Canal Destrancado")
        .setDescription("Este canal foi destrancado por um moderador.")
        .addFields({ name: "Moderador", value: interaction.user.tag })
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

    } catch (err) {
      console.error("Erro ao destrancar canal:", err);
      await interaction.reply({ content: "❌ | Erro ao destrancar o canal.", ephemeral: true });
    }
  }
};
