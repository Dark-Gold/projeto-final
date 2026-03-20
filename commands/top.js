const { SlashCommandBuilder } = require("discord.js");
const rankCommand = require("./rank");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("top")
    .setDescription("Veja o ranking de XP dos membros do servidor")
    .addIntegerOption(opt =>
      opt.setName("pagina").setDescription("Número da página").setRequired(false).setMinValue(1)
    ),

  async execute(interaction) {
    return rankCommand.execute(interaction);
  },

  async handlePagination(interaction, page) {
    return rankCommand.handlePagination(interaction, page);
  }
};
