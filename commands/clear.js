const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("clear")
    .setDescription("🧹 Limpar mensagens do canal")
    .addIntegerOption(opt =>
      opt.setName("quantidade")
        .setDescription("🗑️ Quantidade de mensagens a apagar (1-100, máx 14 dias de idade)")
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(100)
    )
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("🎯 Filtrar e apagar apenas as mensagens deste usuário")
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  async execute(interaction) {
    const amount = interaction.options.getInteger("quantidade");
    const targetUser = interaction.options.getUser("usuario");

    if (!amount) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: "Comando: clear", iconURL: interaction.client.user.displayAvatarURL() })
        .setDescription("Apaga múltiplas mensagens de uma vez.")
        .addFields(
          { name: "📝 Como usar", value: "`d.clear <quantidade> [@usuario]`" },
          { name: "📋 Exemplos", value: "`d.clear 50`\n`d.clear 20 @usuario`" },
          { name: "⚠️ Limite", value: "Máximo 100 mensagens (14 dias)", inline: true },
          { name: "🔒 Permissão", value: "Gerenciar Mensagens", inline: true },
          { name: "📁 Categoria", value: "Moderação", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
    }

    await interaction.deferReply({ ephemeral: true });

    try {
      let messages = await interaction.channel.messages.fetch({ limit: 100 });
      
      if (targetUser) {
        messages = messages.filter(m => m.author.id === targetUser.id);
      }

      messages = messages.filter(m => {
        const twoWeeksAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
        return m.createdTimestamp > twoWeeksAgo;
      });

      const toDelete = [...messages.values()].slice(0, amount);

      if (toDelete.length === 0) {
        return interaction.editReply(`${getEmoji("error")} | Não há mensagens válidas para apagar (mensagens com mais de 14 dias não podem ser apagadas em massa).`);
      }

      const deleted = await interaction.channel.bulkDelete(toDelete, true);

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle("🗑️ Mensagens Apagadas")
        .addFields(
          { name: "Quantidade", value: `${deleted.size} mensagens`, inline: true },
          { name: "Moderador", value: interaction.user.tag, inline: true }
        );

      if (targetUser) {
        embed.addFields({ name: "Filtrado por", value: targetUser.tag, inline: true });
      }

      await interaction.editReply({ embeds: [embed] });

      setTimeout(async () => {
        try {
          await interaction.deleteReply();
        } catch (e) {}
      }, 5000);

    } catch (err) {
      console.error("Erro ao limpar mensagens:", err);
      await interaction.editReply(`${getEmoji("error")} | Erro ao apagar mensagens. Verifique minhas permissões.`);
    }
  }
};
