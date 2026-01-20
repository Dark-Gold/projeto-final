const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ModalBuilder, TextInputBuilder, TextInputStyle } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const { Pool } = require("pg");

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

module.exports = {
  data: new SlashCommandBuilder()
    .setName("vipconfig")
    .setDescription("Configurar sistema de VIP do servidor")
    .addSubcommand(sub =>
      sub.setName("criar")
        .setDescription("Criar um novo plano VIP")
        .addStringOption(opt =>
          opt.setName("nome")
            .setDescription("Nome do plano VIP")
            .setRequired(true)
            .setMaxLength(100))
        .addIntegerOption(opt =>
          opt.setName("preco")
            .setDescription("Preço em reais (ex: 10 = R$10,00)")
            .setRequired(true)
            .setMinValue(1)
            .setMaxValue(1000))
        .addIntegerOption(opt =>
          opt.setName("duracao")
            .setDescription("Duração em dias")
            .setRequired(true)
            .setMinValue(1)
            .setMaxValue(365))
        .addRoleOption(opt =>
          opt.setName("cargo")
            .setDescription("Cargo VIP a ser dado")
            .setRequired(false))
        .addStringOption(opt =>
          opt.setName("descricao")
            .setDescription("Descrição do plano")
            .setRequired(false)))
    .addSubcommand(sub =>
      sub.setName("listar")
        .setDescription("Listar planos VIP do servidor"))
    .addSubcommand(sub =>
      sub.setName("remover")
        .setDescription("Remover um plano VIP")
        .addStringOption(opt =>
          opt.setName("nome")
            .setDescription("Nome do plano a remover")
            .setRequired(true)))
    .addSubcommand(sub =>
      sub.setName("editar")
        .setDescription("Editar um plano VIP")
        .addStringOption(opt =>
          opt.setName("nome")
            .setDescription("Nome do plano a editar")
            .setRequired(true))
        .addIntegerOption(opt =>
          opt.setName("preco")
            .setDescription("Novo preço em reais")
            .setRequired(false))
        .addIntegerOption(opt =>
          opt.setName("duracao")
            .setDescription("Nova duração em dias")
            .setRequired(false))
        .addRoleOption(opt =>
          opt.setName("cargo")
            .setDescription("Novo cargo VIP")
            .setRequired(false)))
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;

    if (subcommand === "criar") {
      const nome = interaction.options.getString("nome");
      const preco = interaction.options.getInteger("preco");
      const duracao = interaction.options.getInteger("duracao");
      const cargo = interaction.options.getRole("cargo");
      const descricao = interaction.options.getString("descricao") || `Plano VIP ${nome}`;

      try {
        const existing = await pool.query(
          "SELECT id FROM server_vip_config WHERE guild_id = $1 AND plan_name = $2",
          [guildId, nome]
        );

        if (existing.rows.length > 0) {
          return interaction.reply({
            content: `${getEmoji("error")} | Já existe um plano VIP com o nome **${nome}**.`,
            ephemeral: true
          });
        }

        await pool.query(
          `INSERT INTO server_vip_config (guild_id, plan_name, plan_description, price_cents, duration_days, role_id)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [guildId, nome, descricao, preco * 100, duracao, cargo?.id || null]
        );

        const embed = new EmbedBuilder()
          .setColor(0x57F287)
          .setTitle(`${getEmoji("success")} | Plano VIP Criado!`)
          .addFields(
            { name: "Nome", value: nome, inline: true },
            { name: "Preço", value: `R$ ${preco.toFixed(2).replace(".", ",")}`, inline: true },
            { name: "Duração", value: `${duracao} dias`, inline: true },
            { name: "Cargo", value: cargo ? `<@&${cargo.id}>` : "Nenhum", inline: true },
            { name: "Descrição", value: descricao }
          )
          .setFooter({ text: "Use /vip para ver os planos disponíveis" });

        await interaction.reply({ embeds: [embed] });

      } catch (err) {
        console.error("Erro ao criar plano VIP:", err);
        
        if (err.code === '23505') {
          return interaction.reply({
            content: `${getEmoji("error")} | Já existe um plano VIP com o nome **${nome}** neste servidor.`,
            flags: 64
          });
        }
        
        await interaction.reply({
          content: `${getEmoji("error")} | Erro ao criar plano VIP.`,
          flags: 64
        });
      }
    }

    else if (subcommand === "listar") {
      try {
        const result = await pool.query(
          "SELECT * FROM server_vip_config WHERE guild_id = $1 AND active = true ORDER BY price_cents",
          [guildId]
        );

        if (result.rows.length === 0) {
          return interaction.reply({
            content: `${getEmoji("info")} | Este servidor não tem planos VIP configurados.\nUse \`/vipconfig criar\` para criar um.`,
            ephemeral: true
          });
        }

        const embed = new EmbedBuilder()
          .setColor(0xFFD700)
          .setTitle(`${getEmoji("vip")} | Planos VIP do Servidor`)
          .setDescription("Planos disponíveis para compra:")
          .setFooter({ text: `${result.rows.length} plano(s) configurado(s)` });

        result.rows.forEach((plan, i) => {
          const priceFormatted = (plan.price_cents / 100).toFixed(2).replace(".", ",");
          const roleText = plan.role_id ? `<@&${plan.role_id}>` : "Sem cargo";
          
          embed.addFields({
            name: `${i + 1}. ${plan.plan_name}`,
            value: `💰 R$ ${priceFormatted} | ⏱️ ${plan.duration_days} dias\n📝 ${plan.plan_description}\n👑 ${roleText}`,
            inline: false
          });
        });

        await interaction.reply({ embeds: [embed] });

      } catch (err) {
        console.error("Erro ao listar planos VIP:", err);
        await interaction.reply({
          content: `${getEmoji("error")} | Erro ao listar planos VIP.`,
          ephemeral: true
        });
      }
    }

    else if (subcommand === "remover") {
      const nome = interaction.options.getString("nome");

      try {
        const result = await pool.query(
          "UPDATE server_vip_config SET active = false WHERE guild_id = $1 AND plan_name = $2 RETURNING id",
          [guildId, nome]
        );

        if (result.rows.length === 0) {
          return interaction.reply({
            content: `${getEmoji("error")} | Plano VIP **${nome}** não encontrado.`,
            ephemeral: true
          });
        }

        await interaction.reply({
          content: `${getEmoji("success")} | Plano VIP **${nome}** removido com sucesso!`
        });

      } catch (err) {
        console.error("Erro ao remover plano VIP:", err);
        await interaction.reply({
          content: `${getEmoji("error")} | Erro ao remover plano VIP.`,
          ephemeral: true
        });
      }
    }

    else if (subcommand === "editar") {
      const nome = interaction.options.getString("nome");
      const preco = interaction.options.getInteger("preco");
      const duracao = interaction.options.getInteger("duracao");
      const cargo = interaction.options.getRole("cargo");

      if (!preco && !duracao && !cargo) {
        return interaction.reply({
          content: `${getEmoji("error")} | Informe pelo menos um campo para editar (preço, duração ou cargo).`,
          ephemeral: true
        });
      }

      try {
        const existing = await pool.query(
          "SELECT * FROM server_vip_config WHERE guild_id = $1 AND plan_name = $2 AND active = true",
          [guildId, nome]
        );

        if (existing.rows.length === 0) {
          return interaction.reply({
            content: `${getEmoji("error")} | Plano VIP **${nome}** não encontrado.`,
            ephemeral: true
          });
        }

        const updates = [];
        const values = [];
        let paramCount = 1;

        if (preco) {
          updates.push(`price_cents = $${paramCount++}`);
          values.push(preco * 100);
        }
        if (duracao) {
          updates.push(`duration_days = $${paramCount++}`);
          values.push(duracao);
        }
        if (cargo) {
          updates.push(`role_id = $${paramCount++}`);
          values.push(cargo.id);
        }

        values.push(guildId, nome);

        await pool.query(
          `UPDATE server_vip_config SET ${updates.join(", ")} WHERE guild_id = $${paramCount++} AND plan_name = $${paramCount}`,
          values
        );

        const embed = new EmbedBuilder()
          .setColor(0x57F287)
          .setTitle(`${getEmoji("success")} | Plano VIP Editado!`)
          .setDescription(`O plano **${nome}** foi atualizado.`)
          .addFields(
            preco ? { name: "Novo Preço", value: `R$ ${preco.toFixed(2).replace(".", ",")}`, inline: true } : null,
            duracao ? { name: "Nova Duração", value: `${duracao} dias`, inline: true } : null,
            cargo ? { name: "Novo Cargo", value: `<@&${cargo.id}>`, inline: true } : null
          ).filter(f => f !== null);

        await interaction.reply({ embeds: [embed] });

      } catch (err) {
        console.error("Erro ao editar plano VIP:", err);
        await interaction.reply({
          content: `${getEmoji("error")} | Erro ao editar plano VIP.`,
          ephemeral: true
        });
      }
    }

  }
};
