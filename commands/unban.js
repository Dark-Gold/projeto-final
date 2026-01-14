const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("unban")
    .setDescription("Desbanir um usuário")
    .addStringOption(opt =>
      opt.setName("id")
        .setDescription("ID do usuário a ser desbanido")
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  async execute(interaction) {
    const userId = interaction.options.getString("id");

    if (!userId) {
      return interaction.reply({ content: "❌ Informe o ID do usuário. Uso: `d.unban <id>`", ephemeral: true });
    }

    if (!/^\d{17,20}$/.test(userId)) {
      return interaction.reply({ content: "❌ ID inválido. Deve conter 17-20 dígitos.", ephemeral: true });
    }

    try {
      const bans = await interaction.guild.bans.fetch();
      const bannedUser = bans.get(userId);

      if (!bannedUser) {
        return interaction.reply({ content: "❌ Este usuário não está banido.", ephemeral: true });
      }

      await interaction.guild.members.unban(userId, `Desbanido por: ${interaction.user.tag}`);

      const embed = new EmbedBuilder()
        .setColor(0x57F287)
        .setTitle("✅ Usuário Desbanido")
        .setThumbnail(bannedUser.user.displayAvatarURL())
        .addFields(
          { name: "Usuário", value: `${bannedUser.user.tag} (${bannedUser.user.id})`, inline: true },
          { name: "Moderador", value: interaction.user.tag, inline: true }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

    } catch (err) {
      console.error("Erro ao desbanir:", err);
      await interaction.reply({ content: "❌ Erro ao desbanir. Verifique se o ID está correto.", ephemeral: true });
    }
  }
};
