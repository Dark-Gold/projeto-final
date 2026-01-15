const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("hackban")
    .setDescription("Banir um usuário pelo ID (mesmo fora do servidor)")
    .addStringOption(opt =>
      opt
        .setName("id")
        .setDescription("ID do usuário")
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt
        .setName("motivo")
        .setDescription("Motivo do ban")
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  async execute(interaction) {
    const userId = interaction.options.getString("id");
    const reason = interaction.options.getString("motivo") || "Hackban aplicado";

    if (!userId) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0xED4245)
        .setAuthor({ name: "Comando: hackban", iconURL: interaction.client.user.displayAvatarURL() })
        .setDescription("Bane um usuário pelo ID, mesmo que não esteja no servidor.")
        .addFields(
          { name: "📝 Como usar", value: "`d.hackban <id> [motivo]`" },
          { name: "📋 Exemplos", value: "`d.hackban 123456789012345678 Raid`" },
          { name: "💡 Dica", value: "Útil para banir raiders antes de entrarem", inline: true },
          { name: "🔒 Permissão", value: "Banir Membros", inline: true },
          { name: "📁 Categoria", value: "Moderação", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
    }

    if (!/^\d{17,20}$/.test(userId)) {
      return interaction.reply({
        content: `${getEmoji("error")} | ID inválido.`,
        ephemeral: true
      });
    }

    try {
      await interaction.guild.members.ban(userId, { reason });

      await interaction.reply({
        content: `${getEmoji("ban")} | **Hackban aplicado com sucesso**\n🆔 ID: \`${userId}\`\n📄 Motivo: ${reason}`
      });

    } catch (err) {
      console.error(err);
      interaction.reply({
        content: `${getEmoji("error")} | Não foi possível aplicar o hackban.`,
        ephemeral: true
      });
    }
  }
};
