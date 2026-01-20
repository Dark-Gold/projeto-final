const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder, ChannelType, PermissionFlagsBits } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const { Pool } = require("pg");
const { MercadoPagoConfig, Payment } = require("mercadopago");

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function getPaymentConfig(guildId) {
  const result = await pool.query(
    "SELECT payment_mode, mp_access_token, pix_key, payment_url FROM server_vip_config WHERE guild_id = $1 AND plan_name = '__config__' LIMIT 1",
    [guildId]
  );
  return {
    mode: result.rows[0]?.payment_mode || 'auto',
    mpToken: result.rows[0]?.mp_access_token || null,
    pixKey: result.rows[0]?.pix_key || null,
    paymentUrl: result.rows[0]?.payment_url || null
  };
}

async function getMpClient(guildId) {
  const config = await getPaymentConfig(guildId);
  if (config.mode === 'pix_manual' || config.mode === 'payment_url') return null;
  if (config.mode === 'mercadopago' && !config.mpToken) return null;
  
  if (!config.mpToken) return null;
  return new MercadoPagoConfig({ accessToken: config.mpToken });
}

async function getPixKey(guildId) {
  const config = await getPaymentConfig(guildId);
  if (config.mode === 'mercadopago' || config.mode === 'payment_url') return null;
  
  return config.pixKey || null;
}

async function getPaymentUrl(guildId) {
  const config = await getPaymentConfig(guildId);
  if (config.mode !== 'payment_url' && config.mode !== 'auto') return null;
  if (config.mode === 'auto' && (config.mpToken || config.pixKey)) return null;
  
  return config.paymentUrl || null;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("vip")
    .setDescription("Ver e comprar VIP do servidor")
    .addSubcommand(sub =>
      sub.setName("loja")
        .setDescription("Ver planos VIP disponíveis"))
    .addSubcommand(sub =>
      sub.setName("status")
        .setDescription("Ver seu status VIP atual"))
    .addSubcommand(sub =>
      sub.setName("pendentes")
        .setDescription("[Admin] Ver compras pendentes de confirmação"))
    .addSubcommand(sub =>
      sub.setName("confirmar")
        .setDescription("[Admin] Confirmar pagamento manual")
        .addIntegerOption(opt =>
          opt.setName("id")
            .setDescription("ID da compra pendente")
            .setRequired(true))),

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();
    const guildId = interaction.guild.id;
    const userId = interaction.user.id;

    if (subcommand === "loja") {
      try {
        await interaction.deferReply();
        
        const result = await pool.query(
          "SELECT * FROM server_vip_config WHERE guild_id = $1 AND active = true AND plan_name != '__config__' ORDER BY price_cents",
          [guildId]
        );

        if (result.rows.length === 0) {
          return interaction.editReply({
            content: `${getEmoji("info")} | Este servidor não tem planos VIP configurados.`
          });
        }

        const configResult = await pool.query(
          "SELECT shop_title, shop_description FROM server_vip_config WHERE guild_id = $1 AND plan_name = '__config__' LIMIT 1",
          [guildId]
        );
        const shopConfig = configResult.rows[0] || {};
        
        const shopTitle = shopConfig.shop_title || `Loja VIP - ${interaction.guild.name}`;
        const shopDesc = shopConfig.shop_description || "Escolha um plano VIP para comprar!\nPagamento via **Pix** (qualquer banco)";

        const embed = new EmbedBuilder()
          .setColor(0xFFD700)
          .setTitle(`${getEmoji("vip")} | ${shopTitle}`)
          .setDescription(shopDesc)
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

    else if (subcommand === "pendentes") {
      if (!interaction.member.permissions.has("ManageGuild")) {
        return interaction.reply({ content: `${getEmoji("error")} | Você precisa da permissão **Gerenciar Servidor** para usar isso.`, flags: 64 });
      }

      try {
        await interaction.deferReply({ flags: 64 });
        
        const result = await pool.query(
          `SELECT * FROM vip_pending_purchases
           WHERE guild_id = $1 AND status = 'pending'
           ORDER BY created_at DESC LIMIT 20`,
          [guildId]
        );

        if (result.rows.length === 0) {
          return interaction.editReply({
            content: `${getEmoji("info")} | Não há compras pendentes de confirmação.`
          });
        }

        const embed = new EmbedBuilder()
          .setColor(0xFFD700)
          .setTitle(`${getEmoji("vip")} | Compras VIP Pendentes`)
          .setDescription("Use `/vip confirmar id:<número>` para confirmar um pagamento.")
          .setFooter({ text: `${result.rows.length} compra(s) pendente(s)` });

        for (const p of result.rows) {
          const priceFormatted = (p.price_cents / 100).toFixed(2).replace(".", ",");
          const createdAt = new Date(p.created_at).toLocaleString("pt-BR");
          embed.addFields({
            name: `#${p.id} - ${p.plan_name}`,
            value: `👤 <@${p.user_id}>\n💰 R$ ${priceFormatted}\n📅 ${createdAt}`,
            inline: true
          });
        }

        await interaction.editReply({ embeds: [embed] });
      } catch (err) {
        console.error("Erro ao listar pendentes:", err);
        try {
          await interaction.editReply({ content: `${getEmoji("error")} | Erro ao carregar pendentes.` });
        } catch (e) {}
      }
    }

    else if (subcommand === "confirmar") {
      if (!interaction.member.permissions.has("ManageGuild")) {
        return interaction.reply({ content: `${getEmoji("error")} | Você precisa da permissão **Gerenciar Servidor** para usar isso.`, flags: 64 });
      }

      try {
        await interaction.deferReply({ flags: 64 });
        
        const purchaseId = interaction.options.getInteger("id");
        
        const result = await pool.query(
          `SELECT p.*, c.role_id, c.duration_days FROM vip_pending_purchases p
           JOIN server_vip_config c ON p.plan_id = c.id
           WHERE p.id = $1 AND p.guild_id = $2 AND p.status = 'pending'`,
          [purchaseId, guildId]
        );

        if (result.rows.length === 0) {
          return interaction.editReply({
            content: `${getEmoji("error")} | Compra #${purchaseId} não encontrada ou já confirmada.`
          });
        }

        const purchase = result.rows[0];
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + purchase.duration_days);

        await pool.query(
          `UPDATE vip_pending_purchases SET status = 'confirmed', confirmed_at = NOW(), confirmed_by = $1 WHERE id = $2`,
          [userId, purchaseId]
        );

        await pool.query(
          `INSERT INTO server_vip_purchases (guild_id, user_id, plan_id, payment_status, price_cents, expires_at)
           VALUES ($1, $2, $3, 'approved', $4, $5)`,
          [guildId, purchase.user_id, purchase.plan_id, purchase.price_cents, expiresAt]
        );

        if (purchase.role_id) {
          try {
            const member = await interaction.guild.members.fetch(purchase.user_id).catch(() => null);
            if (member) {
              await member.roles.add(purchase.role_id, `VIP ${purchase.plan_name} - pagamento confirmado`);
            }
          } catch (e) {
            console.error("Erro ao adicionar cargo VIP:", e.message);
          }
        }

        try {
          const buyer = await interaction.client.users.fetch(purchase.user_id);
          await buyer.send({
            content: `${getEmoji("vip")} | Seu pagamento do VIP **${purchase.plan_name}** em **${interaction.guild.name}** foi confirmado! O VIP expira em ${purchase.duration_days} dias.`
          }).catch(() => {});
        } catch (e) {}

        await interaction.editReply({
          content: `${getEmoji("success")} | Compra #${purchaseId} confirmada! VIP ativado para <@${purchase.user_id}>.`
        });
      } catch (err) {
        console.error("Erro ao confirmar compra:", err);
        try {
          await interaction.editReply({ content: `${getEmoji("error")} | Erro ao confirmar compra.` });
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

      const existingChannel = interaction.guild.channels.cache.find(
        c => c.name === `vip-compra-${interaction.user.id}`
      );
      if (existingChannel) {
        return interaction.editReply({
          content: `${getEmoji("info")} | Você já tem um ticket de compra aberto: ${existingChannel}`
        });
      }

      const botMember = interaction.guild.members.cache.get(interaction.client.user.id);
      if (!botMember || !botMember.permissions.has(PermissionFlagsBits.ManageChannels)) {
        return interaction.editReply({
          content: `${getEmoji("error")} | Não tenho permissão para criar canais. Peça a um admin para me dar a permissão "Gerenciar Canais".`
        });
      }

      const channel = await interaction.guild.channels.create({
        name: `vip-compra-${interaction.user.id}`,
        type: ChannelType.GuildText,
        permissionOverwrites: [
          { id: interaction.guild.roles.everyone, deny: [PermissionFlagsBits.ViewChannel] },
          { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
          { id: interaction.client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels] }
        ]
      });

      await interaction.editReply({
        content: `${getEmoji("success")} | Ticket de compra criado: ${channel}\nAcesse o canal para ver os dados de pagamento!`
      });

      const priceFormatted = (plan.price_cents / 100).toFixed(2).replace(".", ",");
      const mpClient = await getMpClient(guildId);
      const pixKey = await getPixKey(guildId);
      const paymentUrl = await getPaymentUrl(guildId);

      const closeRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`vip_close_ticket_${userId}`)
          .setLabel("Fechar Ticket")
          .setStyle(ButtonStyle.Danger)
          .setEmoji("🔒")
      );

      if (mpClient) {
        const externalReference = `vip_${guildId}_${userId}_${plan.id}_${Date.now()}`;
        const payment = new Payment(mpClient);
        
        const paymentData = await payment.create({
          body: {
            transaction_amount: plan.price_cents / 100,
            description: `VIP ${plan.plan_name} - ${interaction.guild.name}`,
            payment_method_id: "pix",
            external_reference: externalReference,
            notification_url: `${process.env.REPLIT_DEV_DOMAIN ? `https://${process.env.REPLIT_DEV_DOMAIN}` : process.env.REPLIT_DEPLOYMENT_URL || "https://denoxisbot.replit.app"}/api/vip-webhook`,
            payer: {
              email: "comprador@email.com"
            }
          }
        });

        const pixData = paymentData.point_of_interaction?.transaction_data;
        
        if (!pixData || !pixData.qr_code) {
          await channel.send({
            content: `${getEmoji("error")} | Erro ao gerar código Pix. Feche este ticket e tente novamente.`,
            components: [closeRow]
          });
          return true;
        }

        await pool.query(
          `INSERT INTO server_vip_purchases (guild_id, user_id, plan_id, payment_id, mp_payment_id, payment_status, price_cents)
           VALUES ($1, $2, $3, $4, $5, 'pending', $6)`,
          [guildId, userId, plan.id, externalReference, paymentData.id, plan.price_cents]
        );

        const qrCodeBuffer = Buffer.from(pixData.qr_code_base64, "base64");
        const qrAttachment = new AttachmentBuilder(qrCodeBuffer, { name: "pix_qrcode.png" });

        const embed = new EmbedBuilder()
          .setColor(0x00D9FF)
          .setTitle(`${getEmoji("vip")} | Pagamento Pix - ${plan.plan_name}`)
          .setDescription(`Olá ${interaction.user}! Escaneie o QR Code ou copie o código abaixo para pagar!`)
          .addFields(
            { name: "💰 Valor", value: `R$ ${priceFormatted}`, inline: true },
            { name: "⏱️ Duração", value: `${plan.duration_days} dias`, inline: true },
            { name: "⏳ Validade", value: "30 minutos", inline: true },
            { name: "📋 Pix Copia e Cola", value: `\`\`\`${pixData.qr_code}\`\`\`` }
          )
          .setImage("attachment://pix_qrcode.png")
          .setFooter({ text: "O VIP será ativado automaticamente após o pagamento" });

        await channel.send({ content: `${interaction.user}`, embeds: [embed], components: [closeRow], files: [qrAttachment] });
        return true;

      } else if (paymentUrl) {
        const insertResult = await pool.query(
          `INSERT INTO vip_pending_purchases (guild_id, user_id, plan_id, plan_name, price_cents)
           VALUES ($1, $2, $3, $4, $5) RETURNING id`,
          [guildId, userId, plan.id, plan.plan_name, plan.price_cents]
        );
        const purchaseId = insertResult.rows[0].id;

        const payRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setLabel("Pagar Agora")
            .setStyle(ButtonStyle.Link)
            .setURL(paymentUrl)
            .setEmoji("💳")
        );

        const embed = new EmbedBuilder()
          .setColor(0x00D9FF)
          .setTitle(`${getEmoji("vip")} | Pagamento - ${plan.plan_name}`)
          .setDescription(`Olá ${interaction.user}! Clique no botão abaixo para pagar e aguarde a confirmação de um admin!`)
          .addFields(
            { name: "🔢 ID do Pedido", value: `#${purchaseId}`, inline: true },
            { name: "💰 Valor", value: `R$ ${priceFormatted}`, inline: true },
            { name: "⏱️ Duração", value: `${plan.duration_days} dias`, inline: true },
            { name: "🔗 Link de Pagamento", value: `[Clique aqui para pagar](${paymentUrl})` },
            { name: "⚠️ Importante", value: `Após pagar, avise um admin para confirmar com \`/vip confirmar id:${purchaseId}\`` }
          )
          .setFooter({ text: "O VIP será ativado após confirmação manual do admin" });

        await channel.send({ content: `${interaction.user}`, embeds: [embed], components: [payRow, closeRow] });
        return true;

      } else if (pixKey) {
        const insertResult = await pool.query(
          `INSERT INTO vip_pending_purchases (guild_id, user_id, plan_id, plan_name, price_cents)
           VALUES ($1, $2, $3, $4, $5) RETURNING id`,
          [guildId, userId, plan.id, plan.plan_name, plan.price_cents]
        );
        const purchaseId = insertResult.rows[0].id;

        const embed = new EmbedBuilder()
          .setColor(0x00D9FF)
          .setTitle(`${getEmoji("vip")} | Pagamento Pix Manual - ${plan.plan_name}`)
          .setDescription(`Olá ${interaction.user}! Faça um Pix para a chave abaixo e aguarde a confirmação de um admin!`)
          .addFields(
            { name: "🔢 ID do Pedido", value: `#${purchaseId}`, inline: true },
            { name: "💰 Valor", value: `R$ ${priceFormatted}`, inline: true },
            { name: "⏱️ Duração", value: `${plan.duration_days} dias`, inline: true },
            { name: "📋 Chave Pix", value: `\`\`\`${pixKey}\`\`\`` },
            { name: "⚠️ Importante", value: `Após fazer o Pix, avise um admin para confirmar com \`/vip confirmar id:${purchaseId}\`` }
          )
          .setFooter({ text: "O VIP será ativado após confirmação manual do admin" });

        await channel.send({ content: `${interaction.user}`, embeds: [embed], components: [closeRow] });
        return true;

      } else {
        await channel.send({
          content: `${getEmoji("error")} | Sistema de pagamento não configurado neste servidor. Contate um admin.`,
          components: [closeRow]
        });
        return true;
      }

    } catch (err) {
      console.error("Erro ao processar compra VIP:", err.message || err);
      
      let errorMsg = "Erro ao processar compra. Tente novamente.";
      if (err.message?.includes("payer.email")) {
        errorMsg = "Erro de configuração do pagamento.";
      }
      
      try {
        await interaction.editReply({
          content: `${getEmoji("error")} | ${errorMsg}`
        });
      } catch (e) {
        console.error("Failed to send error reply:", e.message);
      }
      return true;
    }
  },

  async handleCloseTicket(interaction) {
    if (!interaction.customId.startsWith("vip_close_ticket_")) return false;
    
    if (!interaction.channel.name.startsWith("vip-compra-")) return false;
    
    const ownerId = interaction.customId.replace("vip_close_ticket_", "");
    
    if (interaction.user.id !== ownerId) {
      const member = interaction.guild.members.cache.get(interaction.user.id);
      const canManage = member && (
        member.permissions.has(PermissionFlagsBits.ManageChannels) ||
        member.permissions.has(PermissionFlagsBits.ManageGuild)
      );
      
      if (!canManage) {
        return interaction.reply({ 
          content: `${getEmoji("error")} | Apenas o dono do ticket ou um admin pode fechá-lo.`,
          ephemeral: true 
        });
      }
    }
    
    await interaction.reply({ content: "🔒 Fechando ticket de compra...", ephemeral: true });
    
    setTimeout(async () => {
      try {
        await interaction.channel.delete();
      } catch (e) {
        console.error("Erro ao fechar ticket VIP:", e.message);
      }
    }, 2000);
    
    return true;
  }
};
