const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("unmute")
    .setDescription("Remover silenciamento de um membro")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("Usuário a ser desmutado")
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(interaction) {
    const target = interaction.options.getUser("usuario");

    if (!target) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0x57F287)
        .setAuthor({ name: "Comando: unmute", iconURL: interaction.client.user.displayAvatarURL() })
        .setDescription("Remove o silenciamento de um usuário.")
        .addFields(
          { name: "📝 Como usar", value: "`d.unmute @usuario`" },
          { name: "📋 Exemplos", value: "`d.unmute @usuario`" },
          { name: "🔒 Permissão", value: "Moderar Membros", inline: true },
          { name: "📁 Categoria", value: "Moderação", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
    }

    const member = interaction.guild.members.cache.get(target.id);

    if (!member) {
      return interaction.reply({ content: "❌ | Usuário não encontrado no servidor.", ephemeral: true });
    }

    if (!member.isCommunicationDisabled()) {
      return interaction.reply({ content: "❌ | Este usuário não está silenciado.", ephemeral: true });
    }

    if (!member.moderatable) {
      return interaction.reply({ content: "❌ | Não tenho permissão para desmutar este usuário.", ephemeral: true });
    }

    try {
      await member.timeout(null, `Desmutado por: ${interaction.user.tag}`);

      try {
        await target.send({
          embeds: [new EmbedBuilder()
            .setColor(0x57F287)
            .setTitle("🔊 Você foi desmutado!")
            .setDescription(`Seu silenciamento em **${interaction.guild.name}** foi removido.`)
            .setTimestamp()
          ]
        });
      } catch (e) {}

      const embed = new EmbedBuilder()
        .setColor(0x57F287)
        .setTitle("🔊 Silenciamento Removido")
        .setThumbnail(target.displayAvatarURL())
        .addFields(
          { name: "Usuário", value: `${target.tag} (${target.id})`, inline: true },
          { name: "Moderador", value: interaction.user.tag, inline: true }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

    } catch (err) {
      console.error("Erro ao desmutar:", err);
      await interaction.reply({ content: "❌ | Erro ao desmutar o usuário.", ephemeral: true });
    }
  }
};
