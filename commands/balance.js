const { SlashCommandBuilder } = require("discord.js");
const { getUser } = require("../economy");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("balance")
    .setDescription("Veja seu saldo"),

  async execute(interaction) {
    const user = getUser(interaction.user.id);
    await interaction.reply(`<:emoji_39:1455384632164876352> Você tem **${user.money} Noxis**.`);
  }
};
