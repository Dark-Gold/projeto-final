const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const fs = require("fs");

function loadProfiles() {
  try {
    if (fs.existsSync("./profiles.json")) {
      return JSON.parse(fs.readFileSync("./profiles.json", "utf8"));
    }
  } catch (e) {}
  return {};
}

const bannerImages = {
  gradient1: "https://i.imgur.com/3QZ6J4m.png",
  gradient2: "https://i.imgur.com/7X8Y9Zw.png", 
  gradient3: "https://i.imgur.com/KL5M2N3.png",
  gradient4: "https://i.imgur.com/PQ7R8S9.png",
  gradient5: "https://i.imgur.com/TU0V1W2.png",
  gradient6: "https://i.imgur.com/XY3Z4A5.png",
  default: "https://cdn.discordapp.com/attachments/1023357445810171967/1449236304771547338/ChatGPT_Image_13_de_dez._de_2025_00_07_09.png?ex=6942c73c&is=694175bc&hm=cfa0f68d4c4c2993a66a3d4c95ada68328db303e604a804b428fec3a19344977"
};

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

      // 🎨 Carregar personalização do usuário
      const profiles = loadProfiles();
      const profile = profiles[userId] || {};
      const profileColor = profile.color || "#1E88E5";
      const profileBio = profile.bio || "";
      const profileBanner = profile.banner || "default";
      const bannerUrl = bannerImages[profileBanner] || bannerImages.default;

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

      // 📝 Bio do usuário
      const bioText = profileBio ? `*"${profileBio}"*\n\n` : "";

     const embed = new EmbedBuilder()
  .setTitle(`<:emoji_35:1455382028769038521> Rank de ${user.username}`)
  .setColor(profileColor)

  // ✅ FOTO NO CANTO DIREITO (FUNCIONA)
  .setThumbnail(interaction.user.displayAvatarURL({ size: 256 }))

  .setDescription(
    `**${title}**\n\n` +
    bioText +
    `<:Level_Perks:1449498426386681876> **Nível:** ${user.level}\n` +
    `<:Xp2:1449581323424632883> **XP:** ${user.xp} / ${needed}\n` +
    `⏭ **Faltam:** ${remaining} XP\n\n` +
    `<:Estatistica:1449541305540673658> **Progresso**\n` +
    `${bar} **${percent}%**\n\n` +
    `<:xp:1449536291317223434> **XP Total:** ${totalXP}`
  )
  .setImage(bannerUrl)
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
