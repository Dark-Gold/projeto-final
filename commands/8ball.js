const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

const responses = [
  { text: "Sim, com certeza!", type: "positive" },
  { text: "Definitivamente sim.", type: "positive" },
  { text: "Sem dúvidas.", type: "positive" },
  { text: "Sim!", type: "positive" },
  { text: "Provavelmente sim.", type: "positive" },
  { text: "As perspectivas são boas.", type: "positive" },
  { text: "Tudo indica que sim.", type: "positive" },
  { text: "Pode apostar que sim.", type: "positive" },
  { text: "Talvez...", type: "neutral" },
  { text: "Pergunte novamente mais tarde.", type: "neutral" },
  { text: "Melhor não te dizer agora.", type: "neutral" },
  { text: "Não consigo prever agora.", type: "neutral" },
  { text: "Concentre-se e pergunte novamente.", type: "neutral" },
  { text: "Não conte com isso.", type: "negative" },
  { text: "Minha resposta é não.", type: "negative" },
  { text: "Minhas fontes dizem que não.", type: "negative" },
  { text: "As perspectivas não são boas.", type: "negative" },
  { text: "Muito duvidoso.", type: "negative" },
  { text: "Definitivamente não.", type: "negative" },
  { text: "Impossível!", type: "negative" }
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName("8ball")
    .setDescription("🎱 Pergunte algo à bola mágica")
    .addStringOption(opt =>
      opt.setName("pergunta")
        .setDescription("❓ Digite sua pergunta para a bola mágica responder")
        .setRequired(true)
    ),

  async execute(interaction) {
    const question = interaction.options.getString("pergunta");

    if (!question || !question.trim()) {
      const usageEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle("🎱 Bola Mágica — Como usar")
        .setDescription(
          `Faça uma **pergunta de sim ou não** e a bola mágica responderá!\n\n` +
          `**Slash:** \`/8ball pergunta:<sua pergunta>\`\n` +
          `**Prefixo:** \`d.8ball <sua pergunta>\`\n\n` +
          `**Exemplos:**\n` +
          `> \`d.8ball Vou passar de ano?\`\n` +
          `> \`d.8ball Hoje vai ser um bom dia?\`\n\n` +
          `A bola pode responder: ✅ positivo, 🟡 neutro ou ❌ negativo.`
        )
        .setFooter({ text: "Dica: funciona melhor com perguntas de sim ou não!" });
      return interaction.reply({ embeds: [usageEmbed], ephemeral: true });
    }

    const response = responses[Math.floor(Math.random() * responses.length)];

    const colors = {
      positive: 0x57F287,
      neutral: 0xFEE75C,
      negative: 0xED4245
    };

    const embed = new EmbedBuilder()
      .setColor(colors[response.type])
      .setTitle("🎱 Bola Mágica")
      .addFields(
        { name: "❓ Pergunta", value: question },
        { name: "🔮 Resposta", value: response.text }
      )
      .setFooter({ text: `Perguntado por ${interaction.user.username}` });

    await interaction.reply({ embeds: [embed] });
  }
};
