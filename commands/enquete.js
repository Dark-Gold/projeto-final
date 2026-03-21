const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("enquete")
    .setDescription("📊 Criar uma enquete/votação")
    .addStringOption(opt =>
      opt.setName("pergunta")
        .setDescription("❓ Qual é a pergunta da sua enquete?")
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName("opcao1")
        .setDescription("1️⃣ Primeira opção de resposta")
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName("opcao2")
        .setDescription("2️⃣ Segunda opção de resposta")
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName("opcao3")
        .setDescription("3️⃣ Terceira opção de resposta (opcional)")
        .setRequired(false)
    )
    .addStringOption(opt =>
      opt.setName("opcao4")
        .setDescription("4️⃣ Quarta opção de resposta (opcional)")
        .setRequired(false)
    )
    .addStringOption(opt =>
      opt.setName("opcao5")
        .setDescription("5️⃣ Quinta opção de resposta (opcional)")
        .setRequired(false)
    ),

  async execute(interaction) {
    const question = interaction.options.getString("pergunta");
    const opcao1 = interaction.options.getString("opcao1");
    const opcao2 = interaction.options.getString("opcao2");

    if (!question || !opcao1 || !opcao2) {
      return interaction.reply({ content: `${getEmoji("error")} | Uso: \`d.enquete <pergunta> <opcao1> <opcao2>\``, ephemeral: true });
    }

    const options = [
      opcao1,
      opcao2,
      interaction.options.getString("opcao3"),
      interaction.options.getString("opcao4"),
      interaction.options.getString("opcao5")
    ].filter(Boolean);

    const emojis = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"];
    
    let description = "";
    options.forEach((opt, i) => {
      description += `${emojis[i]} ${opt}\n\n`;
    });

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(`${getEmoji("enquete")} | ${question}`)
      .setDescription(description)
      .setFooter({ text: `Enquete criada por ${interaction.user.username}` })
      .setTimestamp();

    const msg = await interaction.reply({ embeds: [embed], fetchReply: true });

    for (let i = 0; i < options.length; i++) {
      await msg.react(emojis[i]);
    }
  }
};
