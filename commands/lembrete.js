const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

const reminders = new Map();

function parseTime(timeStr) {
  const match = timeStr.match(/^(\d+)(s|m|h|d)$/i);
  if (!match) return null;
  
  const value = parseInt(match[1]);
  const unit = match[2].toLowerCase();
  
  const multipliers = { s: 1000, m: 60000, h: 3600000, d: 86400000 };
  return value * multipliers[unit];
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("lembrete")
    .setDescription("⏰ Definir um lembrete")
    .addStringOption(opt =>
      opt.setName("tempo")
        .setDescription("⏰ Tempo para o lembrete (ex: 10m, 1h, 2d — máx 7 dias)")
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName("mensagem")
        .setDescription("📝 Mensagem que será enviada quando o lembrete disparar")
        .setRequired(true)
    ),

  async execute(interaction) {
    const timeStr = interaction.options.getString("tempo");
    const message = interaction.options.getString("mensagem");

    if (!timeStr || !message) {
      return interaction.reply({ content: `${getEmoji("error")} | Uso: \`d.lembrete <tempo> <mensagem>\``, ephemeral: true });
    }
    
    const ms = parseTime(timeStr);
    
    if (!ms) {
      return interaction.reply({ 
        content: `${getEmoji("error")} | Formato de tempo inválido. Use: \`10s\`, \`5m\`, \`1h\`, \`2d\``, 
        ephemeral: true 
      });
    }

    if (ms > 7 * 24 * 60 * 60 * 1000) {
      return interaction.reply({ 
        content: `${getEmoji("error")} | O tempo máximo é 7 dias.`, 
        ephemeral: true 
      });
    }

    const endTime = new Date(Date.now() + ms);
    const timeDisplay = endTime.toLocaleString("pt-BR", {
      day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"
    });

    const embed = new EmbedBuilder()
      .setColor(0x57F287)
      .setTitle(`${getEmoji("success")} | Lembrete Definido!`)
      .setDescription(`Vou te lembrar em **${timeStr}**`)
      .addFields(
        { name: "📝 Mensagem", value: message },
        { name: "🕐 Horário", value: timeDisplay }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });

    setTimeout(async () => {
      const reminderEmbed = new EmbedBuilder()
        .setColor(0xFEE75C)
        .setTitle(`${getEmoji("cooldown")} | Lembrete!`)
        .setDescription(message)
        .setFooter({ text: "Lembrete que você pediu" })
        .setTimestamp();

      try {
        await interaction.user.send({ embeds: [reminderEmbed] });
      } catch (e) {
        try {
          await interaction.channel.send({
            content: `<@${interaction.user.id}>`,
            embeds: [reminderEmbed]
          });
        } catch (e2) {}
      }
    }, ms);
  }
};
