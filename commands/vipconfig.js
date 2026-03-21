const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder,
  ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle,
  PermissionFlagsBits, StringSelectMenuBuilder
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

async function getConfig(guildId) {
  const r = await pool.query("SELECT * FROM vip_role_config WHERE guild_id = $1", [guildId]);
  if (!r.rows[0]) return null;
  const cfg = r.rows[0];
  try { cfg.allowed_colors = JSON.parse(cfg.allowed_colors || "[]"); } catch { cfg.allowed_colors = []; }
  return cfg;
}

async function buildConfigEmbed(guild, cfg) {
  const vipRole = cfg?.vip_role_id ? guild.roles.cache.get(cfg.vip_role_id) : null;
  const colors = cfg?.allowed_colors?.length > 0 ? cfg.allowed_colors : DEFAULT_COLORS;

  return new EmbedBuilder()
    .setColor(0x9B59B6)
    .setTitle(`${getEmoji("vip") || "⭐"} | Configuração do Cargo VIP — ${guild.name}`)
    .setThumbnail(guild.iconURL({ size: 128 }))
    .addFields(
      {
        name: "👑 Cargo VIP (qualificador)",
        value: vipRole ? `${vipRole} \`${vipRole.id}\`` : "❌ Não definido — use **Definir Cargo VIP**",
        inline: false
      },
      {
        name: "✏️ Nome Customizado",
        value: cfg?.allow_custom_name ? "✅ Ativado" : "❌ Desativado",
        inline: true
      },
      {
        name: "🎨 Cores Disponíveis",
        value: colors.map(c => `\`${c.hex}\` ${c.name}`).slice(0, 10).join("\n") +
          (colors.length > 10 ? `\n... e mais ${colors.length - 10}` : ""),
        inline: false
      }
    )
    .setFooter({ text: "Membros com o cargo VIP poderão usar /meuvip" })
    .setTimestamp();
}

function buildConfigButtons(cfg) {
  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("vipconfig_set_role")
      .setLabel("Definir Cargo VIP")
      .setStyle(ButtonStyle.Primary)
      .setEmoji("👑"),
    new ButtonBuilder()
      .setCustomId("vipconfig_toggle_name")
      .setLabel(cfg?.allow_custom_name ? "Desativar Nome Custom" : "Ativar Nome Custom")
      .setStyle(cfg?.allow_custom_name ? ButtonStyle.Danger : ButtonStyle.Success)
      .setEmoji("✏️"),
    new ButtonBuilder()
      .setCustomId("vipconfig_reset_colors")
      .setLabel("Usar Cores Padrão")
      .setStyle(ButtonStyle.Secondary)
      .setEmoji("🎨")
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

    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
      return interaction.reply({ content: `${getEmoji("error")} | Você precisa da permissão **Gerenciar Servidor**.`, flags: 64 });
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
              .setLabel("ID do Cargo VIP (qualificador)")
              .setPlaceholder("Cole o ID do cargo aqui (ex: 1234567890123456789)")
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
      const newVal = !(cfg?.allow_custom_name ?? true);
      await pool.query(
        `INSERT INTO vip_role_config (guild_id, allow_custom_name)
         VALUES ($1, $2)
         ON CONFLICT (guild_id) DO UPDATE SET allow_custom_name = $2`,
        [guildId, newVal]
      );
      const newCfg = await getConfig(guildId);
      const embed = await buildConfigEmbed(interaction.guild, newCfg);
      const rows = buildConfigButtons(newCfg);
      await interaction.editReply({ embeds: [embed], components: rows });
      return true;
    }

    // ─── RESETAR CORES PADRÃO ───
    if (id === "vipconfig_reset_colors") {
      await interaction.deferUpdate();
      await pool.query(
        `INSERT INTO vip_role_config (guild_id, allowed_colors)
         VALUES ($1, '[]')
         ON CONFLICT (guild_id) DO UPDATE SET allowed_colors = '[]'`,
        [guildId]
      );
      const newCfg = await getConfig(guildId);
      const embed = await buildConfigEmbed(interaction.guild, newCfg);
      const rows = buildConfigButtons(newCfg);
      await interaction.editReply({ embeds: [embed], components: rows });
      return true;
    }

    // ─── ADICIONAR COR ───
    if (id === "vipconfig_add_color") {
      const modal = new ModalBuilder()
        .setCustomId("vipconfig_modal_add_color")
        .setTitle("Adicionar Cor")
        .addComponents(
          new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId("color_name")
              .setLabel("Nome da cor")
              .setPlaceholder("Ex: Roxo Neon")
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setMaxLength(30)
          ),
          new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId("color_hex")
              .setLabel("Código HEX da cor")
              .setPlaceholder("Ex: #9B59B6")
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setMaxLength(7)
          )
        );
      return interaction.showModal(modal);
    }

    // ─── REMOVER COR ───
    if (id === "vipconfig_remove_color") {
      const cfg = await getConfig(guildId);
      const colors = cfg?.allowed_colors?.length > 0 ? cfg.allowed_colors : DEFAULT_COLORS;

      if (colors.length === 0) {
        return interaction.reply({ content: `${getEmoji("info")} | Não há cores para remover.`, flags: 64 });
      }

      const options = colors.slice(0, 25).map((c, i) => ({
        label: c.name.replace(/[^\w\s]/g, "").trim() || `Cor ${i + 1}`,
        description: c.hex,
        value: `remove_color_${i}`
      }));

      const select = new StringSelectMenuBuilder()
        .setCustomId("vipconfig_select_remove_color")
        .setPlaceholder("Escolha a cor para remover")
        .addOptions(options);

      await interaction.reply({
        content: "Selecione a cor que deseja remover:",
        components: [new ActionRowBuilder().addComponents(select)],
        flags: 64
      });
      return true;
    }

    return false;
  },

  async handleModal(interaction) {
    const id = interaction.customId;
    if (!id.startsWith("vipconfig_modal_")) return false;

    const guildId = interaction.guild.id;

    // ─── MODAL DEFINIR CARGO ───
    if (id === "vipconfig_modal_role") {
      await interaction.deferUpdate();
      const roleId = interaction.fields.getTextInputValue("role_id").trim();
      const role = interaction.guild.roles.cache.get(roleId);

      if (!role) {
        await interaction.followUp({ content: `${getEmoji("error")} | Cargo não encontrado. Verifique o ID e tente novamente.`, flags: 64 });
        return true;
      }

      await pool.query(
        `INSERT INTO vip_role_config (guild_id, vip_role_id)
         VALUES ($1, $2)
         ON CONFLICT (guild_id) DO UPDATE SET vip_role_id = $2`,
        [guildId, roleId]
      );

      const newCfg = await getConfig(guildId);
      const embed = await buildConfigEmbed(interaction.guild, newCfg);
      const rows = buildConfigButtons(newCfg);
      await interaction.editReply({ embeds: [embed], components: rows });
      await interaction.followUp({ content: `${getEmoji("success")} | Cargo VIP definido: ${role}`, flags: 64 });
      return true;
    }

    // ─── MODAL ADICIONAR COR ───
    if (id === "vipconfig_modal_add_color") {
      await interaction.deferUpdate();
      const name = interaction.fields.getTextInputValue("color_name").trim();
      let hex = interaction.fields.getTextInputValue("color_hex").trim().toUpperCase();

      if (!hex.startsWith("#")) hex = "#" + hex;
      if (!/^#[0-9A-F]{6}$/.test(hex)) {
        await interaction.followUp({ content: `${getEmoji("error")} | HEX inválido. Use o formato \`#RRGGBB\` (ex: \`#9B59B6\`).`, flags: 64 });
        return true;
      }

      const cfg = await getConfig(guildId);
      const colors = cfg?.allowed_colors || [];
      if (colors.some(c => c.hex === hex)) {
        await interaction.followUp({ content: `${getEmoji("info")} | Essa cor já está na lista.`, flags: 64 });
        return true;
      }
      if (colors.length >= 25) {
        await interaction.followUp({ content: `${getEmoji("error")} | Limite de 25 cores atingido.`, flags: 64 });
        return true;
      }

      colors.push({ name, hex });
      await pool.query(
        `UPDATE vip_role_config SET allowed_colors = $1 WHERE guild_id = $2`,
        [JSON.stringify(colors), guildId]
      );

      const newCfg = await getConfig(guildId);
      const embed = await buildConfigEmbed(interaction.guild, newCfg);
      const rows = buildConfigButtons(newCfg);
      await interaction.editReply({ embeds: [embed], components: rows });
      await interaction.followUp({ content: `${getEmoji("success")} | Cor **${name}** (\`${hex}\`) adicionada!`, flags: 64 });
      return true;
    }

    return false;
  },

  async handleSelect(interaction) {
    if (!interaction.customId.startsWith("vipconfig_select_")) return false;

    const guildId = interaction.guild.id;

    // ─── REMOVER COR SELECIONADA ───
    if (interaction.customId === "vipconfig_select_remove_color") {
      await interaction.deferUpdate();
      const idx = parseInt(interaction.values[0].replace("remove_color_", ""));
      const cfg = await getConfig(guildId);
      const colors = cfg?.allowed_colors?.length > 0 ? cfg.allowed_colors : DEFAULT_COLORS;
      const removed = colors[idx];
      colors.splice(idx, 1);

      await pool.query(
        `UPDATE vip_role_config SET allowed_colors = $1 WHERE guild_id = $2`,
        [JSON.stringify(colors), guildId]
      );

      await interaction.editReply({ content: `${getEmoji("success")} | Cor **${removed?.name}** removida!`, components: [] });
      return true;
    }

    return false;
  }
};
