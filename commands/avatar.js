const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("avatar")
    .setDescription("🖼️ Ver o avatar de um usuário em tamanho grande")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("🎯 Usuário cujo avatar deseja ver (padrão: você mesmo)")
        .setRequired(false)
    ),

  async execute(interaction) {
    const target = interaction.options.getUser("usuario") || interaction.user;
    
    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setTitle(`${getEmoji('profile')} | Avatar de ${target.username}`)
      .setImage(target.displayAvatarURL({ size: 1024, dynamic: true }))
      .setFooter({ text: `Pedido por ${interaction.user.username}` });

    await interaction.reply({ embeds: [embed] });
  }
};
