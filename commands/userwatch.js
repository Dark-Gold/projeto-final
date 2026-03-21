const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require("discord.js");
const {
  getUser, getAllFlagged, banUser, unbanUser, flagUser,
  isBannedFromBot, OWNER_ID
} = require("../utils/userWatch");
const { getEmoji } = require("../utils/emojis");

const STATUS_COLORS = { ok: 0x57F287, restricted: 0xFEE75C, banned: 0xED4245 };
const STATUS_LABEL = { ok: "✅ Normal", restricted: "⚠️ Restrito", banned: "🚫 Banido do bot" };

module.exports = {
  data: new SlashCommandBuilder()
    .setName("userwatch")
    .setDescription("🔍 Monitorar e gerenciar usuários suspeitos (dono do bot)")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(sub =>
      sub.setName("lista")
        .setDescription("📋 Listar todos os usuários flagados no sistema")
    )
    .addSubcommand(sub =>
      sub.setName("info")
        .setDescription("🔍 Ver perfil de um usuário na watchlist")
        .addStringOption(o => o.setName("user_id").setDescription("🆔 ID do usuário para consultar (17-20 dígitos)").setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName("ban")
        .setDescription("🚫 Banir usuário de usar o bot globalmente")
        .addStringOption(o => o.setName("user_id").setDescription("🆔 ID do usuário a banir do bot").setRequired(true))
        .addStringOption(o => o.setName("motivo").setDescription("📋 Motivo do ban (ex: abuso de IA, spam)").setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName("unban")
        .setDescription("✅ Remover ban de um usuário do bot")
        .addStringOption(o => o.setName("user_id").setDescription("🆔 ID do usuário para remover o ban").setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName("limpar")
        .setDescription("🧹 Limpar flags de um usuário sem banir")
        .addStringOption(o => o.setName("user_id").setDescription("🆔 ID do usuário para limpar as flags").setRequired(true))
    ),

  async execute(interaction) {
    if (interaction.user.id !== OWNER_ID) {
      return interaction.reply({
        content: `${getEmoji("error")} | Este comando é exclusivo do dono do bot.`,
        ephemeral: true
      });
    }

    await interaction.deferReply({ ephemeral: true });
    const sub = interaction.options.getSubcommand();

    // ===== LISTA =====
    if (sub === "lista") {
      const flagged = getAllFlagged();

      if (flagged.length === 0) {
        return interaction.editReply(`${getEmoji("success")} | Nenhum usuário flagado no momento.`);
      }

      const banned = flagged.filter(([, v]) => v.status === "banned");
      const restricted = flagged.filter(([, v]) => v.status === "restricted");
      const warned = flagged.filter(([, v]) => v.status === "ok" && v.flagCount > 0);

      const lines = [
        ...banned.map(([id, v]) => `🚫 **${v.username || id}** (\`${id}\`) — ${v.flagCount} flags`),
        ...restricted.map(([id, v]) => `⚠️ **${v.username || id}** (\`${id}\`) — ${v.flagCount} flags`),
        ...warned.slice(0, 15).map(([id, v]) => `⚡ **${v.username || id}** (\`${id}\`) — ${v.flagCount} flags`),
      ];

      const embed = new EmbedBuilder()
        .setColor(0xED4245)
        .setTitle("🔍 Watchlist de Usuários")
        .setDescription(lines.join("\n") || "Nenhum usuário.")
        .addFields(
          { name: "🚫 Banidos", value: `${banned.length}`, inline: true },
          { name: "⚠️ Restritos", value: `${restricted.length}`, inline: true },
          { name: "⚡ Alertas", value: `${warned.length}`, inline: true },
        )
        .setFooter({ text: "Use /userwatch info <id> para ver detalhes" })
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    }

    // ===== INFO =====
    if (sub === "info") {
      const userId = interaction.options.getString("user_id");
      const data = getUser(userId);

      if (!data) {
        return interaction.editReply(`${getEmoji("info")} | Usuário \`${userId}\` não está na watchlist.`);
      }

      // Pegar os últimos 5 flags para exibir
      const recentFlags = (data.flags || []).slice(-5).reverse();
      const flagsText = recentFlags.length > 0
        ? recentFlags.map(f => {
            const ts = `<t:${Math.floor(new Date(f.at).getTime() / 1000)}:R>`;
            return `• \`${f.type}\` — ${f.detail.slice(0, 60)} ${ts}`;
          }).join("\n")
        : "Nenhum flag registrado.";

      const embed = new EmbedBuilder()
        .setColor(STATUS_COLORS[data.status] || 0x5865F2)
        .setTitle(`🔍 Watchlist — ${data.username || userId}`)
        .addFields(
          { name: "🆔 ID", value: `\`${userId}\``, inline: true },
          { name: "📊 Status", value: STATUS_LABEL[data.status] || data.status, inline: true },
          { name: "🚩 Total de Flags", value: `${data.flagCount || 0}`, inline: true },
          { name: "🕓 Últimas infrações", value: flagsText },
        )
        .setTimestamp();

      if (data.status === "banned") {
        embed.addFields({
          name: "🚫 Banido",
          value: `Motivo: **${data.banReason}**\nEm: <t:${Math.floor(new Date(data.bannedAt).getTime() / 1000)}:R>`,
        });
      }

      return interaction.editReply({ embeds: [embed] });
    }

    // ===== BAN =====
    if (sub === "ban") {
      const userId = interaction.options.getString("user_id");
      const motivo = interaction.options.getString("motivo");

      if (userId === OWNER_ID) {
        return interaction.editReply(`${getEmoji("error")} | Não é possível banir o dono do bot.`);
      }

      let username = userId;
      try { username = (await interaction.client.users.fetch(userId)).tag; } catch {}

      banUser(userId, username, motivo, interaction.user.id);

      // Tentar notificar o usuário banido via DM
      try {
        const target = await interaction.client.users.fetch(userId);
        await target.send({
          embeds: [{
            color: 0xED4245,
            title: "🚫 Você foi banido do Denoxis",
            description: `Após análise do seu comportamento, você foi impedido de usar o **Denoxis Bot**.\n\n**Motivo:** ${motivo}`,
            timestamp: new Date().toISOString()
          }]
        }).catch(() => {});
      } catch {}

      return interaction.editReply(
        `${getEmoji("success")} | **${username}** (\`${userId}\`) foi banido de usar o bot.\n**Motivo:** ${motivo}`
      );
    }

    // ===== UNBAN =====
    if (sub === "unban") {
      const userId = interaction.options.getString("user_id");
      const removed = unbanUser(userId);

      if (!removed) {
        return interaction.editReply(`${getEmoji("error")} | Usuário não encontrado na watchlist.`);
      }

      return interaction.editReply(`${getEmoji("success")} | Usuário \`${userId}\` removido do ban. Flags resetados.`);
    }

    // ===== LIMPAR =====
    if (sub === "limpar") {
      const userId = interaction.options.getString("user_id");
      const data = getUser(userId);

      if (!data) {
        return interaction.editReply(`${getEmoji("error")} | Usuário não encontrado na watchlist.`);
      }

      const fs = require("fs");
      const list = JSON.parse(fs.readFileSync("./userwatchlist.json", "utf8"));
      if (list[userId]) {
        list[userId].flags = [];
        list[userId].flagCount = 0;
        list[userId].status = "ok";
        delete list[userId].bannedAt;
        delete list[userId].banReason;
        fs.writeFileSync("./userwatchlist.json", JSON.stringify(list, null, 2));
      }

      return interaction.editReply(`${getEmoji("success")} | Flags de \`${userId}\` (${data.username}) foram limpos.`);
    }
  }
};
