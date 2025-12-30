const { SlashCommandBuilder } = require("discord.js");
const { getUser, addMoney, removeMoney } = require("../economy");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("rob")
    .setDescription("Roube outro usuário")
    .addUserOption(option => option.setName("user").setDescription("Usuário").setRequired(true)),

  async execute(interaction) {
    const target = interaction.options.getUser("user");
    if (target.id === interaction.user.id)
      return interaction.reply("❌ Você não pode se roubar.");

    const user = getUser(interaction.user.id);
    const victim = getUser(target.id);

    if (victim.money < 50)
      return interaction.reply("❌ O usuário não tem dinheiro suficiente.");

    const chance = Math.random();

    if (chance < 0.5) {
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
