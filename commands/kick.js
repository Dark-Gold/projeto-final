const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("kick")
    .setDescription("Expulsar um membro do servidor")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("Usuário a ser expulso")
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName("motivo")
        .setDescription("Motivo da expulsão")
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers),

  async execute(interaction) {
    const target = interaction.options.getUser("usuario");
    const reason = interaction.options.getString("motivo") || "Sem motivo especificado";

    const rawArgs = interaction._rawArgs || [];
    
    if (rawArgs.length === 0 && !target) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0xFFA500)
        .setAuthor({ name: "Comando: kick", iconURL: interaction.client.user.displayAvatarURL() })
        .setDescription("Expulsa um usuário do servidor.")
        .addFields(
          { name: "📝 Como usar", value: "`d.kick @usuario [motivo]`" },
          { name: "📋 Exemplos", value: "`d.kick @usuario Comportamento inadequado`" },
          { name: "🔒 Permissão", value: "Expulsar Membros", inline: true },
          { name: "📁 Categoria", value: "Moderação", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
    }
    
    if (!target && rawArgs.length > 0) {
      return interaction.reply({ content: `${getEmoji("error")} | **Usuário inválido.** Mencione um usuário válido.`, ephemeral: true });
    }

    const member = interaction.guild.members.cache.get(target.id);

    if (!member) {
      return interaction.reply({ content: `${getEmoji("error")} | Usuário não encontrado no servidor.`, ephemeral: true });
    }

    if (target.id === interaction.user.id) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não pode se expulsar.`, ephemeral: true });
    }

    if (target.id === interaction.client.user.id) {
      return interaction.reply({ content: `${getEmoji("error")} | Eu não posso me expulsar.`, ephemeral: true });
    }

    if (!member.kickable) {
      return interaction.reply({ content: `${getEmoji("error")} | Não tenho permissão para expulsar este usuário.`, ephemeral: true });
    }

    if (member.roles.highest.position >= interaction.member.roles.highest.position) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não pode expulsar alguém com cargo igual ou superior ao seu.`, ephemeral: true });
    }

    try {
      try {
        await target.send({
          embeds: [new EmbedBuilder()
            .setColor(0xFFA500)
            .setTitle(`${getEmoji("kick")} | Você foi expulso!`)
            .setDescription(`Você foi expulso de **${interaction.guild.name}**`)
            .addFields({ name: "Motivo", value: reason })
            .setTimestamp()
          ]
        });
      } catch (e) {}

      await member.kick(`${reason} | Por: ${interaction.user.tag}`);

      const embed = new EmbedBuilder()
        .setColor(0xFFA500)
        .setTitle(`${getEmoji("kick")} | Usuário Expulso`)
        .setThumbnail(target.displayAvatarURL())
        .addFields(
          { name: "Usuário", value: `${target.tag} (${target.id})`, inline: true },
          { name: "Moderador", value: interaction.user.tag, inline: true },
          { name: "Motivo", value: reason }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

    } catch (err) {
      console.error("Erro ao expulsar:", err);
      await interaction.reply({ content: `${getEmoji("error")} | Erro ao expulsar o usuário.`, ephemeral: true });
    }
  }
};
