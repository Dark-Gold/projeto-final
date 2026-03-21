const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("unban")
    .setDescription("✅ Desbanir um usuário")
    .addStringOption(opt =>
      opt.setName("id")
        .setDescription("🆔 ID numérico do usuário banido (17-20 dígitos)")
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  async execute(interaction) {
    const userId = interaction.options.getString("id");

    if (!userId) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0x57F287)
        .setAuthor({ name: "Comando: unban", iconURL: interaction.client.user.displayAvatarURL() })
        .setDescription(
          `### ✅ Remover banimento de um usuário\n` +
          `Desfaz o banimento de um usuário, permitindo que ele entre novamente no servidor.\n\n` +
          `> ℹ️ **Atenção:** Você precisará fornecer o **ID numérico** do usuário banido, pois ele não está no servidor.`
        )
        .addFields(
          { name: "📌 Sintaxe", value: "```\nd.unban <ID>\n```" },
          {
            name: "📋 Parâmetros",
            value: "**`ID`** — ID numérico do usuário banido (17-20 dígitos). *(obrigatório)*"
          },
          {
            name: "💡 Exemplos",
            value:
              "`d.unban 123456789012345678`\n" +
              "`d.unban 987654321098765432`"
          },
          {
            name: "🔍 Como encontrar o ID de um usuário banido",
            value:
              "• Vá em **Configurações do Servidor → Banimentos**.\n" +
              "• Ou ative o Modo Desenvolvedor e copie o ID antes do banimento."
          },
          {
            name: "📝 Observações",
            value:
              "• O usuário precisará de um novo convite para entrar no servidor.\n" +
              "• Apenas usuários que estão na lista de banimentos podem ser desbanidos."
          },
          { name: "🔒 Permissão necessária", value: "Banir Membros", inline: true },
          { name: "📁 Categoria", value: "Moderação", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
    }

    if (!/^\d{17,20}$/.test(userId)) {
      return interaction.reply({ content: `${getEmoji("error")} | ID inválido. Deve conter 17-20 dígitos.`, ephemeral: true });
    }

    try {
      const bans = await interaction.guild.bans.fetch();
      const bannedUser = bans.get(userId);

      if (!bannedUser) {
        return interaction.reply({ content: `${getEmoji("error")} | Este usuário não está banido.`, ephemeral: true });
      }

      await interaction.guild.members.unban(userId, `Desbanido por: ${interaction.user.tag}`);

      const embed = new EmbedBuilder()
        .setColor(0x57F287)
        .setTitle(`${getEmoji("success")} | Usuário Desbanido`)
        .setThumbnail(bannedUser.user.displayAvatarURL())
        .addFields(
          { name: "Usuário", value: `${bannedUser.user.tag} (${bannedUser.user.id})`, inline: true },
          { name: "Moderador", value: interaction.user.tag, inline: true }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

    } catch (err) {
      console.error("Erro ao desbanir:", err);
      await interaction.reply({ content: `${getEmoji("error")} | Erro ao desbanir. Verifique se o ID está correto.`, ephemeral: true });
    }
  }
};
