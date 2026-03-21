const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const { addConfirmation, getConfirmation, removeConfirmation, sendConfirmation } = require("../utils/confirmations");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("hackban")
    .setDescription("🔨 Banir um usuário mesmo fora do servidor (por ID)")
    .addStringOption(opt =>
      opt
        .setName("usuario")
        .setDescription("🆔 ID numérico do usuário a banir, mesmo fora do servidor (17-20 dígitos)")
        .setRequired(false)
    )
    .addStringOption(opt =>
      opt
        .setName("motivo")
        .setDescription("📋 Motivo do hackban (ex: Raid, comportamento inadequado)")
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
        .setAuthor({ name: "Comando: hackban", iconURL: client.user.displayAvatarURL() })
        .setDescription(
          `### 🔨 Banir um usuário fora do servidor\n` +
          `Bane um usuário **somente pelo ID**, mesmo que ele não esteja presente no servidor. Útil para banir membros que já saíram ou para prevenir raids.\n` +
          `Um pedido de confirmação será exibido antes da ação ser executada.\n\n` +
          `> ℹ️ **Diferença do /ban:** O hackban funciona mesmo sem o usuário estar no servidor.`
        )
        .addFields(
          { name: "📌 Sintaxe", value: "```\nd.hackban <ID> [motivo]\n```" },
          {
            name: "📋 Parâmetros",
            value:
              "**`ID`** — ID numérico do usuário (17-20 dígitos). Não é possível usar menção se o usuário não está no servidor. *(obrigatório)*\n" +
              "**`motivo`** — Razão do banimento, registrada nos logs. *(opcional)*"
          },
          {
            name: "💡 Exemplos",
            value:
              "`d.hackban 123456789012345678 Participou de raid`\n" +
              "`d.hackban 987654321098765432 Conta banida por ToS`\n" +
              "`d.hackban 123456789012345678` — sem motivo especificado"
          },
          {
            name: "🔍 Como encontrar um ID",
            value:
              "• Ative o **Modo Desenvolvedor** nas configurações do Discord.\n" +
              "• Clique com o botão direito no usuário → **Copiar ID do usuário**."
          },
          {
            name: "📝 Observações",
            value:
              "• O banimento impede que o usuário entre no servidor.\n" +
              "• Para desfazer, use `/unban <ID>`.\n" +
              "• Para banir alguém que ainda está no servidor, use `/ban`."
          },
          { name: "🔒 Permissão necessária", value: "Banir Membros", inline: true },
          { name: "📁 Categoria", value: "Moderação", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();

      return interaction.reply({ embeds: [helpEmbed] });
    }

    // ================= PEGAR ID =================
    const userId = userInput.replace(/[<@!>]/g, "");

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

    // ================= CONFIRMAÇÃO =================
    const confirmId = `modconfirm_hackban_${interaction.user.id}_${Date.now()}`;

    addConfirmation(confirmId, {
      type: "hackban",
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
        `**⏳ Duração:** Permanente\n` +
        `**⚠️ Nota:** O usuário não precisa estar no servidor.`
      )
      .setFooter({ text: "Esta confirmação expira em 30 segundos" })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`${confirmId}_confirm`).setLabel("✅ Confirmar Hackban").setStyle(ButtonStyle.Danger),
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
          `**${getEmoji("ban")} | Usuário banido (Hackban)**\n${data.targetTag}\n` +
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
        embeds: [new EmbedBuilder().setColor(0xED4245).setDescription(`${getEmoji("error")} | Não foi possível aplicar o hackban.`)],
        components: [],
      });
    }
  },
};
