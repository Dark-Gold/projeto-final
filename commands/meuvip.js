const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder,
  ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle,
  StringSelectMenuBuilder, PermissionFlagsBits
} = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const { Pool } = require("pg");

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const DEFAULT_COLORS = [
  { name: "🔴 Vermelho",   hex: "#ED4245" },
  { name: "🌸 Rosa",       hex: "#EB459E" },
  { name: "🟣 Roxo",       hex: "#9B59B6" },
  { name: "💜 Lavanda",    hex: "#5865F2" },
  { name: "🔵 Azul",       hex: "#3498DB" },
  { name: "🩵 Ciano",      hex: "#1ABC9C" },
  { name: "🟢 Verde",      hex: "#57F287" },
  { name: "🟡 Amarelo",    hex: "#FEE75C" },
  { name: "🟠 Laranja",    hex: "#E67E22" },
  { name: "⚪ Branco",     hex: "#FFFFFF" },
  { name: "🌟 Dourado",    hex: "#FFD700" },
  { name: "🪨 Prata",      hex: "#C0C0C0" },
  { name: "🍬 Salmão",     hex: "#FA8072" },
  { name: "🌿 Lima",       hex: "#ADFF2F" },
  { name: "💙 Azul Céu",   hex: "#87CEEB" },
];

async function getServerConfig(guildId) {
  const r = await pool.query("SELECT * FROM vip_role_config WHERE guild_id = $1", [guildId]);
  if (!r.rows[0]) return null;
  const cfg = r.rows[0];
  try { cfg.allowed_colors = JSON.parse(cfg.allowed_colors || "[]"); } catch { cfg.allowed_colors = []; }
  return cfg;
}

async function getCustomRole(guildId, userId) {
  const r = await pool.query("SELECT * FROM vip_custom_roles WHERE guild_id = $1 AND user_id = $2", [guildId, userId]);
  return r.rows[0] || null;
}

async function ensureCustomRole(guild, member, cfg) {
  let customRole = await getCustomRole(guild.id, member.id);

  if (customRole?.role_id) {
    const exists = guild.roles.cache.get(customRole.role_id);
    if (exists) return customRole;
  }

  // Cria o cargo customizado
  const vipRole = cfg?.vip_role_id ? guild.roles.cache.get(cfg.vip_role_id) : null;
  const position = vipRole ? Math.max(vipRole.position - 1, 1) : 1;

  const role = await guild.roles.create({
    name: member.user.username,
    color: 0xffffff,
    reason: `VIP custom role — ${member.user.username}`,
    position
  });

  await member.roles.add(role, "Cargo VIP personalizado");

  await pool.query(
    `INSERT INTO vip_custom_roles (guild_id, user_id, role_id, role_name, role_color)
     VALUES ($1, $2, $3, $4, '#ffffff')
     ON CONFLICT (guild_id, user_id) DO UPDATE SET role_id = $3, role_name = $4`,
    [guild.id, member.id, role.id, member.user.username]
  );

  return await getCustomRole(guild.id, member.id);
}

function hexToInt(hex) {
  return parseInt(hex.replace("#", ""), 16);
}

async function buildUserPanel(guild, member, cfg, customRole) {
  const role = customRole?.role_id ? guild.roles.cache.get(customRole.role_id) : null;

  const embed = new EmbedBuilder()
    .setColor(role ? hexToInt(customRole.role_color || "#9B59B6") : 0x9B59B6)
    .setTitle(`${getEmoji("vip") || "⭐"} | Seu Cargo VIP`)
    .setThumbnail(member.user.displayAvatarURL({ size: 128 }))
    .setDescription(
      role
        ? `Seu cargo atual: ${role} — personalize abaixo!`
        : "Você ainda não tem um cargo customizado. Clique em **Criar Cargo** para criar o seu!"
    )
    .addFields(
      { name: "📌 Nome Atual", value: role ? `\`${role.name}\`` : "Nenhum", inline: true },
      { name: "🎨 Cor Atual", value: customRole?.role_color ? `\`${customRole.role_color}\`` : "`#FFFFFF`", inline: true }
    )
    .setFooter({ text: "As alterações são aplicadas imediatamente no servidor." });

  return embed;
}

function buildUserButtons(hasRole, allowCustomName) {
  const row = new ActionRowBuilder().addComponents(
    ...(hasRole ? [
      new ButtonBuilder()
        .setCustomId("meuvip_change_color")
        .setLabel("Mudar Cor")
        .setStyle(ButtonStyle.Primary)
        .setEmoji("🎨"),
      ...(allowCustomName !== false ? [
        new ButtonBuilder()
          .setCustomId("meuvip_change_name")
          .setLabel("Mudar Nome")
          .setStyle(ButtonStyle.Secondary)
          .setEmoji("✏️"),
      ] : []),
      new ButtonBuilder()
        .setCustomId("meuvip_reset_role")
        .setLabel("Resetar")
        .setStyle(ButtonStyle.Danger)
        .setEmoji("🔄")
    ] : [
      new ButtonBuilder()
        .setCustomId("meuvip_create")
        .setLabel("Criar Meu Cargo")
        .setStyle(ButtonStyle.Success)
        .setEmoji("✨")
    ])
  );
  return [row];
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("meuvip")
    .setDescription("👑 Personalize seu cargo VIP (nome e cor)"),

  async execute(interaction) {
    await interaction.deferReply({ flags: 64 });
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;

    const cfg = await getServerConfig(guildId);
    if (!cfg?.vip_role_id) {
      return interaction.editReply({
        content: `${getEmoji("error")} | O sistema de cargo VIP não está configurado neste servidor.\nUm admin deve usar \`/vipconfig\` para configurar.`
      });
    }

    const member = interaction.guild.members.cache.get(userId) || await interaction.guild.members.fetch(userId).catch(() => null);
    if (!member || !member.roles.cache.has(cfg.vip_role_id)) {
      return interaction.editReply({
        content: `${getEmoji("error")} | Você não tem o cargo VIP necessário para usar isso.`
      });
    }

    const customRole = await getCustomRole(guildId, userId);
    const hasRole = customRole?.role_id && interaction.guild.roles.cache.has(customRole.role_id);
    const embed = await buildUserPanel(interaction.guild, member, cfg, customRole);
    const rows = buildUserButtons(hasRole, cfg.allow_custom_name);

    await interaction.editReply({ embeds: [embed], components: rows });
  },

  async handleButton(interaction) {
    const id = interaction.customId;
    if (!id.startsWith("meuvip_")) return false;

    const guildId = interaction.guild.id;
    const userId = interaction.user.id;

    // Verifica permissão VIP
    const cfg = await getServerConfig(guildId);
    if (!cfg?.vip_role_id) {
      return interaction.reply({ content: `${getEmoji("error")} | Sistema VIP não configurado.`, flags: 64 });
    }
    const member = interaction.guild.members.cache.get(userId) || await interaction.guild.members.fetch(userId).catch(() => null);
    if (!member?.roles.cache.has(cfg.vip_role_id)) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não tem o cargo VIP.`, flags: 64 });
    }

    // ─── CRIAR CARGO ───
    if (id === "meuvip_create") {
      await interaction.deferUpdate();
      try {
        const customRole = await ensureCustomRole(interaction.guild, member, cfg);
        const embed = await buildUserPanel(interaction.guild, member, cfg, customRole);
        const rows = buildUserButtons(true, cfg.allow_custom_name);
        await interaction.editReply({ embeds: [embed], components: rows });
      } catch (e) {
        console.error("[MeuVIP] Erro ao criar cargo:", e.message);
        await interaction.followUp({ content: `${getEmoji("error")} | Erro ao criar cargo. Verifique se o bot tem permissão para gerenciar cargos.`, flags: 64 });
      }
      return true;
    }

    // ─── MUDAR COR ───
    if (id === "meuvip_change_color") {
      const colors = cfg.allowed_colors?.length > 0 ? cfg.allowed_colors : DEFAULT_COLORS;
      const options = colors.slice(0, 25).map((c, i) => ({
        label: c.name.replace(/[^\w\s]/g, "").trim() || `Cor ${i + 1}`,
        description: c.hex,
        value: `color_${c.hex.replace("#", "")}`
      }));

      const select = new StringSelectMenuBuilder()
        .setCustomId("meuvip_select_color")
        .setPlaceholder("🎨 Escolha uma cor para seu cargo")
        .addOptions(options);

      await interaction.reply({
        content: "Selecione a cor do seu cargo VIP:",
        components: [new ActionRowBuilder().addComponents(select)],
        flags: 64
      });
      return true;
    }

    // ─── MUDAR NOME ───
    if (id === "meuvip_change_name") {
      const modal = new ModalBuilder()
        .setCustomId("meuvip_modal_name")
        .setTitle("Mudar Nome do Cargo VIP")
        .addComponents(
          new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId("role_name")
              .setLabel("Novo nome do cargo")
              .setPlaceholder("Ex: ⭐ Meu Nome")
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setMinLength(1)
              .setMaxLength(100)
          )
        );
      return interaction.showModal(modal);
    }

    // ─── RESETAR ───
    if (id === "meuvip_reset_role") {
      await interaction.deferUpdate();
      try {
        const customRole = await getCustomRole(guildId, userId);
        if (customRole?.role_id) {
          const role = interaction.guild.roles.cache.get(customRole.role_id);
          if (role) {
            await role.setName(member.user.username, "VIP reset");
            await role.setColor(0xffffff, "VIP reset");
          }
          await pool.query(
            "UPDATE vip_custom_roles SET role_name = $1, role_color = '#ffffff' WHERE guild_id = $2 AND user_id = $3",
            [member.user.username, guildId, userId]
          );
        }
        const newCustomRole = await getCustomRole(guildId, userId);
        const embed = await buildUserPanel(interaction.guild, member, cfg, newCustomRole);
        const rows = buildUserButtons(true, cfg.allow_custom_name);
        await interaction.editReply({ embeds: [embed], components: rows });
        await interaction.followUp({ content: `${getEmoji("success")} | Cargo resetado para o padrão!`, flags: 64 });
      } catch (e) {
        await interaction.followUp({ content: `${getEmoji("error")} | Erro ao resetar cargo.`, flags: 64 });
      }
      return true;
    }

    return false;
  },

  async handleModal(interaction) {
    if (interaction.customId !== "meuvip_modal_name") return false;

    await interaction.deferUpdate();
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    const newName = interaction.fields.getTextInputValue("role_name").trim();

    try {
      const customRole = await getCustomRole(guildId, userId);
      if (!customRole?.role_id) {
        await interaction.followUp({ content: `${getEmoji("error")} | Crie seu cargo VIP primeiro!`, flags: 64 });
        return true;
      }

      const role = interaction.guild.roles.cache.get(customRole.role_id);
      if (!role) {
        await interaction.followUp({ content: `${getEmoji("error")} | Cargo não encontrado no servidor.`, flags: 64 });
        return true;
      }

      await role.setName(newName, `VIP rename — ${interaction.user.username}`);
      await pool.query(
        "UPDATE vip_custom_roles SET role_name = $1 WHERE guild_id = $2 AND user_id = $3",
        [newName, guildId, userId]
      );

      const cfg = await getServerConfig(guildId);
      const member = interaction.guild.members.cache.get(userId);
      const newCustomRole = await getCustomRole(guildId, userId);
      const embed = await buildUserPanel(interaction.guild, member, cfg, newCustomRole);
      const rows = buildUserButtons(true, cfg?.allow_custom_name);
      await interaction.editReply({ embeds: [embed], components: rows });
      await interaction.followUp({ content: `${getEmoji("success")} | Nome do cargo alterado para **${newName}**!`, flags: 64 });
    } catch (e) {
      console.error("[MeuVIP] Erro ao renomear:", e.message);
      await interaction.followUp({ content: `${getEmoji("error")} | Erro ao alterar o nome.`, flags: 64 });
    }
    return true;
  },

  async handleSelect(interaction) {
    if (interaction.customId !== "meuvip_select_color") return false;

    await interaction.deferUpdate();
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    const hexRaw = interaction.values[0].replace("color_", "");
    const hex = "#" + hexRaw.toUpperCase();

    try {
      const customRole = await getCustomRole(guildId, userId);
      if (!customRole?.role_id) {
        await interaction.followUp({ content: `${getEmoji("error")} | Crie seu cargo VIP primeiro!`, flags: 64 });
        return true;
      }

      const role = interaction.guild.roles.cache.get(customRole.role_id);
      if (!role) {
        await interaction.followUp({ content: `${getEmoji("error")} | Cargo não encontrado.`, flags: 64 });
        return true;
      }

      const colorInt = parseInt(hexRaw, 16);
      await role.setColor(colorInt, `VIP color — ${interaction.user.username}`);
      await pool.query(
        "UPDATE vip_custom_roles SET role_color = $1 WHERE guild_id = $2 AND user_id = $3",
        [hex, guildId, userId]
      );

      const cfg = await getServerConfig(guildId);
      const member = interaction.guild.members.cache.get(userId);
      const newCustomRole = await getCustomRole(guildId, userId);
      const embed = await buildUserPanel(interaction.guild, member, cfg, newCustomRole);
      const rows = buildUserButtons(true, cfg?.allow_custom_name);
      await interaction.editReply({ embeds: [embed], components: rows });
      await interaction.followUp({ content: `${getEmoji("success")} | Cor do cargo alterada para \`${hex}\`!`, flags: 64 });
    } catch (e) {
      console.error("[MeuVIP] Erro ao mudar cor:", e.message);
      await interaction.followUp({ content: `${getEmoji("error")} | Erro ao alterar a cor.`, flags: 64 });
    }
    return true;
  }
};
