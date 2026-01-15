const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("ban")
    .setDescription("Banir um usuário do servidor")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("Usuário a ser banido")
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName("motivo")
        .setDescription("Motivo do banimento")
        .setRequired(false)
    )
    .addIntegerOption(opt =>
      opt.setName("dias")
        .setDescription("Dias de mensagens para apagar (0-7)")
        .setRequired(false)
        .setMinValue(0)
        .setMaxValue(7)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  async execute(interaction) {
    let target = interaction.options.getUser("usuario");
    const reason = interaction.options.getString("motivo") || "Sem motivo especificado";
    const days = interaction.options.getInteger("dias") || 0;

    const rawArgs = interaction._rawArgs || [];
    
    if (!target && rawArgs.length > 0) {
      const possibleId = rawArgs[0].replace(/[<@!>]/g, "");
      if (/^\d{17,19}$/.test(possibleId)) {
        try {
          target = await interaction.client.users.fetch(possibleId);
        } catch (e) {
          return interaction.reply({ content: `${getEmoji("error")} | Usuário não encontrado com esse ID.`, ephemeral: true });
        }
      }
    }

    if (rawArgs.length === 0 && !target) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: "Comando: ban", iconURL: interaction.client.user.displayAvatarURL() })
        .setDescription("Bane um usuário do servidor permanentemente.")
        .addFields(
          { name: "📝 Como usar", value: "`d.ban @usuario [motivo] [dias]`" },
          { name: "📋 Exemplos", value: "`d.ban @usuario Spam`" },
          { name: "🔒 Permissão", value: "Banir Membros", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
    }
    
    if (!target && rawArgs.length > 0) {
      return interaction.reply({ content: `${getEmoji("error")} | **Usuário inválido.** Mencione um usuário ou informe um ID válido.`, ephemeral: true });
    }

    const member = interaction.guild.members.cache.get(target.id);

    if (target.id === interaction.user.id) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não pode se banir.`, ephemeral: true });
    }

    if (target.id === interaction.client.user.id) {
      return interaction.reply({ content: `${getEmoji("error")} | Eu não posso me banir.`, ephemeral: true });
    }

    if (member) {
      if (!member.bannable) {
        return interaction.reply({ content: `${getEmoji("error")} | Não tenho permissão para banir este usuário.`, ephemeral: true });
      }

      if (member.roles.highest.position >= interaction.member.roles.highest.position) {
        return interaction.reply({ content: `${getEmoji("error")} | Você não pode banir alguém com cargo igual ou superior ao seu.`, ephemeral: true });
      }
    }

    try {
      try {
        await target.send({
          embeds: [new EmbedBuilder()
            .setColor(0xED4245)
            .setTitle(`${getEmoji("ban")} | Você foi banido!`)
            .setDescription(`Você foi banido de **${interaction.guild.name}**`)
            .addFields({ name: "Motivo", value: reason })
            .setTimestamp()
          ]
        });
      } catch (e) {}

      await interaction.guild.members.ban(target, {
        reason: `${reason} | Por: ${interaction.user.tag}`,
        deleteMessageDays: days
      });

      const embed = new EmbedBuilder()
        .setColor(0xED4245)
        .setTitle(`${getEmoji("ban")} | Usuário Banido`)
        .setThumbnail(target.displayAvatarURL())
        .addFields(
          { name: "Usuário", value: `${target.tag} (${target.id})`, inline: true },
          { name: "Moderador", value: interaction.user.tag, inline: true },
          { name: "Motivo", value: reason }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

    } catch (err) {
      console.error("Erro ao banir:", err);
      await interaction.reply({ content: `${getEmoji("error")} | Erro ao banir o usuário.`, ephemeral: true });
    }
  }
};
