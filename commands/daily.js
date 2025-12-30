const { SlashCommandBuilder } = require("discord.js");
const fs = require("fs");

const ADMIN_ID = "919449152402886696";
const CONFIG_FILE = "./config.json";

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
    }
  } catch (e) {}
  return { default: { economiaAtiva: true, dailyMin: 300, dailyMax: 700 } };
}

function getGuildConfig(guildId) {
  const config = loadConfig();
  return { ...config.default, ...config[guildId] };
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("daily")
    .setDescription("Pega sua recompensa diária")
    .addStringOption(option =>
      option
        .setName("modo")
        .setDescription("Use 'reset' para resetar o cooldown (somente dev)")
        .addChoices({ name: "reset", value: "reset" })
        .setRequired(false)
    ),

  async execute(interaction) {
    const guildConfig = getGuildConfig(interaction.guild.id);
    
    if (guildConfig.economiaAtiva === false) {
      return interaction.reply({ content: "❌ A economia está desativada neste servidor.", ephemeral: true });
    }
    
    const userId = interaction.user.id;
    const modo = interaction.options.getString("modo");

    let db = JSON.parse(fs.readFileSync("./economy.json", "utf8"));

    if (!db[userId]) db[userId] = { money: 0, lastDaily: 0 };

    const user = db[userId];

    if (modo === "reset") {
      if (userId !== ADMIN_ID) {
        return interaction.reply("❌ Você não tem permissão para usar isso.");
      }

      user.lastDaily = 0;
      fs.writeFileSync("./economy.json", JSON.stringify(db, null, 2));

      return interaction.reply("🔄 Seu daily foi resetado!");
    }

    const now = Date.now();

    if (now - user.lastDaily < 86400000) {
      const remaining = Math.ceil((86400000 - (now - user.lastDaily)) / 3600000);
      return interaction.reply(
        `⏳ Você já pegou o daily! Tente novamente em **${remaining} horas**.`
      );
    }

    const min = guildConfig.dailyMin || 300;
    const max = guildConfig.dailyMax || 700;
    const amount = Math.floor(Math.random() * (max - min + 1)) + min;

    user.money += amount;
    user.lastDaily = now;

    fs.writeFileSync("./economy.json", JSON.stringify(db, null, 2));

    return interaction.reply(`<:emoji_39:1455384632164876352> Você recebeu **${amount} Noxis!**`);
  }
};
