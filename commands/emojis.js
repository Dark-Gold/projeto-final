const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require("discord.js");
const { getAllEmojis, getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("emojis")
    .setDescription("Lista todos os emojis do servidor de emojis do bot")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const emojis = getAllEmojis();
    const emojiList = Object.entries(emojis);
    
    if (emojiList.length === 0) {
      return interaction.reply({
        content: `${getEmoji("error")} | Nenhum emoji carregado. Reinicie o bot para carregar os emojis.`,
        ephemeral: true
      });
    }
    
    const chunks = [];
    let currentChunk = "";
    
    for (const [name, emoji] of emojiList) {
      const line = `${emoji} \`:${name}:\`\n`;
      if (currentChunk.length + line.length > 1000) {
        chunks.push(currentChunk);
        currentChunk = line;
      } else {
        currentChunk += line;
      }
    }
    if (currentChunk) chunks.push(currentChunk);
    
    const embed = new EmbedBuilder()
      .setTitle(`${getEmoji("sparkle")} | Emojis Carregados`)
      .setColor(0x00CED1)
      .setDescription(chunks[0] || "Nenhum emoji")
      .setFooter({ text: `Total: ${emojiList.length} emojis` });
    
    await interaction.reply({ embeds: [embed], ephemeral: true });
    
    for (let i = 1; i < chunks.length; i++) {
      const nextEmbed = new EmbedBuilder()
        .setColor(0x00CED1)
        .setDescription(chunks[i]);
      await interaction.followUp({ embeds: [nextEmbed], ephemeral: true });
    }
  }
};
