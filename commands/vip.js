const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const { Pool } = require("pg");
const { MercadoPagoConfig, Preference } = require("mercadopago");

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const mpClient = new MercadoPagoConfig({
  accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN
});

module.exports = {
  data: new SlashCommandBuilder()
    .setName("vip")
    .setDescription("Ver e comprar VIP do servidor")
    .addSubcommand(sub =>
      sub.setName("loja")
        .setDescription("Ver planos VIP disponíveis"))
    .addSubcommand(sub =>
      sub.setName("status")
        .setDescription("Ver seu status VIP atual")),

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;

    if (subcommand === "loja") {
      try {
        await interaction.deferReply();
        
        const result = await pool.query(
          "SELECT * FROM server_vip_config WHERE guild_id = $1 AND active = true ORDER BY price_cents",
          [guildId]
        );

        if (result.rows.length === 0) {
          return interaction.editReply({
            content: `${getEmoji("info")} | Este servidor não tem planos VIP configurados.`
          });
        }

        const embed = new EmbedBuilder()
          .setColor(0xFFD700)
          .setTitle(`${getEmoji("vip")} | Loja VIP - ${interaction.guild.name}`)
          .setDescription("Escolha um plano VIP para comprar!\nPagamento via **Pix** (qualquer banco)")
          .setThumbnail(interaction.guild.iconURL({ size: 256 }))
          .setFooter({ text: "Clique no botão do plano desejado" });

        result.rows.forEach((plan) => {
          const priceFormatted = (plan.price_cents / 100).toFixed(2).replace(".", ",");
          const roleText = plan.role_id ? `\n👑 Cargo: <@&${plan.role_id}>` : "";
          
          embed.addFields({
            name: `${getEmoji("noxis")} ${plan.plan_name}`,
            value: `💰 **R$ ${priceFormatted}**\n⏱️ Duração: ${plan.duration_days} dias\n📝 ${plan.plan_description}${roleText}`,
            inline: true
          });
        });

        const rows = [];
        let currentRow = new ActionRowBuilder();
        
        result.rows.forEach((plan, i) => {
          if (i > 0 && i % 5 === 0) {
            rows.push(currentRow);
            currentRow = new ActionRowBuilder();
          }
          
          const priceFormatted = (plan.price_cents / 100).toFixed(2).replace(".", ",");
          currentRow.addComponents(
            new ButtonBuilder()
              .setCustomId(`vip_buy_${plan.id}`)
              .setLabel(`${plan.plan_name} - R$ ${priceFormatted}`)
              .setStyle(ButtonStyle.Success)
              .setEmoji("💳")
          );
        });
        
        if (currentRow.components.length > 0) {
          rows.push(currentRow);
        }

        await interaction.editReply({ embeds: [embed], components: rows });

      } catch (err) {
        console.error("Erro ao listar loja VIP:", err);
        try {
          await interaction.editReply({
            content: `${getEmoji("error")} | Erro ao carregar loja VIP.`
          });
        } catch (e) {}
      }
    }

    else if (subcommand === "status") {
      try {
        await interaction.deferReply({ flags: 64 });
        
        const result = await pool.query(
          `SELECT p.*, c.plan_name, c.role_id 
           FROM server_vip_purchases p
           JOIN server_vip_config c ON p.plan_id = c.id
           WHERE p.guild_id = $1 AND p.user_id = $2 AND p.payment_status = 'approved' AND p.expires_at > NOW()
           ORDER BY p.expires_at DESC
           LIMIT 1`,
          [guildId, userId]
        );

        if (result.rows.length === 0) {
          const embed = new EmbedBuilder()
            .setColor(0x888888)
            .setTitle(`${getEmoji("info")} | Status VIP`)
            .setDescription("Você não possui VIP ativo neste servidor.")
            .addFields({ name: "💡 Dica", value: "Use `/vip loja` para ver os planos disponíveis!" })
            .setFooter({ text: interaction.user.username, iconURL: interaction.user.displayAvatarURL() });

          return interaction.editReply({ embeds: [embed] });
        }

        const vip = result.rows[0];
        const expiresAt = new Date(vip.expires_at);
        const now = new Date();
        const daysLeft = Math.ceil((expiresAt - now) / (1000 * 60 * 60 * 24));

        if (vip.role_id) {
          const member = interaction.guild.members.cache.get(userId) || await interaction.guild.members.fetch(userId).catch(() => null);
          if (member && !member.roles.cache.has(vip.role_id)) {
            try {
              await member.roles.add(vip.role_id, `VIP ${vip.plan_name} - verificação de status`);
            } catch (e) {
              console.error(`Failed to add VIP role on status check: ${e.message}`);
            }
          }
        }

        const embed = new EmbedBuilder()
          .setColor(0xFFD700)
          .setTitle(`${getEmoji("vip")} | Seu VIP Ativo`)
          .setDescription(`Você possui o plano **${vip.plan_name}**!`)
          .addFields(
            { name: "👑 Plano", value: vip.plan_name, inline: true },
            { name: "⏱️ Expira em", value: `${daysLeft} dia(s)`, inline: true },
            { name: "📅 Data de Expiração", value: expiresAt.toLocaleDateString("pt-BR"), inline: true }
          )
          .setThumbnail(interaction.user.displayAvatarURL({ size: 256 }))
          .setFooter({ text: "Obrigado por apoiar o servidor!" });

        await interaction.editReply({ embeds: [embed] });

      } catch (err) {
        console.error("Erro ao verificar status VIP:", err);
        try {
          await interaction.editReply({
            content: `${getEmoji("error")} | Erro ao verificar status VIP.`
          });
        } catch (e) {}
      }
    }
  },

  async handleButton(interaction) {
    if (!interaction.customId.startsWith("vip_buy_")) return false;
    
    const planId = interaction.customId.replace("vip_buy_", "");
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;

    try {
      await interaction.deferReply({ flags: 64 });

      const planResult = await pool.query(
        "SELECT * FROM server_vip_config WHERE id = $1 AND guild_id = $2 AND active = true",
        [planId, guildId]
      );

      if (planResult.rows.length === 0) {
        return interaction.editReply({
          content: `${getEmoji("error")} | Este plano VIP não está mais disponível.`
        });
      }

      const plan = planResult.rows[0];
      const priceFormatted = (plan.price_cents / 100).toFixed(2).replace(".", ",");

      const preference = new Preference(mpClient);
      
      const externalReference = `vip_${guildId}_${userId}_${plan.id}_${Date.now()}`;
      
      const preferenceData = await preference.create({
        body: {
          items: [
            {
              id: `vip_${plan.id}`,
              title: plan.plan_name,
              description: plan.plan_description || `VIP - ${interaction.guild.name}`,
              quantity: 1,
              currency_id: "BRL",
              unit_price: plan.price_cents / 100
            }
          ],
          external_reference: externalReference,
          back_urls: {
            success: `${process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : process.env.REPLIT_DEPLOYMENT_URL || "https://denoxisbot.replit.app"}/vip-success`,
            failure: `${process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : process.env.REPLIT_DEPLOYMENT_URL || "https://denoxisbot.replit.app"}/vip-failure`,
            pending: `${process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : process.env.REPLIT_DEPLOYMENT_URL || "https://denoxisbot.replit.app"}/vip-pending`
          },
          auto_return: "approved",
          notification_url: `${process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : process.env.REPLIT_DEPLOYMENT_URL || "https://denoxisbot.replit.app"}/api/vip-webhook`
        }
      });

      await pool.query(
        `INSERT INTO server_vip_purchases (guild_id, user_id, plan_id, payment_id, payment_status, price_cents)
         VALUES ($1, $2, $3, $4, 'pending', $5)`,
        [guildId, userId, plan.id, externalReference, plan.price_cents]
      );

      const embed = new EmbedBuilder()
        .setColor(0x00D9FF)
        .setTitle(`${getEmoji("vip")} | Pagamento VIP`)
        .setDescription(`Você está comprando o plano **${plan.plan_name}**!`)
        .addFields(
          { name: "💰 Valor", value: `R$ ${priceFormatted}`, inline: true },
          { name: "⏱️ Duração", value: `${plan.duration_days} dias`, inline: true },
          { name: "🔗 Pagamento", value: "Clique no botão abaixo para pagar via Pix\n*(Funciona com qualquer banco)*" }
        )
        .setFooter({ text: "⚡ O VIP será ativado automaticamente após o pagamento" });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setLabel("Pagar com Pix")
          .setStyle(ButtonStyle.Link)
          .setEmoji("💳")
          .setURL(preferenceData.init_point)
      );

      await interaction.editReply({ embeds: [embed], components: [row] });
      return true;

    } catch (err) {
      console.error("Erro ao processar compra VIP:", err.message || err);
      
      const errorMsg = err.message?.includes("accessToken") 
        ? "Sistema de pagamento não configurado." 
        : "Erro ao processar compra. Tente novamente.";
      
      try {
        await interaction.editReply({
          content: `${getEmoji("error")} | ${errorMsg}`
        });
      } catch (e) {
        console.error("Failed to send error reply:", e.message);
      }
      return true;
    }
  }
};
