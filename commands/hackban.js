const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");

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
    const reason =
      interaction.options.getString("motivo") || "Hackban aplicado";

    if (!userId) {
      return interaction.reply({ content: "❌ Informe o ID do usuário. Uso: `d.hackban <id> [motivo]`", ephemeral: true });
    }

    if (!/^\d{17,20}$/.test(userId)) {
      return interaction.reply({
        content: "❌ ID inválido.",
        ephemeral: true
      });
    }

    try {
      await interaction.guild.members.ban(userId, { reason });

      await interaction.reply({
        content: `🔨 **Hackban aplicado com sucesso**\n🆔 ID: \`${userId}\`\n📄 Motivo: ${reason}`
      });

    } catch (err) {
      console.error(err);
      interaction.reply({
        content: "❌ Não foi possível aplicar o hackban.",
        ephemeral: true
      });
    }
  }
};