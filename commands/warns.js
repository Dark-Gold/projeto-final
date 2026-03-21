const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const fs = require("fs");

const WARNS_FILE = "./warns.json";

// ================= ARQUIVO =================
function loadWarns() {
  try {
    if (fs.existsSync(WARNS_FILE)) {
      return JSON.parse(fs.readFileSync(WARNS_FILE, "utf8"));
    }
  } catch {}
  return {};
}

function saveWarns(data) {
  fs.writeFileSync(WARNS_FILE, JSON.stringify(data, null, 2));
}

// ================= COMANDO =================
module.exports = {
  data: new SlashCommandBuilder()
    .setName("warns")
    .setDescription("📋 Ver ou limpar avisos de um membro")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("🎯 Selecione o usuário para verificar os avisos")
        .setRequired(false)
    )
    .addStringOption(opt =>
      opt.setName("id")
        .setDescription("🆔 ID do usuário caso não esteja mais no servidor")
        .setRequired(false)
    )
    .addStringOption(opt =>
      opt.setName("acao")
        .setDescription("🔧 Ação a realizar: ver os avisos ou limpar todos")
        .setRequired(false)
        .addChoices(
          { name: "Ver avisos", value: "ver" },
          { name: "Limpar todos", value: "limpar" }
        )
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(interaction, isPrefix = false, prefixArgs = null) {
    const client = interaction.client;
    
    // ================= INPUT =================
    let input, action;
    
    if (isPrefix) {
      // Caso seja pelo prefixo
      input = prefixArgs?.[0];
      action = prefixArgs?.[1] || "ver";
    } else {
      // Caso seja pelo slash
      input = interaction.options.getUser("usuario")?.id || interaction.options.getString("id");
      action = interaction.options.getString("acao") || "ver";
    }

    // ================= HELP =================
    if (!input) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0xFEE75C)
        .setAuthor({ name: "Comando: warns", iconURL: client.user.displayAvatarURL() })
        .setDescription(
          `### 📋 Ver ou limpar avisos de um membro\n` +
          `Exibe o histórico completo de avisos de um usuário neste servidor, incluindo moderador responsável, motivo e data de cada aviso.\n` +
          `Também permite limpar todos os avisos de uma vez.\n\n` +
          `> 💡 **Dica:** Use \`/warn\` para adicionar um aviso a um usuário.`
        )
        .addFields(
          { name: "📌 Sintaxe", value: "```\nd.warns <@usuário ou ID> [ver/limpar]\n```" },
          {
            name: "📋 Parâmetros",
            value:
              "**`@usuário ou ID`** — Menção ou ID numérico do usuário. *(obrigatório)*\n" +
              "**`ver`** — Exibe todos os avisos do usuário. *(padrão, opcional)*\n" +
              "**`limpar`** — Remove todos os avisos do usuário. *(opcional)*"
          },
          {
            name: "💡 Exemplos",
            value:
              "`d.warns @Usuário` — ver todos os avisos\n" +
              "`d.warns @Usuário ver` — mesmo efeito\n" +
              "`d.warns @Usuário limpar` — apagar todos os avisos\n" +
              "`d.warns 123456789012345678` — por ID (usuário fora do servidor)"
          },
          {
            name: "📝 Observações",
            value:
              "• Os avisos são por servidor — cada servidor tem seu próprio registro.\n" +
              "• Limpar os avisos é uma ação irreversível.\n" +
              "• Para adicionar um aviso, use `/warn`."
          },
          { name: "🔒 Permissão necessária", value: "Moderar Membros", inline: true },
          { name: "📁 Categoria", value: "Moderação", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();

      return interaction.reply
        ? interaction.reply({ embeds: [helpEmbed] })
        : interaction.channel.send({ embeds: [helpEmbed] });
    }

    // ================= EXTRAI ID =================
    let userId = input;

    // Remove menção <@!ID> ou <@ID>
    const mentionMatch = input.match(/^<@!?(\d{17,20})>$/);
    if (mentionMatch) userId = mentionMatch[1];

    // Remove "id:" se a pessoa usar id:123456789
    if (userId.startsWith("id:")) userId = userId.replace("id:", "");

    if (!/^\d{17,20}$/.test(userId)) {
      const msg = `${getEmoji("error")} | ID inválido.`;
      return interaction.reply ? interaction.reply({ content: msg, ephemeral: true }) : interaction.channel.send(msg);
    }

    // ================= BUSCA USUÁRIO =================
    let target;
    try {
      target = await client.users.fetch(userId);
    } catch {
      const msg = `${getEmoji("error")} | Usuário não encontrado.`;
      return interaction.reply ? interaction.reply({ content: msg, ephemeral: true }) : interaction.channel.send(msg);
    }

    // ================= DADOS =================
    const warns = loadWarns();
    const guildId = interaction.guild.id;
    if (!warns[guildId]) warns[guildId] = {};
    if (!warns[guildId][target.id]) warns[guildId][target.id] = [];

    const userWarns = warns[guildId][target.id];

    // ================= LIMPAR =================
    if (action === "limpar") {
      if (userWarns.length === 0) {
        const msg = `${getEmoji("error")} | Este usuário não tem avisos.`;
        return interaction.reply ? interaction.reply({ content: msg, ephemeral: true }) : interaction.channel.send(msg);
      }

      warns[guildId][target.id] = [];
      saveWarns(warns);

      const embed = new EmbedBuilder()
        .setColor(0x57F287)
        .setTitle(`${getEmoji("success")} | Avisos Limpos`)
        .setDescription(`**<:tag:1023764733104488470> | TAG do usuário:**\n\`${target.tag}\`\n**<:id272:1462222313368981625> | ID do usuário:**\n\`${target.id}\``)
        .addFields({ name: "**👮 | Moderador:**", value: `\`${interaction.user.tag}\`` })
        .setTimestamp();

      return interaction.reply ? interaction.reply({ embeds: [embed] }) : interaction.channel.send({ embeds: [embed] });
    }

    // ================= VER =================
    if (userWarns.length === 0) {
      const msg = `${getEmoji("success")} | **${target.tag}** não possui avisos.`;
      return interaction.reply ? interaction.reply({ content: msg, ephemeral: true }) : interaction.channel.send(msg);
    }

    const warnList = userWarns.map((w, i) => {
      const date = new Date(w.date).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
      return `**${i + 1}. 👮 | Moderador:**\n\`${w.moderatorTag}\`\n**📄 | Motivo:**\n\`${w.reason}\`\n**🗓️ | Data:**\n\`${date}\``;
    }).join("\n\n");

    const embed = new EmbedBuilder()
      .setColor(0xFEE75C)
      .setTitle(`${getEmoji("warn")} | Ficha de Avisos`)
      .setDescription(
        `**<:tag:1023764733104488470> | TAG do usuário:**\n\`${target.tag}\`\n` +
        `**<:id272:1462222313368981625> | ID do usuário:**\n\`${target.id}\`\n\n` +
        warnList
      )
      .setThumbnail(target.displayAvatarURL({ size: 256 }))
      .setFooter({ text: `Total: ${userWarns.length} aviso(s)` })
      .setTimestamp();

    return interaction.reply ? interaction.reply({ embeds: [embed] }) : interaction.channel.send({ embeds: [embed] });
  }
};