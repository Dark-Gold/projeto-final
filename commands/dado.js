const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("dado")
    .setDescription("🎲 Rolar um dado")
    .addIntegerOption(opt =>
      opt.setName("lados")
        .setDescription("🎲 Número de lados do dado (padrão: 6, mín: 2, máx: 100)")
        .setRequired(false)
        .setMinValue(2)
        .setMaxValue(100)
    )
    .addIntegerOption(opt =>
      opt.setName("quantidade")
        .setDescription("🎲 Quantidade de dados a rolar (padrão: 1, máx: 10)")
        .setRequired(false)
        .setMinValue(1)
        .setMaxValue(10)
    ),

  async execute(interaction) {
    const sides = interaction.options.getInteger("lados") || 6;
    const count = interaction.options.getInteger("quantidade") || 1;

    const results = [];
    for (let i = 0; i < count; i++) {
      results.push(Math.floor(Math.random() * sides) + 1);
    }

    const total = results.reduce((a, b) => a + b, 0);
    const diceEmoji = getEmoji("dice");

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(`${diceEmoji} Rolagem de Dado`)
      .addFields(
        { name: "Dados", value: `${count}d${sides}`, inline: true },
        { name: "Resultados", value: results.join(", "), inline: true }
      );

    if (count > 1) {
      embed.addFields({ name: "Total", value: `${total}`, inline: true });
    }

    embed.setFooter({ text: `Rolado por ${interaction.user.username}` });

    await interaction.reply({ embeds: [embed] });
  }
};
