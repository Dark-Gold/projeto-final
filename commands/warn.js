const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const { addConfirmation, getConfirmation, removeConfirmation, sendConfirmation } = require("../utils/confirmations");
const fs = require("fs");

const WARNS_FILE = "./warns.json";
const CONFIG_FILE = "./config.json";

function loadWarns() {
  try {
    if (fs.existsSync(WARNS_FILE)) return JSON.parse(fs.readFileSync(WARNS_FILE, "utf8"));
  } catch {}
  return {};
}

function saveWarns(data) {
  fs.writeFileSync(WARNS_FILE, JSON.stringify(data, null, 2));
}

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
  } catch {}
  return {};
}

function getGuildCfg(guildId) {
  const cfg = loadConfig();
  return cfg[guildId] || cfg.default || {};
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("warn")
    .setDescription("⚠️ Avisar um usuário do servidor")
    .addStringOption(opt =>
      opt.setName("usuario").setDescription("🎯 Mencione ou informe o ID do usuário a avisar").setRequired(false)
    )
    .addStringOption(opt =>
      opt.setName("motivo").setDescription("📋 Motivo do aviso (opcional)").setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(interaction) {
    const client = interaction.client;
    const input = interaction.options.getString("usuario");
    const motivo = interaction.options.getString("motivo") || "Nenhum motivo inserido.";

    // ================= HELP =================
    if (!input) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0xFEE75C)
        .setAuthor({ name: "Comando: warn", iconURL: client.user.displayAvatarURL() })
        .setDescription(
          `### ⚠️ Avisar um usuário do servidor\n` +
          `Registra um aviso formal para um usuário. Os avisos ficam salvos e podem ser consultados com \`/warns\`.\n` +
          `Um pedido de confirmação será exibido antes do aviso ser aplicado.\n\n` +
          `> 💡 **Dica:** Acumular vários avisos pode resultar em punições automáticas, dependendo da configuração do servidor.`
        )
        .addFields(
          { name: "📌 Sintaxe", value: "```\nd.warn <@usuário ou ID> [motivo]\n```" },
          {
            name: "📋 Parâmetros",
            value:
              "**`@usuário ou ID`** — Menção ou ID numérico do usuário a avisar. *(obrigatório)*\n" +
              "**`motivo`** — Razão do aviso, registrada no histórico. *(opcional)*"
          },
          {
            name: "💡 Exemplos",
            value:
              "`d.warn @Usuário Spam no chat`\n" +
              "`d.warn @Usuário Linguagem inadequada`\n" +
              "`d.warn 123456789012345678 Flood de menções`"
          },
          {
            name: "📝 Observações",
            value:
              "• O usuário recebe uma notificação por DM com o aviso e o motivo.\n" +
              "• Para ver o histórico de avisos de alguém, use `/warns @usuário`.\n" +
              "• Para limpar os avisos, use `/warns @usuário limpar`.\n" +
              "• Bots não podem receber avisos."
          },
          { name: "🔒 Permissão necessária", value: "Moderar Membros", inline: true },
          { name: "📁 Categoria", value: "Moderação", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
    }

    // ================= RESOLVER USUÁRIO =================
    const idMatch = input.match(/\d{17,20}/);
    const userId = idMatch ? idMatch[0] : null;

    if (!userId) {
      return interaction.reply({ content: `${getEmoji("error")} | Usuário inválido. Use @menção ou ID.`, ephemeral: true });
    }

    let target;
    try {
      target = await client.users.fetch(userId);
    } catch {
      return interaction.reply({ content: `${getEmoji("error")} | Usuário não encontrado.`, ephemeral: true });
    }

    if (target.id === interaction.user.id) return interaction.reply({ content: `${getEmoji("error")} | Você não pode se avisar.`, ephemeral: true });
    if (target.bot) return interaction.reply({ content: `${getEmoji("error")} | Você não pode avisar um bot.`, ephemeral: true });

    // Conta warns atuais para mostrar na confirmação
    const warns = loadWarns();
    const guildId = interaction.guild.id;
    const currentCount = (warns[guildId]?.[target.id] || []).length;

    // ========== CONFIRMAÇÃO ==========
    const confirmId = `modconfirm_warn_${interaction.user.id}_${Date.now()}`;

    addConfirmation(confirmId, {
      type: "warn",
      targetId: target.id,
      targetTag: target.tag,
      avatarURL: target.displayAvatarURL({ size: 256 }),
      motivo,
      guildId,
      guildName: interaction.guild.name,
      moderatorTag: interaction.user.tag,
      moderatorAvatar: interaction.user.displayAvatarURL(),
    });

    const confirmEmbed = new EmbedBuilder()
      .setColor(0xFEE75C)
      .setAuthor({ name: "Confirmação de Punição", iconURL: client.user.displayAvatarURL() })
      .setThumbnail(target.displayAvatarURL())
      .setDescription(
        `Tem certeza que deseja **avisar** este usuário?\n\n` +
        `**👤 Usuário:** ${target.tag} (\`${target.id}\`)\n` +
        `**📋 Motivo:** ${motivo}\n` +
        `**📊 Avisos atuais:** ${currentCount}`
      )
      .setFooter({ text: "Esta confirmação expira em 30 segundos" })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`${confirmId}_confirm`).setLabel("✅ Confirmar Aviso").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(`${confirmId}_cancel`).setLabel("❌ Cancelar").setStyle(ButtonStyle.Secondary),
    );

    // Ajustando estilo do botão confirmar para amarelo (não existe, usa Primary)
    row.components[0].setStyle(ButtonStyle.Primary);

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
        embeds: [new EmbedBuilder().setColor(0x6b6b80).setDescription("❌ **Ação cancelada.** Nenhum aviso foi registrado.")],
        components: [],
      });
    }

    // Executar o warn
    const warns = loadWarns();
    const guildId = data.guildId;
    const targetId = data.targetId;

    if (!warns[guildId]) warns[guildId] = {};
    if (!warns[guildId][targetId]) warns[guildId][targetId] = [];

    const warn = {
      id: Date.now().toString(36),
      reason: data.motivo,
      moderator: interaction.user.id,
      moderatorTag: data.moderatorTag,
      date: new Date().toISOString(),
    };

    warns[guildId][targetId].push(warn);
    saveWarns(warns);

    const warnCount = warns[guildId][targetId].length;

    // DM para o usuário
    try {
      const target = await interaction.client.users.fetch(targetId);
      await target.send({
        embeds: [new EmbedBuilder()
          .setColor(0xFEE75C)
          .setTitle(`${getEmoji("warn")} | Você recebeu um aviso`)
          .setDescription(`Servidor: **${data.guildName}**`)
          .addFields(
            { name: "Moderador", value: `\`${data.moderatorTag}\`` },
            { name: "Motivo", value: `\`${data.motivo}\`` },
            { name: "Total de avisos", value: `\`${warnCount}\`` }
          )
          .setTimestamp()
        ]
      });
    } catch {}

    // ========== PUNIÇÃO AUTOMÁTICA ==========
    const guildCfg = getGuildCfg(guildId);
    const modAction = guildCfg.modAction || "warn";
    const warnLimit = guildCfg.warnLimit || 3;
    const muteTime = guildCfg.muteTime || 10;

    let punishmentInfo = "";

    if (modAction !== "warn" && warnCount >= warnLimit) {
      const guild = interaction.guild;
      const member = await guild.members.fetch(targetId).catch(() => null);

      if (member) {
        const punishReason = `Punição automática: ${warnCount} avisos acumulados`;

        // DM antes de punir (kick/ban removem o usuário)
        try {
          const punishLabels = { mute: "silenciado", kick: "expulso", ban: "banido" };
          await member.user.send({
            embeds: [new EmbedBuilder()
              .setColor(0xED4245)
              .setTitle(`🚨 Você foi ${punishLabels[modAction] || "punido"} automaticamente`)
              .setDescription(`Servidor: **${guild.name}**`)
              .addFields(
                { name: "Motivo", value: `\`${punishReason}\`` },
                { name: "Avisos acumulados", value: `\`${warnCount}\`` }
              )
              .setTimestamp()
            ]
          });
        } catch {}

        try {
          if (modAction === "mute") {
            await member.timeout(muteTime * 60 * 1000, punishReason);
            punishmentInfo = `\n**🔇 | Punição automática**\nSilenciado por \`${muteTime} minutos\` (${warnLimit} avisos atingidos)`;
          } else if (modAction === "kick") {
            await member.kick(punishReason);
            punishmentInfo = `\n**👢 | Punição automática**\nExpulso do servidor (${warnLimit} avisos atingidos)`;
          } else if (modAction === "ban") {
            await guild.bans.create(targetId, { reason: punishReason });
            punishmentInfo = `\n**🔨 | Punição automática**\nBanido do servidor (${warnLimit} avisos atingidos)`;
          }

          // Resetar warns após punição
          warns[guildId][targetId] = [];
          saveWarns(warns);
        } catch (e) {
          punishmentInfo = `\n**⚠️ | Punição automática falhou**\nVerifique se o bot tem permissões suficientes.`;
        }
      }
    }

    const embed = new EmbedBuilder()
      .setColor(punishmentInfo && !punishmentInfo.includes("falhou") ? 0xED4245 : 0xFEE75C)
      .setAuthor({ name: "Sistema de Punições", iconURL: interaction.client.user.displayAvatarURL() })
      .setThumbnail(data.avatarURL)
      .setDescription(
        `**${getEmoji("warn")} | Usuário avisado**\n` +
        `\`${data.targetTag}\`\n` +
        `**🆔 | ID**\n\`${data.targetId}\`\n\n` +
        `**👮 | Moderador**\n\`${data.moderatorTag}\`\n` +
        `**📝 | Motivo**\n\`${data.motivo}\`\n` +
        `**📊 | Total de avisos**\n\`${warnCount}\`` +
        punishmentInfo
      )
      .setTimestamp();

    await interaction.update({ embeds: [embed], components: [] });
  },
};
