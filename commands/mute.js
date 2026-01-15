const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("mute")
    .setDescription("Silenciar um membro do servidor")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("Usuário a ser silenciado")
        .setRequired(true)
    )
    .addIntegerOption(opt =>
      opt.setName("tempo")
        .setDescription("Tempo em minutos (máx 40320 = 28 dias)")
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(40320)
    )
    .addStringOption(opt =>
      opt.setName("motivo")
        .setDescription("Motivo do silenciamento")
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(interaction) {
    const target = interaction.options.getUser("usuario");
    const minutes = interaction.options.getInteger("tempo");
    const reason = interaction.options.getString("motivo") || "Sem motivo especificado";

    const rawArgs = interaction._rawArgs || [];
    
    // Sem argumentos = mostra ajuda
    if (rawArgs.length === 0 && !target && !minutes) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setAuthor({ name: "Comando: mute", iconURL: interaction.client.user.displayAvatarURL() })
        .setDescription("Silencia um usuário temporariamente.")
        .addFields(
          { name: "📝 Como usar", value: "`d.mute @usuario <minutos> [motivo]`" },
          { name: "📋 Exemplos", value: "`d.mute @usuario 30 Flood no chat`\n`d.mute @usuario 1440` (24 horas)" },
          { name: "⏱️ Tempo máximo", value: "40320 minutos (28 dias)", inline: true },
          { name: "🔒 Permissão", value: "Moderar Membros", inline: true },
          { name: "📁 Categoria", value: "Moderação", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
    }
    
    // Passou argumentos mas usuário inválido
    if (!target && rawArgs.length > 0) {
      return interaction.reply({ content: "❌ | **Usuário inválido.** Mencione um usuário válido.\nExemplo: `d.mute @usuario 30`", ephemeral: true });
    }
    
    // Passou usuário mas tempo inválido
    if (target && !minutes) {
      return interaction.reply({ content: "❌ | **Tempo inválido.** Informe um número de minutos válido.\nExemplo: `d.mute @usuario 30`", ephemeral: true });
    }

    const member = interaction.guild.members.cache.get(target.id);

    if (!member) {
      return interaction.reply({ content: "❌ | Usuário não encontrado no servidor.", ephemeral: true });
    }

    if (target.id === interaction.user.id) {
      return interaction.reply({ content: "❌ | Você não pode se silenciar.", ephemeral: true });
    }

    if (target.id === interaction.client.user.id) {
      return interaction.reply({ content: "❌ | Eu não posso me silenciar.", ephemeral: true });
    }

    if (!member.moderatable) {
      return interaction.reply({ content: "❌ | Não tenho permissão para silenciar este usuário.", ephemeral: true });
    }

    if (member.roles.highest.position >= interaction.member.roles.highest.position) {
      return interaction.reply({ content: "❌ | Você não pode silenciar alguém com cargo igual ou superior ao seu.", ephemeral: true });
    }

    try {
      const duration = minutes * 60 * 1000;
      await member.timeout(duration, `${reason} | Por: ${interaction.user.tag}`);

      const timeStr = minutes >= 60 
        ? `${Math.floor(minutes / 60)}h ${minutes % 60}m`
        : `${minutes}m`;

      try {
        await target.send({
          embeds: [new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle("🔇 Você foi silenciado!")
            .setDescription(`Você foi silenciado em **${interaction.guild.name}**`)
            .addFields(
              { name: "Duração", value: timeStr, inline: true },
              { name: "Motivo", value: reason }
            )
            .setTimestamp()
          ]
        });
      } catch (e) {}

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle("🔇 Usuário Silenciado")
        .setThumbnail(target.displayAvatarURL())
        .addFields(
          { name: "Usuário", value: `${target.tag} (${target.id})`, inline: true },
          { name: "Moderador", value: interaction.user.tag, inline: true },
          { name: "Duração", value: timeStr, inline: true },
          { name: "Motivo", value: reason }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

    } catch (err) {
      console.error("Erro ao silenciar:", err);
      await interaction.reply({ content: "❌ | Erro ao silenciar o usuário.", ephemeral: true });
    }
  }
};
