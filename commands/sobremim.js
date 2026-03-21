const { SlashCommandBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const fs = require("fs");

const PROFILES_FILE = "./data/profiles.json";

function loadProfiles() {
  if (!fs.existsSync(PROFILES_FILE)) {
    fs.writeFileSync(PROFILES_FILE, "{}");
  }
  return JSON.parse(fs.readFileSync(PROFILES_FILE, "utf8"));
}

function saveProfiles(data) {
  fs.writeFileSync(PROFILES_FILE, JSON.stringify(data, null, 2));
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("sobremim")
    .setDescription("📝 Edite a seção 'Sobre Mim' do seu perfil")
    .addStringOption(option =>
      option
        .setName("texto")
        .setDescription("O texto que aparecerá no seu perfil (máx. 100 caracteres)")
        .setRequired(true)
        .setMaxLength(100)
    ),

  async execute(interaction) {
    const texto = interaction.options.getString("texto");

    if (!texto) {
      return interaction.reply({ content: `${getEmoji("error")} | Forneça um texto. Uso: \`d.sobremim <texto>\``, ephemeral: true });
    }

    const profiles = loadProfiles();
    
    if (!profiles[interaction.user.id]) {
      profiles[interaction.user.id] = {};
    }
    
    profiles[interaction.user.id].aboutMe = texto;
    saveProfiles(profiles);
    
    await interaction.reply({
      content: `${getEmoji("success")} | Seu "Sobre Mim" foi atualizado!\n\n**Novo texto:** ${texto}`,
      ephemeral: true
    });
  }
};
