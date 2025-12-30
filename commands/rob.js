const { SlashCommandBuilder } = require("discord.js");
const { getUser, addMoney, removeMoney } = require("../economy");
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
    .setName("rob")
    .setDescription("Roube outro usuário")
    .addUserOption(option => option.setName("user").setDescription("Usuário").setRequired(true)),

  async execute(interaction) {
    const guildConfig = getGuildConfig(interaction.guild.id);
    
    if (guildConfig.economiaAtiva === false) {
      return interaction.reply({ content: "❌ A economia está desativada neste servidor.", ephemeral: true });
    }
    
    const target = interaction.options.getUser("user");
    if (target.id === interaction.user.id)
      return interaction.reply("❌ Você não pode se roubar.");

    const user = getUser(interaction.user.id);
    const victim = getUser(target.id);

    if (victim.money < 50)
      return interaction.reply("❌ O usuário não tem dinheiro suficiente.");

    const robChance = (guildConfig.robChance || 40) / 100;
    const chance = Math.random();

    if (chance < robChance) {
      const stolen = Math.floor(victim.money * 0.3);
      removeMoney(target.id, stolen);
      addMoney(interaction.user.id, stolen);

      return interaction.reply(`<:emoji_38:1455384604419686411> Você roubou **${stolen} Noxis** de **${target.username}**!`);
    } else {
      const penalty = 100;
      removeMoney(interaction.user.id, penalty);

      return interaction.reply(`<:emoji_38:1455384604419686411> Você foi pego! Perdeu **${penalty} Noxis**.`);
    }
  }
};
