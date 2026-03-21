const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("ship")
    .setDescription("❤️ Calcular compatibilidade entre dois usuários")
    .addUserOption(opt =>
      opt.setName("pessoa1")
        .setDescription("💘 Mencione o primeiro usuário para testar a compatibilidade")
        .setRequired(true)
    )
    .addUserOption(opt =>
      opt.setName("pessoa2")
        .setDescription("💘 Mencione o segundo usuário para testar a compatibilidade")
        .setRequired(true)
    ),

  async execute(interaction) {
    const user1 = interaction.options.getUser("pessoa1");
    const user2 = interaction.options.getUser("pessoa2");

    if (!user1 || !user2) {
      return interaction.reply({ content: `${getEmoji("error")} | Mencione duas pessoas. Uso: \`d.ship @pessoa1 @pessoa2\``, ephemeral: true });
    }

    const seed = (parseInt(user1.id) + parseInt(user2.id)) % 101;
    const compatibility = seed;

    let emoji, color, message;
    
    if (compatibility >= 90) {
      emoji = "💕"; color = 0xFF69B4; message = "Almas gêmeas! Feitos um para o outro!";
    } else if (compatibility >= 70) {
      emoji = "❤️"; color = 0xFF4444; message = "Grande compatibilidade! Combinam muito!";
    } else if (compatibility >= 50) {
      emoji = "💛"; color = 0xFFD700; message = "Boa compatibilidade! Podem dar certo!";
    } else if (compatibility >= 30) {
      emoji = "💙"; color = 0x5865F2; message = "Compatibilidade média. Quem sabe...";
    } else {
      emoji = "💔"; color = 0x888888; message = "Pouca compatibilidade... Mas amor não se mede!";
    }

    const shipName = user1.username.slice(0, Math.ceil(user1.username.length / 2)) + 
                     user2.username.slice(Math.floor(user2.username.length / 2));

    const barLength = 10;
    const filled = Math.round((compatibility / 100) * barLength);
    const bar = "█".repeat(filled) + "░".repeat(barLength - filled);

    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle(`${getEmoji("ship")} | Ship: ${shipName}`)
      .setDescription(`**${user1.username}** + **${user2.username}**`)
      .addFields(
        { name: "Compatibilidade", value: `${bar} **${compatibility}%**` },
        { name: "Resultado", value: message }
      )
      .setFooter({ text: `Pedido por ${interaction.user.username}` });

    await interaction.reply({ embeds: [embed] });
  }
};
