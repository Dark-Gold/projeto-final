const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

function safeEval(expression) {
  const sanitized = expression.replace(/[^0-9+\-*/().%\s^]/g, "");
  if (sanitized.length === 0 || sanitized.length > 100) return null;
  
  const tokens = sanitized.match(/(\d+\.?\d*|[+\-*/()^%])/g);
  if (!tokens) return null;
  
  try {
    const withPower = tokens.join("").replace(/\^/g, "**");
    if (!/^[\d+\-*/().%\s*]+$/.test(withPower)) return null;
    
    const result = (0, eval)(withPower);
    if (typeof result !== "number" || !isFinite(result)) {
      return null;
    }
    return result;
  } catch (e) {
    return null;
  }
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("calcular")
    .setDescription("🧮 Calculadora matemática")
    .addStringOption(opt =>
      opt.setName("expressao")
        .setDescription("🧮 Expressão matemática a calcular (ex: 2+2, 10*5, 100/4, 2^8)")
        .setRequired(true)
    ),

  async execute(interaction) {
    const expression = interaction.options.getString("expressao");

    if (!expression) {
      return interaction.reply({ content: `${getEmoji("error")} | Informe a expressão. Uso: \`d.calcular <expressao>\``, ephemeral: true });
    }

    const result = safeEval(expression);

    if (result === null) {
      return interaction.reply({ 
        content: `${getEmoji("error")} | Expressão inválida. Use apenas números e operadores (+, -, *, /, ^, %, parenteses).`, 
        ephemeral: true 
      });
    }

    const formattedResult = Number.isInteger(result) ? result : result.toFixed(4);

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(`${getEmoji("thinking")} | Calculadora`)
      .addFields(
        { name: "Expressão", value: `\`${expression}\``, inline: true },
        { name: "Resultado", value: `\`${formattedResult}\``, inline: true }
      );

    await interaction.reply({ embeds: [embed] });
  }
};
