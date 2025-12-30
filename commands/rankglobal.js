const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const fs = require("fs");

function loadEconomy() {
  try {
    if (fs.existsSync("./economy.json")) {
      return JSON.parse(fs.readFileSync("./economy.json", "utf8"));
    }
  } catch (e) {}
  return {};
}

function loadXP() {
  try {
    if (fs.existsSync("./xp.json")) {
      return JSON.parse(fs.readFileSync("./xp.json", "utf8"));
    }
  } catch (e) {}
  return {};
}

function formatNumber(num) {
  if (num >= 1000000) return (num / 1000000).toFixed(1) + "M";
  if (num >= 1000) return (num / 1000).toFixed(1) + "K";
  return num.toString();
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("rankglobal")
    .setDescription("Veja o ranking global de Noxis e XP"),

  async execute(interaction) {
    await interaction.deferReply();

    const economy = loadEconomy();
    const xpData = loadXP();

    const noxisRanking = Object.entries(economy)
      .map(([id, data]) => ({
        id,
        total: (data.money || 0) + (data.balance || 0)
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);

    const xpUsers = {};
    for (const guildId in xpData) {
      for (const userId in xpData[guildId]) {
        const userData = xpData[guildId][userId];
        if (!xpUsers[userId]) {
          xpUsers[userId] = { level: 0, xp: 0, username: userData.username };
        }
        if (userData.level > xpUsers[userId].level) {
          xpUsers[userId].level = userData.level;
          xpUsers[userId].xp = userData.xp;
          xpUsers[userId].username = userData.username;
        }
      }
    }

    const xpRanking = Object.entries(xpUsers)
      .map(([id, data]) => ({
        id,
        level: data.level || 1,
        xp: data.xp || 0,
        username: data.username,
        totalXP: (data.level * 100 + 50) * (data.level - 1) + data.xp
      }))
      .sort((a, b) => b.totalXP - a.totalXP)
      .slice(0, 10);

    const medals = ["🥇", "🥈", "🥉", "4️⃣", "5️⃣", "6️⃣", "7️⃣", "8️⃣", "9️⃣", "🔟"];

    async function buildNoxisEmbed() {
      let description = "";
      for (let i = 0; i < noxisRanking.length; i++) {
        const user = noxisRanking[i];
        let username;
        try {
          const fetchedUser = await interaction.client.users.fetch(user.id);
          username = fetchedUser.username;
        } catch {
          username = `User ${user.id.slice(-4)}`;
        }
        description += `${medals[i]} **${username}** - 💰 ${formatNumber(user.total)} Noxis\n`;
      }
      return new EmbedBuilder()
        .setColor("#FFD700")
        .setTitle("🌍 Ranking Global - Top Noxis")
        .setDescription(description || "Nenhum usuário encontrado")
        .setFooter({ text: "Ranking de todos os servidores" })
        .setTimestamp();
    }

    async function buildXPEmbed() {
      let description = "";
      for (let i = 0; i < xpRanking.length; i++) {
        const user = xpRanking[i];
        let username = user.username;
        if (!username) {
          try {
            const fetchedUser = await interaction.client.users.fetch(user.id);
            username = fetchedUser.username;
          } catch {
            username = `User ${user.id.slice(-4)}`;
          }
        }
        description += `${medals[i]} **${username}** - ⭐ Nível ${user.level} (${formatNumber(user.totalXP)} XP)\n`;
      }
      return new EmbedBuilder()
        .setColor("#9B59B6")
        .setTitle("🌍 Ranking Global - Top XP")
        .setDescription(description || "Nenhum usuário encontrado")
        .setFooter({ text: "Ranking de todos os servidores" })
        .setTimestamp();
    }

    const row = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId("global_noxis")
          .setLabel("Top Noxis")
          .setEmoji("💰")
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId("global_xp")
          .setLabel("Top XP")
          .setEmoji("⭐")
          .setStyle(ButtonStyle.Secondary)
      );

    const noxisEmbed = await buildNoxisEmbed();
    const response = await interaction.editReply({ embeds: [noxisEmbed], components: [row] });

    const collector = response.createMessageComponentCollector({ time: 60000 });

    collector.on("collect", async (i) => {
      if (i.user.id !== interaction.user.id) {
        return i.reply({ content: "❌ Apenas quem usou o comando pode interagir!", ephemeral: true });
      }

      const newRow = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId("global_noxis")
            .setLabel("Top Noxis")
            .setEmoji("💰")
            .setStyle(i.customId === "global_noxis" ? ButtonStyle.Primary : ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId("global_xp")
            .setLabel("Top XP")
            .setEmoji("⭐")
            .setStyle(i.customId === "global_xp" ? ButtonStyle.Primary : ButtonStyle.Secondary)
        );

      if (i.customId === "global_noxis") {
        const embed = await buildNoxisEmbed();
        await i.update({ embeds: [embed], components: [newRow] });
      } else {
        const embed = await buildXPEmbed();
        await i.update({ embeds: [embed], components: [newRow] });
      }
    });

    collector.on("end", async () => {
      try {
        await response.edit({ components: [] });
      } catch (e) {}
    });
  }
};
