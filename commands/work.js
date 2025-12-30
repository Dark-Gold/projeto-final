const { SlashCommandBuilder } = require("discord.js");
const { addMoney } = require("../economy");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("work")
    .setDescription("Trabalhe e ganhe dinheiro!"),

  async execute(interaction) {
    const amount = Math.floor(Math.random() * 200) + 50;
    addMoney(interaction.user.id, amount);

    await interaction.reply(`<:emoji_39:1455384632164876352> Você trabalhou e ganhou **${amount} Noxis!**`);
  }
};
