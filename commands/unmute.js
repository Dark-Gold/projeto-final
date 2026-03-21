const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("unmute")
    .setDescription("🔊 Remover silenciamento de um membro")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("🎯 Mencione o usuário para remover o silenciamento")
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(interaction) {
    const target = interaction.options.getUser("usuario");

    if (!target) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0x57F287)
        .setAuthor({ name: "Comando: unmute", iconURL: interaction.client.user.displayAvatarURL() })
        .setDescription(
          `### 🔊 Remover silenciamento de um membro\n` +
          `Remove o timeout (silenciamento) de um membro antes do prazo expirar, devolvendo sua capacidade de enviar mensagens e participar do servidor normalmente.\n\n` +
          `> 💡 **Dica:** Se o membro não estiver silenciado, o comando irá informar.`
        )
        .addFields(
          { name: "📌 Sintaxe", value: "```\nd.unmute <@usuário>\n```" },
          {
            name: "📋 Parâmetros",
            value: "**`@usuário`** — Mencione o membro que terá o silenciamento removido. *(obrigatório)*"
          },
          {
            name: "💡 Exemplos",
            value:
              "`d.unmute @Usuário`\n" +
              "`d.unmute @AlguémSilenciado`"
          },
          {
            name: "📝 Observações",
            value:
              "• O usuário recebe uma notificação por DM informando que foi desmutado.\n" +
              "• Só é possível desmutar membros que estão atualmente silenciados.\n" +
              "• Para aplicar um silenciamento, use `/mute`."
          },
          { name: "🔒 Permissão necessária", value: "Moderar Membros", inline: true },
          { name: "📁 Categoria", value: "Moderação", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
    }

    const member = interaction.guild.members.cache.get(target.id);

    if (!member) {
      return interaction.reply({ content: `${getEmoji("error")} | Usuário não encontrado no servidor.`, ephemeral: true });
    }

    if (!member.isCommunicationDisabled()) {
      return interaction.reply({ content: `${getEmoji("error")} | Este usuário não está silenciado.`, ephemeral: true });
    }

    if (!member.moderatable) {
      return interaction.reply({ content: `${getEmoji("error")} | Não tenho permissão para desmutar este usuário.`, ephemeral: true });
    }

    try {
      await member.timeout(null, `Desmutado por: ${interaction.user.tag}`);

      try {
        await target.send({
          embeds: [new EmbedBuilder()
            .setColor(0x57F287)
            .setTitle(`${getEmoji("unmute")} | Você foi desmutado!`)
            .setDescription(`Seu silenciamento em **${interaction.guild.name}** foi removido.`)
            .setTimestamp()
          ]
        });
      } catch (e) {}

      const embed = new EmbedBuilder()
        .setColor(0x57F287)
        .setTitle(`${getEmoji("unmute")} | Silenciamento Removido`)
        .setThumbnail(target.displayAvatarURL())
        .addFields(
          { name: "Usuário", value: `${target.tag} (${target.id})`, inline: true },
          { name: "Moderador", value: interaction.user.tag, inline: true }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

    } catch (err) {
      console.error("Erro ao desmutar:", err);
      await interaction.reply({ content: `${getEmoji("error")} | Erro ao desmutar o usuário.`, ephemeral: true });
    }
  }
};
