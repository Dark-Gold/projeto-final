const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const fs = require("fs");

const WARNS_FILE = "./warns.json";

function loadWarns() {
  try {
    if (fs.existsSync(WARNS_FILE)) {
      return JSON.parse(fs.readFileSync(WARNS_FILE, "utf8"));
    }
  } catch (e) {}
  return {};
}

function saveWarns(data) {
  fs.writeFileSync(WARNS_FILE, JSON.stringify(data, null, 2));
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("warns")
    .setDescription("Ver ou limpar avisos de um membro")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("Usuário para ver avisos")
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName("acao")
        .setDescription("Ação a realizar")
        .setRequired(false)
        .addChoices(
          { name: "Ver avisos", value: "ver" },
          { name: "Limpar todos", value: "limpar" }
        )
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(interaction) {
    const target = interaction.options.getUser("usuario");
    const action = interaction.options.getString("acao") || "ver";

    if (!target) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0xFEE75C)
        .setAuthor({ name: "Comando: warns", iconURL: interaction.client.user.displayAvatarURL() })
        .setDescription("Visualize ou limpe os avisos de um usuário.")
        .addFields(
          { name: "📝 Como usar", value: "`d.warns @usuario [ver/limpar]`" },
          { name: "📋 Exemplos", value: "`d.warns @usuario`\n`d.warns @usuario limpar`" },
          { name: "🔒 Permissão", value: "Moderar Membros", inline: true },
          { name: "📁 Categoria", value: "Moderação", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
    }

    const warns = loadWarns();
    const guildId = interaction.guild.id;
    const userId = target.id;

    const userWarns = warns[guildId]?.[userId] || [];

    if (action === "limpar") {
      if (userWarns.length === 0) {
        return interaction.reply({ content: `${getEmoji("error")} | Este usuário não tem avisos.`, ephemeral: true });
      }

      warns[guildId][userId] = [];
      saveWarns(warns);

      const embed = new EmbedBuilder()
        .setColor(0x57F287)
        .setTitle(`${getEmoji("success")} | Avisos Limpos`)
        .setDescription(`Todos os avisos de **${target.tag}** foram removidos.`)
        .addFields({ name: "Moderador", value: interaction.user.tag })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });
    }

    if (userWarns.length === 0) {
      return interaction.reply({ content: `${getEmoji("success")} | **${target.tag}** não tem nenhum aviso.`, ephemeral: true });
    }

    const warnList = userWarns.slice(-10).map((w, i) => {
      const date = new Date(w.date).toLocaleDateString("pt-BR");
      return `**${i + 1}.** ${w.reason}\n   Por: ${w.moderatorTag} em ${date}`;
    }).join("\n\n");

    const embed = new EmbedBuilder()
      .setColor(0xFEE75C)
      .setTitle(`${getEmoji("warn")} | Avisos de ${target.tag}`)
      .setThumbnail(target.displayAvatarURL())
      .setDescription(warnList)
      .setFooter({ text: `Total: ${userWarns.length} aviso(s)` })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }
};
