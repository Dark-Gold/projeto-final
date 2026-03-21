const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const { addConfirmation, getConfirmation, removeConfirmation, sendConfirmation } = require("../utils/confirmations");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("mute")
    .setDescription("🔇 Silenciar um membro do servidor")
    .addStringOption(opt =>
      opt.setName("usuario").setDescription("🎯 @menção ou ID do usuário a ser silenciado").setRequired(false)
    )
    .addIntegerOption(opt =>
      opt.setName("tempo").setDescription("⏱️ Tempo em minutos do silenciamento (máx 40320 = 28 dias)").setRequired(false).setMinValue(1).setMaxValue(40320)
    )
    .addStringOption(opt =>
      opt.setName("motivo").setDescription("📋 Motivo do silenciamento (opcional)").setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(interaction) {
    const client = interaction.client;
    const userInput = interaction.options.getString("usuario");
    const minutes = interaction.options.getInteger("tempo");
    const reason = interaction.options.getString("motivo") || "Sem motivo especificado";
    const effectiveMinutes = minutes || 40320;

    // ================= HELP =================
    if (!userInput) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: "Comando: mute", iconURL: client.user.displayAvatarURL() })
        .setDescription(
          `### 🔇 Silenciar um membro do servidor\n` +
          `Aplica um timeout (silenciamento temporário) em um usuário. Durante o silenciamento, o membro não consegue enviar mensagens, reagir ou entrar em canais de voz.\n\n` +
          `> ⚠️ **Importante:** Você só pode silenciar membros com cargo inferior ao seu.`
        )
        .addFields(
          { name: "📌 Sintaxe", value: "```\nd.mute <@usuário ou ID> [minutos] [motivo]\n```" },
          {
            name: "📋 Parâmetros",
            value:
              "**`@usuário ou ID`** — Menção ou ID do membro a silenciar. *(obrigatório)*\n" +
              "**`minutos`** — Duração do silenciamento em minutos. Padrão: `40320` (28 dias). *(opcional)*\n" +
              "**`motivo`** — Razão do silenciamento, registrada nos logs. *(opcional)*"
          },
          {
            name: "💡 Exemplos",
            value:
              "`d.mute @Usuário` — silencia por 28 dias (permanente)\n" +
              "`d.mute @Usuário 10 Flood no chat`\n" +
              "`d.mute @Usuário 60 Discussão desnecessária`\n" +
              "`d.mute @Usuário 1440` — silencia por 1 dia"
          },
          {
            name: "⏱️ Conversão de tempo",
            value:
              "`5` = 5 minutos\n`60` = 1 hora\n`1440` = 1 dia\n`10080` = 1 semana\n`40320` = 28 dias (máximo)"
          },
          {
            name: "📝 Observações",
            value:
              "• O usuário recebe uma notificação por DM com a duração e o motivo.\n" +
              "• Para remover o silenciamento antes do tempo, use `/unmute`.\n" +
              "• O silenciamento é registrado nos logs de moderação."
          },
          { name: "🔒 Permissão necessária", value: "Moderar Membros", inline: true },
          { name: "📁 Categoria", value: "Moderação", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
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
    const isOwner = interaction.guild.ownerId === interaction.user.id;
    const isAdmin = interaction.member.permissions.has(8n);
    if (!isOwner && !isAdmin && member.roles.highest.position >= interaction.member.roles.highest.position) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não pode silenciar alguém com cargo igual ou superior ao seu.`, ephemeral: true });
    }

    const timeStr = effectiveMinutes >= 60 ? `${Math.floor(effectiveMinutes / 60)}h ${effectiveMinutes % 60 > 0 ? effectiveMinutes % 60 + "m" : ""}`.trim() : `${effectiveMinutes}m`;

    // ========== CONFIRMAÇÃO ==========
    const confirmId = `modconfirm_mute_${interaction.user.id}_${Date.now()}`;

    addConfirmation(confirmId, {
      type: "mute",
      targetId: target.id,
      targetTag: target.tag,
      avatarURL: target.displayAvatarURL({ size: 256 }),
      reason,
      minutes: effectiveMinutes,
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

    setTimeout(async () => {
      if (getConfirmation(confirmId)) {
        removeConfirmation(confirmId);
        interaction.editReply({ embeds: [new EmbedBuilder().setColor(0x6b6b80).setDescription("⏰ Confirmação expirada.")], components: [] }).catch(() => {});
      }
    }, 30000);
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
