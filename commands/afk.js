const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const fs = require("fs");
const { getEmoji } = require("../utils/emojis");

const AFK_FILE = "./afk.json";

function loadAFK() {
  if (!fs.existsSync(AFK_FILE)) return {};
  return JSON.parse(fs.readFileSync(AFK_FILE, "utf8"));
}

function saveAFK(data) {
  fs.writeFileSync(AFK_FILE, JSON.stringify(data, null, 2));
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("afk")
    .setDescription("💤 Marcar como ausente")
    .addStringOption(opt =>
      opt.setName("motivo")
        .setDescription("💬 Explique o motivo da sua ausência (opcional)")
        .setRequired(false)
    ),

  async execute(interaction) {
    const motivo = interaction.options.getString("motivo") || "Sem motivo especificado";
    const afkData = loadAFK();

    afkData[interaction.user.id] = {
      reason: motivo,
      timestamp: Date.now(),
      username: interaction.user.username
    };

    saveAFK(afkData);

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setDescription(`${getEmoji('afk')} | **${interaction.user.username}** está agora AFK: ${motivo}`)
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }
};
