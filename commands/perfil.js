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

function loadInventory() {
  try {
    if (fs.existsSync("./inventory.json")) {
      return JSON.parse(fs.readFileSync("./inventory.json", "utf8"));
    }
  } catch (e) {}
  return {};
}

const SHOP_ITEMS = {
  title_vip: { name: 'Título VIP', icon: '👑', type: 'title' },
  title_legend: { name: 'Título Lendário', icon: '🌟', type: 'title' },
  badge_fire: { name: 'Badge de Fogo', icon: '🔥', type: 'badge' },
  badge_diamond: { name: 'Badge Diamante', icon: '💎', type: 'badge' },
  xp_boost: { name: 'Boost de XP', icon: '⚡', type: 'boost' },
  lottery_ticket: { name: 'Bilhete de Loteria', icon: '🎰', type: 'consumable' }
};

const bannerColors = {
  gradient1: { name: "Roxo/Azul", colors: ["#5865f2", "#7c3aed"] },
  gradient2: { name: "Verde/Ciano", colors: ["#10b981", "#06b6d4"] },
  gradient3: { name: "Laranja/Vermelho", colors: ["#f59e0b", "#ef4444"] },
  gradient4: { name: "Rosa/Roxo", colors: ["#ec4899", "#8b5cf6"] },
  gradient5: { name: "Escuro", colors: ["#1a1a35", "#2d2d5a"] },
  gradient6: { name: "Azul Noite", colors: ["#0f172a", "#1e3a5f"] }
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName("perfil")
    .setDescription("Veja seu perfil personalizado")
    .addUserOption(option =>
      option.setName("usuario")
        .setDescription("Ver perfil de outro usuário")
        .setRequired(false)
    ),

  async execute(interaction) {
    await interaction.deferReply();

    try {
      const targetUser = interaction.options.getUser("usuario") || interaction.user;
      const userId = targetUser.id;
      const guildId = interaction.guild.id;

      const profiles = loadProfiles();
      const economy = loadEconomy();
      const xpData = loadXP();
      const inventory = loadInventory();

      const profile = profiles[userId] || {};
      const userEconomy = economy[userId] || { money: 0 };
      const userXP = xpData[guildId]?.[userId] || { level: 1, xp: 0 };
      const userItems = inventory[userId] || [];

      const profileColor = profile.color || "#5865f2";
      const profileBio = profile.bio || "Nenhuma bio definida";
      const profileBanner = profile.banner || "gradient1";
      const bannerInfo = bannerColors[profileBanner] || bannerColors.gradient1;

      const embed = new EmbedBuilder()
        .setTitle(`Perfil de ${targetUser.username}`)
        .setColor(profileColor)
        .setThumbnail(targetUser.displayAvatarURL({ size: 256 }))
        .setDescription(`*"${profileBio}"*`)
        .addFields(
          { 
            name: "🎨 Personalização", 
            value: `**Cor:** ${profileColor}\n**Banner:** ${bannerInfo.name}`,
            inline: true 
          },
          { 
            name: "📊 Estatísticas", 
            value: `**Nível:** ${userXP.level}\n**XP:** ${userXP.xp}`,
            inline: true 
          },
          { 
            name: "💰 Economia", 
            value: `**Noxis:** ${userEconomy.money || 0}`,
            inline: true 
          }
        );

      if (userItems.length > 0) {
        const titles = userItems.filter(id => SHOP_ITEMS[id]?.type === 'title').map(id => `${SHOP_ITEMS[id].icon} ${SHOP_ITEMS[id].name}`);
        const badges = userItems.filter(id => SHOP_ITEMS[id]?.type === 'badge').map(id => `${SHOP_ITEMS[id].icon} ${SHOP_ITEMS[id].name}`);
        const others = userItems.filter(id => SHOP_ITEMS[id] && !['title', 'badge'].includes(SHOP_ITEMS[id].type)).map(id => `${SHOP_ITEMS[id].icon} ${SHOP_ITEMS[id].name}`);
        
        let itemsText = '';
        if (titles.length > 0) itemsText += `**Títulos:** ${titles.join(', ')}\n`;
        if (badges.length > 0) itemsText += `**Badges:** ${badges.join(', ')}\n`;
        if (others.length > 0) itemsText += `**Outros:** ${others.join(', ')}`;
        
        if (itemsText) {
          embed.addFields({ name: "🎁 Meus Itens", value: itemsText.trim(), inline: false });
        }
      }

      embed.setFooter({
          text: "Personalize seu perfil no dashboard • denoxis.replit.app",
          iconURL: interaction.client.user.displayAvatarURL()
        })
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });

    } catch (err) {
      console.error("Erro no perfil:", err);
      return interaction.editReply("❌ Ocorreu um erro ao carregar o perfil.");
    }
  }
};
