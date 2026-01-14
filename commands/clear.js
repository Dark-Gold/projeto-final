const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("clear")
    .setDescription("Limpar mensagens do canal")
    .addIntegerOption(opt =>
      opt.setName("quantidade")
        .setDescription("Quantidade de mensagens a apagar (1-100)")
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(100)
    )
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("Apagar apenas mensagens deste usuário")
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  async execute(interaction) {
    const amount = interaction.options.getInteger("quantidade");
    const targetUser = interaction.options.getUser("usuario");

    if (!amount) {
      return interaction.reply({ content: "❌ Informe a quantidade de mensagens. Uso: `d.clear <quantidade> [@usuario]`", ephemeral: true });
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
        return interaction.editReply("❌ Não há mensagens válidas para apagar (mensagens com mais de 14 dias não podem ser apagadas em massa).");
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
      await interaction.editReply("❌ Erro ao apagar mensagens. Verifique minhas permissões.");
    }
  }
};
