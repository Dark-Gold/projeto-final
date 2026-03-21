const { SlashCommandBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const rankCommand = require("./rank");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("top")
    .setDescription("🏆 Veja o ranking de XP do servidor")
    .addIntegerOption(opt =>
      opt.setName("pagina").setDescription("📄 Página do ranking (padrão: 1)").setRequired(false).setMinValue(1)
    ),

  async execute(interaction) {
    return rankCommand.execute(interaction);
  },

  async handlePagination(interaction, page) {
    return rankCommand.handlePagination(interaction, page);
  }
};
