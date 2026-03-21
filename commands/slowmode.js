const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("slowmode")
    .setDescription("⏱️ Definir modo lento no canal")
    .addIntegerOption(opt =>
      opt.setName("segundos")
        .setDescription("⏱️ Segundos de espera entre mensagens (0 para desativar, máx 21600)")
        .setRequired(true)
        .setMinValue(0)
        .setMaxValue(21600)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  async execute(interaction) {
    const seconds = interaction.options.getInteger("segundos");

    if (seconds === null || seconds === undefined) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: "Comando: slowmode", iconURL: interaction.client.user.displayAvatarURL() })
        .setDescription("Define o modo lento em um canal.")
        .addFields(
          { name: "📝 Como usar", value: "`d.slowmode <segundos>`" },
          { name: "📋 Exemplos", value: "`d.slowmode 5` - 5 segundos\n`d.slowmode 0` - desativar" },
          { name: "⏱️ Máximo", value: "21600 segundos (6 horas)", inline: true },
          { name: "🔒 Permissão", value: "Gerenciar Canais", inline: true },
          { name: "📁 Categoria", value: "Moderação", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
    }

    try {
      await interaction.channel.setRateLimitPerUser(seconds, `Definido por: ${interaction.user.tag}`);

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle(`${getEmoji("slowmode")} | Modo Lento`)
        .addFields(
          { name: "Canal", value: `<#${interaction.channel.id}>`, inline: true },
          { name: "Intervalo", value: seconds === 0 ? "Desativado" : `${seconds} segundos`, inline: true },
          { name: "Moderador", value: interaction.user.tag, inline: true }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

    } catch (err) {
      console.error("Erro ao definir slowmode:", err);
      await interaction.reply({ content: `${getEmoji("error")} | Erro ao definir modo lento.`, ephemeral: true });
    }
  }
};
