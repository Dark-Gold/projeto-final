const { SlashCommandBuilder, AttachmentBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { createRankImage } = require("../utils/rankImage");
const { getEmoji } = require("../utils/emojis");
const fs = require("fs");

function loadXP() {
  if (!fs.existsSync("./xp.json")) return {};
  return JSON.parse(fs.readFileSync("./xp.json", "utf8"));
}

function getSorted(guildXP) {
  return Object.entries(guildXP)
    .map(([id, data]) => ({
      id,
      username: data.username || "Usuário",
      xp: data.xp || 0,
      level: data.level || 1,
      avatarURL: `https://cdn.discordapp.com/embed/avatars/${parseInt(id) % 5}.png`
    }))
    .sort((a, b) => {
      const aTotal = (a.level - 1) * (a.level * 100 + 50) + a.xp;
      const bTotal = (b.level - 1) * (b.level * 100 + 50) + b.xp;
      return bTotal - aTotal;
    });
}

async function fetchAvatars(guild, sorted) {
  for (const user of sorted) {
    try {
      const member = await guild.members.fetch(user.id);
      user.avatarURL = member.user.displayAvatarURL({ extension: "png", size: 128 });
      user.username = member.user.username;
    } catch (e) {}
  }
}

async function buildReply(interaction, page, sorted, isUpdate = false) {
  const perPage = 5;
  const maxPages = Math.max(1, Math.ceil(sorted.length / perPage));
  const currentPage = Math.min(Math.max(page, 1), maxPages);
  const pageUsers = sorted.slice((currentPage - 1) * perPage, currentPage * perPage);

  const buffer = await createRankImage(interaction.guild, pageUsers, currentPage);
  const attachment = new AttachmentBuilder(buffer, { name: "ranking.png" });

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`rank_prev_${currentPage}`)
      .setLabel("◀ Anterior")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(currentPage <= 1),
    new ButtonBuilder()
      .setCustomId(`rank_next_${currentPage}`)
      .setLabel("Próximo ▶")
      .setStyle(ButtonStyle.Primary)
      .setDisabled(currentPage >= maxPages)
  );

  const payload = { files: [attachment], components: maxPages > 1 ? [row] : [] };
  if (isUpdate) return interaction.editReply(payload);
  return interaction.editReply(payload);
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("rank")
    .setDescription("📊 Veja o ranking de XP do servidor")
    .addIntegerOption(opt =>
      opt.setName("pagina").setDescription("📄 Página do ranking a visualizar (padrão: 1)").setRequired(false).setMinValue(1)
    ),

  async execute(interaction) {
    await interaction.deferReply();
    const xpData = loadXP();
    const guildXP = xpData[interaction.guild.id] || {};
    const sorted = getSorted(guildXP);

    if (sorted.length === 0)
      return interaction.editReply(`${getEmoji("error")} | Nenhum usuário com XP neste servidor.`);

    await fetchAvatars(interaction.guild, sorted);

    try {
      await buildReply(interaction, interaction.options.getInteger("pagina") || 1, sorted);
    } catch (err) {
      console.error("Erro ao criar ranking:", err);
      await interaction.editReply(`${getEmoji("error")} | Erro ao gerar o ranking.`);
    }
  },

  async handlePagination(interaction, page) {
    await interaction.deferUpdate();
    const xpData = loadXP();
    const guildXP = xpData[interaction.guild.id] || {};
    const sorted = getSorted(guildXP);
    await fetchAvatars(interaction.guild, sorted);

    try {
      await buildReply(interaction, page, sorted, true);
    } catch (err) {
      console.error("Erro ao paginar ranking:", err);
    }
  }
};
