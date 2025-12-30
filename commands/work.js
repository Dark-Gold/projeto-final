const { SlashCommandBuilder } = require("discord.js");
const { addMoney } = require("../economy");
const fs = require("fs");

const CONFIG_FILE = "./config.json";

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
    }
  } catch (e) {}
  return { default: { economiaAtiva: true, workMin: 50, workMax: 250 } };
}

function getGuildConfig(guildId) {
  const config = loadConfig();
  return { ...config.default, ...config[guildId] };
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("work")
    .setDescription("Trabalhe e ganhe dinheiro!"),

  cooldowns: new Map(),
  
  async execute(interaction) {
    const guildConfig = getGuildConfig(interaction.guild.id);
    
    if (guildConfig.economiaAtiva === false) {
      return interaction.reply({ content: "❌ A economia está desativada neste servidor.", ephemeral: true });
    }
    
    // Cooldown check
    const cooldownMinutes = guildConfig.workCooldown || 30;
    const cooldownMs = cooldownMinutes * 60 * 1000;
    const now = Date.now();
    const userId = interaction.user.id;
    
    if (this.cooldowns.has(userId)) {
      const expirationTime = this.cooldowns.get(userId) + cooldownMs;
      if (now < expirationTime) {
        const remaining = Math.ceil((expirationTime - now) / 60000);
        return interaction.reply({ 
          content: `⏰ Você precisa esperar **${remaining} minuto(s)** para trabalhar novamente!`, 
          ephemeral: true 
        });
      }
    }
    
    this.cooldowns.set(userId, now);
    
    const min = guildConfig.workMin || 50;
    const max = guildConfig.workMax || 200;
    const amount = Math.floor(Math.random() * (max - min + 1)) + min;
    
    addMoney(interaction.user.id, amount);

    await interaction.reply(`<:emoji_39:1455384632164876352> Você trabalhou e ganhou **${amount} Noxis!**`);
  }
};
