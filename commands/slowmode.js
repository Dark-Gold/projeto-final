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
        .setDescription(
          `### ⏱️ Definir modo lento no canal\n` +
          `Ativa o modo lento no canal atual, obrigando os membros a aguardar um intervalo entre mensagens. Útil para controlar conversas agitadas.\n\n` +
          `> 💡 **Dica:** Use \`0\` para desativar o modo lento imediatamente.`
        )
        .addFields(
          { name: "📌 Sintaxe", value: "```\nd.slowmode <segundos>\n```" },
          {
            name: "📋 Parâmetros",
            value:
              "**`segundos`** — Intervalo em segundos entre mensagens. Use `0` para desativar. Mínimo: `0`, Máximo: `21600` (6 horas). *(obrigatório)*"
          },
          {
            name: "💡 Exemplos",
            value:
              "`d.slowmode 0` — desativa o modo lento\n" +
              "`d.slowmode 5` — 1 mensagem a cada 5 segundos\n" +
              "`d.slowmode 30` — 1 mensagem a cada 30 segundos\n" +
              "`d.slowmode 3600` — 1 mensagem a cada 1 hora"
          },
          {
            name: "⏱️ Referência de tempo",
            value:
              "`5` = 5 seg\n`30` = 30 seg\n`60` = 1 min\n`300` = 5 min\n`3600` = 1h\n`21600` = 6h (máximo)"
          },
          {
            name: "📝 Observações",
            value:
              "• Membros com a permissão **Gerenciar Mensagens** ignoram o modo lento.\n" +
              "• O modo lento se aplica apenas ao canal onde o comando foi usado.\n" +
              "• A alteração é imediata e visível para todos os membros."
          },
          { name: "🔒 Permissão necessária", value: "Gerenciar Canais", inline: true },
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
