const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const { addConfirmation, getConfirmation, removeConfirmation, sendConfirmation } = require("../utils/confirmations");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("mute")
    .setDescription("🔇 Silenciar um membro do servidor")
    .addStringOption(opt =>
      opt.setName("usuario").setDescription("@menção ou ID do usuário a ser silenciado").setRequired(false)
    )
    .addIntegerOption(opt =>
      opt.setName("tempo").setDescription("Tempo em minutos (máx 40320 = 28 dias)").setRequired(false).setMinValue(1).setMaxValue(40320)
    )
    .addStringOption(opt =>
      opt.setName("motivo").setDescription("Motivo do silenciamento").setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(interaction) {
    const client = interaction.client;
    const userInput = interaction.options.getString("usuario");
    const minutes = interaction.options.getInteger("tempo");
    const reason = interaction.options.getString("motivo") || "Sem motivo especificado";

    // ================= HELP =================
    if (!userInput) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: "Comando: mute", iconURL: client.user.displayAvatarURL() })
        .setDescription("Silencia um usuário temporariamente.")
        .addFields(
          { name: "📝 Como usar", value: "`d.mute @usuario <minutos> [motivo]`" },
          { name: "📋 Exemplos", value: "`d.mute @usuario 30 Flood no chat`" },
          { name: "⏱️ Tempo máximo", value: "40320 minutos (28 dias)", inline: true },
          { name: "🔒 Permissão", value: "Moderar Membros", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
    }

    if (!minutes) {
      return interaction.reply({ content: `${getEmoji("error")} | Informe o tempo em minutos. Ex: \`d.mute @usuario 30\``, ephemeral: true });
    }

    // ================= RESOLVER USUÁRIO =================
    const idMatch = userInput.match(/\d{17,20}/);
    const userId = idMatch ? idMatch[0] : null;

    if (!userId) {
      return interaction.reply({ content: `${getEmoji("error")} | Usuário inválido. Use @menção ou ID do usuário.`, ephemeral: true });
    }

    let target;
    try {
      target = await client.users.fetch(userId);
    } catch {
      return interaction.reply({ content: `${getEmoji("error")} | Usuário não encontrado.`, ephemeral: true });
    }

    if (target.id === interaction.user.id) return interaction.reply({ content: `${getEmoji("error")} | Você não pode se silenciar.`, ephemeral: true });
    if (target.id === client.user.id) return interaction.reply({ content: `${getEmoji("error")} | Eu não posso me silenciar.`, ephemeral: true });

    const member = interaction.guild.members.cache.get(target.id) || await interaction.guild.members.fetch(target.id).catch(() => null);

    if (!member) return interaction.reply({ content: `${getEmoji("error")} | Usuário não encontrado no servidor.`, ephemeral: true });
    if (!member.moderatable) return interaction.reply({ content: `${getEmoji("error")} | Não tenho permissão para silenciar este usuário.`, ephemeral: true });
    if (member.roles.highest.position >= interaction.member.roles.highest.position) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não pode silenciar alguém com cargo igual ou superior ao seu.`, ephemeral: true });
    }

    const timeStr = minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60 > 0 ? minutes % 60 + "m" : ""}`.trim() : `${minutes}m`;

    // ========== CONFIRMAÇÃO ==========
    const confirmId = `modconfirm_mute_${interaction.user.id}_${Date.now()}`;

    addConfirmation(confirmId, {
      type: "mute",
      targetId: target.id,
      targetTag: target.tag,
      avatarURL: target.displayAvatarURL({ size: 256 }),
      reason,
      minutes,
      timeStr,
      guildId: interaction.guild.id,
      moderatorTag: interaction.user.tag,
      moderatorAvatar: interaction.user.displayAvatarURL(),
    });

    const confirmEmbed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({ name: "Confirmação de Punição", iconURL: client.user.displayAvatarURL() })
      .setThumbnail(target.displayAvatarURL())
      .setDescription(
        `Tem certeza que deseja **silenciar** este usuário?\n\n` +
        `**👤 Usuário:** ${target.tag} (\`${target.id}\`)\n` +
        `**⏱️ Duração:** ${timeStr}\n` +
        `**📋 Motivo:** ${reason}`
      )
      .setFooter({ text: "Esta confirmação expira em 30 segundos" })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`${confirmId}_confirm`).setLabel("✅ Confirmar Mute").setStyle(ButtonStyle.Primary),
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
        embeds: [new EmbedBuilder().setColor(0x6b6b80).setDescription("❌ **Ação cancelada.** Nenhum silenciamento foi aplicado.")],
        components: [],
      });
    }

    try {
      const guild = interaction.guild || interaction.client.guilds.cache.get(data.guildId);
      const member = guild.members.cache.get(data.targetId) || await guild.members.fetch(data.targetId).catch(() => null);
      if (!member) {
        return interaction.update({ embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(`${getEmoji("error")} | Usuário não encontrado.`)], components: [] });
      }

      const duration = data.minutes * 60 * 1000;
      await member.timeout(duration, `${data.reason} | Por: ${data.moderatorTag}`);

      try {
        await member.user.send({
          embeds: [new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle(`${getEmoji("mute")} | Você foi silenciado!`)
            .setDescription(`Você foi silenciado em **${guild.name}**`)
            .addFields(
              { name: "Duração", value: data.timeStr, inline: true },
              { name: "Motivo", value: data.reason }
            )
            .setTimestamp()
          ]
        });
      } catch {}

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle(`${getEmoji("mute")} | Usuário Silenciado`)
        .setThumbnail(data.avatarURL)
        .addFields(
          { name: "Usuário", value: `${data.targetTag} (${data.targetId})`, inline: true },
          { name: "Moderador", value: data.moderatorTag, inline: true },
          { name: "Duração", value: data.timeStr, inline: true },
          { name: "Motivo", value: data.reason }
        )
        .setTimestamp();

      await interaction.update({ embeds: [embed], components: [] });
    } catch (err) {
      console.error("Erro ao silenciar:", err);
      await interaction.update({ embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(`${getEmoji("error")} | Erro ao silenciar.`)], components: [] });
    }
  },
};
