const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const fs = require("fs");

//TÍTULOS POR NÍVEL (OPÇÃO 2)
const titles = [
  { level: 1, name: "<:TitlesImage1:1449875218645389456> Iniciante" },
  { level: 20, name: "<:TitlesImage1:1449875218645389456> Explorador" },
  { level: 40, name: "<:TitlesImage1:1449875218645389456> Veterano" },
  { level: 70, name: "<:TitlesImage1:1449875218645389456> Elite" },
  { level: 90, name: "<:TitlesImage1:1449875218645389456> Mestre" },
  { level: 110, name: "<:TitlesImage1:1449875218645389456> Lendário" },
  { level: 140, name: "<:crystal:1449872862251843645> Imortal" },
  { level: 200, name: "<:darklordscrown:1449889130325610506> Deus do Chat" }

];

function getTitleByLevel(level) {
  let current = titles[0].name;
  for (const t of titles) {
    if (level >= t.level) current = t.name;
  }
  return current;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("rank")
    .setDescription("<:info:1023744255241502811> Mostra seu rank e progresso"),

  async execute(interaction) {
    await interaction.deferReply();

    try {
      if (!fs.existsSync("./xp.json")) {
        return interaction.editReply("❌ Nenhum dado de XP encontrado.");
      }

      const db = JSON.parse(fs.readFileSync("./xp.json", "utf8"));
const guildId = interaction.guild.id;
const userId = interaction.user.id;

if (!db[guildId] || !db[guildId][userId]) {
  return interaction.editReply("❌ Você ainda não tem XP neste servidor.");
}

const user = db[guildId][userId];

      // 🔢 cálculos
      const needed = user.level * 100 + 50;
      const remaining = needed - user.xp;
      const percent = Math.floor((user.xp / needed) * 100);

      // 🟦 barra de progresso
      const totalBars = 10;
      const filled = Math.round((percent / 100) * totalBars);
      const bar =
        "█".repeat(filled) + "░".repeat(totalBars - filled);

      // 🧮 XP total (mantendo sua lógica)
      const totalXP = (user.level - 1) * needed + user.xp;

      // 🏅 título
      const title = getTitleByLevel(user.level);

     const embed = new EmbedBuilder()
  .setTitle(`<:emoji_35:1455382028769038521> Rank de ${user.username}`)
  .setColor("#1E88E5")

  // ✅ FOTO NO CANTO DIREITO (FUNCIONA)
  .setThumbnail(interaction.user.displayAvatarURL({ size: 256 }))

  .setDescription(
    `**${title}**\n\n` +
    `<:Level_Perks:1449498426386681876> **Nível:** ${user.level}\n` +
    `<:Xp2:1449581323424632883> **XP:** ${user.xp} / ${needed}\n` +
    `⏭ **Faltam:** ${remaining} XP\n\n` +
    `<:Estatistica:1449541305540673658> **Progresso**\n` +
    `${bar} **${percent}%**\n\n` +
    `<:xp:1449536291317223434> **XP Total:** ${totalXP}`
  )
  .setImage("https://cdn.discordapp.com/attachments/1023357445810171967/1449236304771547338/ChatGPT_Image_13_de_dez._de_2025_00_07_09.png?ex=6942c73c&is=694175bc&hm=cfa0f68d4c4c2993a66a3d4c95ada68328db303e604a804b428fec3a19344977")
  .setFooter({
    text: "Sistema de níveis • Denoxis",
    iconURL: interaction.client.user.displayAvatarURL()
  })
  .setTimestamp();

      return interaction.editReply({ embeds: [embed] });

    } catch (err) {
      console.error("Erro no rank:", err);
      return interaction.editReply("❌ Ocorreu um erro ao gerar seu rank.");
    }
  }
};
