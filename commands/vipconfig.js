const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder,
  ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle,
  PermissionFlagsBits, StringSelectMenuBuilder, GuildFeature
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

async function getConfig(guildId) {
  const r = await pool.query("SELECT * FROM vip_role_config WHERE guild_id = $1", [guildId]);
  if (!r.rows[0]) return null;
  const cfg = r.rows[0];
  try { cfg.allowed_colors = JSON.parse(cfg.allowed_colors || "[]"); } catch { cfg.allowed_colors = []; }
  return cfg;
}

async function safeUpdate(interaction, data) {
  try {
    await interaction.update(data);
  } catch (e) {
    console.error("[VipConfig] update() falhou, tentando deferUpdate+editReply:", e.message);
    try {
      if (!interaction.deferred && !interaction.replied) await interaction.deferUpdate();
      await interaction.editReply(data);
    } catch (e2) {
      console.error("[VipConfig] editReply() também falhou:", e2.message);
      throw e2;
    }
  }
}

async function upsertConfig(guildId, fields) {
  const keys = Object.keys(fields);
  const setClauses = keys.map((k, i) => `${k} = $${i + 2}`).join(", ");
  const values = [guildId, ...Object.values(fields)];
  await pool.query(
    `INSERT INTO vip_role_config (guild_id, ${keys.join(", ")})
     VALUES ($1, ${keys.map((_, i) => `$${i + 2}`).join(", ")})
     ON CONFLICT (guild_id) DO UPDATE SET ${setClauses}`,
    values
  );
}

function hasRoleIcons(guild) {
  return guild.features.includes(GuildFeature.RoleIcons);
}

function hasEnhancedColors(guild) {
  return guild.features.includes(GuildFeature.EnhancedRoleColors);
}

async function buildConfigEmbed(guild, cfg, saved = false) {
  const E = (n) => getEmoji(n) || "";
  const vipRole = cfg?.vip_role_id ? guild.roles.cache.get(cfg.vip_role_id) : null;
  const colors = cfg?.allowed_colors?.length > 0 ? cfg.allowed_colors : SAFE_PALETTE;

  const iconSupported = hasRoleIcons(guild);
  const gradientSupported = hasEnhancedColors(guild);

  const colorList = colors.slice(0, 10)
    .map(c => `\`${c.hex}\` ${c.name}`)
    .join("\n") + (colors.length > 10 ? `\n*...e mais ${colors.length - 10} cores*` : "");

  const gradientList = GRADIENT_PALETTE.slice(0, 5)
    .map(g => `${g.name}: \`${g.hex1}\` → \`${g.hex2}\``)
    .join("\n") + `\n*...e mais ${GRADIENT_PALETTE.length - 5} degradês*`;

  return new EmbedBuilder()
    .setColor(saved ? 0x57F287 : 0x9B59B6)
    .setAuthor({
      name: saved
        ? `✅ Configuração salva — ${guild.name}`
        : `⚙️ Configuração VIP — ${guild.name}`,
      iconURL: guild.iconURL({ size: 64 }) || undefined
    })
    .setThumbnail(guild.iconURL({ size: 128 }) || null)
    .setDescription(
      `${E("vipconfig")} Configure o sistema de **Cargo VIP** do servidor.\n` +
      `Membros com o cargo qualificador poderão usar \`/meuvip\` para personalizar seu cargo.`
    )
    .addFields(
      {
        name: `${E("vip") || "👑"} Cargo Qualificador`,
        value: vipRole ? `${vipRole} — \`${vipRole.name}\`` : "❌ Não definido",
        inline: false
      },
      {
        name: "✏️ Nome Customizado",
        value: cfg?.allow_custom_name === false ? "❌ Desativado" : "✅ Ativado",
        inline: true
      },
      {
        name: "🖼️ Ícone de Cargo",
        value: (cfg?.allow_custom_icon === false ? "❌ Desativado" : "✅ Ativado") +
          (iconSupported ? "" : "\n> ⚠️ Servidor sem Nível 2"),
        inline: true
      },
      {
        name: "🌈 Cores Degradê",
        value: (cfg?.allow_gradient === false ? "❌ Desativado" : "✅ Ativado") +
          (gradientSupported ? "" : "\n> ⚠️ Servidor sem Nível 2"),
        inline: true
      },
      {
        name: `${E("palette") || "🎨"} Cores Sólidas (${colors.length})`,
        value: colorList,
        inline: false
      },
      {
        name: `🌈 Degradês Disponíveis`,
        value: cfg?.allow_gradient === false
          ? "❌ Desativado — ative com o botão **Toggle Degradê**"
          : (gradientSupported
            ? gradientList
            : `⚠️ Requer **Nível 2** de Boost (7+ impulsos)\n${gradientList}`),
        inline: false
      }
    )
    .setFooter({ text: saved ? "Tudo salvo com sucesso!" : "Use os botões abaixo para configurar • /vipconfig" })
    .setTimestamp();
}

function buildMainButtons(cfg) {
  const E = (n) => getEmoji(n);
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("vipconfig_set_role")
        .setLabel("Definir Cargo VIP")
        .setStyle(ButtonStyle.Primary)
        .setEmoji(E("vip") || "👑"),
      new ButtonBuilder()
        .setCustomId("vipconfig_toggle_name")
        .setLabel(cfg?.allow_custom_name === false ? "Ativar Nome" : "Desativar Nome")
        .setStyle(cfg?.allow_custom_name === false ? ButtonStyle.Success : ButtonStyle.Secondary)
        .setEmoji("✏️"),
      new ButtonBuilder()
        .setCustomId("vipconfig_toggle_icon")
        .setLabel(cfg?.allow_custom_icon === false ? "Ativar Ícone" : "Desativar Ícone")
        .setStyle(cfg?.allow_custom_icon === false ? ButtonStyle.Success : ButtonStyle.Secondary)
        .setEmoji("🖼️"),
      new ButtonBuilder()
        .setCustomId("vipconfig_toggle_gradient")
        .setLabel(cfg?.allow_gradient === false ? "Ativar Degradê" : "Desativar Degradê")
        .setStyle(cfg?.allow_gradient === false ? ButtonStyle.Success : ButtonStyle.Secondary)
        .setEmoji("🌈")
    ),
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("vipconfig_add_color")
        .setLabel("Adicionar Cor")
        .setStyle(ButtonStyle.Success)
        .setEmoji("➕"),
      new ButtonBuilder()
        .setCustomId("vipconfig_remove_color")
        .setLabel("Remover Cor")
        .setStyle(ButtonStyle.Danger)
        .setEmoji("➖"),
      new ButtonBuilder()
        .setCustomId("vipconfig_reset_colors")
        .setLabel("Restaurar Paleta")
        .setStyle(ButtonStyle.Secondary)
        .setEmoji(E("palette") || "🎨"),
      new ButtonBuilder()
        .setCustomId("vipconfig_save")
        .setLabel("Salvar")
        .setStyle(ButtonStyle.Success)
        .setEmoji(E("success") || "✅")
    )
  ];
}

function buildSelectRow(select) {
  return [
    new ActionRowBuilder().addComponents(select),
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("vipconfig_cancel")
        .setLabel("Cancelar")
        .setStyle(ButtonStyle.Secondary)
        .setEmoji("↩️")
    )
  ];
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("vipconfig")
    .setDescription("⚙️ [Admin] Configurar o sistema de cargo VIP do servidor")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  async execute(interaction) {
    await interaction.deferReply({ flags: 64 });
    const cfg = await getConfig(interaction.guild.id);
    const embed = await buildConfigEmbed(interaction.guild, cfg);
    await interaction.editReply({ embeds: [embed], components: buildMainButtons(cfg) });
  },

  async handleButton(interaction) {
    const id = interaction.customId;
    if (!id.startsWith("vipconfig_")) return false;

    const E = (n) => getEmoji(n) || "";

    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({ content: `${E("error")} | Você precisa da permissão **Gerenciar Servidor**.`, flags: 64 });
    }

    const guildId = interaction.guild.id;
    console.log(`[VipConfig] handleButton: id=${id} guild=${guildId}`);

    try {
      // ─── CANCELAR ───
      if (id === "vipconfig_cancel") {
        const cfg = await getConfig(guildId);
        await safeUpdate(interaction, { embeds: [await buildConfigEmbed(interaction.guild, cfg)], components: buildMainButtons(cfg) });
        return true;
      }

      // ─── SALVAR ───
      if (id === "vipconfig_save") {
        const cfg = await getConfig(guildId);
        await safeUpdate(interaction, { embeds: [await buildConfigEmbed(interaction.guild, cfg, true)], components: buildMainButtons(cfg) });
        return true;
      }

      // ─── DEFINIR CARGO VIP ───
      if (id === "vipconfig_set_role") {
        const modal = new ModalBuilder()
          .setCustomId("vipconfig_modal_role")
          .setTitle("Definir Cargo VIP")
          .addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId("role_id")
                .setLabel("ID do cargo que qualifica como VIP")
                .setPlaceholder("Clique com botão direito no cargo → Copiar ID")
                .setStyle(TextInputStyle.Short)
                .setRequired(true)
                .setMaxLength(20)
            )
          );
        return interaction.showModal(modal);
      }

      // ─── TOGGLE NOME ───
      if (id === "vipconfig_toggle_name") {
        const cfg = await getConfig(guildId);
        const current = cfg?.allow_custom_name !== false;
        await upsertConfig(guildId, { allow_custom_name: !current });
        const newCfg = await getConfig(guildId);
        await safeUpdate(interaction, {
          embeds: [await buildConfigEmbed(interaction.guild, newCfg)],
          components: buildMainButtons(newCfg)
        });
        return true;
      }

      // ─── TOGGLE ÍCONE ───
      if (id === "vipconfig_toggle_icon") {
        const cfg = await getConfig(guildId);
        const current = cfg?.allow_custom_icon !== false;
        await upsertConfig(guildId, { allow_custom_icon: !current });
        const newCfg = await getConfig(guildId);
        await safeUpdate(interaction, {
          embeds: [await buildConfigEmbed(interaction.guild, newCfg)],
          components: buildMainButtons(newCfg)
        });
        return true;
      }

      // ─── TOGGLE DEGRADÊ ───
      if (id === "vipconfig_toggle_gradient") {
        const cfg = await getConfig(guildId);
        const current = cfg?.allow_gradient !== false;
        await upsertConfig(guildId, { allow_gradient: !current });
        const newCfg = await getConfig(guildId);
        await safeUpdate(interaction, {
          embeds: [await buildConfigEmbed(interaction.guild, newCfg)],
          components: buildMainButtons(newCfg)
        });
        return true;
      }

      // ─── RESTAURAR PALETA ───
      if (id === "vipconfig_reset_colors") {
        await upsertConfig(guildId, { allowed_colors: "[]" });
        const newCfg = await getConfig(guildId);
        await safeUpdate(interaction, {
          embeds: [await buildConfigEmbed(interaction.guild, newCfg)],
          components: buildMainButtons(newCfg)
        });
        return true;
      }

      // ─── ADICIONAR COR ───
      if (id === "vipconfig_add_color") {
        const cfg = await getConfig(guildId);
        const active = cfg?.allowed_colors || [];
        const activeHexes = active.map(c => c.hex);
        const available = SAFE_PALETTE.filter(c => !activeHexes.includes(c.hex));

        if (available.length === 0) {
          const embed = (await buildConfigEmbed(interaction.guild, cfg))
            .setDescription(`${E("info")} Todas as cores da paleta já estão adicionadas.\nUse **Remover Cor** para liberar espaço.`);
          await safeUpdate(interaction, { embeds: [embed], components: buildMainButtons(cfg) });
          return true;
        }

        const select = new StringSelectMenuBuilder()
          .setCustomId("vipconfig_select_add_color")
          .setPlaceholder("🎨 Escolha a cor para adicionar à paleta")
          .addOptions(available.slice(0, 25).map(c => ({
            label: c.name,
            description: c.hex,
            value: `add_${c.hex.replace("#", "")}`
          })));

        const embed = (await buildConfigEmbed(interaction.guild, cfg))
          .setDescription(`${E("palette") || "🎨"} **Escolha a cor para adicionar à paleta:**\nSão ${available.length} cores disponíveis.`);
        await safeUpdate(interaction, { embeds: [embed], components: buildSelectRow(select) });
        return true;
      }

      // ─── REMOVER COR ───
      if (id === "vipconfig_remove_color") {
        const cfg = await getConfig(guildId);
        const colors = cfg?.allowed_colors?.length > 0 ? cfg.allowed_colors : SAFE_PALETTE;

        if (colors.length === 0) {
          await safeUpdate(interaction, {
            embeds: [await buildConfigEmbed(interaction.guild, cfg)],
            components: buildMainButtons(cfg)
          });
          return true;
        }

        const select = new StringSelectMenuBuilder()
          .setCustomId("vipconfig_select_remove_color")
          .setPlaceholder("Escolha a cor para remover")
          .addOptions(colors.slice(0, 25).map((c, i) => ({
            label: c.name,
            description: c.hex,
            value: `remove_color_${i}`
          })));

        const embed = (await buildConfigEmbed(interaction.guild, cfg))
          .setDescription(`${E("error") || "❌"} **Escolha a cor para remover da paleta:**\nEssa cor deixará de estar disponível para os membros VIP.`);
        await safeUpdate(interaction, { embeds: [embed], components: buildSelectRow(select) });
        return true;
      }

    } catch (e) {
      console.error(`[VipConfig] ERRO handleButton(${id}):`, e.message, e.stack);
      try {
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: `${getEmoji("error") || "❌"} | Erro inesperado: ${e.message}`, flags: 64 });
        } else {
          await interaction.followUp({ content: `${getEmoji("error") || "❌"} | Erro inesperado: ${e.message}`, flags: 64 });
        }
      } catch (_) {}
    }

    return false;
  },

  async handleModal(interaction) {
    const id = interaction.customId;
    if (!id.startsWith("vipconfig_modal_")) return false;

    const E = (n) => getEmoji(n) || "";
    const guildId = interaction.guild.id;

    if (id === "vipconfig_modal_role") {
      console.log(`[VipConfig] handleModal role: guild=${guildId}`);
      try {
        const roleId = interaction.fields.getTextInputValue("role_id").trim();
        const role = interaction.guild.roles.cache.get(roleId)
          || await interaction.guild.roles.fetch(roleId).catch(() => null);

        if (!role) {
          await interaction.reply({
            content: `${E("error")} | Cargo não encontrado. Verifique o ID.\n> Dica: botão direito no cargo → **Copiar ID**.`,
            flags: 64
          });
          return true;
        }

        await upsertConfig(guildId, { vip_role_id: roleId });
        const newCfg = await getConfig(guildId);
        await safeUpdate(interaction, {
          embeds: [await buildConfigEmbed(interaction.guild, newCfg)],
          components: buildMainButtons(newCfg)
        });
        await interaction.followUp({
          content: `${E("success")} | Cargo VIP definido: ${role}\nMembros com esse cargo podem usar \`/meuvip\`.`,
          flags: 64
        });
      } catch (e) {
        console.error(`[VipConfig] ERRO handleModal:`, e.message, e.stack);
        try { await interaction.reply({ content: `${E("error")} | Erro: ${e.message}`, flags: 64 }); } catch (_) {}
      }
      return true;
    }

    return false;
  },

  async handleSelect(interaction) {
    if (!interaction.customId.startsWith("vipconfig_select_")) return false;

    const E = (n) => getEmoji(n) || "";
    const guildId = interaction.guild.id;
    console.log(`[VipConfig] handleSelect: id=${interaction.customId} guild=${guildId}`);

    try {
      // ─── ADICIONAR COR ───
      if (interaction.customId === "vipconfig_select_add_color") {
        const hexRaw = interaction.values[0].replace("add_", "");
        const hex = "#" + hexRaw.toUpperCase();
        const found = SAFE_PALETTE.find(c => c.hex === hex);

        const cfg = await getConfig(guildId);
        const colors = cfg?.allowed_colors?.length > 0 ? [...cfg.allowed_colors] : [];
        if (!colors.some(c => c.hex === hex)) colors.push(found || { name: hex, hex });

        await upsertConfig(guildId, { allowed_colors: JSON.stringify(colors) });
        console.log(`[VipConfig] cor adicionada: ${hex}, total=${colors.length}`);

        const newCfg = await getConfig(guildId);
        await safeUpdate(interaction, {
          embeds: [await buildConfigEmbed(interaction.guild, newCfg)],
          components: buildMainButtons(newCfg)
        });
        await interaction.followUp({
          content: `${E("success")} | Cor **${found?.name || hex}** (\`${hex}\`) adicionada à paleta!`,
          flags: 64
        });
        return true;
      }

      // ─── REMOVER COR ───
      if (interaction.customId === "vipconfig_select_remove_color") {
        const idx = parseInt(interaction.values[0].replace("remove_color_", ""));
        const cfg = await getConfig(guildId);
        const colors = cfg?.allowed_colors?.length > 0 ? [...cfg.allowed_colors] : [...SAFE_PALETTE];
        const removed = colors[idx];
        colors.splice(idx, 1);

        await upsertConfig(guildId, { allowed_colors: JSON.stringify(colors) });
        console.log(`[VipConfig] cor removida: ${removed?.hex}, total=${colors.length}`);

        const newCfg = await getConfig(guildId);
        await safeUpdate(interaction, {
          embeds: [await buildConfigEmbed(interaction.guild, newCfg)],
          components: buildMainButtons(newCfg)
        });
        await interaction.followUp({
          content: `${E("success")} | Cor **${removed?.name || removed?.hex}** removida da paleta.`,
          flags: 64
        });
        return true;
      }

    } catch (e) {
      console.error(`[VipConfig] ERRO handleSelect(${interaction.customId}):`, e.message, e.stack);
      try {
        if (!interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: `${getEmoji("error") || "❌"} | Erro inesperado: ${e.message}`, flags: 64 });
        } else {
          await interaction.followUp({ content: `${getEmoji("error") || "❌"} | Erro inesperado: ${e.message}`, flags: 64 });
        }
      } catch (_) {}
    }

    return false;
  }
};
