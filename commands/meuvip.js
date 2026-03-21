const {
  SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder,
  ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle,
  StringSelectMenuBuilder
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

async function buildUserPanel(guild, member, cfg, customRole, saved = false) {
  const E = (n) => getEmoji(n) || "";
  const role = customRole?.role_id ? guild.roles.cache.get(customRole.role_id) : null;
  const currentColor = customRole?.role_color || "#9B59B6";
  const colors = cfg?.allowed_colors?.length > 0 ? cfg.allowed_colors : SAFE_PALETTE;

  const embed = new EmbedBuilder()
    .setColor(saved ? 0x57F287 : hexToInt(currentColor))
    .setAuthor({
      name: `${member.user.username} — Cargo VIP`,
      iconURL: member.user.displayAvatarURL({ size: 64 })
    })
    .setThumbnail(member.user.displayAvatarURL({ size: 128 }));

  if (!role) {
    embed
      .setDescription(
        `${E("meuvip") || "👑"} **Bem-vindo ao sistema de Cargo VIP!**\n\n` +
        `Você tem o cargo qualificador — agora é só criar seu cargo personalizado.\n` +
        `Ele aparecerá no servidor com a cor e o nome que você escolher!`
      )
      .addFields(
        {
          name: "✨ O que você pode fazer",
          value:
            `${E("palette") || "🎨"} Escolher uma cor exclusiva\n` +
            (cfg?.allow_custom_name !== false ? `✏️ Definir um nome personalizado\n` : "") +
            `🎭 Ter seu próprio cargo único no servidor`,
          inline: false
        },
        {
          name: `${E("palette") || "🎨"} Paleta`,
          value: `**${colors.length}** cores disponíveis`,
          inline: true
        }
      )
      .setFooter({ text: "Clique em Criar Meu Cargo para começar!" });
  } else {
    embed
      .setDescription(
        saved
          ? `${E("success") || "✅"} **Alterações salvas com sucesso!**\nSeu cargo foi atualizado no servidor.`
          : `${E("meuvip") || "👑"} **Seu cargo personalizado está ativo!**\nPersonalize abaixo — mudanças aplicadas imediatamente.`
      )
      .addFields(
        {
          name: "📌 Nome do Cargo",
          value: `${role} — \`${role.name}\``,
          inline: true
        },
        {
          name: `${E("palette") || "🎨"} Cor Atual`,
          value: `\`${currentColor}\``,
          inline: true
        },
        {
          name: `${E("palette") || "🎨"} Cores Disponíveis`,
          value: `**${colors.length}** opções`,
          inline: true
        }
      )
      .setFooter({ text: saved ? "Tudo salvo! ✨" : "Use os botões abaixo para personalizar." });
  }

  return embed;
}

function buildMainButtons(hasRole, allowCustomName) {
  const E = (n) => getEmoji(n);

  if (!hasRole) {
    return [
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("meuvip_create")
          .setLabel("Criar Meu Cargo")
          .setStyle(ButtonStyle.Success)
          .setEmoji("✨")
      )
    ];
  }

  const buttons = [
    new ButtonBuilder()
      .setCustomId("meuvip_change_color")
      .setLabel("Mudar Cor")
      .setStyle(ButtonStyle.Primary)
      .setEmoji(E("palette") || "🎨"),
  ];

  if (allowCustomName !== false) {
    buttons.push(
      new ButtonBuilder()
        .setCustomId("meuvip_change_name")
        .setLabel("Mudar Nome")
        .setStyle(ButtonStyle.Secondary)
        .setEmoji("✏️")
    );
  }

  buttons.push(
    new ButtonBuilder()
      .setCustomId("meuvip_save")
      .setLabel("Salvar")
      .setStyle(ButtonStyle.Success)
      .setEmoji(E("success") || "✅"),
    new ButtonBuilder()
      .setCustomId("meuvip_reset_role")
      .setLabel("Resetar")
      .setStyle(ButtonStyle.Danger)
      .setEmoji("🔄")
  );

  return [new ActionRowBuilder().addComponents(...buttons)];
}

function buildColorSelectRows(colors) {
  const E = (n) => getEmoji(n);
  const select = new StringSelectMenuBuilder()
    .setCustomId("meuvip_select_color")
    .setPlaceholder(`${E("palette") || "🎨"} Escolha sua nova cor`)
    .addOptions(colors.slice(0, 25).map(c => ({
      label: c.name,
      description: c.hex,
      value: `color_${c.hex.replace("#", "")}`
    })));

  return [
    new ActionRowBuilder().addComponents(select),
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("meuvip_cancel")
        .setLabel("Cancelar")
        .setStyle(ButtonStyle.Secondary)
        .setEmoji("↩️")
    )
  ];
}

async function checkVipAccess(interaction, cfg) {
  const E = (n) => getEmoji(n) || "";
  if (!cfg?.vip_role_id) {
    await interaction.reply({ content: `${E("error")} | Sistema VIP não configurado neste servidor.`, flags: 64 });
    return null;
  }
  const member = interaction.guild.members.cache.get(interaction.user.id)
    || await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
  if (!member?.roles.cache.has(cfg.vip_role_id)) {
    const vipRole = interaction.guild.roles.cache.get(cfg.vip_role_id);
    await interaction.reply({
      content: `${E("error")} | Você não tem o cargo VIP necessário.\n> Cargo necessário: ${vipRole || `\`${cfg.vip_role_id}\``}`,
      flags: 64
    });
    return null;
  }
  return member;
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
        content:
          `${E("error")} | O sistema de cargo VIP **não está configurado** neste servidor.\n` +
          `> Um administrador precisa usar \`/vipconfig\` primeiro.`
      });
    }

    const member = interaction.guild.members.cache.get(userId)
      || await interaction.guild.members.fetch(userId).catch(() => null);

    if (!member?.roles.cache.has(cfg.vip_role_id)) {
      const vipRole = interaction.guild.roles.cache.get(cfg.vip_role_id);
      return interaction.editReply({
        content:
          `${E("error")} | Você não tem o cargo VIP necessário.\n` +
          `> Cargo necessário: ${vipRole ? vipRole.toString() : `\`${cfg.vip_role_id}\``}`
      });
    }

    const customRole = await getCustomRole(guildId, userId);
    const hasRole = !!(customRole?.role_id && interaction.guild.roles.cache.has(customRole.role_id));
    const embed = await buildUserPanel(interaction.guild, member, cfg, customRole);
    await interaction.editReply({ embeds: [embed], components: buildMainButtons(hasRole, cfg.allow_custom_name) });
  },

  async handleButton(interaction) {
    const id = interaction.customId;
    if (!id.startsWith("meuvip_")) return false;

    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    const E = (n) => getEmoji(n) || "";

    const cfg = await getServerConfig(guildId);

    // ─── CANCELAR — volta ao painel ───
    if (id === "meuvip_cancel") {
      await interaction.deferUpdate();
      if (!cfg?.vip_role_id) {
        await interaction.editReply({ content: `${E("error")} | Sistema VIP não configurado.`, embeds: [], components: [] });
        return true;
      }
      const member = interaction.guild.members.cache.get(userId) || await interaction.guild.members.fetch(userId).catch(() => null);
      const customRole = await getCustomRole(guildId, userId);
      const hasRole = !!(customRole?.role_id && interaction.guild.roles.cache.has(customRole.role_id));
      await interaction.editReply({
        embeds: [await buildUserPanel(interaction.guild, member, cfg, customRole)],
        components: buildMainButtons(hasRole, cfg?.allow_custom_name)
      });
      return true;
    }

    // ─── SALVAR — feedback visual ───
    if (id === "meuvip_save") {
      await interaction.deferUpdate();
      const member = interaction.guild.members.cache.get(userId) || await interaction.guild.members.fetch(userId).catch(() => null);
      const customRole = await getCustomRole(guildId, userId);
      const hasRole = !!(customRole?.role_id && interaction.guild.roles.cache.has(customRole.role_id));
      await interaction.editReply({
        embeds: [await buildUserPanel(interaction.guild, member, cfg, customRole, true)],
        components: buildMainButtons(hasRole, cfg?.allow_custom_name)
      });
      return true;
    }

    const member = await checkVipAccess(interaction, cfg);
    if (!member) return true;

    // ─── CRIAR CARGO ───
    if (id === "meuvip_create") {
      await interaction.deferUpdate();
      try {
        const customRole = await ensureCustomRole(interaction.guild, member, cfg);
        const embed = await buildUserPanel(interaction.guild, member, cfg, customRole);
        await interaction.editReply({
          embeds: [embed],
          components: buildMainButtons(true, cfg.allow_custom_name)
        });
        await interaction.followUp({
          content: `${E("success")} | Cargo criado com sucesso! Já aparece para você no servidor. Personalize como quiser!`,
          flags: 64
        });
      } catch (e) {
        console.error("[MeuVIP] Erro ao criar cargo:", e.message);
        await interaction.followUp({
          content: `${E("error")} | Não foi possível criar o cargo.\n> Verifique se o bot tem permissão **Gerenciar Cargos** e está acima dos cargos dos membros.`,
          flags: 64
        });
      }
      return true;
    }

    // ─── MUDAR COR — select inline ───
    if (id === "meuvip_change_color") {
      await interaction.deferUpdate();
      const colors = cfg.allowed_colors?.length > 0 ? cfg.allowed_colors : SAFE_PALETTE;
      const customRole = await getCustomRole(guildId, userId);
      const embed = (await buildUserPanel(interaction.guild, member, cfg, customRole))
        .setDescription(`${E("palette") || "🎨"} **Escolha a nova cor do seu cargo:**\n${colors.length} cores disponíveis.`);
      await interaction.editReply({
        embeds: [embed],
        components: buildColorSelectRows(colors)
      });
      return true;
    }

    // ─── MUDAR NOME ───
    if (id === "meuvip_change_name") {
      const modal = new ModalBuilder()
        .setCustomId("meuvip_modal_name")
        .setTitle("Personalizar Nome do Cargo VIP")
        .addComponents(
          new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId("role_name")
              .setLabel("Novo nome do cargo")
              .setPlaceholder("Ex: ⭐ Fulano VIP")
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
            await role.setColor(0x9B59B6, "VIP reset");
          }
          await pool.query(
            "UPDATE vip_custom_roles SET role_name = $1, role_color = '#9B59B6' WHERE guild_id = $2 AND user_id = $3",
            [member.user.username, guildId, userId]
          );
        }
        const newCustomRole = await getCustomRole(guildId, userId);
        await interaction.editReply({
          embeds: [await buildUserPanel(interaction.guild, member, cfg, newCustomRole)],
          components: buildMainButtons(true, cfg.allow_custom_name)
        });
        await interaction.followUp({ content: `${E("success")} | Cargo resetado para o padrão!`, flags: 64 });
      } catch (e) {
        await interaction.followUp({ content: `${E("error")} | Erro ao resetar cargo.`, flags: 64 });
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
    const E = (n) => getEmoji(n) || "";
    const newName = interaction.fields.getTextInputValue("role_name").trim();

    try {
      const customRole = await getCustomRole(guildId, userId);
      if (!customRole?.role_id) {
        await interaction.followUp({ content: `${E("error")} | Crie seu cargo VIP primeiro!`, flags: 64 });
        return true;
      }

      const role = interaction.guild.roles.cache.get(customRole.role_id);
      if (!role) {
        await interaction.followUp({ content: `${E("error")} | Cargo não encontrado no servidor.`, flags: 64 });
        return true;
      }

      await role.setName(newName, `VIP rename — ${interaction.user.username}`);
      await pool.query(
        "UPDATE vip_custom_roles SET role_name = $1 WHERE guild_id = $2 AND user_id = $3",
        [newName, guildId, userId]
      );

      const cfg = await getServerConfig(guildId);
      const member = interaction.guild.members.cache.get(userId)
        || await interaction.guild.members.fetch(userId).catch(() => null);
      const newCustomRole = await getCustomRole(guildId, userId);
      await interaction.editReply({
        embeds: [await buildUserPanel(interaction.guild, member, cfg, newCustomRole)],
        components: buildMainButtons(true, cfg?.allow_custom_name)
      });
      await interaction.followUp({
        content: `${E("success")} | Nome alterado para **${newName}**!`,
        flags: 64
      });
    } catch (e) {
      console.error("[MeuVIP] Erro ao renomear:", e.message);
      await interaction.followUp({ content: `${E("error")} | Erro ao alterar o nome.`, flags: 64 });
    }
    return true;
  },

  async handleSelect(interaction) {
    if (interaction.customId !== "meuvip_select_color") return false;

    await interaction.deferUpdate();
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;
    const E = (n) => getEmoji(n) || "";
    const hexRaw = interaction.values[0].replace("color_", "");
    const hex = "#" + hexRaw.toUpperCase();

    try {
      const customRole = await getCustomRole(guildId, userId);
      if (!customRole?.role_id) {
        await interaction.followUp({ content: `${E("error")} | Crie seu cargo VIP primeiro!`, flags: 64 });
        return true;
      }

      const role = interaction.guild.roles.cache.get(customRole.role_id);
      if (!role) {
        await interaction.followUp({ content: `${E("error")} | Cargo não encontrado.`, flags: 64 });
        return true;
      }

      await role.setColor(parseInt(hexRaw, 16), `VIP color — ${interaction.user.username}`);
      await pool.query(
        "UPDATE vip_custom_roles SET role_color = $1 WHERE guild_id = $2 AND user_id = $3",
        [hex, guildId, userId]
      );

      const cfg = await getServerConfig(guildId);
      const member = interaction.guild.members.cache.get(userId)
        || await interaction.guild.members.fetch(userId).catch(() => null);
      const newCustomRole = await getCustomRole(guildId, userId);

      const colorName = (cfg?.allowed_colors?.length > 0 ? cfg.allowed_colors : SAFE_PALETTE)
        .find(c => c.hex === hex)?.name || hex;

      // Volta ao painel principal atualizado
      await interaction.editReply({
        embeds: [await buildUserPanel(interaction.guild, member, cfg, newCustomRole)],
        components: buildMainButtons(true, cfg?.allow_custom_name)
      });
      await interaction.followUp({
        content: `${E("success")} | Cor alterada para **${colorName}** (\`${hex}\`)!\nClique em **Salvar** para confirmar.`,
        flags: 64
      });
    } catch (e) {
      console.error("[MeuVIP] Erro ao mudar cor:", e.message);
      await interaction.followUp({ content: `${E("error")} | Erro ao alterar a cor.`, flags: 64 });
    }
    return true;
  }
};
