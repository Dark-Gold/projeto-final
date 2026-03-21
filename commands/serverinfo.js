const { SlashCommandBuilder, EmbedBuilder, ChannelType } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("serverinfo")
    .setDescription("🖥️ Ver informações do servidor"),

  async execute(interaction) {
    const guild = interaction.guild;
    await guild.members.fetch();

    const textChannels = guild.channels.cache.filter(c => c.type === ChannelType.GuildText).size;
    const voiceChannels = guild.channels.cache.filter(c => c.type === ChannelType.GuildVoice).size;
    const categories = guild.channels.cache.filter(c => c.type === ChannelType.GuildCategory).size;
    
    const online = guild.members.cache.filter(m => m.presence?.status === "online").size;
    const bots = guild.members.cache.filter(m => m.user.bot).size;
    const humans = guild.memberCount - bots;

    const createdAt = guild.createdAt.toLocaleDateString("pt-BR", {
      day: "2-digit", month: "2-digit", year: "numeric"
    });

    const infoEmoji = getEmoji('info') || 'ℹ️';

    const embed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({ name: `${guild.name}`, iconURL: guild.iconURL({ size: 64 }) || undefined })
      .setThumbnail(guild.iconURL({ size: 256 }))
      .addFields(
        { name: "👑 Dono", value: `<@${guild.ownerId}>`, inline: true },
        { name: "📅 Criado em", value: createdAt, inline: true },
        { name: "🆔 ID", value: guild.id, inline: true },
        { name: "👥 Membros", value: `Total: **${guild.memberCount}**\nHumanos: **${humans}**\nBots: **${bots}**`, inline: true },
        { name: "💬 Canais", value: `Texto: **${textChannels}**\nVoz: **${voiceChannels}**\nCategorias: **${categories}**`, inline: true },
        { name: "🎭 Cargos", value: `**${guild.roles.cache.size}**`, inline: true },
        { name: "😀 Emojis", value: `**${guild.emojis.cache.size}**`, inline: true },
        { name: "🚀 Boost", value: `Nível **${guild.premiumTier}**\n**${guild.premiumSubscriptionCount}** boosts`, inline: true }
      )
      .setFooter({ text: `Pedido por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
      .setTimestamp();

    if (guild.bannerURL()) {
      embed.setImage(guild.bannerURL({ size: 512 }));
    }

    await interaction.reply({ embeds: [embed] });
  }
};
