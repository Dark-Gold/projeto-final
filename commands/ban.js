const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const { addConfirmation, getConfirmation, removeConfirmation, sendConfirmation } = require("../utils/confirmations");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("ban")
    .setDescription("🔨 Banir um usuário do servidor ou pelo ID")
    .addStringOption(opt =>
      opt.setName("usuario").setDescription("🎯 Mencione ou informe o ID do usuário a banir").setRequired(false)
    )
    .addStringOption(opt =>
      opt.setName("motivo").setDescription("📋 Motivo do ban (ex: Comportamento inadequado)").setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  async execute(interaction) {
    const client = interaction.client;
    let userInput = interaction.options.getString("usuario");
    const motivo = interaction.options.getString("motivo") || "Nenhum motivo inserido.";

    if (!userInput) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0xED4245)
        .setAuthor({ name: "Comando: ban", iconURL: client.user.displayAvatarURL() })
        .setDescription(
          `### 🔨 Banir um usuário do servidor\n` +
          `Bane um usuário permanentemente do servidor. O usuário não poderá mais entrar enquanto o ban estiver ativo.\n` +
          `Um pedido de confirmação será exibido antes da ação ser executada.\n\n` +
          `> ⚠️ **Importante:** Você só pode banir usuários com cargo inferior ao seu.`
        )
        .addFields(
          { name: "📌 Sintaxe", value: "```\nd.ban <@usuário ou ID> [motivo]\n```" },
          {
            name: "📋 Parâmetros",
            value:
              "**`@usuário ou ID`** — Menção ou ID numérico do usuário a banir. *(obrigatório)*\n" +
              "**`motivo`** — Razão do banimento, registrada nos logs. *(opcional)*"
          },
          {
            name: "💡 Exemplos",
            value:
              "`d.ban @Usuário Comportamento inadequado`\n" +
              "`d.ban 123456789012345678 Raid no servidor`\n" +
              "`d.ban @Usuário` — sem motivo especificado"
          },
          {
            name: "📝 Observações",
            value:
              "• Um pedido de confirmação aparece antes de executar o ban.\n" +
              "• O ban é registrado nos logs de moderação do servidor.\n" +
              "• Para banir alguém fora do servidor, use `/hackban`.\n" +
              "• Para desfazer, use `/unban <ID>`."
          },
          { name: "🔒 Permissão necessária", value: "Banir Membros", inline: true },
          { name: "📁 Categoria", value: "Moderação", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
    }

    const userId = userInput.replace(/[<@!>]/g, "");

    if (!/^\d{17,20}$/.test(userId)) {
      return interaction.reply({ content: `${getEmoji("error")} | ID inválido.`, ephemeral: true });
    }

    if (userId === interaction.user.id) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não pode se banir.`, ephemeral: true });
    }

    if (userId === client.user.id) {
      return interaction.reply({ content: `${getEmoji("error")} | Eu não posso me banir.`, ephemeral: true });
    }

    let targetTag = "Usuário desconhecido";
    let avatarURL = client.user.displayAvatarURL();

    try {
      const fetchedUser = await client.users.fetch(userId);
      if (fetchedUser) {
        targetTag = fetchedUser.tag;
        avatarURL = fetchedUser.displayAvatarURL({ size: 256 });
      }
    } catch {}

    // Verificar permissões se o usuário ainda está no servidor
    const memberInGuild = interaction.guild.members.cache.get(userId)
      || await interaction.guild.members.fetch(userId).catch(() => null);

    if (memberInGuild) {
      if (!memberInGuild.bannable) {
        return interaction.reply({ content: `${getEmoji("error")} | Não tenho permissão para banir este usuário.`, ephemeral: true });
      }
      const isOwner = interaction.guild.ownerId === interaction.user.id;
      const isAdmin = interaction.member.permissions.has(8n);
      if (!isOwner && !isAdmin && memberInGuild.roles.highest.position >= interaction.member.roles.highest.position) {
        return interaction.reply({ content: `${getEmoji("error")} | Você não pode banir alguém com cargo igual ou superior ao seu.`, ephemeral: true });
      }
    }

    // ========== CONFIRMAÇÃO ==========
    const confirmId = `modconfirm_ban_${interaction.user.id}_${Date.now()}`;

    addConfirmation(confirmId, {
      type: "ban",
      userId,
      targetTag,
      avatarURL,
      motivo,
      guildId: interaction.guild.id,
      moderatorTag: interaction.user.tag,
      moderatorAvatar: interaction.user.displayAvatarURL(),
    });

    const confirmEmbed = new EmbedBuilder()
      .setColor(0xED4245)
      .setAuthor({ name: "Confirmação de Punição", iconURL: client.user.displayAvatarURL() })
      .setThumbnail(avatarURL)
      .setDescription(
        `Tem certeza que deseja **banir** este usuário?\n\n` +
        `**👤 Usuário:** ${targetTag} (\`${userId}\`)\n` +
        `**📋 Motivo:** ${motivo}\n` +
        `**⏳ Duração:** Permanente`
      )
      .setFooter({ text: "Esta confirmação expira em 30 segundos" })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`${confirmId}_confirm`).setLabel("✅ Confirmar Ban").setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId(`${confirmId}_cancel`).setLabel("❌ Cancelar").setStyle(ButtonStyle.Secondary),
    );

    await sendConfirmation(interaction, confirmEmbed, row);

    setTimeout(async () => {
      if (getConfirmation(confirmId)) {
        removeConfirmation(confirmId);
        interaction.editReply({ embeds: [new EmbedBuilder().setColor(0x6b6b80).setDescription("⏰ Confirmação expirada. Nenhuma ação foi tomada.")], components: [] }).catch(() => {});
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
        embeds: [new EmbedBuilder().setColor(0x6b6b80).setDescription("❌ **Ação cancelada.** Nenhum ban foi aplicado.")],
        components: [],
      });
    }

    try {
      const guild = interaction.guild || interaction.client.guilds.cache.get(data.guildId);
      await guild.members.ban(data.userId, { reason: `${data.motivo} | Por: ${data.moderatorTag}` });

      const embed = new EmbedBuilder()
        .setColor(0xED4245)
        .setAuthor({ name: "Sistema de Punições", iconURL: interaction.client.user.displayAvatarURL() })
        .setThumbnail(data.avatarURL)
        .setDescription(
          `**${getEmoji("ban")} | Usuário banido**\n${data.targetTag}\n` +
          `**🆔 | ID do usuário**\n\`${data.userId}\`\n` +
          `**🛡️ | Banido por**\n${data.moderatorTag}\n` +
          `**⏳ | Tempo**\nPermanente\n` +
          `**📋 | Motivo**\n${data.motivo}`
        )
        .setTimestamp();

      await interaction.update({ embeds: [embed], components: [] });
    } catch (err) {
      console.error(err);
      await interaction.update({
        embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(`${getEmoji("error")} | Não foi possível aplicar o ban.`)],
        components: [],
      });
    }
  },
};
