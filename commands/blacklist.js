const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require("discord.js");
const {
  isBlacklisted, getBlacklistEntry, addToBlacklist, removeFromBlacklist,
  getAllBlacklisted, scanGuild, formatViolations, OWNER_ID
} = require("../utils/blacklist");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("blacklist")
    .setDescription("🚫 Gerenciar a blacklist de servidores do bot")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(sub =>
      sub.setName("add")
        .setDescription("🚫 Adicionar servidor à blacklist manualmente")
        .addStringOption(o => o.setName("guild_id").setDescription("🆔 ID do servidor a ser bloqueado").setRequired(true))
        .addStringOption(o => o.setName("motivo").setDescription("📋 Motivo do bloqueio (ex: ToS, bot farm)").setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName("remove")
        .setDescription("✅ Remover servidor da blacklist")
        .addStringOption(o => o.setName("guild_id").setDescription("🆔 ID do servidor a ser removido da blacklist").setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName("info")
        .setDescription("🔍 Ver informações de um servidor na blacklist")
        .addStringOption(o => o.setName("guild_id").setDescription("🆔 ID do servidor para consultar").setRequired(true))
    )
    .addSubcommand(sub =>
      sub.setName("list")
        .setDescription("📋 Listar todos os servidores na blacklist")
    )
    .addSubcommand(sub =>
      sub.setName("scan")
        .setDescription("🔎 Escanear um servidor ativo em busca de violações")
        .addStringOption(o => o.setName("guild_id").setDescription("🆔 ID do servidor a escanear (ou 'todos' para todos)").setRequired(true))
    ),

  async execute(interaction) {
    // Apenas o dono do bot pode usar
    if (interaction.user.id !== OWNER_ID) {
      return interaction.reply({
        content: `${getEmoji("error")} | Este comando é exclusivo do dono do bot.`,
        ephemeral: true
      });
    }

    await interaction.deferReply({ ephemeral: true });

    const sub = interaction.options.getSubcommand();

    // ===== ADD =====
    if (sub === "add") {
      const guildId = interaction.options.getString("guild_id");
      const motivo = interaction.options.getString("motivo");

      if (isBlacklisted(guildId)) {
        return interaction.editReply(`${getEmoji("error")} | Este servidor já está na blacklist.`);
      }

      // Tentar buscar o servidor para pegar o nome
      let guildName = "Desconhecido";
      const guild = interaction.client.guilds.cache.get(guildId);
      if (guild) {
        guildName = guild.name;
        // Sair do servidor
        try { await guild.leave(); } catch {}
      }

      addToBlacklist(guildId, guildName, motivo, interaction.user.id, []);

      const embed = new EmbedBuilder()
        .setColor(0xED4245)
        .setTitle("🚫 Servidor adicionado à blacklist")
        .addFields(
          { name: "🆔 ID", value: guildId, inline: true },
          { name: "📛 Nome", value: guildName, inline: true },
          { name: "📋 Motivo", value: motivo },
          { name: "👤 Adicionado por", value: `<@${interaction.user.id}>` }
        )
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    }

    // ===== REMOVE =====
    if (sub === "remove") {
      const guildId = interaction.options.getString("guild_id");
      const removed = removeFromBlacklist(guildId);

      if (!removed) {
        return interaction.editReply(`${getEmoji("error")} | Servidor não encontrado na blacklist.`);
      }

      return interaction.editReply(`${getEmoji("success")} | Servidor \`${guildId}\` removido da blacklist.`);
    }

    // ===== INFO =====
    if (sub === "info") {
      const guildId = interaction.options.getString("guild_id");
      const entry = getBlacklistEntry(guildId);

      if (!entry) {
        return interaction.editReply(`${getEmoji("error")} | Servidor não está na blacklist.`);
      }

      const embed = new EmbedBuilder()
        .setColor(0xED4245)
        .setTitle(`🚫 Blacklist — ${entry.guildName}`)
        .addFields(
          { name: "🆔 ID", value: guildId, inline: true },
          { name: "📅 Data", value: `<t:${Math.floor(new Date(entry.addedAt).getTime() / 1000)}:R>`, inline: true },
          { name: "🔍 Origem", value: entry.autoDetected ? "Automático (bot)" : `Manual — <@${entry.addedBy}>`, inline: true },
          { name: "📋 Motivo", value: entry.motivo },
        )
        .setTimestamp();

      if (entry.violations?.length > 0) {
        embed.addFields({ name: "⚠️ Violações detectadas", value: formatViolations(entry.violations) });
      }

      return interaction.editReply({ embeds: [embed] });
    }

    // ===== LIST =====
    if (sub === "list") {
      const all = getAllBlacklisted();
      const entries = Object.entries(all);

      if (entries.length === 0) {
        return interaction.editReply(`${getEmoji("info")} | Nenhum servidor na blacklist.`);
      }

      const chunks = [];
      for (let i = 0; i < entries.length; i += 10) {
        chunks.push(entries.slice(i, i + 10));
      }

      const embed = new EmbedBuilder()
        .setColor(0xED4245)
        .setTitle(`🚫 Blacklist — ${entries.length} servidor(es)`)
        .setDescription(
          chunks[0].map(([id, data]) => {
            const date = `<t:${Math.floor(new Date(data.addedAt).getTime() / 1000)}:d>`;
            const icon = data.autoDetected ? "🤖" : "👤";
            return `${icon} **${data.guildName}** (\`${id}\`)\n└ ${data.motivo} • ${date}`;
          }).join("\n\n")
        )
        .setFooter({ text: `Mostrando 1-${Math.min(10, entries.length)} de ${entries.length}` })
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    }

    // ===== SCAN =====
    if (sub === "scan") {
      const guildId = interaction.options.getString("guild_id");

      const guildsToScan = guildId.toLowerCase() === "todos"
        ? [...interaction.client.guilds.cache.values()]
        : [interaction.client.guilds.cache.get(guildId)].filter(Boolean);

      if (guildsToScan.length === 0) {
        return interaction.editReply(`${getEmoji("error")} | Servidor não encontrado ou bot não está nele.`);
      }

      await interaction.editReply(`⏳ Escaneando ${guildsToScan.length} servidor(es)...`);

      const results = [];
      for (const guild of guildsToScan) {
        if (isBlacklisted(guild.id)) {
          results.push(`⛔ **${guild.name}** (\`${guild.id}\`) — já está na blacklist`);
          continue;
        }

        try {
          await guild.members.fetch();
          const violations = await scanGuild(guild);

          if (violations.length > 0) {
            const motivo = violations.map(v => v.field).join(", ");
            addToBlacklist(guild.id, guild.name, `Violações em: ${motivo}`, "AUTO", violations);
            await guild.leave().catch(() => {});
            results.push(`🚫 **${guild.name}** — banido automaticamente (${violations.length} violação(ões))`);
          } else {
            results.push(`✅ **${guild.name}** — sem violações`);
          }
        } catch (err) {
          results.push(`⚠️ **${guild.name}** — erro ao escanear: ${err.message}`);
        }
      }

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle("🔍 Resultado do scan")
        .setDescription(results.join("\n") || "Nenhum resultado.")
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    }
  }
};
