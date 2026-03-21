const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, PermissionFlagsBits } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const fs = require("fs");

const GIVEAWAYS_FILE = "./giveaways.json";

function loadGiveaways() {
  if (!fs.existsSync(GIVEAWAYS_FILE)) fs.writeFileSync(GIVEAWAYS_FILE, "{}");
  return JSON.parse(fs.readFileSync(GIVEAWAYS_FILE, "utf8"));
}

function saveGiveaways(data) {
  fs.writeFileSync(GIVEAWAYS_FILE, JSON.stringify(data, null, 2));
}

const giveawayDrafts = new Map();

module.exports = {
  data: new SlashCommandBuilder()
    .setName("sorteio")
    .setDescription("🎉 Criar um sorteio personalizado")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  async execute(interaction) {
    const draft = {
      premio: "Prêmio não definido",
      duracao: 60,
      vencedores: 1,
      requisito: null,
      cor: 0x9B59B6
    };
    
    giveawayDrafts.set(interaction.user.id, draft);
    
    const embed = new EmbedBuilder()
      .setColor(draft.cor)
      .setTitle("🎉 Configurar Sorteio")
      .setDescription("Use os botões abaixo para personalizar seu sorteio!")
      .addFields(
        { name: "🎁 Prêmio", value: draft.premio, inline: true },
        { name: "⏱️ Duração", value: `${draft.duracao} minutos`, inline: true },
        { name: "👥 Vencedores", value: `${draft.vencedores}`, inline: true },
        { name: "📋 Requisito", value: draft.requisito ? `<@&${draft.requisito}>` : "Nenhum", inline: true }
      )
      .setFooter({ text: "Clique em Iniciar quando estiver pronto!" });
    
    const row1 = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("giveaway_premio")
        .setLabel("🎁 Prêmio")
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId("giveaway_duracao")
        .setLabel("⏱️ Duração")
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId("giveaway_vencedores")
        .setLabel("👥 Vencedores")
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId("giveaway_requisito")
        .setLabel("📋 Requisito")
        .setStyle(ButtonStyle.Secondary)
    );
    
    const row2 = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("giveaway_cor")
        .setLabel("🎨 Cor")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId("giveaway_iniciar")
        .setLabel("✅ Iniciar Sorteio")
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId("giveaway_cancelar")
        .setLabel("❌ Cancelar")
        .setStyle(ButtonStyle.Danger)
    );
    
    await interaction.reply({ embeds: [embed], components: [row1, row2], ephemeral: true });
  },
  
  giveawayDrafts,
  loadGiveaways,
  saveGiveaways
};
