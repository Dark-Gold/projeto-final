const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("ban")
    .setDescription("Banir um membro do servidor")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("Usuário a ser banido")
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName("motivo")
        .setDescription("Motivo do banimento")
        .setRequired(false)
    )
    .addIntegerOption(opt =>
      opt.setName("dias")
        .setDescription("Dias de mensagens a apagar (0-7)")
        .setRequired(false)
        .setMinValue(0)
        .setMaxValue(7)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  async execute(interaction) {
    let target = interaction.options.getUser("usuario");
    const reason = interaction.options.getString("motivo") || "Sem motivo especificado";
    const days = interaction.options.getInteger("dias") || 0;

    // Se não há target, tenta buscar por ID dos argumentos raw (para prefix commands)
    if (!target && interaction._rawArgs && interaction._rawArgs.length > 0) {
      const possibleId = interaction._rawArgs[0].replace(/[<@!>]/g, "");
      if (/^\d{17,19}$/.test(possibleId)) {
        try {
          target = await interaction.client.users.fetch(possibleId);
        } catch (e) {
          return interaction.reply({ content: "❌ Usuário não encontrado com esse ID.", ephemeral: true });
        }
      }
    }

    if (!target) {
      return interaction.reply({ content: "❌ Mencione um usuário ou forneça o ID. Uso: `d.ban @usuario [motivo]` ou `d.ban <ID> [motivo]`", ephemeral: true });
    }

    const member = interaction.guild.members.cache.get(target.id);

    if (target.id === interaction.user.id) {
      return interaction.reply({ content: "❌ Você não pode se banir.", ephemeral: true });
    }

    if (target.id === interaction.client.user.id) {
      return interaction.reply({ content: "❌ Eu não posso me banir.", ephemeral: true });
    }

    if (member) {
      if (!member.bannable) {
        return interaction.reply({ content: "❌ Não tenho permissão para banir este usuário.", ephemeral: true });
      }

      if (member.roles.highest.position >= interaction.member.roles.highest.position) {
        return interaction.reply({ content: "❌ Você não pode banir alguém com cargo igual ou superior ao seu.", ephemeral: true });
      }
    }

    try {
      try {
        await target.send({
          embeds: [new EmbedBuilder()
            .setColor(0xED4245)
            .setTitle("🔨 Você foi banido!")
            .setDescription(`Você foi banido de **${interaction.guild.name}**`)
            .addFields({ name: "Motivo", value: reason })
            .setTimestamp()
          ]
        });
      } catch (e) {}

      await interaction.guild.members.ban(target, { 
        reason: `${reason} | Por: ${interaction.user.tag}`,
        deleteMessageDays: days 
      });

      const embed = new EmbedBuilder()
        .setColor(0xED4245)
        .setTitle("<:emoji_80:1460441919216947251> Usuário Banido")
        .setThumbnail(target.displayAvatarURL())
        .addFields(
          { name: "Usuário", value: `${target.tag} (${target.id})`, inline: true },
          { name: "Moderador", value: interaction.user.tag, inline: true },
          { name: "Motivo", value: reason }
        )
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

    } catch (err) {
      console.error("Erro ao banir:", err);
      await interaction.reply({ content: "❌ Erro ao banir o usuário.", ephemeral: true });
    }
  }
};
