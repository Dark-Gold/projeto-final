const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("lock")
    .setDescription("🔒 Trancar o canal (impedir mensagens)")
    .addStringOption(opt =>
      opt.setName("motivo")
        .setDescription("📋 Motivo do trancamento do canal (opcional)")
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  async execute(interaction) {
    const reason = interaction.options.getString("motivo") || "Sem motivo especificado";

    try {
      await interaction.channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
        SendMessages: false
      });

      const embed = new EmbedBuilder()
        .setColor(0xED4245)
        .setTitle(`${getEmoji("lock")} | Canal Trancado`)
        .setDescription("Este canal foi trancado por um moderador.")
        .addFields(
          { name: "Moderador", value: interaction.user.tag, inline: true },
          { name: "Motivo", value: reason }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

    } catch (err) {
      console.error("Erro ao trancar canal:", err);
      await interaction.reply({ content: `${getEmoji("error")} | Erro ao trancar o canal.`, ephemeral: true });
    }
  }
};
