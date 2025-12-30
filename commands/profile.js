const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const fs = require("fs");

const XP_FILE = "./xp.json";
const ECONOMY_FILE = "./economy.json";

function loadXP() {
  if (!fs.existsSync(XP_FILE)) return {};
  return JSON.parse(fs.readFileSync(XP_FILE, "utf8"));
}

function loadEconomy() {
  if (!fs.existsSync(ECONOMY_FILE)) return {};
  return JSON.parse(fs.readFileSync(ECONOMY_FILE, "utf8"));
}

function getTitle(level) {
  if (level >= 200) return { name: "Lenda Viva", emoji: "👑", color: "#FFD700" };
  if (level >= 140) return { name: "Mestre Supremo", emoji: "⚜️", color: "#9B59B6" };
  if (level >= 110) return { name: "Grande Sábio", emoji: "🔮", color: "#8E44AD" };
  if (level >= 90) return { name: "Guerreiro Lendário", emoji: "⚔️", color: "#E74C3C" };
  if (level >= 70) return { name: "Guardião", emoji: "🛡️", color: "#3498DB" };
  if (level >= 40) return { name: "Aventureiro", emoji: "🗺️", color: "#2ECC71" };
  if (level >= 20) return { name: "Aprendiz", emoji: "📚", color: "#F39C12" };
  if (level >= 10) return { name: "Explorador", emoji: "🧭", color: "#1ABC9C" };
  if (level >= 5) return { name: "Novato", emoji: "🌱", color: "#95A5A6" };
  return { name: "Iniciante", emoji: "✨", color: "#BDC3C7" };
}

function createProgressBar(current, max, length = 10) {
  const progress = Math.floor((current / max) * length);
  const empty = length - progress;
  const filled = "▓".repeat(progress);
  const unfilled = "░".repeat(empty);
  return filled + unfilled;
}

function calculateXPForLevel(level) {
  return level * 100;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("profile")
    .setDescription("Veja seu perfil ou de outro membro")
    .addUserOption(option =>
      option
        .setName("usuario")
        .setDescription("Usuário para ver o perfil")
        .setRequired(false)
    ),

  async execute(interaction) {
    const targetUser = interaction.options.getUser("usuario") || interaction.user;
    const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    
    const xpData = loadXP();
    const economyData = loadEconomy();
    
    const guildXP = xpData[interaction.guild.id] || {};
    const userXP = guildXP[targetUser.id] || { xp: 0, level: 1 };
    const userEconomy = economyData[targetUser.id] || { money: 0, balance: 0 };
    
    const level = userXP.level || 1;
    const currentXP = userXP.xp || 0;
    const xpNeeded = calculateXPForLevel(level);
    const title = getTitle(level);
    
    const totalMoney = (userEconomy.money || 0) + (userEconomy.balance || 0);
    
    const progressBar = createProgressBar(currentXP, xpNeeded, 12);
    const progressPercent = Math.floor((currentXP / xpNeeded) * 100);
    
    const joinedAt = member?.joinedAt 
      ? `<t:${Math.floor(member.joinedAt.getTime() / 1000)}:R>` 
      : "Desconhecido";
    
    const createdAt = `<t:${Math.floor(targetUser.createdAt.getTime() / 1000)}:R>`;
    
    const embed = new EmbedBuilder()
      .setColor(title.color)
      .setAuthor({
        name: `${title.emoji} ${title.name}`,
        iconURL: targetUser.displayAvatarURL({ dynamic: true })
      })
      .setTitle(`Perfil de ${targetUser.username}`)
      .setThumbnail(targetUser.displayAvatarURL({ dynamic: true, size: 256 }))
      .addFields(
        {
          name: "📊 Nível",
          value: `**${level}**`,
          inline: true
        },
        {
          name: "⭐ Experiência",
          value: `**${currentXP}** / ${xpNeeded} XP`,
          inline: true
        },
        {
          name: "💰 Moedas",
          value: `**${totalMoney.toLocaleString()}** 🪙`,
          inline: true
        },
        {
          name: `📈 Progresso (${progressPercent}%)`,
          value: `\`${progressBar}\``,
          inline: false
        },
        {
          name: "📅 No servidor",
          value: joinedAt,
          inline: true
        },
        {
          name: "🎂 Conta criada",
          value: createdAt,
          inline: true
        }
      )
      .setFooter({
        text: `${interaction.guild.name} • /rank para ver o ranking`,
        iconURL: interaction.guild.iconURL({ dynamic: true })
      })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }
};
