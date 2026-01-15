const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require("discord.js");
const fs = require("fs");

const WARNS_FILE = "./warns.json";

function loadWarns() {
  try {
    if (fs.existsSync(WARNS_FILE)) {
      return JSON.parse(fs.readFileSync(WARNS_FILE, "utf8"));
    }
  } catch (e) {}
  return {};
}

function saveWarns(data) {
  fs.writeFileSync(WARNS_FILE, JSON.stringify(data, null, 2));
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("warn")
    .setDescription("Avisar um membro do servidor")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("Usuário a ser avisado")
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName("motivo")
        .setDescription("Motivo do aviso")
        .setRequired(true)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  async execute(interaction) {
    const target = interaction.options.getUser("usuario");
    const reason = interaction.options.getString("motivo");

    const rawArgs = interaction._rawArgs || [];
    
    // Sem argumentos = mostra ajuda
    if (rawArgs.length === 0 && !target && !reason) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0xFEE75C)
        .setAuthor({ name: "Comando: warn", iconURL: interaction.client.user.displayAvatarURL() })
        .setDescription("Adiciona um aviso ao histórico de um usuário.")
        .addFields(
          { name: "📝 Como usar", value: "`d.warn @usuario <motivo>`" },
          { name: "📋 Exemplos", value: "`d.warn @usuario Linguagem inadequada`" },
          { name: "💡 Dica", value: "Use `d.warns @usuario` para ver os avisos", inline: true },
          { name: "🔒 Permissão", value: "Moderar Membros", inline: true },
          { name: "📁 Categoria", value: "Moderação", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
    }
    
    // Passou argumentos mas usuário inválido
    if (!target && rawArgs.length > 0) {
      return interaction.reply({ content: "❌ | **Usuário inválido.** Mencione um usuário válido.\nExemplo: `d.warn @usuario Motivo`", ephemeral: true });
    }
    
    // Passou usuário mas sem motivo
    if (target && !reason) {
      return interaction.reply({ content: "❌ | **Motivo obrigatório.** Informe o motivo do aviso.\nExemplo: `d.warn @usuario Motivo aqui`", ephemeral: true });
    }

    const member = interaction.guild.members.cache.get(target.id);

    if (!member) {
      return interaction.reply({ content: "❌ | Usuário não encontrado no servidor.", ephemeral: true });
    }

    if (target.id === interaction.user.id) {
      return interaction.reply({ content: "❌ | Você não pode se avisar.", ephemeral: true });
    }

    if (target.bot) {
      return interaction.reply({ content: "❌ | Você não pode avisar um bot.", ephemeral: true });
    }

    if (member.roles.highest.position >= interaction.member.roles.highest.position) {
      return interaction.reply({ content: "❌ | Você não pode avisar alguém com cargo igual ou superior ao seu.", ephemeral: true });
    }

    const warns = loadWarns();
    const guildId = interaction.guild.id;
    const userId = target.id;

    if (!warns[guildId]) warns[guildId] = {};
    if (!warns[guildId][userId]) warns[guildId][userId] = [];

    const warn = {
      id: Date.now().toString(36),
      reason,
      moderator: interaction.user.id,
      moderatorTag: interaction.user.tag,
      date: new Date().toISOString()
    };

    warns[guildId][userId].push(warn);
    saveWarns(warns);

    const warnCount = warns[guildId][userId].length;

    try {
      await target.send({
        embeds: [new EmbedBuilder()
          .setColor(0xFEE75C)
          .setTitle("⚠️ Você recebeu um aviso!")
          .setDescription(`Você recebeu um aviso em **${interaction.guild.name}**`)
          .addFields(
            { name: "Motivo", value: reason },
            { name: "Total de Avisos", value: `${warnCount}` }
          )
          .setTimestamp()
        ]
      });
    } catch (e) {}

    const embed = new EmbedBuilder()
      .setColor(0xFEE75C)
      .setTitle("<:emoji_80:1460441919216947251> Usuário Avisado")
      .setThumbnail(target.displayAvatarURL())
      .addFields(
        { name: "Usuário", value: `${target.tag} (${target.id})`, inline: true },
        { name: "Moderador", value: interaction.user.tag, inline: true },
        { name: "Total de Avisos", value: `${warnCount}`, inline: true },
        { name: "Motivo", value: reason }
      )
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }
};
