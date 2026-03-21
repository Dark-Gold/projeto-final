const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const fs = require("fs");

const MARRIAGES_FILE = "./marriages.json";

function loadMarriages() {
  if (!fs.existsSync(MARRIAGES_FILE)) fs.writeFileSync(MARRIAGES_FILE, "{}");
  return JSON.parse(fs.readFileSync(MARRIAGES_FILE, "utf8"));
}

function saveMarriages(data) {
  fs.writeFileSync(MARRIAGES_FILE, JSON.stringify(data, null, 2));
}

function isMarried(userId) {
  const marriages = loadMarriages();
  return marriages[userId] || null;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("casamento")
    .setDescription("💍 Sistema de casamento")
    .addSubcommand(sub =>
      sub.setName("pedir")
        .setDescription("💍 Pedir alguém em casamento")
        .addUserOption(opt =>
          opt.setName("usuario")
            .setDescription("💕 Mencione o usuário com quem deseja se casar")
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub.setName("divorciar")
        .setDescription("💔 Se divorciar do seu parceiro(a)")
    )
    .addSubcommand(sub =>
      sub.setName("ver")
        .setDescription("💑 Ver o status de casamento de alguém")
        .addUserOption(opt =>
          opt.setName("usuario")
            .setDescription("🎯 Usuário cujo casamento deseja ver (padrão: você)")
            .setRequired(false)
        )
    ),

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();

    if (subcommand === "pedir") {
      const target = interaction.options.getUser("usuario");

      if (target.id === interaction.user.id) {
        return interaction.reply({ content: `${getEmoji("error")} | Você não pode casar consigo mesmo!`, ephemeral: true });
      }

      if (target.bot) {
        return interaction.reply({ content: `${getEmoji("error")} | Você não pode casar com bots!`, ephemeral: true });
      }

      if (isMarried(interaction.user.id)) {
        return interaction.reply({ content: `${getEmoji("error")} | Você já está casado(a)! Divorcie-se primeiro.`, ephemeral: true });
      }

      if (isMarried(target.id)) {
        return interaction.reply({ content: `${getEmoji("error")} | Essa pessoa já está casada!`, ephemeral: true });
      }

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`marry_accept_${interaction.user.id}_${target.id}`)
          .setLabel("Aceitar 💕")
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId(`marry_deny_${interaction.user.id}_${target.id}`)
          .setLabel("Recusar 💔")
          .setStyle(ButtonStyle.Danger)
      );

      const embed = new EmbedBuilder()
        .setColor(0xFF69B4)
        .setTitle("💍 Pedido de Casamento!")
        .setDescription(`**${interaction.user.username}** está pedindo **${target.username}** em casamento!`)
        .setFooter({ text: `${target.username}, você aceita?` });

      await interaction.reply({ content: `<@${target.id}>`, embeds: [embed], components: [row] });

    } else if (subcommand === "divorciar") {
      const marriage = isMarried(interaction.user.id);

      if (!marriage) {
        return interaction.reply({ content: `${getEmoji("error")} | Você não está casado(a)!`, ephemeral: true });
      }

      const marriages = loadMarriages();
      delete marriages[interaction.user.id];
      delete marriages[marriage.partnerId];
      saveMarriages(marriages);

      const embed = new EmbedBuilder()
        .setColor(0x888888)
        .setTitle("💔 Divórcio")
        .setDescription(`**${interaction.user.username}** se divorciou de **${marriage.partnerName}**`)
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });

    } else if (subcommand === "ver") {
      const target = interaction.options.getUser("usuario") || interaction.user;
      const marriage = isMarried(target.id);

      if (!marriage) {
        return interaction.reply({ content: `${getEmoji("marry")} | ${target.username} não está casado(a).`, ephemeral: true });
      }

      const marriedSince = new Date(marriage.date).toLocaleDateString("pt-BR");

      const embed = new EmbedBuilder()
        .setColor(0xFF69B4)
        .setTitle("💕 Casamento")
        .setDescription(`**${target.username}** está casado(a) com **${marriage.partnerName}**`)
        .addFields({ name: "📅 Desde", value: marriedSince })
        .setTimestamp();

      await interaction.reply({ embeds: [embed] });
    }
  }
};
