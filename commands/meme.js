const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const fetch = require("node-fetch");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("meme")
    .setDescription("😂 Ver um meme aleatório"),

  async execute(interaction) {
    await interaction.deferReply();

    try {
      const subreddits = ["memes", "dankmemes", "me_irl", "wholesomememes"];
      const sub = subreddits[Math.floor(Math.random() * subreddits.length)];
      
      const res = await fetch(`https://meme-api.com/gimme/${sub}`);
      
      if (!res.ok) {
        return interaction.editReply({ content: `${getEmoji("error")} | Não consegui encontrar um meme. Tente novamente!` });
      }
      
      const data = await res.json();

      if (!data.url) {
        return interaction.editReply({ content: `${getEmoji("error")} | Não consegui encontrar um meme. Tente novamente!` });
      }

      const embed = new EmbedBuilder()
        .setColor(0xFF4500)
        .setTitle(data.title || "Meme")
        .setImage(data.url)
        .setFooter({ text: `👍 ${data.ups || 0} | r/${data.subreddit || sub}` });

      await interaction.editReply({ embeds: [embed] });

    } catch (err) {
      console.error("Erro ao buscar meme:", err);
      await interaction.editReply({ content: `${getEmoji("error")} | Erro ao buscar meme. Tente novamente!` });
    }
  }
};
