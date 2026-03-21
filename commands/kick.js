const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const { addConfirmation, getConfirmation, removeConfirmation, sendConfirmation } = require("../utils/confirmations");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("kick")
    .setDescription("👢 Expulsar um membro do servidor")
    .addUserOption(opt =>
      opt.setName("usuario").setDescription("Usuário a ser expulso").setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName("motivo").setDescription("Motivo da expulsão").setRequired(false)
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
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
    }

    if (!target) {
      return interaction.reply({ content: `${getEmoji("error")} | Mencione um usuário válido.`, ephemeral: true });
    }

    const member = interaction.guild.members.cache.get(target.id);

    if (!member) return interaction.reply({ content: `${getEmoji("error")} | Usuário não encontrado no servidor.`, ephemeral: true });
    if (target.id === interaction.user.id) return interaction.reply({ content: `${getEmoji("error")} | Você não pode se expulsar.`, ephemeral: true });
    if (target.id === interaction.client.user.id) return interaction.reply({ content: `${getEmoji("error")} | Eu não posso me expulsar.`, ephemeral: true });
    if (!member.kickable) return interaction.reply({ content: `${getEmoji("error")} | Não tenho permissão para expulsar este usuário.`, ephemeral: true });
    if (member.roles.highest.position >= interaction.member.roles.highest.position) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não pode expulsar alguém com cargo igual ou superior ao seu.`, ephemeral: true });
    }

    // ========== CONFIRMAÇÃO ==========
    const confirmId = `modconfirm_kick_${interaction.user.id}_${Date.now()}`;

    addConfirmation(confirmId, {
      type: "kick",
      targetId: target.id,
      targetTag: target.tag,
      avatarURL: target.displayAvatarURL({ size: 256 }),
      reason,
      guildId: interaction.guild.id,
      moderatorTag: interaction.user.tag,
      moderatorAvatar: interaction.user.displayAvatarURL(),
    });

    const confirmEmbed = new EmbedBuilder()
      .setColor(0xFFA500)
      .setAuthor({ name: "Confirmação de Punição", iconURL: interaction.client.user.displayAvatarURL() })
      .setThumbnail(target.displayAvatarURL())
      .setDescription(
        `Tem certeza que deseja **expulsar** este usuário?\n\n` +
        `**👤 Usuário:** ${target.tag} (\`${target.id}\`)\n` +
        `**📋 Motivo:** ${reason}`
      )
      .setFooter({ text: "Esta confirmação expira em 30 segundos" })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`${confirmId}_confirm`).setLabel("✅ Confirmar Kick").setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId(`${confirmId}_cancel`).setLabel("❌ Cancelar").setStyle(ButtonStyle.Secondary),
    );

    await sendConfirmation(interaction, confirmEmbed, row);

    if (!interaction._isPrefix) {
      setTimeout(async () => {
        if (getConfirmation(confirmId)) {
          removeConfirmation(confirmId);
          interaction.editReply({ embeds: [new EmbedBuilder().setColor(0x6b6b80).setDescription("⏰ Confirmação expirada.")], components: [] }).catch(() => {});
        }
      }, 30000);
    }
  },

  async handleButton(interaction, confirmId, action) {
    const data = getConfirmation(confirmId);
    if (!data) {
      return interaction.update({ embeds: [new EmbedBuilder().setColor(0x6b6b80).setDescription("⏰ Confirmação expirada.")], components: [] });
    }

    removeConfirmation(confirmId);

    if (action === "cancel") {
      return interaction.update({
        embeds: [new EmbedBuilder().setColor(0x6b6b80).setDescription("❌ **Ação cancelada.** Nenhum kick foi aplicado.")],
        components: [],
      });
    }

    try {
      const guild = interaction.guild || interaction.client.guilds.cache.get(data.guildId);
      const member = guild.members.cache.get(data.targetId) || await guild.members.fetch(data.targetId).catch(() => null);
      if (!member) {
        return interaction.update({ embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(`${getEmoji("error")} | Usuário não encontrado.`)], components: [] });
      }

      try {
        await member.user.send({
          embeds: [new EmbedBuilder()
            .setColor(0xFFA500)
            .setTitle(`${getEmoji("kick")} | Você foi expulso!`)
            .setDescription(`Você foi expulso de **${guild.name}**`)
            .addFields({ name: "Motivo", value: data.reason })
            .setTimestamp()
          ]
        });
      } catch {}

      await member.kick(`${data.reason} | Por: ${data.moderatorTag}`);

      const embed = new EmbedBuilder()
        .setColor(0xFFA500)
        .setTitle(`${getEmoji("kick")} | Usuário Expulso`)
        .setThumbnail(data.avatarURL)
        .addFields(
          { name: "Usuário", value: `${data.targetTag} (${data.targetId})`, inline: true },
          { name: "Moderador", value: data.moderatorTag, inline: true },
          { name: "Motivo", value: data.reason }
        )
        .setTimestamp();

      await interaction.update({ embeds: [embed], components: [] });
    } catch (err) {
      console.error("Erro ao expulsar:", err);
      await interaction.update({ embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(`${getEmoji("error")} | Erro ao expulsar.`)], components: [] });
    }
  },
};
