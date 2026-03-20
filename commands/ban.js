const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("ban")
    .setDescription("Banir um usuário do servidor ou pelo ID")
    .addStringOption(opt =>
      opt
        .setName("usuario")
        .setDescription("ID ou menção do usuário")
        .setRequired(false)
    )
    .addStringOption(opt =>
      opt
        .setName("motivo")
        .setDescription("Motivo do ban")
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  async execute(interaction) {
    const client = interaction.client;
    let userInput = interaction.options.getString("usuario");
    const motivo = interaction.options.getString("motivo") || "Nenhum motivo inserido.";

    // ================= HELP =================
    if (!userInput) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0xED4245)
        .setAuthor({ name: "Comando: ban", iconURL: client.user.displayAvatarURL() })
        .setDescription("Banir um usuário do servidor pelo ID ou menção.")
        .addFields(
          { name: "📝 Como usar", value: "`d.ban <@usuário ou ID> [motivo]`" },
          { name: "📋 Exemplos", value: "`d.ban 123456789012345678 Raid`\n`d.ban <@123456789012345678>`" },
          { name: "🔒 Permissão", value: "Banir Membros", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();

      return interaction.reply({ embeds: [helpEmbed] });
    }

    // ================= PEGAR ID =================
    const userId = userInput.replace(/[<@!>]/g, ""); // remove <@!> se for menção

    if (!/^\d{17,20}$/.test(userId)) {
      return interaction.reply({ content: `${getEmoji("error")} | ID inválido.`, ephemeral: true });
    }

    // ================= BUSCAR USUÁRIO =================
    let targetTag = "Usuário desconhecido";
    let avatarURL = client.user.displayAvatarURL();

    try {
      const fetchedUser = await client.users.fetch(userId);
      if (fetchedUser) {
        targetTag = fetchedUser.tag;
        avatarURL = fetchedUser.displayAvatarURL({ size: 256 });
      }
    } catch {}

    // ================= VERIFICAÇÕES =================
    if (userId === interaction.user.id) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não pode se banir.`, ephemeral: true });
    }

    if (userId === client.user.id) {
      return interaction.reply({ content: `${getEmoji("error")} | Eu não posso me banir.`, ephemeral: true });
    }

    // ================= BAN =================
    try {
      await interaction.guild.members.ban(userId, { reason: `${motivo} | Por: ${interaction.user.tag}` });

      const embed = new EmbedBuilder()
        .setColor(0xED4245)
        .setAuthor({ name: "Sistema de Punições", iconURL: client.user.displayAvatarURL() })
        .setThumbnail(avatarURL)
        .setDescription(
          `**${getEmoji("ban")} | Usuário banido**\n${targetTag}\n` +
          `**🆔 | ID do usuário**\n\`${userId}\`\n` +
          `**🛡️ | Banido por**\n${interaction.user.tag}\n` +
          `**⏳ | Tempo**\nPermanente\n` +
          `**📋 | Motivo**\n${motivo}`
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

    } catch (err) {
      console.error(err);
      await interaction.reply({ content: `${getEmoji("error")} | Não foi possível aplicar o ban.`, ephemeral: true });
    }
  }
};