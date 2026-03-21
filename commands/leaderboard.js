const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const fs = require("fs");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("leaderboard")
    .setDescription("🏆 Mostra o Top 5 do servidor"),

  async execute(interaction) {
    await interaction.deferReply();

    try {
      if (!fs.existsSync("./xp.json")) {
        return interaction.editReply(`${getEmoji("error")} | Nenhum dado de XP encontrado.`);
      }

      const db = JSON.parse(fs.readFileSync("./xp.json", "utf8"));
      const guildId = interaction.guild.id;

      if (!db[guildId]) {
        return interaction.editReply(`${getEmoji("error")} | Ninguém tem XP neste servidor ainda.`);
      }

      // usuários SOMENTE deste servidor
      const users = Object.entries(db[guildId]).map(([id, data]) => ({
        id,
        username: data.username || `User ${id}`,
        level: data.level || 1,
        xp: data.xp || 0,
        totalXP: (data.level * 100 + 50) * (data.level - 1) + data.xp
      }));

      users.sort((a, b) => b.totalXP - a.totalXP);
      const top = users.slice(0, 5);

      if (top.length === 0) {
        return interaction.editReply(`${getEmoji("error")} | Ninguém tem XP ainda.`);
      }

      let description = "";

      top.forEach((u, index) => {
        const medal =
          index === 0 ? "🥇" :
          index === 1 ? "🥈" :
          index === 2 ? "🥉" :
          `#${index + 1}`;

        description +=
          `**${medal} ${u.username}**\n` +
          `${getEmoji("progressao")} Nível: **${u.level}**\n` +
          `✨ XP Total: **${u.totalXP}**\n\n`;
      });

      const embed = new EmbedBuilder()
        .setTitle(`${getEmoji("progressao")} Leaderboard • XP do Servidor`)
        .setDescription(description)
        .setColor("#1E88E5")
        .setFooter({
          text: `Ranking do servidor • ${interaction.guild.name}`
        })
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });

    } catch (err) {
      console.error("Erro no leaderboard:", err);
      return interaction.editReply(`${getEmoji("error")} | Ocorreu um erro ao gerar o leaderboard.`);
    }
  }
};
