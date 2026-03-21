const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder,
  ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle,
  StringSelectMenuBuilder, GuildFeature
} = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const { Pool } = require("pg");

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const SAFE_PALETTE = [
  { name: "🔴 Vermelho",      hex: "#ED4245" },
  { name: "🌸 Rosa Forte",    hex: "#EB459E" },
  { name: "🩷 Rosa Claro",    hex: "#FF69B4" },
  { name: "🟣 Roxo",          hex: "#9B59B6" },
  { name: "💜 Lavanda",       hex: "#5865F2" },
  { name: "🔵 Azul",          hex: "#3498DB" },
  { name: "🫐 Azul Royal",    hex: "#4169E1" },
  { name: "💙 Azul Céu",      hex: "#87CEEB" },
  { name: "🩵 Ciano",         hex: "#1ABC9C" },
  { name: "🌊 Teal",          hex: "#00B8D4" },
  { name: "🟢 Verde",         hex: "#57F287" },
  { name: "🌿 Verde Escuro",  hex: "#2ECC71" },
  { name: "🟡 Amarelo",       hex: "#FEE75C" },
  { name: "🟠 Laranja",       hex: "#E67E22" },
  { name: "🍊 Laranja Vivo",  hex: "#FF5733" },
  { name: "🌟 Dourado",       hex: "#FFD700" },
  { name: "🪨 Prata",         hex: "#A8A8A8" },
  { name: "🍬 Salmão",        hex: "#FA8072" },
  { name: "🌺 Coral",         hex: "#FF6B6B" },
  { name: "🍇 Uva",           hex: "#8B5CF6" },
  { name: "🌙 Índigo",        hex: "#6366F1" },
  { name: "🤎 Marrom",        hex: "#A0522D" },
  { name: "💚 Lima",          hex: "#84CC16" },
  { name: "🩶 Cinza",         hex: "#6B7280" },
  { name: "🎀 Magenta",       hex: "#C026D3" },
];

const GRADIENT_PALETTE = [
  { name: "🌅 Pôr do Sol",    hex1: "#FF5733", hex2: "#FFD700" },
  { name: "🌊 Oceano",        hex1: "#1ABC9C", hex2: "#3498DB" },
  { name: "🌸 Sakura",        hex1: "#FF69B4", hex2: "#EB459E" },
  { name: "🌌 Galáxia",       hex1: "#8B5CF6", hex2: "#5865F2" },
  { name: "🔥 Inferno",       hex1: "#ED4245", hex2: "#E67E22" },
  { name: "⚡ Plasma",        hex1: "#FEE75C", hex2: "#00B8D4" },
  { name: "🌿 Floresta",      hex1: "#2ECC71", hex2: "#57F287" },
  { name: "🍇 Névoa Roxa",    hex1: "#8B5CF6", hex2: "#C026D3" },
  { name: "❄️ Ártico",        hex1: "#87CEEB", hex2: "#4169E1" },
  { name: "🌙 Lua de Mel",    hex1: "#FFD700", hex2: "#EB459E" },
];

async function getServerConfig(guildId) {
  const r = await pool.query("SELECT * FROM vip_role_config WHERE guild_id = $1", [guildId]);
  if (!r.rows[0]) return null;
  const cfg = r.rows[0];
  try { cfg.allowed_colors = JSON.parse(cfg.allowed_colors || "[]"); } catch { cfg.allowed_colors = []; }
  return cfg;
}

async function getCustomRole(guildId, userId) {
  const r = await pool.query(
    "SELECT * FROM vip_custom_roles WHERE guild_id = $1 AND user_id = $2",
    [guildId, userId]
  );
  return r.rows[0] || null;
}

async function ensureCustomRole(guild, member, cfg) {
  let customRole = await getCustomRole(guild.id, member.id);
  if (customRole?.role_id) {
    const exists = guild.roles.cache.get(customRole.role_id);
    if (exists) return customRole;
  }

  const vipRole = cfg?.vip_role_id ? guild.roles.cache.get(cfg.vip_role_id) : null;
  const position = vipRole ? Math.max(vipRole.position - 1, 1) : 1;

  const role = await guild.roles.create({
    name: member.user.username,
    color: 0x9B59B6,
    reason: `VIP custom role — ${member.user.username}`,
    position
  });

  await member.roles.add(role, "Cargo VIP personalizado");

  await pool.query(
    `INSERT INTO vip_custom_roles (guild_id, user_id, role_id, role_name, role_color)
     VALUES ($1, $2, $3, $4, '#9B59B6')
     ON CONFLICT (guild_id, user_id) DO UPDATE SET role_id = $3, role_name = $4`,
    [guild.id, member.id, role.id, member.user.username]
  );

  return await getCustomRole(guild.id, member.id);
}

function hexToInt(hex) {
  return parseInt(hex.replace("#", ""), 16);
}

function parseRoleColor(roleColor) {
  if (!roleColor) return { isGradient: false, hex: "#9B59B6", displayHex: "#9B59B6" };
  if (roleColor.startsWith("gradient:")) {
    const parts = roleColor.split(":");
    const hex1 = parts[1] || "#9B59B6";
    const hex2 = parts[2] || "#5865F2";
    return { isGradient: true, hex1, hex2, hex: hex1, displayHex: `${hex1} → ${hex2}` };
  }
  return { isGradient: false, hex: roleColor, displayHex: roleColor };
}

function hasRoleIcons(guild) {
  return guild.features.includes(GuildFeature.RoleIcons);
}

function hasEnhancedColors(guild) {
  return guild.features.includes(GuildFeature.EnhancedRoleColors);
}

async function buildUserPanel(guild, member, cfg, customRole, saved = false) {
  const E = (n) => getEmoji(n) || "";
  const role = customRole?.role_id ? guild.roles.cache.get(customRole.role_id) : null;
  const colorData = parseRoleColor(customRole?.role_color);
  const colors = cfg?.allowed_colors?.length > 0 ? cfg.allowed_colors : SAFE_PALETTE;
  const allowGradient = cfg?.allow_gradient !== false;
  const allowIcon = cfg?.allow_custom_icon !== false;
  const iconSupported = hasRoleIcons(guild);
  const gradientSupported = hasEnhancedColors(guild);

  const embed = new EmbedBuilder()
    .setColor(saved ? 0x57F287 : hexToInt(colorData.hex))
    .setAuthor({
      name: `${member.user.username} — Cargo VIP`,
      iconURL: member.user.displayAvatarURL({ size: 64 })
    })
    .setThumbnail(member.user.displayAvatarURL({ size: 128 }));

  if (!role) {
    const featureLines = [
      `${E("palette") || "🎨"} Escolher uma cor exclusiva`,
      allowGradient ? `🌈 Cores com degradê ${gradientSupported ? "✅" : "(requer Nível 2)"}` : null,
      cfg?.allow_custom_name !== false ? `✏️ Definir um nome personalizado` : null,
      allowIcon ? `🖼️ Escolher um ícone emoji ${iconSupported ? "✅" : "(requer Nível 2)"}` : null,
      `🎭 Cargo único e exclusivo no servidor`
    ].filter(Boolean).join("\n");

    embed
      .setDescription(
        `${E("meuvip") || "👑"} **Bem-vindo ao sistema de Cargo VIP!**\n\n` +
        `Você tem o cargo qualificador — crie seu cargo personalizado abaixo!\n` +
        `Ele aparecerá no servidor com a cor e nome que você escolher.`
      )
      .addFields(
        { name: "✨ O que você pode fazer", value: featureLines, inline: false },
        { name: `${E("palette") || "🎨"} Paleta`, value: `**${colors.length}** cores sólidas` + (allowGradient ? ` + **${GRADIENT_PALETTE.length}** degradês` : ""), inline: true }
      )
      .setFooter({ text: "Clique em Criar Meu Cargo para começar!" });
  } else {
    const colorDisplay = colorData.isGradient
      ? `🌈 Degradê ${colorData.displayHex}`
      : `\`${colorData.hex}\``;

    const iconDisplay = customRole?.role_icon ? `${customRole.role_icon} Ativo` : "Nenhum";

    embed
      .setDescription(
        saved
          ? `${E("success") || "✅"} **Alterações salvas!** Seu cargo foi atualizado no servidor.`
          : `${E("meuvip") || "👑"} **Seu cargo personalizado está ativo!**`
      )
      .addFields(
        { name: "📌 Nome", value: `${role} — \`${role.name}\``, inline: true },
        { name: `${E("palette") || "🎨"} Cor`, value: colorDisplay, inline: true },
        { name: `🖼️ Ícone`, value: iconDisplay, inline: true },
        {
          name: "🎨 Paleta disponível",
          value: `**${colors.length}** sólidas` + (allowGradient ? ` + **${GRADIENT_PALETTE.length}** degradês` : ""),
          inline: false
        }
      )
      .setFooter({ text: saved ? "Tudo salvo! ✨" : "Use os botões abaixo para personalizar." });
  }

  return embed;
}

function buildMainButtons(hasRole, cfg, guild) {
  const E = (n) => getEmoji(n);
  const allowCustomName = cfg?.allow_custom_name !== false;
  const allowIcon = cfg?.allow_custom_icon !== false;
  const iconSupported = hasRoleIcons(guild);

  if (!hasRole) {
    return [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("meuvip_create").setLabel("Criar Meu Cargo").setStyle(ButtonStyle.Success).setEmoji("✨")
    )];
  }

  const buttons = [
    new ButtonBuilder().setCustomId("meuvip_change_color").setLabel("Mudar Cor").setStyle(ButtonStyle.Primary).setEmoji(E("palette") || "🎨"),
  ];

  if (allowIcon && iconSupported) {
    buttons.push(new ButtonBuilder().setCustomId("meuvip_change_icon").setLabel("Mudar Ícone").setStyle(ButtonStyle.Primary).setEmoji("🖼️"));
  }

  if (allowCustomName) {
    buttons.push(new ButtonBuilder().setCustomId("meuvip_change_name").setLabel("Mudar Nome").setStyle(ButtonStyle.Secondary).setEmoji("✏️"));
  }

  buttons.push(
    new ButtonBuilder().setCustomId("meuvip_save").setLabel("Salvar").setStyle(ButtonStyle.Success).setEmoji(E("success") || "✅"),
    new ButtonBuilder().setCustomId("meuvip_reset_role").setLabel("Resetar").setStyle(ButtonStyle.Danger).setEmoji("🔄")
  );

  return [new ActionRowBuilder().addComponents(...buttons)];
}

function buildColorSelectRows(cfg, guild) {
  const E = (n) => getEmoji(n);
  const colors = cfg?.allowed_colors?.length > 0 ? cfg.allowed_colors : SAFE_PALETTE;
  const allowGradient = cfg?.allow_gradient !== false;
  const gradientSupported = hasEnhancedColors(guild);

  const solidOptions = colors.slice(0, allowGradient && gradientSupported ? 15 : 25).map(c => ({
    label: c.name,
    description: c.hex,
    value: `color_${c.hex.replace("#", "")}`
  }));

  const gradientOptions = (allowGradient ? GRADIENT_PALETTE : [])
    .slice(0, 25 - solidOptions.length)
    .map(g => ({
      label: g.name + (gradientSupported ? "" : " ⚠️"),
      description: gradientSupported
        ? `${g.hex1} → ${g.hex2}`
        : `${g.hex1} → ${g.hex2} (requer Nível 2)`,
      value: `gradient_${g.hex1.replace("#", "")}_${g.hex2.replace("#", "")}`
    }));

  const select = new StringSelectMenuBuilder()
    .setCustomId("meuvip_select_color")
    .setPlaceholder(`${E("palette") || "🎨"} Escolha sua nova cor`)
    .addOptions([...solidOptions, ...gradientOptions]);

  return [
    new ActionRowBuilder().addComponents(select),
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("meuvip_cancel").setLabel("Cancelar").setStyle(ButtonStyle.Secondary).setEmoji("↩️")
    )
  ];
}

async function safeUpdate(interaction, data) {
  try {
    await interaction.update(data);
  } catch (e) {
    console.error("[MeuVIP] update() falhou, tentando deferUpdate+editReply:", e.message);
    try {
      if (!interaction.deferred && !interaction.replied) await interaction.deferUpdate();
      await interaction.editReply(data);
    } catch (e2) {
      console.error("[MeuVIP] editReply() também falhou:", e2.message);
      throw e2;
    }
  }
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("meuvip")
    .setDescription("👑 Personalize seu cargo VIP exclusivo no servidor"),

  async execute(interaction) {
    await interaction.deferReply({ flags: 64 });
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    const E = (n) => getEmoji(n) || "";

    const cfg = await getServerConfig(guildId);
    if (!cfg?.vip_role_id) {
      return interaction.editReply({
        content: `${E("error")} | O sistema de cargo VIP **não está configurado** neste servidor.\n> Um administrador precisa usar \`/vipconfig\` primeiro.`
      });
    }

    const member = interaction.guild.members.cache.get(userId)
      || await interaction.guild.members.fetch(userId).catch(() => null);

    if (!member?.roles.cache.has(cfg.vip_role_id)) {
      const vipRole = interaction.guild.roles.cache.get(cfg.vip_role_id);
      return interaction.editReply({
        content: `${E("error")} | Você não tem o cargo VIP necessário.\n> Cargo necessário: ${vipRole ? vipRole.toString() : `\`${cfg.vip_role_id}\``}`
      });
    }

    const customRole = await getCustomRole(guildId, userId);
    const hasRole = !!(customRole?.role_id && interaction.guild.roles.cache.has(customRole.role_id));
    const embed = await buildUserPanel(interaction.guild, member, cfg, customRole);
    await interaction.editReply({ embeds: [embed], components: buildMainButtons(hasRole, cfg, interaction.guild) });
  },

  async handleButton(interaction) {
    const id = interaction.customId;
    if (!id.startsWith("meuvip_")) return false;

    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    const E = (n) => getEmoji(n) || "";

    console.log(`[MeuVIP] handleButton: id=${id} user=${userId}`);

    try {
      const cfg = await getServerConfig(guildId);

      // ─── CANCELAR ───
      if (id === "meuvip_cancel") {
        const member = interaction.guild.members.cache.get(userId) || await interaction.guild.members.fetch(userId).catch(() => null);
        const customRole = await getCustomRole(guildId, userId);
        const hasRole = !!(customRole?.role_id && interaction.guild.roles.cache.has(customRole.role_id));
        await safeUpdate(interaction, {
          embeds: [await buildUserPanel(interaction.guild, member, cfg, customRole)],
          components: buildMainButtons(hasRole, cfg, interaction.guild)
        });
        return true;
      }

      // ─── SALVAR ───
      if (id === "meuvip_save") {
        const member = interaction.guild.members.cache.get(userId) || await interaction.guild.members.fetch(userId).catch(() => null);
        const customRole = await getCustomRole(guildId, userId);
        const hasRole = !!(customRole?.role_id && interaction.guild.roles.cache.has(customRole.role_id));
        await safeUpdate(interaction, {
          embeds: [await buildUserPanel(interaction.guild, member, cfg, customRole, true)],
          components: buildMainButtons(hasRole, cfg, interaction.guild)
        });
        return true;
      }

      // verifica acesso VIP para os demais
      if (!cfg?.vip_role_id) {
        return interaction.reply({ content: `${E("error")} | Sistema VIP não configurado.`, flags: 64 });
      }
      const member = interaction.guild.members.cache.get(userId) || await interaction.guild.members.fetch(userId).catch(() => null);
      if (!member?.roles.cache.has(cfg.vip_role_id)) {
        const vipRole = interaction.guild.roles.cache.get(cfg.vip_role_id);
        return interaction.reply({
          content: `${E("error")} | Você não tem o cargo VIP.\n> Cargo necessário: ${vipRole || `\`${cfg.vip_role_id}\``}`,
          flags: 64
        });
      }

      // ─── CRIAR CARGO ───
      if (id === "meuvip_create") {
        await interaction.deferUpdate();
        const customRole = await ensureCustomRole(interaction.guild, member, cfg);
        const embed = await buildUserPanel(interaction.guild, member, cfg, customRole);
        await interaction.editReply({ embeds: [embed], components: buildMainButtons(true, cfg, interaction.guild) });
        await interaction.followUp({ content: `${E("success")} | Cargo criado! Personalize como quiser.`, flags: 64 });
        return true;
      }

      // ─── MUDAR COR ───
      if (id === "meuvip_change_color") {
        const customRole = await getCustomRole(guildId, userId);
        const embed = (await buildUserPanel(interaction.guild, member, cfg, customRole))
          .setDescription(`${E("palette") || "🎨"} **Escolha a nova cor do seu cargo:**`);
        await safeUpdate(interaction, { embeds: [embed], components: buildColorSelectRows(cfg, interaction.guild) });
        return true;
      }

      // ─── MUDAR ÍCONE ───
      if (id === "meuvip_change_icon") {
        if (!hasRoleIcons(interaction.guild)) {
          return interaction.reply({
            content: `${E("error")} | Este servidor não tem **Nível 2** de Boost.\n> Ícones de cargo requerem 7 ou mais impulsos.`,
            flags: 64
          });
        }
        const modal = new ModalBuilder()
          .setCustomId("meuvip_modal_icon")
          .setTitle("Ícone do Cargo VIP")
          .addComponents(new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId("role_icon")
              .setLabel("Emoji do ícone (apenas emojis unicode)")
              .setPlaceholder("Ex: ⭐  🌙  🔥  💎  🎮  🌈")
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setMinLength(1)
              .setMaxLength(10)
          ));
        return interaction.showModal(modal);
      }

      // ─── MUDAR NOME ───
      if (id === "meuvip_change_name") {
        const modal = new ModalBuilder()
          .setCustomId("meuvip_modal_name")
          .setTitle("Personalizar Nome do Cargo VIP")
          .addComponents(new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId("role_name")
              .setLabel("Novo nome do cargo")
              .setPlaceholder("Ex: ⭐ Meu Nome VIP")
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setMinLength(1)
              .setMaxLength(100)
          ));
        return interaction.showModal(modal);
      }

      // ─── RESETAR ───
      if (id === "meuvip_reset_role") {
        await interaction.deferUpdate();
        const customRole = await getCustomRole(guildId, userId);
        if (customRole?.role_id) {
          const role = interaction.guild.roles.cache.get(customRole.role_id);
          if (role) {
            await role.setName(member.user.username, "VIP reset");
            await role.setColor(0x9B59B6, "VIP reset");
            if (hasRoleIcons(interaction.guild)) {
              try { await role.setUnicodeEmoji(null, "VIP reset"); } catch (_) {}
            }
          }
          await pool.query(
            "UPDATE vip_custom_roles SET role_name = $1, role_color = '#9B59B6', role_icon = NULL WHERE guild_id = $2 AND user_id = $3",
            [member.user.username, guildId, userId]
          );
        }
        const newCustomRole = await getCustomRole(guildId, userId);
        await interaction.editReply({
          embeds: [await buildUserPanel(interaction.guild, member, cfg, newCustomRole)],
          components: buildMainButtons(true, cfg, interaction.guild)
        });
        await interaction.followUp({ content: `${E("success")} | Cargo resetado para o padrão!`, flags: 64 });
        return true;
      }
    } catch (e) {
      console.error(`[MeuVIP] ERRO handleButton(${id}):`, e.message, e.stack);
      try {
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: `${E("error")} | Erro inesperado: ${e.message}`, flags: 64 });
        } else {
          await interaction.followUp({ content: `${E("error")} | Erro inesperado: ${e.message}`, flags: 64 });
        }
      } catch (_) {}
    }

    return false;
  },

  async handleModal(interaction) {
    const id = interaction.customId;
    if (!id.startsWith("meuvip_modal_")) return false;

    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    const E = (n) => getEmoji(n) || "";

    console.log(`[MeuVIP] handleModal: id=${id} user=${userId}`);

    // ─── MUDAR NOME ───
    if (id === "meuvip_modal_name") {
      const newName = interaction.fields.getTextInputValue("role_name").trim();
      try {
        const customRole = await getCustomRole(guildId, userId);
        if (!customRole?.role_id) {
          await interaction.reply({ content: `${E("error")} | Crie seu cargo VIP primeiro!`, flags: 64 });
          return true;
        }
        const role = interaction.guild.roles.cache.get(customRole.role_id);
        if (!role) {
          await interaction.reply({ content: `${E("error")} | Cargo não encontrado no servidor.`, flags: 64 });
          return true;
        }

        await role.setName(newName, `VIP rename — ${interaction.user.username}`);
        await pool.query(
          "UPDATE vip_custom_roles SET role_name = $1 WHERE guild_id = $2 AND user_id = $3",
          [newName, guildId, userId]
        );

        const cfg = await getServerConfig(guildId);
        const member = interaction.guild.members.cache.get(userId) || await interaction.guild.members.fetch(userId).catch(() => null);
        const newCustomRole = await getCustomRole(guildId, userId);

        await safeUpdate(interaction, {
          embeds: [await buildUserPanel(interaction.guild, member, cfg, newCustomRole)],
          components: buildMainButtons(true, cfg, interaction.guild)
        });
        await interaction.followUp({ content: `${E("success")} | Nome alterado para **${newName}**!`, flags: 64 });
      } catch (e) {
        console.error(`[MeuVIP] ERRO handleModal(name):`, e.message, e.stack);
        try { await interaction.reply({ content: `${E("error")} | Erro ao alterar o nome: ${e.message}`, flags: 64 }); } catch (_) {}
      }
      return true;
    }

    // ─── MUDAR ÍCONE ───
    if (id === "meuvip_modal_icon") {
      const rawIcon = interaction.fields.getTextInputValue("role_icon").trim();
      try {
        if (!hasRoleIcons(interaction.guild)) {
          await interaction.reply({ content: `${E("error")} | Servidor sem Nível 2 de Boost para ícones.`, flags: 64 });
          return true;
        }

        const emojiRegex = /\p{Emoji}/u;
        if (!emojiRegex.test(rawIcon)) {
          await interaction.reply({
            content: `${E("error")} | Ícone inválido. Use apenas **emojis unicode** como ⭐ 🌙 🔥 💎.\n> Emojis customizados do servidor não são suportados.`,
            flags: 64
          });
          return true;
        }

        const customRole = await getCustomRole(guildId, userId);
        if (!customRole?.role_id) {
          await interaction.reply({ content: `${E("error")} | Crie seu cargo VIP primeiro!`, flags: 64 });
          return true;
        }

        const role = interaction.guild.roles.cache.get(customRole.role_id);
        if (!role) {
          await interaction.reply({ content: `${E("error")} | Cargo não encontrado no servidor.`, flags: 64 });
          return true;
        }

        const iconChar = [...rawIcon][0];
        await role.setUnicodeEmoji(iconChar, `VIP icon — ${interaction.user.username}`);
        await pool.query(
          "UPDATE vip_custom_roles SET role_icon = $1 WHERE guild_id = $2 AND user_id = $3",
          [iconChar, guildId, userId]
        );

        const cfg = await getServerConfig(guildId);
        const member = interaction.guild.members.cache.get(userId) || await interaction.guild.members.fetch(userId).catch(() => null);
        const newCustomRole = await getCustomRole(guildId, userId);

        await safeUpdate(interaction, {
          embeds: [await buildUserPanel(interaction.guild, member, cfg, newCustomRole)],
          components: buildMainButtons(true, cfg, interaction.guild)
        });
        await interaction.followUp({ content: `${E("success")} | Ícone do cargo definido como **${iconChar}**!`, flags: 64 });
      } catch (e) {
        console.error(`[MeuVIP] ERRO handleModal(icon):`, e.message, e.stack);
        try { await interaction.reply({ content: `${E("error")} | Erro ao definir o ícone: ${e.message}`, flags: 64 }); } catch (_) {}
      }
      return true;
    }

    return false;
  },

  async handleSelect(interaction) {
    if (interaction.customId !== "meuvip_select_color") return false;

    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    const E = (n) => getEmoji(n) || "";
    const value = interaction.values[0];

    console.log(`[MeuVIP] handleSelect: user=${userId} value=${value}`);

    try {
      await interaction.deferUpdate();

      const customRole = await getCustomRole(guildId, userId);
      if (!customRole?.role_id) {
        await interaction.followUp({ content: `${E("error")} | Crie seu cargo VIP primeiro!`, flags: 64 });
        return true;
      }

      const role = interaction.guild.roles.cache.get(customRole.role_id);
      if (!role) {
        await interaction.followUp({ content: `${E("error")} | Cargo não encontrado. Recrie-o.`, flags: 64 });
        return true;
      }

      const cfg = await getServerConfig(guildId);

      // ─── COR SÓLIDA ───
      if (value.startsWith("color_")) {
        const hexRaw = value.replace("color_", "");
        const hex = "#" + hexRaw.toUpperCase();

        await role.setColor(parseInt(hexRaw, 16), `VIP color — ${interaction.user.username}`);
        await pool.query(
          "UPDATE vip_custom_roles SET role_color = $1 WHERE guild_id = $2 AND user_id = $3",
          [hex, guildId, userId]
        );

        const colors = cfg?.allowed_colors?.length > 0 ? cfg.allowed_colors : SAFE_PALETTE;
        const colorName = colors.find(c => c.hex === hex)?.name || hex;
        const member = interaction.guild.members.cache.get(userId) || await interaction.guild.members.fetch(userId).catch(() => null);
        const newCustomRole = await getCustomRole(guildId, userId);

        await interaction.editReply({
          embeds: [await buildUserPanel(interaction.guild, member, cfg, newCustomRole)],
          components: buildMainButtons(true, cfg, interaction.guild)
        });
        await interaction.followUp({ content: `${E("success")} | Cor alterada para **${colorName}** (\`${hex}\`)!`, flags: 64 });
        return true;
      }

      // ─── COR DEGRADÊ ───
      if (value.startsWith("gradient_")) {
        const parts = value.replace("gradient_", "").split("_");
        const hex1 = "#" + parts[0].toUpperCase();
        const hex2 = "#" + parts[1].toUpperCase();
        const colorData = `gradient:${hex1}:${hex2}`;

        const gradientSupported = hasEnhancedColors(interaction.guild);
        if (gradientSupported) {
          await role.setColors({ primaryColor: hex1, secondaryColor: hex2 }, `VIP gradient — ${interaction.user.username}`);
        } else {
          await role.setColor(hexToInt(hex1), `VIP gradient (fallback) — ${interaction.user.username}`);
        }

        await pool.query(
          "UPDATE vip_custom_roles SET role_color = $1 WHERE guild_id = $2 AND user_id = $3",
          [colorData, guildId, userId]
        );

        const gradientEntry = GRADIENT_PALETTE.find(g => g.hex1 === hex1 && g.hex2 === hex2);
        const gradientName = gradientEntry?.name || `${hex1} → ${hex2}`;
        const member = interaction.guild.members.cache.get(userId) || await interaction.guild.members.fetch(userId).catch(() => null);
        const newCustomRole = await getCustomRole(guildId, userId);

        await interaction.editReply({
          embeds: [await buildUserPanel(interaction.guild, member, cfg, newCustomRole)],
          components: buildMainButtons(true, cfg, interaction.guild)
        });

        const gradientNote = gradientSupported
          ? ""
          : `\n> ⚠️ Degradê real requer Nível 2. Aplicada cor principal: \`${hex1}\``;

        await interaction.followUp({
          content: `${E("success")} | Degradê **${gradientName}** aplicado!${gradientNote}`,
          flags: 64
        });
        return true;
      }

    } catch (e) {
      console.error(`[MeuVIP] ERRO handleSelect:`, e.message, e.stack);
      try {
        await interaction.followUp({ content: `${E("error")} | Erro ao alterar a cor: ${e.message}`, flags: 64 });
      } catch (_) {}
    }
    return true;
  }
};
