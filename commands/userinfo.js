const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("userinfo")
    .setDescription("Ver informações de um usuário")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("Usuário para ver informações")
        .setRequired(false)
    ),

  async execute(interaction) {
    const target = interaction.options.getUser("usuario") || interaction.user;
    const member = interaction.guild.members.cache.get(target.id);

    const createdAt = target.createdAt.toLocaleDateString("pt-BR", {
      day: "2-digit", month: "2-digit", year: "numeric"
    });

    const embed = new EmbedBuilder()
      .setColor(member?.displayHexColor || 0x5865F2)
      .setTitle(target.username)
      .setThumbnail(target.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: "🆔 ID", value: target.id, inline: true },
        { name: "🏷️ Tag", value: target.tag, inline: true },
        { name: "🤖 Bot", value: target.bot ? "Sim" : "Não", inline: true },
        { name: "📅 Conta criada", value: createdAt, inline: true }
      );

    if (member) {
      const joinedAt = member.joinedAt?.toLocaleDateString("pt-BR", {
        day: "2-digit", month: "2-digit", year: "numeric"
      }) || "---";

      const roles = member.roles.cache
        .filter(r => r.id !== interaction.guild.id)
        .sort((a, b) => b.position - a.position)
        .map(r => r.toString())
        .slice(0, 10)
        .join(", ") || "Nenhum";

      embed.addFields(
        { name: "📥 Entrou no servidor", value: joinedAt, inline: true },
        { name: "🎨 Cor", value: member.displayHexColor, inline: true },
        { name: `🎭 Cargos (${member.roles.cache.size - 1})`, value: roles }
      );
    }

    embed.setFooter({ text: `Pedido por ${interaction.user.username}` }).setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }
};
