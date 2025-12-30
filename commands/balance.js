const { SlashCommandBuilder } = require("discord.js");
const { getUser } = require("../economy");
const fs = require("fs");

const CONFIG_FILE = "./config.json";

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
    }
  } catch (e) {}
  return { default: { economiaAtiva: true } };
}

function getGuildConfig(guildId) {
  const config = loadConfig();
  return { ...config.default, ...config[guildId] };
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("balance")
    .setDescription("Veja seu saldo"),

  async execute(interaction) {
    const guildConfig = getGuildConfig(interaction.guild.id);
    
    if (guildConfig.economiaAtiva === false) {
      return interaction.reply({ content: "❌ A economia está desativada neste servidor.", ephemeral: true });
    }
    
    const user = getUser(interaction.user.id);
    await interaction.reply(`<:emoji_39:1455384632164876352> Você tem **${user.money} Noxis**.`);
  }
};
