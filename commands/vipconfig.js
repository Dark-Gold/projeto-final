const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder,
  ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle,
  PermissionFlagsBits, StringSelectMenuBuilder
} = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const { Pool } = require("pg");

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// Paleta segura — sem preto/branco puro, todas visíveis no tema escuro do Discord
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

async function getConfig(guildId) {
  const r = await pool.query("SELECT * FROM vip_role_config WHERE guild_id = $1", [guildId]);
  if (!r.rows[0]) return null;
  const cfg = r.rows[0];
  try { cfg.allowed_colors = JSON.parse(cfg.allowed_colors || "[]"); } catch { cfg.allowed_colors = []; }
  return cfg;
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

async function buildConfigEmbed(guild, cfg) {
  const E = (n) => getEmoji(n) || "";
  const vipRole = cfg?.vip_role_id ? guild.roles.cache.get(cfg.vip_role_id) : null;

  const colors = cfg?.allowed_colors?.length > 0 ? cfg.allowed_colors : SAFE_PALETTE;
  const colorList = colors.slice(0, 12)
    .map(c => `\`${c.hex}\` ${c.name}`)
    .join("\n") + (colors.length > 12 ? `\n*...e mais ${colors.length - 12} cores*` : "");

  const embed = new EmbedBuilder()
    .setColor(0x9B59B6)
    .setAuthor({
      name: `⚙️ Configuração VIP — ${guild.name}`,
      iconURL: guild.iconURL({ size: 64 }) || undefined
    })
    .setThumbnail(guild.iconURL({ size: 128 }) || null)
    .setDescription(
      `${E("vipconfig")} Configure o sistema de **Cargo VIP** do seu servidor.\n` +
      `Membros com o cargo qualificador poderão usar \`/meuvip\` para personalizar seu próprio cargo.`
    )
    .addFields(
      {
        name: `${E("vip") || "👑"} Cargo Qualificador`,
        value: vipRole
          ? `${vipRole} — \`${vipRole.name}\``
          : "❌ Não definido",
        inline: false
      },
      {
        name: "✏️ Nome Customizado",
        value: cfg?.allow_custom_name === false ? "❌ Desativado" : "✅ Ativado",
        inline: true
      },
      {
        name: `${E("palette") || "🎨"} Paleta Ativa`,
        value: colors.length === SAFE_PALETTE.length && cfg?.allowed_colors?.length === 0
          ? "🔄 Paleta padrão (25 cores)"
          : `📋 ${colors.length} cor${colors.length !== 1 ? "es" : ""} configurada${colors.length !== 1 ? "s" : ""}`,
        inline: true
      },
      {
        name: `${E("palette") || "🎨"} Cores Disponíveis`,
        value: colorList,
        inline: false
      }
    )
    .setFooter({ text: "Use os botões abaixo para configurar • /vipconfig" })
    .setTimestamp();

  return embed;
}

function buildConfigButtons(cfg) {
  const E = (n) => getEmoji(n);
  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("vipconfig_set_role")
      .setLabel("Definir Cargo VIP")
      .setStyle(ButtonStyle.Primary)
      .setEmoji(E("vip") || "👑"),
    new ButtonBuilder()
      .setCustomId("vipconfig_toggle_name")
      .setLabel(cfg?.allow_custom_name === false ? "Ativar Nome Custom" : "Desativar Nome Custom")
      .setStyle(cfg?.allow_custom_name === false ? ButtonStyle.Success : ButtonStyle.Secondary)
      .setEmoji("✏️"),
    new ButtonBuilder()
      .setCustomId("vipconfig_reset_colors")
      .setLabel("Restaurar Paleta Padrão")
      .setStyle(ButtonStyle.Secondary)
      .setEmoji(E("palette") || "🎨")
  );
  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("vipconfig_add_color")
      .setLabel("Adicionar Cor")
      .setStyle(ButtonStyle.Success)
      .setEmoji("➕"),
    new ButtonBuilder()
      .setCustomId("vipconfig_remove_color")
      .setLabel("Remover Cor")
      .setStyle(ButtonStyle.Danger)
      .setEmoji("➖")
  );
  return [row1, row2];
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
    const rows = buildConfigButtons(cfg);
    await interaction.editReply({ embeds: [embed], components: rows });
  },

  async handleButton(interaction) {
    const id = interaction.customId;
    if (!id.startsWith("vipconfig_")) return false;

    const E = (n) => getEmoji(n) || "";

    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({
        content: `${E("error")} | Você precisa da permissão **Gerenciar Servidor** para isso.`,
        flags: 64
      });
    }

    const guildId = interaction.guild.id;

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

    // ─── TOGGLE NOME CUSTOMIZADO ───
    if (id === "vipconfig_toggle_name") {
      await interaction.deferUpdate();
      const cfg = await getConfig(guildId);
      const current = cfg?.allow_custom_name !== false;
      await upsertConfig(guildId, { allow_custom_name: !current });
      const newCfg = await getConfig(guildId);
      const embed = await buildConfigEmbed(interaction.guild, newCfg);
      const rows = buildConfigButtons(newCfg);
      await interaction.editReply({ embeds: [embed], components: rows });
      return true;
    }

    // ─── RESTAURAR PALETA PADRÃO ───
    if (id === "vipconfig_reset_colors") {
      await interaction.deferUpdate();
      await upsertConfig(guildId, { allowed_colors: "[]" });
      const newCfg = await getConfig(guildId);
      const embed = await buildConfigEmbed(interaction.guild, newCfg);
      const rows = buildConfigButtons(newCfg);
      await interaction.editReply({ embeds: [embed], components: rows });
      await interaction.followUp({ content: `${E("success")} | Paleta restaurada para o padrão (${SAFE_PALETTE.length} cores).`, flags: 64 });
      return true;
    }

    // ─── ADICIONAR COR — select da paleta segura ───
    if (id === "vipconfig_add_color") {
      const cfg = await getConfig(guildId);
      const active = cfg?.allowed_colors || [];
      const activeHexes = active.map(c => c.hex);

      // mostra só as que ainda não estão na lista
      const available = SAFE_PALETTE.filter(c => !activeHexes.includes(c.hex));
      if (available.length === 0) {
        return interaction.reply({
          content: `${E("info")} | Todas as cores da paleta já estão adicionadas.`,
          flags: 64
        });
      }

      const options = available.slice(0, 25).map(c => ({
        label: `${c.name}`,
        description: c.hex,
        value: `add_${c.hex.replace("#", "")}`
      }));

      const select = new StringSelectMenuBuilder()
        .setCustomId("vipconfig_select_add_color")
        .setPlaceholder(`${E("palette") || "🎨"} Escolha uma cor para adicionar`)
        .addOptions(options);

      return interaction.reply({
        content: `${E("palette") || "🎨"} **Adicionar cor à paleta do servidor:**\nEscolha uma das cores pré-aprovadas abaixo:`,
        components: [new ActionRowBuilder().addComponents(select)],
        flags: 64
      });
    }

    // ─── REMOVER COR ───
    if (id === "vipconfig_remove_color") {
      const cfg = await getConfig(guildId);
      const colors = cfg?.allowed_colors?.length > 0 ? cfg.allowed_colors : SAFE_PALETTE;

      if (colors.length === 0) {
        return interaction.reply({ content: `${E("info")} | Não há cores para remover.`, flags: 64 });
      }

      const options = colors.slice(0, 25).map((c, i) => ({
        label: `${c.name}`,
        description: c.hex,
        value: `remove_color_${i}`
      }));

      const select = new StringSelectMenuBuilder()
        .setCustomId("vipconfig_select_remove_color")
        .setPlaceholder("Escolha a cor para remover")
        .addOptions(options);

      return interaction.reply({
        content: "Selecione a cor que deseja remover da paleta:",
        components: [new ActionRowBuilder().addComponents(select)],
        flags: 64
      });
    }

    return false;
  },

  async handleModal(interaction) {
    const id = interaction.customId;
    if (!id.startsWith("vipconfig_modal_")) return false;

    const E = (n) => getEmoji(n) || "";
    const guildId = interaction.guild.id;

    // ─── MODAL DEFINIR CARGO ───
    if (id === "vipconfig_modal_role") {
      await interaction.deferUpdate();
      const roleId = interaction.fields.getTextInputValue("role_id").trim();
      const role = interaction.guild.roles.cache.get(roleId)
        || await interaction.guild.roles.fetch(roleId).catch(() => null);

      if (!role) {
        await interaction.followUp({
          content: `${E("error")} | Cargo não encontrado. Verifique o ID e tente novamente.\n> Dica: clique com botão direito no cargo → **Copiar ID**.`,
          flags: 64
        });
        return true;
      }

      await upsertConfig(guildId, { vip_role_id: roleId });

      const newCfg = await getConfig(guildId);
      const embed = await buildConfigEmbed(interaction.guild, newCfg);
      const rows = buildConfigButtons(newCfg);
      await interaction.editReply({ embeds: [embed], components: rows });
      await interaction.followUp({
        content: `${E("success")} | Cargo VIP definido: ${role}\nMembros com esse cargo podem usar \`/meuvip\`.`,
        flags: 64
      });
      return true;
    }

    return false;
  },

  async handleSelect(interaction) {
    if (!interaction.customId.startsWith("vipconfig_select_")) return false;

    const E = (n) => getEmoji(n) || "";
    const guildId = interaction.guild.id;

    // ─── ADICIONAR COR SELECIONADA ───
    if (interaction.customId === "vipconfig_select_add_color") {
      await interaction.deferUpdate();
      const hexRaw = interaction.values[0].replace("add_", "");
      const hex = "#" + hexRaw.toUpperCase();
      const found = SAFE_PALETTE.find(c => c.hex === hex);

      const cfg = await getConfig(guildId);
      const colors = cfg?.allowed_colors?.length > 0 ? [...cfg.allowed_colors] : [...SAFE_PALETTE.filter(c => c.hex !== hex)];
      if (!colors.some(c => c.hex === hex)) colors.push(found || { name: hex, hex });

      await upsertConfig(guildId, { allowed_colors: JSON.stringify(colors) });

      const newCfg = await getConfig(guildId);
      const embed = await buildConfigEmbed(interaction.guild, newCfg);
      const rows = buildConfigButtons(newCfg);
      await interaction.editReply({ embeds: [embed], components: rows });
      await interaction.followUp({
        content: `${E("success")} | Cor **${found?.name || hex}** (\`${hex}\`) adicionada à paleta!`,
        flags: 64
      });
      return true;
    }

    // ─── REMOVER COR SELECIONADA ───
    if (interaction.customId === "vipconfig_select_remove_color") {
      await interaction.deferUpdate();
      const idx = parseInt(interaction.values[0].replace("remove_color_", ""));
      const cfg = await getConfig(guildId);
      const colors = cfg?.allowed_colors?.length > 0 ? [...cfg.allowed_colors] : [...SAFE_PALETTE];
      const removed = colors[idx];
      colors.splice(idx, 1);

      await upsertConfig(guildId, { allowed_colors: JSON.stringify(colors) });

      const newCfg = await getConfig(guildId);
      const embed = await buildConfigEmbed(interaction.guild, newCfg);
      const rows = buildConfigButtons(newCfg);
      await interaction.editReply({ embeds: [embed], components: rows });
      await interaction.followUp({
        content: `${E("success")} | Cor **${removed?.name || removed?.hex}** removida da paleta.`,
        flags: 64
      });
      return true;
    }

    return false;
  }
};
