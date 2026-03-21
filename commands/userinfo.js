const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require("discord.js");
const { getEmoji } = require("../utils/emojis");

/* ================= TEMPO ================= */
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

/* ================= PERMISSÕES PT-BR ================= */
const PERMISSIONS_PT = {
  Administrator: "Administrador",
  ManageGuild: "Gerenciar servidor",
  ManageRoles: "Gerenciar cargos",
  ManageChannels: "Gerenciar canais",
  KickMembers: "Expulsar membros",
  BanMembers: "Banir membros",
  ManageMessages: "Gerenciar mensagens",
  ModerateMembers: "Colocar em timeout",
  ViewChannel: "Ver canais",
  SendMessages: "Enviar mensagens",
  ReadMessageHistory: "Ler histórico de mensagens",
  Connect: "Conectar em voz",
  Speak: "Falar em voz",
  Stream: "Transmitir tela"
};

function formatPermissions(perms) {
  if (!perms?.length) return "`Nenhuma`";
  return perms.map(p => `• ${PERMISSIONS_PT[p] || p}`).join("\n");
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("userinfo")
    .setDescription("👤 Ver informações detalhadas de um usuário")
    .addStringOption(opt =>
      opt
        .setName("usuario")
        .setDescription("🎯 Mencione ou informe o ID do usuário (padrão: você)")
        .setRequired(false)
    ),

  async execute(interaction) {
    const input = interaction.options.getString("usuario");

    let user;
    if (!input) {
      user = interaction.user;
    } else {
      const id = input.replace(/[<@!>]/g, "");
      user = await interaction.client.users.fetch(id).catch(() => interaction.user);
    }

    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    await user.fetch();

    const displayName = member?.displayName || user.username;

    const created = user.createdAt;
    const joined = member?.joinedAt;
    const boostDate = member?.premiumSince;

    const highestRole = member
      ? member.roles.cache
          .filter(r => r.id !== interaction.guild.id)
          .sort((a, b) => b.position - a.position)
          .first()
      : null;

    let description =
      `🆔 **ID do Discord**\n` +
      `\`${user.id}\`\n` +
      `🏷️ **Tag do Discord**\n` +
      `\`@${user.username}\`\n` +
      `📅 **Conta criada em**\n` +
      `\`${created.toLocaleDateString("pt-BR")} às ${created.toLocaleTimeString("pt-BR", {
        hour: "2-digit",
        minute: "2-digit"
      })}\`\n` +
      `*( ${timeAgo(created)} )*`;

    if (member) {
      description +=
        `\n📥 **Entrou no servidor**\n` +
        `\`${joined.toLocaleDateString("pt-BR")} às ${joined.toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit"
        })}\`\n` +
        `*( ${timeAgo(joined)} )*\n` +
        `👑 **Maior cargo**\n` +
        `\`${highestRole ? highestRole.name : "Nenhum"}\``;

      if (boostDate) {
        description +=
          `\n🚀 **Impulsionando desde**\n` +
          `\`${boostDate.toLocaleDateString("pt-BR")}\`\n` +
          `*( ${timeAgo(boostDate)} )*`;
      }
    }

    const embed = new EmbedBuilder()
      .setColor(member?.displayHexColor || 0x5865F2)
      .setAuthor({
        name: displayName,
        iconURL: user.displayAvatarURL(),
        url: `https://discord.com/users/${user.id}`
      })
      .setThumbnail(user.displayAvatarURL({ size: 256 }))
      .setDescription(description)
      .setFooter({
        text: `Pedido por ${interaction.user.username}`,
        iconURL: interaction.user.displayAvatarURL()
      })
      .setTimestamp();

    const row = member
      ? new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`perms_${interaction.id}`)
            .setLabel("Permissões")
            .setEmoji("🛡️")
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`avatar_${interaction.id}`)
            .setLabel("Avatar")
            .setEmoji("🖼️")
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`banner_${interaction.id}`)
            .setLabel("Banner")
            .setEmoji("🎨")
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`roles_${interaction.id}`)
            .setLabel("Cargos")
            .setEmoji("🏷️")
            .setStyle(ButtonStyle.Secondary)
        )
      : null;

    await interaction.reply({
      embeds: [embed],
      components: row ? [row] : []
    });

    if (!member) return;

    const collector = interaction.channel.createMessageComponentCollector({
      filter: i =>
        i.user.id === interaction.user.id &&
        i.customId.endsWith(interaction.id),
      time: 60_000
    });

    collector.on("collect", async i => {
      if (i.customId.startsWith("perms_")) {
        const permsEmbed = new EmbedBuilder()
          .setColor(0x2b2d31)
          .setTitle("🛡️ Permissões do Usuário")
          .setDescription(formatPermissions(member.permissions.toArray()));

        return i.reply({ embeds: [permsEmbed], ephemeral: true });
      }

      if (i.customId.startsWith("avatar_")) {
        const avatarEmbed = new EmbedBuilder()
          .setColor(0x5865F2)
          .setTitle("🖼️ Avatar do Usuário")
          .setImage(user.displayAvatarURL({ size: 1024 }));

        return i.reply({ embeds: [avatarEmbed], ephemeral: true });
      }

      if (i.customId.startsWith("banner_")) {
        if (!user.banner) {
          return i.reply({
            content: `${getEmoji("error")} | Este usuário não possui banner.`,
            ephemeral: true
          });
        }

        const bannerEmbed = new EmbedBuilder()
          .setColor(0x5865F2)
          .setTitle("🎨 Banner do Usuário")
          .setImage(user.bannerURL({ size: 1024 }));

        return i.reply({ embeds: [bannerEmbed], ephemeral: true });
      }

      if (i.customId.startsWith("roles_")) {
        const roles =
          member.roles.cache
            .filter(r => r.id !== interaction.guild.id)
            .sort((a, b) => b.position - a.position)
            .map(r => r.toString())
            .join("\n") || "`Nenhum`";

        const rolesEmbed = new EmbedBuilder()
          .setColor(0x5865F2)
          .setTitle("🏷️ Cargos do Usuário")
          .setDescription(roles);

        return i.reply({ embeds: [rolesEmbed], ephemeral: true });
      }
    });
  }
};