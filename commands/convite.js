const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("convite")
    .setDescription("Gerar link de convite do servidor")
    .addIntegerOption(opt =>
      opt.setName("tempo")
        .setDescription("Tempo de expiração em horas (0 = nunca expira)")
        .setRequired(false)
        .addChoices(
          { name: "30 minutos", value: 1800 },
          { name: "1 hora", value: 3600 },
          { name: "6 horas", value: 21600 },
          { name: "12 horas", value: 43200 },
          { name: "1 dia", value: 86400 },
          { name: "7 dias", value: 604800 },
          { name: "Nunca expira", value: 0 }
        )
    )
    .addIntegerOption(opt =>
      opt.setName("usos")
        .setDescription("Número máximo de usos (0 = ilimitado)")
        .setRequired(false)
        .addChoices(
          { name: "1 uso", value: 1 },
          { name: "5 usos", value: 5 },
          { name: "10 usos", value: 10 },
          { name: "25 usos", value: 25 },
          { name: "50 usos", value: 50 },
          { name: "100 usos", value: 100 },
          { name: "Ilimitado", value: 0 }
        )
    ),

  async execute(interaction) {
    const tempo = interaction.options.getInteger("tempo") ?? 86400;
    const usos = interaction.options.getInteger("usos") ?? 0;

    try {
      const invite = await interaction.channel.createInvite({
        maxAge: tempo,
        maxUses: usos,
        unique: true
      });

      const tempoText = tempo === 0 ? "Nunca expira" : 
        tempo === 1800 ? "30 minutos" :
        tempo === 3600 ? "1 hora" :
        tempo === 21600 ? "6 horas" :
        tempo === 43200 ? "12 horas" :
        tempo === 86400 ? "1 dia" : "7 dias";

      const usosText = usos === 0 ? "Ilimitado" : `${usos} usos`;

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle("🔗 Convite Criado!")
        .setDescription(`**Link:** ${invite.url}`)
        .addFields(
          { name: "⏱️ Expiração", value: tempoText, inline: true },
          { name: "👥 Usos", value: usosText, inline: true },
          { name: "📍 Canal", value: `#${interaction.channel.name}`, inline: true }
        )
        .setFooter({ text: `Criado por ${interaction.user.username}` })
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });
    } catch (error) {
      console.error("Erro convite:", error);
      await interaction.reply({ 
        content: "❌ Não consegui criar o convite. Verifique se tenho permissão para criar convites neste canal.", 
        ephemeral: true 
      });
    }
  }
};
