const { SlashCommandBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const { getActiveSubscription } = require("../subscriptionUtils");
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
        .setDescription("📝 Texto que aparecerá no seu perfil (máx. 100 chars, ou 200 chars para assinantes)")
        .setRequired(true)
        .setMaxLength(200)
    ),

  async execute(interaction) {
    const texto = interaction.options.getString("texto");

    if (!texto) {
      return interaction.reply({ content: `${getEmoji("error")} | Forneça um texto. Uso: \`d.sobremim <texto>\``, ephemeral: true });
    }

    const activeSub = await getActiveSubscription(interaction.user.id);
    const maxLength = activeSub ? 200 : 100;

    if (texto.length > maxLength) {
      return interaction.reply({
        content: `${getEmoji("error")} | Sua bio não pode ter mais de **${maxLength} caracteres**. ${!activeSub ? '⭐ Assinantes podem usar até 200 caracteres!' : ''}`,
        ephemeral: true
      });
    }

    const profiles = loadProfiles();
    
    if (!profiles[interaction.user.id]) {
      profiles[interaction.user.id] = {};
    }
    
    profiles[interaction.user.id].bio = texto;
    saveProfiles(profiles);
    
    await interaction.reply({
      content: `${getEmoji("success")} | Seu "Sobre Mim" foi atualizado!\n\n**Novo texto:** ${texto}${activeSub ? '\n\n⭐ Vantagem de assinante: bio estendida até 200 chars!' : ''}`,
      ephemeral: true
    });
  }
};
