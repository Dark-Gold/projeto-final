const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const { generateStory, getGenres, GENRES } = require("../utils/storyGenerator");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("historia")
    .setDescription("📖 Gera uma história original com IA!")
    .addStringOption(opt =>
      opt.setName("tema")
        .setDescription("📝 Sobre o que será a história? (ex: dragão perdido, astronauta solitário)")
        .setRequired(true))
    .addStringOption(opt =>
      opt.setName("genero")
        .setDescription("🎭 Gênero da história (padrão: Fantasia)")
        .setRequired(false)
        .addChoices(
          { name: "🏰 Fantasia", value: "fantasia" },
          { name: "👻 Terror", value: "terror" },
          { name: "💕 Romance", value: "romance" },
          { name: "🚀 Ficção Científica", value: "ficcao" },
          { name: "⚔️ Aventura", value: "aventura" },
          { name: "😂 Comédia", value: "comedia" },
          { name: "🔍 Mistério", value: "misterio" },
          { name: "🎌 Anime", value: "anime" }
        ))
    .addStringOption(opt =>
      opt.setName("tamanho")
        .setDescription("📏 Tamanho da história (padrão: Curta)")
        .setRequired(false)
        .addChoices(
          { name: "📄 Curta (2-3 parágrafos)", value: "curta" },
          { name: "📑 Média (4-6 parágrafos)", value: "media" },
          { name: "📚 Longa (7-10 parágrafos)", value: "longa" }
        )),

  async execute(interaction) {
    const tema = interaction.options.getString("tema");
    const genero = interaction.options.getString("genero") || "fantasia";
    const tamanho = interaction.options.getString("tamanho") || "curta";

    if (!tema) {
      return interaction.reply({ content: `${getEmoji("error")} | Informe um tema. Uso: \`d.historia <tema>\``, ephemeral: true });
    }

    await interaction.deferReply();

    const result = await generateStory(tema, genero, tamanho);

    if (!result.success) {
      return interaction.editReply({
        content: `${getEmoji("error")} | ${result.error}`,
        ephemeral: true
      });
    }

    const genreEmojis = {
      fantasia: "🏰",
      terror: "👻",
      romance: "💕",
      ficcao: "🚀",
      aventura: "⚔️",
      comedia: "😂",
      misterio: "🔍",
      anime: "🎌"
    };

    const embed = new EmbedBuilder()
      .setTitle(`${genreEmojis[genero] || "📖"} História: ${tema}`)
      .setDescription(result.story)
      .setColor(0xe74c3c)
      .setFooter({ text: `Gênero: ${genero.charAt(0).toUpperCase() + genero.slice(1)} | Criado para ${interaction.user.username}` })
      .setTimestamp();

    if (result.story.length > 4096) {
      const parts = result.story.match(/[\s\S]{1,4000}/g) || [result.story];
      
      const firstEmbed = new EmbedBuilder()
        .setTitle(`${genreEmojis[genero] || "📖"} História: ${tema}`)
        .setDescription(parts[0])
        .setColor(0xe74c3c);

      await interaction.editReply({ embeds: [firstEmbed] });

      for (let i = 1; i < parts.length; i++) {
        const partEmbed = new EmbedBuilder()
          .setDescription(parts[i])
          .setColor(0xe74c3c);
        
        if (i === parts.length - 1) {
          partEmbed.setFooter({ text: `Gênero: ${genero} | Criado para ${interaction.user.username}` });
          partEmbed.setTimestamp();
        }

        await interaction.followUp({ embeds: [partEmbed] });
      }
    } else {
      return interaction.editReply({ embeds: [embed] });
    }
  }
};
