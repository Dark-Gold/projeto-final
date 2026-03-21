const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

function timeAgo(date) {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  const years = Math.floor(seconds / 31536000);
  if (years > 0) return `há ${years} ano${years > 1 ? "s" : ""}`;
  const months = Math.floor(seconds / 2592000);
  if (months > 0) return `há ${months} mês${months > 1 ? "es" : ""}`;
  const days = Math.floor(seconds / 86400);
  if (days > 0) return `há ${days} dia${days > 1 ? "s" : ""}`;
  return "há pouco tempo";
}

const VERIFICATION = ["Nenhuma", "Baixa", "Média", "Alta", "Máxima"];
const CONTENT_FILTER = ["Desativado", "Membros sem cargo", "Todos os membros"];

module.exports = {
  data: new SlashCommandBuilder()
    .setName("serverinfo")
    .setDescription("🏙️ Ver informações detalhadas do servidor"),

  async execute(interaction) {
    const guild = interaction.guild;
    await guild.members.fetch();

    const serverEmoji = getEmoji("serverinfo") || "🏙️";
    const created = guild.createdAt;

    const bots = guild.members.cache.filter(m => m.user.bot).size;
    const humans = guild.memberCount - bots;

    const textChannels = guild.channels.cache.filter(c => c.type === ChannelType.GuildText).size;
    const voiceChannels = guild.channels.cache.filter(c => c.type === ChannelType.GuildVoice).size;
    const categories = guild.channels.cache.filter(c => c.type === ChannelType.GuildCategory).size;
    const threads = guild.channels.cache.filter(c =>
      c.type === ChannelType.PublicThread || c.type === ChannelType.PrivateThread
    ).size;

    const boostLevel = guild.premiumTier;
    const boostCount = guild.premiumSubscriptionCount || 0;
    const boostBar = boostCount > 0 ? `Nível **${boostLevel}** — **${boostCount}** boost${boostCount !== 1 ? "s" : ""}` : "Sem boosts";

    const description =
      `🆔 **ID do Servidor**\n` +
      `\`${guild.id}\`\n` +
      `👑 **Dono**\n` +
      `<@${guild.ownerId}>\n` +
      `📅 **Criado em**\n` +
      `\`${created.toLocaleDateString("pt-BR")} às ${created.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}\`\n` +
      `*( ${timeAgo(created)} )*\n` +
      `👥 **Membros**\n` +
      `\`${guild.memberCount}\` total • \`${humans}\` humanos • \`${bots}\` bots\n` +
      `🚀 **Boost**\n` +
      `${boostBar}`;

    const embed = new EmbedBuilder()
      .setColor(0x00e5ff)
      .setAuthor({
        name: guild.name,
        iconURL: guild.iconURL({ size: 64 }) || undefined
      })
      .setThumbnail(guild.iconURL({ size: 256 }))
      .setDescription(description)
      .setFooter({
        text: `Pedido por ${interaction.user.username}`,
        iconURL: interaction.user.displayAvatarURL()
      })
      .setTimestamp();

    if (guild.bannerURL()) embed.setImage(guild.bannerURL({ size: 512 }));

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`si_canais_${interaction.id}`)
        .setLabel("Canais")
        .setEmoji("📊")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`si_cargos_${interaction.id}`)
        .setLabel("Cargos")
        .setEmoji("🎭")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`si_emojis_${interaction.id}`)
        .setLabel("Emojis")
        .setEmoji("😀")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`si_seguranca_${interaction.id}`)
        .setLabel("Segurança")
        .setEmoji("🔒")
        .setStyle(ButtonStyle.Secondary)
    );

    await interaction.reply({ embeds: [embed], components: [row] });

    const collector = interaction.channel.createMessageComponentCollector({
      filter: i => i.user.id === interaction.user.id && i.customId.endsWith(interaction.id),
      time: 60_000
    });

    collector.on("collect", async i => {
      if (i.customId.startsWith("si_canais_")) {
        const chanEmbed = new EmbedBuilder()
          .setColor(0x00e5ff)
          .setTitle("📊 Canais do Servidor")
          .setDescription(
            `💬 **Texto:** \`${textChannels}\`\n` +
            `🔊 **Voz:** \`${voiceChannels}\`\n` +
            `📁 **Categorias:** \`${categories}\`\n` +
            `🧵 **Threads:** \`${threads}\`\n` +
            `📌 **Total:** \`${textChannels + voiceChannels + categories + threads}\``
          );
        return i.reply({ embeds: [chanEmbed], ephemeral: true });
      }

      if (i.customId.startsWith("si_cargos_")) {
        const topRoles = guild.roles.cache
          .filter(r => r.id !== guild.id)
          .sort((a, b) => b.position - a.position)
          .first(15)
          .map(r => r.toString())
          .join("\n") || "`Nenhum`";

        const rolesEmbed = new EmbedBuilder()
          .setColor(0x00e5ff)
          .setTitle("🎭 Cargos do Servidor")
          .setDescription(`**${guild.roles.cache.size - 1}** cargos no total\n\n${topRoles}`);
        return i.reply({ embeds: [rolesEmbed], ephemeral: true });
      }

      if (i.customId.startsWith("si_emojis_")) {
        const animated = guild.emojis.cache.filter(e => e.animated).size;
        const staticE = guild.emojis.cache.filter(e => !e.animated).size;
        const emojiEmbed = new EmbedBuilder()
          .setColor(0x00e5ff)
          .setTitle("😀 Emojis do Servidor")
          .setDescription(
            `😀 **Estáticos:** \`${staticE}\`\n` +
            `🎞️ **Animados:** \`${animated}\`\n` +
            `📦 **Total:** \`${guild.emojis.cache.size}\``
          );
        return i.reply({ embeds: [emojiEmbed], ephemeral: true });
      }

      if (i.customId.startsWith("si_seguranca_")) {
        const secEmbed = new EmbedBuilder()
          .setColor(0x00e5ff)
          .setTitle("🔒 Segurança do Servidor")
          .setDescription(
            `🔐 **Verificação:** \`${VERIFICATION[guild.verificationLevel] || "Desconhecido"}\`\n` +
            `🛡️ **Filtro de conteúdo:** \`${CONTENT_FILTER[guild.explicitContentFilter] || "Desconhecido"}\`\n` +
            `📩 **2FA para mods:** \`${guild.mfaLevel === 1 ? "Obrigatório" : "Não obrigatório"}\``
          );
        return i.reply({ embeds: [secEmbed], ephemeral: true });
      }
    });
  }
};
