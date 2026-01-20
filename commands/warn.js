const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const fs = require("fs");

const WARNS_FILE = "./warns.json";

/* ================= ARQUIVO ================= */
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

module.exports = {
  data: new SlashCommandBuilder()
    .setName("warn")
    .setDescription("Avisar um usuário do servidor")
    .addStringOption(opt =>
      opt
        .setName("usuario")
        .setDescription("Menção ou ID do usuário")
        .setRequired(false)
    )
    .addStringOption(opt =>
      opt
        .setName("motivo")
        .setDescription("Motivo do aviso")
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(interaction) {
    const client = interaction.client;

    let input = interaction.options.getString("usuario");
    let motivo = interaction.options.getString("motivo") || "Nenhum motivo inserido.";

    // ================= HELP =================
    if (!input) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0xFEE75C)
        .setAuthor({ name: "Comando: warn", iconURL: client.user.displayAvatarURL() })
        .setDescription("Adicione um aviso a um usuário pelo ID ou menção.")
        .addFields(
          { name: "📝 Como usar", value: "`d.warn @usuario <motivo>`\n`d.warn <ID> <motivo>`" },
          { name: "📋 Exemplos", value: "`d.warn @User Spam`\n`d.warn 123456789 Linguagem inadequada`" },
          { name: "🔒 Permissão", value: "Moderar Membros", inline: true },
          { name: "📁 Categoria", value: "Moderação", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
    }

    // ================= RESOLVER USUÁRIO =================
    let target;
    const idMatch = input.match(/\d{17,20}/); // extrai ID se for menção
    const userId = idMatch ? idMatch[0] : input;

    try {
      target = await client.users.fetch(userId);
    } catch {
      return interaction.reply({
        content: `${getEmoji("error")} | Usuário não encontrado.`,
        ephemeral: true
      });
    }

    if (target.id === interaction.user.id) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não pode se avisar.`, ephemeral: true });
    }

    if (target.bot) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não pode avisar um bot.`, ephemeral: true });
    }

    // ================= ARQUIVO DE WARNS =================
    const warns = loadWarns();
    const guildId = interaction.guild.id;
    const userIdFinal = target.id;

    if (!warns[guildId]) warns[guildId] = {};
    if (!warns[guildId][userIdFinal]) warns[guildId][userIdFinal] = [];

    const warn = {
      id: Date.now().toString(36),
      reason: motivo,
      moderator: interaction.user.id,
      moderatorTag: interaction.user.tag,
      date: new Date().toISOString()
    };

    warns[guildId][userIdFinal].push(warn);
    saveWarns(warns);

    const warnCount = warns[guildId][userIdFinal].length;

    // ================= DM PARA O USUÁRIO =================
    try {
      await target.send({
        embeds: [
          new EmbedBuilder()
            .setColor(0xFEE75C)
            .setTitle(`${getEmoji("warn")} | Você recebeu um aviso`)
            .setDescription(`Servidor: **${interaction.guild.name}**`)
            .addFields(
              { name: "Moderador", value: `\`${interaction.user.tag}\`` },
              { name: "Motivo", value: `\`${motivo}\`` },
              { name: "Total de avisos", value: `\`${warnCount}\`` }
            )
            .setTimestamp()
        ]
      });
    } catch {}

    // ================= EMBED DE CONFIRMAÇÃO =================
    const embed = new EmbedBuilder()
      .setColor(0xFEE75C)
      .setAuthor({ name: "Sistema de Punições", iconURL: client.user.displayAvatarURL() })
      .setThumbnail(target.displayAvatarURL({ size: 256 }))
      .setDescription(
        `**${getEmoji("warn")} | Usuário avisado**\n` +
        `\`${target.tag}\`\n` +
        `**🆔 | ID**\n\`${target.id}\`\n\n` +
        `**👮 | Moderador**\n\`${interaction.user.tag}\`\n` +
        `**📝 | Motivo**\n\`${motivo}\`\n` +
        `**📊 | Total de avisos**\n\`${warnCount}\``
      )
      .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }
};