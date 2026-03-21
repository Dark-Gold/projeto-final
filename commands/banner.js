const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("banner")
    .setDescription("🖼️ Ver o banner de um usuário")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("🎯 Usuário para ver o banner (padrão: você mesmo)")
        .setRequired(false)
    ),

  async execute(interaction) {
    await interaction.deferReply();

    const targetUser = interaction.options.getUser("usuario") || interaction.user;

    try {
      const user = await interaction.client.users.fetch(targetUser.id, { force: true });
      const bannerURL = user.bannerURL({ size: 4096, dynamic: true });

      if (!bannerURL) {
        const accentColor = user.accentColor;
        
        if (accentColor) {
          const hexColor = accentColor.toString(16).padStart(6, "0");
          const embed = new EmbedBuilder()
            .setColor(accentColor)
            .setTitle(`Banner de ${user.username}`)
            .setDescription(`Este usuário não tem um banner, mas tem uma cor de destaque: **#${hexColor}**`)
            .setFooter({ text: "Sem banner personalizado" });

          return interaction.editReply({ embeds: [embed] });
        }

        return interaction.editReply({ content: `${getEmoji("error")} | **${user.username}** não tem um banner.` });
      }

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle(`Banner de ${user.username}`)
        .setImage(bannerURL)
        .setFooter({ text: "Clique na imagem para ver em tamanho completo" });

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      console.error("Erro banner:", error);
      await interaction.editReply({ content: `${getEmoji("error")} | Erro ao buscar o banner.` });
    }
  }
};
