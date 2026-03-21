const express = require("express");
const path = require("path");
const fetch = require("node-fetch");
const fs = require("fs");
const crypto = require("crypto");
require("dotenv").config();
const { getRealIP, createRateLimit, checkDailyIP, isVPNOrProxy, securityHeaders, blockSuspiciousUA } = require("./utils/security");

const { PREMIUM_PRODUCTS, getAllProducts, getProductById } = require('./premiumProducts');
const { getUserPremiumItems, addPremiumItem, hasPremiumItem, getBoostExpiration, getPurchaseHistory, checkPurchaseByPaymentId } = require('./premiumInventory');
const { getPaymentClient, getPreferenceClient } = require('./mercadopagoClient');
const { addMoney } = require('./economy');

// ================= PREMIUM MENSAL =================
const SUBSCRIPTION_PRICE = 1499; // R$ 14,99 em centavos

const { getTodayRotation, getActiveSubscription } = require('./subscriptionUtils');

const app = express();
const PORT = 5000;

// ===== MIDDLEWARES DE SEGURANÇA =====
app.set("trust proxy", 1);
app.use(securityHeaders);
app.use(blockSuspiciousUA);
// Rate limit global: 150 req/min por IP
app.use(createRateLimit(150, 60 * 1000, "Muitas requisições. Aguarde um momento."));
// Rate limit restrito na API: 60 req/min por IP
app.use("/api", createRateLimit(60, 60 * 1000, "Limite de API atingido. Aguarde um momento."));

app.use('/public', express.static(path.join(__dirname, 'public')));

const TOKENS_FILE = "./tokens.json";
const CONFIG_FILE = "./config.json";
const BOT_GUILDS_FILE = "./bot_guilds.json";

// MercadoPago webhook
app.post('/api/mercadopago/webhook', express.json(), async (req, res) => {
  try {
    const { type, data } = req.body;
    
    // Apenas processar pagamentos
    if (type !== 'payment') {
      return res.status(200).json({ received: true });
    }
    
    const paymentId = data?.id;
    if (!paymentId) {
      return res.status(400).json({ error: 'Missing payment ID' });
    }
    
    // Buscar detalhes do pagamento (valida que o pagamento existe no MercadoPago)
    const payment = getPaymentClient();
    const paymentDetails = await payment.get({ id: paymentId });
    
    if (paymentDetails.status === 'approved') {
      const metadata = paymentDetails.metadata || {};
      let userId = metadata.user_id;
      let productId = metadata.product_id;
      let category = metadata.category;
      
      // Handle subscription payments
      const extRef = paymentDetails.external_reference || '';
      if (extRef.startsWith('subscription_') || metadata.type === 'subscription') {
        const subUserId = userId || extRef.split('_')[1];
        if (subUserId) {
          const alreadyProcessed = await checkPurchaseByPaymentId(paymentId.toString());
          if (!alreadyProcessed) {
            const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
            await vipPool.query(
              `INSERT INTO premium_subscriptions (user_id, expires_at, mp_payment_id)
               VALUES ($1, $2, $3)
               ON CONFLICT (user_id) DO UPDATE SET expires_at = $2, mp_payment_id = $3, renewed_count = premium_subscriptions.renewed_count + 1`,
              [subUserId, expiresAt, paymentId.toString()]
            );
            await addPremiumItem(subUserId, 'subscription', 'subscription', expiresAt, paymentId.toString(), Math.round(paymentDetails.transaction_amount * 100));
            console.log(`✅ Subscription activated for ${subUserId} until ${expiresAt}`);
          }
        }
        return res.status(200).json({ received: true });
      }
      
      // Fallback: parse external_reference if metadata is missing
      if ((!userId || !productId) && paymentDetails.external_reference) {
        const ref = paymentDetails.external_reference;
        if (ref.startsWith('premium_')) {
          const parts = ref.split('_');
          // format: premium_<userId>_<productId...>_<timestamp>
          userId = parts[1];
          productId = parts.slice(2, parts.length - 1).join('_');
          const foundProduct = getProductById(productId);
          if (foundProduct) category = foundProduct.category;
        }
      }
      
      if (userId && productId && category) {
        // Validar produto existe no catálogo
        const product = getProductById(productId);
        if (!product) {
          console.error(`Invalid product in webhook: ${productId}`);
          return res.status(400).json({ error: 'Invalid product' });
        }
        
        // Verificar se pagamento já foi processado (idempotência persistente)
        const existingPurchase = await checkPurchaseByPaymentId(paymentId.toString());
        if (existingPurchase) {
          console.log(`Payment ${paymentId} already processed, skipping`);
          return res.status(200).json({ received: true, duplicate: true });
        }
        
        let expiresAt = null;
        if (category === 'boosts') {
          expiresAt = getBoostExpiration(productId);
        }
        
        // transaction_amount já está em reais (BRL), converter para centavos
        const amountInCents = Math.round(paymentDetails.transaction_amount * 100);
        await addPremiumItem(userId, productId, category, expiresAt, paymentId.toString(), amountInCents);
        
        // Se for pacote de Noxis, adicionar ao saldo
        if (category === 'noxis' && product.amount) {
          console.log(`[PremiumShop] Delivering ${product.amount} Noxis to ${userId}`);
          addMoney(userId, product.amount);
        }
        
        console.log(`✅ Premium purchase: ${userId} bought ${productId}`);
      } else {
        console.error(`[Webhook] Could not identify user/product for payment ${paymentId}`);
      }
    }
    
    res.status(200).json({ received: true });
  } catch (err) {
    console.error('Webhook error:', err.message);
    res.status(400).json({ error: 'Webhook error' });
  }
});

// VIP por servidor webhook
const { Pool } = require("pg");
const vipPool = new Pool({ connectionString: process.env.DATABASE_URL });
const { getClient: getDiscordClient } = require("./utils/discordClient");

// Cria tabela de servidores parceiros se não existir
vipPool.query(`
  CREATE TABLE IF NOT EXISTS partner_servers (
    id SERIAL PRIMARY KEY,
    user_id TEXT NOT NULL,
    guild_id TEXT UNIQUE NOT NULL,
    guild_name TEXT NOT NULL,
    guild_icon TEXT,
    invite_link TEXT NOT NULL,
    description TEXT,
    added_at TIMESTAMP DEFAULT NOW()
  )
`).catch(e => console.error("Erro ao criar tabela partner_servers:", e.message));

app.post('/api/vip-webhook', express.json(), async (req, res) => {
  try {
    const { type, data } = req.body;
    
    if (type !== 'payment') {
      return res.status(200).json({ received: true });
    }
    
    const paymentId = data?.id;
    if (!paymentId) {
      return res.status(400).json({ error: 'Missing payment ID' });
    }
    
    const payment = getPaymentClient();
    const paymentDetails = await payment.get({ id: paymentId });
    
    if (paymentDetails.status === 'approved') {
      const externalRef = paymentDetails.external_reference;
      
      if (externalRef && externalRef.startsWith('vip_')) {
        const parts = externalRef.split('_');
        if (parts.length >= 4) {
          const guildId = parts[1];
          const userId = parts[2];
          const planId = parts[3];
          
          const existingByMpId = await vipPool.query(
            "SELECT id FROM server_vip_purchases WHERE mp_payment_id = $1",
            [paymentId.toString()]
          );
          
          if (existingByMpId.rows.length > 0) {
            console.log(`VIP MP payment ${paymentId} already processed, skipping`);
            return res.status(200).json({ received: true, duplicate: true });
          }
          
          const purchaseResult = await vipPool.query(
            "SELECT * FROM server_vip_purchases WHERE payment_id = $1 AND guild_id = $2 AND user_id = $3 AND mp_payment_id IS NULL",
            [externalRef, guildId, userId]
          );
          
          if (purchaseResult.rows.length === 0) {
            console.log(`VIP purchase not found or already processed for ${externalRef}`);
            return res.status(400).json({ error: 'Purchase not found or already processed' });
          }
          
          const purchase = purchaseResult.rows[0];
          
          if (purchase.payment_id !== externalRef) {
            console.log(`VIP external_reference mismatch: expected ${purchase.payment_id}, got ${externalRef}`);
            return res.status(400).json({ error: 'External reference mismatch' });
          }
          
          if (purchase.plan_id.toString() !== planId) {
            console.log(`VIP plan mismatch: expected ${planId}, got ${purchase.plan_id}`);
            return res.status(400).json({ error: 'Plan mismatch' });
          }
          
          if (purchase.mp_payment_id !== null) {
            console.log(`VIP purchase already has MP payment ID: ${purchase.mp_payment_id}`);
            return res.status(200).json({ received: true, already_processed: true });
          }
          
          const planResult = await vipPool.query(
            "SELECT * FROM server_vip_config WHERE id = $1 AND guild_id = $2",
            [planId, guildId]
          );
          
          if (planResult.rows.length === 0) {
            console.log(`VIP plan not found for ${planId}`);
            return res.status(400).json({ error: 'Plan not found' });
          }
          
          const plan = planResult.rows[0];
          
          const paidAmount = Math.round(paymentDetails.transaction_amount * 100);
          if (paidAmount !== plan.price_cents) {
            console.log(`VIP payment amount mismatch: paid ${paidAmount}, expected ${plan.price_cents}`);
            return res.status(400).json({ error: 'Payment amount mismatch' });
          }
          
          const expiresAt = new Date();
          expiresAt.setDate(expiresAt.getDate() + plan.duration_days);
          
          const updateResult = await vipPool.query(
            `UPDATE server_vip_purchases 
             SET payment_status = 'approved', expires_at = $1, mp_payment_id = $2
             WHERE payment_id = $3 AND mp_payment_id IS NULL AND payment_status = 'pending'
             RETURNING id`,
            [expiresAt, paymentId.toString(), externalRef]
          );
          
          if (updateResult.rowCount === 0) {
            console.log(`VIP purchase already processed or invalid for ${externalRef}`);
            return res.status(200).json({ received: true, already_processed: true });
          }
          
          console.log(`✅ VIP activated: User ${userId} in guild ${guildId} - Plan ${plan.plan_name}`);
          
          if (plan.role_id) {
            try {
              const discordClient = getDiscordClient();
              if (discordClient) {
                const guild = await discordClient.guilds.fetch(guildId);
                if (guild) {
                  const member = await guild.members.fetch(userId);
                  if (member && !member.roles.cache.has(plan.role_id)) {
                    await member.roles.add(plan.role_id, `VIP ${plan.plan_name} ativado via pagamento`);
                    console.log(`👑 VIP role ${plan.role_id} assigned to user ${userId}`);
                  }
                }
              }
            } catch (roleErr) {
              console.error(`Failed to assign VIP role: ${roleErr.message}`);
            }
          }
        }
      }
    }
    
    res.status(200).json({ received: true });
  } catch (err) {
    console.error('VIP Webhook error:', err.message);
    res.status(400).json({ error: 'Webhook error' });
  }
});

app.use(express.json());

function loadTokens() {
  try {
    if (fs.existsSync(TOKENS_FILE)) {
      return JSON.parse(fs.readFileSync(TOKENS_FILE, "utf8"));
    }
  } catch (e) {}
  return {};
}

function saveTokens(tokens) {
  fs.writeFileSync(TOKENS_FILE, JSON.stringify(tokens, null, 2));
}

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
    }
  } catch (e) {}
  return { default: { atendimentoAtivo: true, autoCloseTime: 15 } };
}

function saveConfig(config) {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}

function loadBotGuilds() {
  try {
    if (fs.existsSync(BOT_GUILDS_FILE)) {
      return JSON.parse(fs.readFileSync(BOT_GUILDS_FILE, "utf8"));
    }
  } catch (e) {}
  return [];
}

function generateToken() {
  return crypto.randomBytes(32).toString("hex");
}

function cleanExpiredTokens(tokens) {
  const now = Date.now();
  const cleaned = {};
  for (const [token, data] of Object.entries(tokens)) {
    if (data.expiresAt > now) {
      cleaned[token] = data;
    }
  }
  return cleaned;
}

function authMiddleware(req, res, next) {
  const token = req.query.token || req.headers['x-auth-token'];
  if (!token) {
    return res.status(401).json({ error: "Token não fornecido" });
  }
  
  const tokens = cleanExpiredTokens(loadTokens());
  saveTokens(tokens);
  
  if (!tokens[token]) {
    return res.status(401).json({ error: "Token inválido ou expirado" });
  }
  
  req.userSession = tokens[token];
  req.sessionToken = token;
  next();
}

// ================= HOME =================
app.get("/", (req, res) => {
  const token = req.query.token;
  let user = null;

  if (token) {
    const tokens = cleanExpiredTokens(loadTokens());
    saveTokens(tokens);
    if (tokens[token]) {
      user = tokens[token].user;
    }
  }

  if (user) {
    return res.send(getDashboardHTML(user, token));
  }
  
  return res.send(getLoginHTML());
});

// ================= VERIFICAR TOKEN =================
app.get("/api/verify", (req, res) => {
  const token = req.query.token;
  if (!token) {
    return res.json({ valid: false });
  }
  
  const tokens = cleanExpiredTokens(loadTokens());
  saveTokens(tokens);
  
  if (tokens[token]) {
    return res.json({ valid: true, user: tokens[token].user });
  }
  return res.json({ valid: false });
});

// ================= LOGIN =================
app.get("/login", (req, res) => {
  console.log("Iniciando fluxo de login...");
  const redirectUri = process.env.REDIRECT_URI.endsWith("/auth") 
    ? process.env.REDIRECT_URI 
    : process.env.REDIRECT_URI + "/auth";
    
  const url = "https://discord.com/oauth2/authorize" +
    "?client_id=" + process.env.CLIENT_ID +
    "&response_type=code" +
    "&scope=identify%20guilds" +
    "&prompt=consent" +
    "&redirect_uri=" + encodeURIComponent(redirectUri);

  res.redirect(url);
});

// ================= CALLBACK =================
app.get("/auth", async (req, res) => {
  const code = req.query.code;
  console.log("Callback recebido, código:", code ? "Sim" : "Não");
  if (!code) return res.send("Código não recebido. Você deve iniciar o login pela página inicial.");

  try {
    const redirectUri = process.env.REDIRECT_URI.endsWith("/auth") 
      ? process.env.REDIRECT_URI 
      : process.env.REDIRECT_URI + "/auth";

    const params = new URLSearchParams();
    params.append('client_id', process.env.CLIENT_ID);
    params.append('client_secret', process.env.CLIENT_SECRET);
    params.append('grant_type', 'authorization_code');
    params.append('code', code);
    params.append('redirect_uri', redirectUri);

    const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params
    });

    const tokenData = await tokenRes.json();

    if (!tokenData.access_token) {
      console.log("Erro no token:", tokenData);
      return res.send("Erro ao obter token do Discord.");
    }

    const userRes = await fetch("https://discord.com/api/users/@me", {
      headers: { Authorization: "Bearer " + tokenData.access_token }
    });
    const user = await userRes.json();
    console.log("Usuário Discord obtido:", user.username);

    const sessionToken = generateToken();
    const tokens = cleanExpiredTokens(loadTokens());
    tokens[sessionToken] = {
      user: {
        id: user.id,
        username: user.username,
        avatar: user.avatar
      },
      accessToken: tokenData.access_token,
      expiresAt: Date.now() + (7 * 24 * 60 * 60 * 1000)
    };
    saveTokens(tokens);

    console.log("Token gerado, redirecionando...");
    res.redirect("/?token=" + sessionToken);
  } catch (err) {
    console.error("Erro no processo de Auth:", err);
    res.status(500).send("Erro interno no OAuth.");
  }
});

// ================= API: LISTAR SERVIDORES =================
app.get("/api/guilds", authMiddleware, async (req, res) => {
  try {
    const accessToken = req.userSession.accessToken;
    
    const guildsRes = await fetch("https://discord.com/api/users/@me/guilds", {
      headers: { Authorization: "Bearer " + accessToken }
    });
    
    const userGuilds = await guildsRes.json();
    
    if (!Array.isArray(userGuilds)) {
      return res.status(500).json({ error: "Erro ao buscar servidores" });
    }
    
    const botGuilds = loadBotGuilds();
    const botGuildIds = new Set(botGuilds.map(g => g.id));
    
    const manageableGuilds = userGuilds.filter(g => {
      const permissions = BigInt(g.permissions);
      const MANAGE_GUILD = BigInt(0x20);
      const hasPermission = (permissions & MANAGE_GUILD) === MANAGE_GUILD;
      const botIsPresent = botGuildIds.has(g.id);
      return hasPermission && botIsPresent;
    });
    
    const config = loadConfig();
    const guildsWithConfig = manageableGuilds.map(g => ({
      id: g.id,
      name: g.name,
      icon: g.icon,
      config: config[g.id] || config.default
    }));
    
    res.json(guildsWithConfig);
  } catch (err) {
    console.error("Erro ao buscar servidores:", err);
    res.status(500).json({ error: "Erro interno" });
  }
});

// ================= API: CANAIS DE UM SERVIDOR =================
const GUILD_CHANNELS_FILE = "./guild_channels.json";

function loadGuildChannels() {
  try {
    if (fs.existsSync(GUILD_CHANNELS_FILE)) {
      return JSON.parse(fs.readFileSync(GUILD_CHANNELS_FILE, "utf8"));
    }
  } catch (e) {}
  return {};
}

app.get("/api/guilds/:guildId/channels", authMiddleware, (req, res) => {
  const botGuilds = loadBotGuilds();
  const botGuildIds = new Set(botGuilds.map(g => g.id));
  
  if (!botGuildIds.has(req.params.guildId)) {
    return res.status(403).json({ error: "Bot não está neste servidor" });
  }
  
  const guildChannels = loadGuildChannels();
  const channels = guildChannels[req.params.guildId] || [];
  res.json(channels);
});

// ================= API: OBTER CONFIG DE UM SERVIDOR =================
app.get("/api/guilds/:guildId/config", authMiddleware, (req, res) => {
  const botGuilds = loadBotGuilds();
  const botGuildIds = new Set(botGuilds.map(g => g.id));
  
  if (!botGuildIds.has(req.params.guildId)) {
    return res.status(403).json({ error: "Bot não está neste servidor" });
  }
  
  const config = loadConfig();
  const guildConfig = config[req.params.guildId] || config.default;
  res.json(guildConfig);
});

// ================= API: SALVAR CONFIG DE UM SERVIDOR =================
app.put("/api/guilds/:guildId/config", authMiddleware, (req, res) => {
  try {
    const botGuilds = loadBotGuilds();
    const botGuildIds = new Set(botGuilds.map(g => g.id));
    
    if (!botGuildIds.has(req.params.guildId)) {
      return res.status(403).json({ error: "Bot não está neste servidor" });
    }
    
    const config = loadConfig();
    const guildId = req.params.guildId;
    
    if (!config[guildId]) {
      config[guildId] = { ...config.default };
    }
    
    const { 
      prefix,
      atendimentoAtivo, autoCloseTime, logChannel,
      welcomeAtivo, welcomeChannel, welcomeMessage, goodbyeAtivo, goodbyeMessage,
      antiLink, antiInvite, antiSpam, spamLimit, antiCaps, antiBadWords, modLogChannel,
      toxicityDetector, contentFilter,
      modAction, warnLimit, muteTime, muteRole,
      logJoin, logDelete, logEdit, logChannelGeneral,
      immuneRole, modRole, ignoredChannel,
      autoRoleAtivo, autoRoleId,
      xpAtivo, levelUpChannel, xpBase, xpMultiplier, levelNotify,
      levelUpMessage, ticketOpenMessage,
      starboardAtivo, starboardChannel, starboardEmoji, starboardMin,
      suggestAtivo, suggestChannel, suggestVote,
      countingAtivo, countingChannel, countingReset,
      afkAtivo, afkNick,
      embedColor, embedFooter, embedTimestamp
    } = req.body;
    
    // Configurações Gerais
    if (typeof prefix === 'string' && prefix.length >= 1 && prefix.length <= 5) config[guildId].prefix = prefix;
    
    // Atendimento Emocional
    if (typeof atendimentoAtivo === 'boolean') config[guildId].atendimentoAtivo = atendimentoAtivo;
    if (typeof autoCloseTime === 'number' && autoCloseTime >= 1 && autoCloseTime <= 60) config[guildId].autoCloseTime = autoCloseTime;
    if (typeof logChannel === 'string') config[guildId].logChannel = logChannel;
    if (typeof ticketOpenMessage === 'string') config[guildId].ticketOpenMessage = ticketOpenMessage;
    
    // Boas-vindas e Despedida
    if (typeof welcomeAtivo === 'boolean') config[guildId].welcomeAtivo = welcomeAtivo;
    if (typeof welcomeChannel === 'string') config[guildId].welcomeChannel = welcomeChannel;
    if (typeof welcomeMessage === 'string') config[guildId].welcomeMessage = welcomeMessage;
    if (typeof goodbyeAtivo === 'boolean') config[guildId].goodbyeAtivo = goodbyeAtivo;
    if (typeof goodbyeMessage === 'string') config[guildId].goodbyeMessage = goodbyeMessage;
    
    // Moderação
    if (typeof antiLink === 'boolean') config[guildId].antiLink = antiLink;
    if (typeof antiInvite === 'boolean') config[guildId].antiInvite = antiInvite;
    if (typeof antiSpam === 'boolean') config[guildId].antiSpam = antiSpam;
    if (typeof spamLimit === 'number' && spamLimit >= 3 && spamLimit <= 15) config[guildId].spamLimit = spamLimit;
    if (typeof antiCaps === 'boolean') config[guildId].antiCaps = antiCaps;
    if (typeof antiBadWords === 'boolean') config[guildId].antiBadWords = antiBadWords;
    if (typeof modLogChannel === 'string') config[guildId].modLogChannel = modLogChannel;
    
    // Moderação com IA
    if (typeof toxicityDetector === 'boolean') config[guildId].toxicityDetector = toxicityDetector;
    if (typeof contentFilter === 'boolean') config[guildId].contentFilter = contentFilter;
    
    // Logs da Moderação com IA
    const { aiLogChannel, modIgnoredRoles, aiIgnoredRoles } = req.body;
    if (typeof aiLogChannel === 'string') config[guildId].aiLogChannel = aiLogChannel;
    if (Array.isArray(modIgnoredRoles)) config[guildId].modIgnoredRoles = modIgnoredRoles.filter(Boolean);
    if (Array.isArray(aiIgnoredRoles)) config[guildId].aiIgnoredRoles = aiIgnoredRoles.filter(Boolean);
    
    // Punições automáticas
    if (typeof modAction === 'string') config[guildId].modAction = modAction;
    if (typeof warnLimit === 'number' && warnLimit >= 1 && warnLimit <= 10) config[guildId].warnLimit = warnLimit;
    if (typeof muteTime === 'number' && muteTime >= 1 && muteTime <= 1440) config[guildId].muteTime = muteTime;
    if (typeof muteRole === 'string') config[guildId].muteRole = muteRole;
    
    // Logs do servidor
    if (typeof logJoin === 'boolean') config[guildId].logJoin = logJoin;
    if (typeof logDelete === 'boolean') config[guildId].logDelete = logDelete;
    if (typeof logEdit === 'boolean') config[guildId].logEdit = logEdit;
    if (typeof logChannelGeneral === 'string') config[guildId].logChannelGeneral = logChannelGeneral;
    
    // Permissões
    if (typeof immuneRole === 'string') config[guildId].immuneRole = immuneRole;
    if (typeof modRole === 'string') config[guildId].modRole = modRole;
    if (typeof ignoredChannel === 'string') config[guildId].ignoredChannel = ignoredChannel;
    
    // Auto-Role
    if (typeof autoRoleAtivo === 'boolean') config[guildId].autoRoleAtivo = autoRoleAtivo;
    if (typeof autoRoleId === 'string') config[guildId].autoRoleId = autoRoleId;
    
    
    // XP e Níveis
    if (typeof xpAtivo === 'boolean') config[guildId].xpAtivo = xpAtivo;
    if (typeof levelUpChannel === 'string') config[guildId].levelUpChannel = levelUpChannel;
    if (typeof xpBase === 'number' && xpBase >= 1 && xpBase <= 100) config[guildId].xpBase = xpBase;
    if (typeof xpMultiplier === 'number' && xpMultiplier >= 0.5 && xpMultiplier <= 5) config[guildId].xpMultiplier = xpMultiplier;
    if (typeof levelNotify === 'boolean') config[guildId].levelNotify = levelNotify;
    if (typeof levelUpMessage === 'string') config[guildId].levelUpMessage = levelUpMessage;
    
    // Starboard
    if (typeof starboardAtivo === 'boolean') config[guildId].starboardAtivo = starboardAtivo;
    if (typeof starboardChannel === 'string') config[guildId].starboardChannel = starboardChannel;
    if (typeof starboardEmoji === 'string') config[guildId].starboardEmoji = starboardEmoji;
    if (typeof starboardMin === 'number' && starboardMin >= 1 && starboardMin <= 50) config[guildId].starboardMin = starboardMin;
    
    // Sugestões
    if (typeof suggestAtivo === 'boolean') config[guildId].suggestAtivo = suggestAtivo;
    if (typeof suggestChannel === 'string') config[guildId].suggestChannel = suggestChannel;
    if (typeof suggestVote === 'boolean') config[guildId].suggestVote = suggestVote;
    
    // Contagem
    if (typeof countingAtivo === 'boolean') config[guildId].countingAtivo = countingAtivo;
    if (typeof countingChannel === 'string') config[guildId].countingChannel = countingChannel;
    if (typeof countingReset === 'boolean') config[guildId].countingReset = countingReset;
    
    // AFK
    if (typeof afkAtivo === 'boolean') config[guildId].afkAtivo = afkAtivo;
    if (typeof afkNick === 'boolean') config[guildId].afkNick = afkNick;
    
    
    // Embed Padrão
    if (typeof embedColor === 'string') config[guildId].embedColor = embedColor;
    if (typeof embedFooter === 'string') config[guildId].embedFooter = embedFooter;
    if (typeof embedTimestamp === 'boolean') config[guildId].embedTimestamp = embedTimestamp;
    
    saveConfig(config);
    res.json({ success: true, config: config[guildId] });
  } catch (err) {
    console.error("Erro ao salvar config:", err);
    res.status(500).json({ error: "Erro ao salvar configuração" });
  }
});

// Helper para verificar acesso ao servidor (verifica bot E permissões do usuário)
async function checkGuildAccessAsync(req, res) {
  const botGuilds = loadBotGuilds();
  const botGuildIds = new Set(botGuilds.map(g => g.id));
  
  if (!botGuildIds.has(req.params.guildId)) {
    res.status(403).json({ error: "Bot não está neste servidor" });
    return false;
  }
  
  try {
    const accessToken = req.userSession.accessToken;
    const guildsRes = await fetch("https://discord.com/api/users/@me/guilds", {
      headers: { Authorization: "Bearer " + accessToken }
    });
    const userGuilds = await guildsRes.json();
    
    if (!Array.isArray(userGuilds)) {
      res.status(401).json({ error: "Erro ao verificar permissões" });
      return false;
    }
    
    const targetGuild = userGuilds.find(g => g.id === req.params.guildId);
    if (!targetGuild) {
      res.status(403).json({ error: "Você não está neste servidor" });
      return false;
    }
    
    const permissions = BigInt(targetGuild.permissions);
    const MANAGE_GUILD = BigInt(0x20);
    if ((permissions & MANAGE_GUILD) !== MANAGE_GUILD) {
      res.status(403).json({ error: "Você não tem permissão para gerenciar este servidor" });
      return false;
    }
    
    return true;
  } catch (err) {
    res.status(500).json({ error: "Erro ao verificar permissões" });
    return false;
  }
}

// ================= API: LISTAR CARGOS DO SERVIDOR =================
app.get("/api/guilds/:guildId/roles", authMiddleware, async (req, res) => {
  if (!await checkGuildAccessAsync(req, res)) return;
  
  try {
    const rolesRes = await fetch(`https://discord.com/api/v10/guilds/${req.params.guildId}/roles`, {
      headers: { Authorization: `Bot ${process.env.TOKEN}` }
    });
    
    if (!rolesRes.ok) {
      return res.status(404).json({ error: "Servidor não encontrado" });
    }
    
    const allRoles = await rolesRes.json();
    
    const roles = allRoles
      .filter(r => r.id !== req.params.guildId && !r.managed)
      .sort((a, b) => b.position - a.position)
      .map(r => ({ 
        id: r.id, 
        name: r.name, 
        color: r.color ? `#${r.color.toString(16).padStart(6, '0')}` : '#99aab5' 
      }));
    
    res.json(roles);
  } catch (err) {
    console.error("Erro ao listar cargos:", err);
    res.status(500).json({ error: "Erro ao listar cargos" });
  }
});

// ================= API: VIP - LISTAR PLANOS =================
app.get("/api/guilds/:guildId/vip/plans", authMiddleware, async (req, res) => {
  if (!await checkGuildAccessAsync(req, res)) return;
  
  try {
    const result = await vipPool.query(
      "SELECT id, plan_name, plan_description, price_cents, duration_days, role_id, active FROM server_vip_config WHERE guild_id = $1 AND plan_name != '__config__' ORDER BY price_cents",
      [req.params.guildId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error("Erro ao listar planos VIP:", err);
    res.status(500).json({ error: "Erro ao listar planos" });
  }
});

// ================= API: VIP - CRIAR PLANO =================
app.post("/api/guilds/:guildId/vip/plans", authMiddleware, async (req, res) => {
  if (!await checkGuildAccessAsync(req, res)) return;
  
  try {
    const { plan_name, plan_description, price_cents, duration_days, role_id } = req.body;
    
    if (!plan_name || !price_cents || !duration_days) {
      return res.status(400).json({ error: "Campos obrigatórios: plan_name, price_cents, duration_days" });
    }
    
    const result = await vipPool.query(
      `INSERT INTO server_vip_config (guild_id, plan_name, plan_description, price_cents, duration_days, role_id, active)
       VALUES ($1, $2, $3, $4, $5, $6, true) RETURNING id`,
      [req.params.guildId, plan_name, plan_description || '', price_cents, duration_days, role_id || null]
    );
    
    res.json({ success: true, id: result.rows[0].id });
  } catch (err) {
    console.error("Erro ao criar plano VIP:", err);
    res.status(500).json({ error: "Erro ao criar plano" });
  }
});

// ================= API: VIP - EDITAR PLANO =================
app.put("/api/guilds/:guildId/vip/plans/:planId", authMiddleware, async (req, res) => {
  if (!await checkGuildAccessAsync(req, res)) return;
  
  try {
    const { plan_name, plan_description, price_cents, duration_days, role_id, active } = req.body;
    
    const updates = [];
    const values = [];
    let idx = 1;
    
    if (plan_name) { updates.push(`plan_name = $${idx++}`); values.push(plan_name); }
    if (plan_description !== undefined) { updates.push(`plan_description = $${idx++}`); values.push(plan_description); }
    if (price_cents) { updates.push(`price_cents = $${idx++}`); values.push(price_cents); }
    if (duration_days) { updates.push(`duration_days = $${idx++}`); values.push(duration_days); }
    if (role_id !== undefined) { updates.push(`role_id = $${idx++}`); values.push(role_id || null); }
    if (typeof active === 'boolean') { updates.push(`active = $${idx++}`); values.push(active); }
    
    if (updates.length === 0) {
      return res.status(400).json({ error: "Nenhum campo para atualizar" });
    }
    
    values.push(req.params.planId, req.params.guildId);
    
    await vipPool.query(
      `UPDATE server_vip_config SET ${updates.join(", ")} WHERE id = $${idx++} AND guild_id = $${idx}`,
      values
    );
    
    res.json({ success: true });
  } catch (err) {
    console.error("Erro ao editar plano VIP:", err);
    res.status(500).json({ error: "Erro ao editar plano" });
  }
});

// ================= API: VIP - REMOVER PLANO =================
app.delete("/api/guilds/:guildId/vip/plans/:planId", authMiddleware, async (req, res) => {
  if (!await checkGuildAccessAsync(req, res)) return;
  
  try {
    const purchaseCheck = await vipPool.query(
      "SELECT COUNT(*) FROM server_vip_purchases WHERE plan_id = $1",
      [req.params.planId]
    );
    
    if (parseInt(purchaseCheck.rows[0].count) > 0) {
      await vipPool.query(
        "UPDATE server_vip_config SET active = false WHERE id = $1 AND guild_id = $2",
        [req.params.planId, req.params.guildId]
      );
      return res.json({ success: true, deactivated: true, message: "Plano desativado (possui compras associadas)" });
    }
    
    await vipPool.query(
      "DELETE FROM server_vip_config WHERE id = $1 AND guild_id = $2",
      [req.params.planId, req.params.guildId]
    );
    res.json({ success: true });
  } catch (err) {
    console.error("Erro ao remover plano VIP:", err);
    res.status(500).json({ error: "Erro ao remover plano" });
  }
});

// ================= API: VIP - SALVAR TOKEN MP =================
app.put("/api/guilds/:guildId/vip/token", authMiddleware, async (req, res) => {
  if (!await checkGuildAccessAsync(req, res)) return;
  
  try {
    const { mp_access_token } = req.body;
    
    if (!mp_access_token) {
      return res.status(400).json({ error: "Token obrigatório" });
    }
    
    const existing = await vipPool.query(
      "SELECT id FROM server_vip_config WHERE guild_id = $1 AND plan_name = '__config__' LIMIT 1",
      [req.params.guildId]
    );
    
    if (existing.rows.length === 0) {
      await vipPool.query(
        `INSERT INTO server_vip_config (guild_id, plan_name, price_cents, duration_days, active, mp_access_token)
         VALUES ($1, '__config__', 0, 0, false, $2)`,
        [req.params.guildId, mp_access_token]
      );
    } else {
      await vipPool.query(
        "UPDATE server_vip_config SET mp_access_token = $1 WHERE guild_id = $2 AND plan_name = '__config__'",
        [mp_access_token, req.params.guildId]
      );
    }
    
    res.json({ success: true });
  } catch (err) {
    console.error("Erro ao salvar token MP:", err);
    res.status(500).json({ error: "Erro ao salvar token" });
  }
});

// ================= API: VIP - VERIFICAR TOKEN =================
app.get("/api/guilds/:guildId/vip/token-status", authMiddleware, async (req, res) => {
  if (!await checkGuildAccessAsync(req, res)) return;
  
  try {
    const result = await vipPool.query(
      "SELECT mp_access_token FROM server_vip_config WHERE guild_id = $1 AND plan_name = '__config__' AND mp_access_token IS NOT NULL LIMIT 1",
      [req.params.guildId]
    );
    res.json({ hasToken: result.rows.length > 0 && result.rows[0].mp_access_token });
  } catch (err) {
    res.json({ hasToken: false });
  }
});

// ================= API: VIP - SALVAR CHAVE PIX =================
app.put("/api/guilds/:guildId/vip/pixkey", authMiddleware, async (req, res) => {
  if (!await checkGuildAccessAsync(req, res)) return;
  
  try {
    const { pix_key } = req.body;
    
    if (!pix_key) {
      return res.status(400).json({ error: "Chave Pix obrigatória" });
    }
    
    const existing = await vipPool.query(
      "SELECT id FROM server_vip_config WHERE guild_id = $1 AND plan_name = '__config__' LIMIT 1",
      [req.params.guildId]
    );
    
    if (existing.rows.length > 0) {
      await vipPool.query(
        "UPDATE server_vip_config SET pix_key = $1 WHERE guild_id = $2 AND plan_name = '__config__'",
        [pix_key, req.params.guildId]
      );
    } else {
      await vipPool.query(
        "INSERT INTO server_vip_config (guild_id, plan_name, price_cents, duration_days, active, pix_key) VALUES ($1, '__config__', 0, 0, false, $2)",
        [req.params.guildId, pix_key]
      );
    }
    
    res.json({ success: true });
  } catch (err) {
    console.error("Erro ao salvar chave Pix:", err);
    res.status(500).json({ error: "Erro ao salvar chave Pix" });
  }
});

// ================= API: VIP - VERIFICAR CHAVE PIX =================
app.get("/api/guilds/:guildId/vip/pixkey-status", authMiddleware, async (req, res) => {
  if (!await checkGuildAccessAsync(req, res)) return;
  
  try {
    const result = await vipPool.query(
      "SELECT pix_key FROM server_vip_config WHERE guild_id = $1 AND plan_name = '__config__' AND pix_key IS NOT NULL LIMIT 1",
      [req.params.guildId]
    );
    if (result.rows.length > 0 && result.rows[0].pix_key) {
      const key = result.rows[0].pix_key;
      res.json({ hasPixKey: true, pixKeyPreview: key.substring(0, 10) });
    } else {
      res.json({ hasPixKey: false });
    }
  } catch (err) {
    res.json({ hasPixKey: false });
  }
});

// ================= API: VIP - CONFIGURAÇÃO COMPLETA =================
app.get("/api/guilds/:guildId/vip/config", authMiddleware, async (req, res) => {
  if (!await checkGuildAccessAsync(req, res)) return;
  
  try {
    const result = await vipPool.query(
      "SELECT payment_mode, shop_title, shop_description, pix_key, mp_access_token, payment_url FROM server_vip_config WHERE guild_id = $1 AND plan_name = '__config__' LIMIT 1",
      [req.params.guildId]
    );
    if (result.rows.length > 0) {
      const row = result.rows[0];
      res.json({
        payment_mode: row.payment_mode || 'auto',
        shop_title: row.shop_title || '',
        shop_description: row.shop_description || '',
        hasPixKey: !!row.pix_key,
        pixKeyPreview: row.pix_key ? row.pix_key.substring(0, 10) : '',
        hasMpToken: !!row.mp_access_token,
        hasPaymentUrl: !!row.payment_url,
        paymentUrlPreview: row.payment_url ? row.payment_url.substring(0, 25) : ''
      });
    } else {
      res.json({ payment_mode: 'auto', shop_title: '', shop_description: '', hasPixKey: false, hasMpToken: false, hasPaymentUrl: false });
    }
  } catch (err) {
    res.json({ payment_mode: 'auto', shop_title: '', shop_description: '', hasPixKey: false, hasMpToken: false });
  }
});

// ================= API: VIP - SALVAR MODO DE PAGAMENTO =================
app.put("/api/guilds/:guildId/vip/payment-mode", authMiddleware, async (req, res) => {
  if (!await checkGuildAccessAsync(req, res)) return;
  
  try {
    const { payment_mode } = req.body;
    
    if (!['auto', 'mercadopago', 'pix_manual'].includes(payment_mode)) {
      return res.status(400).json({ error: "Modo inválido" });
    }
    
    const existing = await vipPool.query(
      "SELECT id FROM server_vip_config WHERE guild_id = $1 AND plan_name = '__config__' LIMIT 1",
      [req.params.guildId]
    );
    
    if (existing.rows.length > 0) {
      await vipPool.query(
        "UPDATE server_vip_config SET payment_mode = $1 WHERE guild_id = $2 AND plan_name = '__config__'",
        [payment_mode, req.params.guildId]
      );
    } else {
      await vipPool.query(
        "INSERT INTO server_vip_config (guild_id, plan_name, price_cents, duration_days, active, payment_mode) VALUES ($1, '__config__', 0, 0, false, $2)",
        [req.params.guildId, payment_mode]
      );
    }
    
    res.json({ success: true });
  } catch (err) {
    console.error("Erro ao salvar modo de pagamento:", err);
    res.status(500).json({ error: "Erro ao salvar" });
  }
});

// ================= API: VIP - SALVAR TEXTOS DA LOJA =================
app.put("/api/guilds/:guildId/vip/texts", authMiddleware, async (req, res) => {
  if (!await checkGuildAccessAsync(req, res)) return;
  
  try {
    const { shop_title, shop_description } = req.body;
    
    const existing = await vipPool.query(
      "SELECT id FROM server_vip_config WHERE guild_id = $1 AND plan_name = '__config__' LIMIT 1",
      [req.params.guildId]
    );
    
    if (existing.rows.length > 0) {
      await vipPool.query(
        "UPDATE server_vip_config SET shop_title = $1, shop_description = $2 WHERE guild_id = $3 AND plan_name = '__config__'",
        [shop_title || null, shop_description || null, req.params.guildId]
      );
    } else {
      await vipPool.query(
        "INSERT INTO server_vip_config (guild_id, plan_name, price_cents, duration_days, active, shop_title, shop_description) VALUES ($1, '__config__', 0, 0, false, $2, $3)",
        [req.params.guildId, shop_title || null, shop_description || null]
      );
    }
    
    res.json({ success: true });
  } catch (err) {
    console.error("Erro ao salvar textos VIP:", err);
    res.status(500).json({ error: "Erro ao salvar" });
  }
});

// ================= API: PEGAR DAILY =================
const ECONOMY_FILE = "./economy.json";

function loadEconomy() {
  try {
    if (fs.existsSync(ECONOMY_FILE)) {
      return JSON.parse(fs.readFileSync(ECONOMY_FILE, "utf8"));
    }
  } catch (e) {}
  return {};
}

function saveEconomy(data) {
  fs.writeFileSync(ECONOMY_FILE, JSON.stringify(data, null, 2));
}

// Rate limit específico para o daily: máx 5 tentativas por minuto por IP
app.post("/api/daily", authMiddleware, createRateLimit(5, 60 * 1000, "Muitas tentativas de daily. Aguarde."), async (req, res) => {
  try {
    const userId = req.userSession.user.id;
    const ip = getRealIP(req);

    // 1. Verificar cooldown por userId (24h)
    const economy = loadEconomy();
    if (!economy[userId]) economy[userId] = { money: 0, lastDaily: 0 };
    const user = economy[userId];
    const now = Date.now();
    const cooldown = 24 * 60 * 60 * 1000;

    if (now - user.lastDaily < cooldown) {
      const remaining = Math.ceil((cooldown - (now - user.lastDaily)) / 3600000);
      return res.json({ success: false, error: "cooldown", hoursRemaining: remaining });
    }

    // 2. Verificar limite de contas por IP (máx 2 contas por IP por dia)
    const ipCheck = checkDailyIP(ip, userId, 2);
    if (!ipCheck.allowed) {
      console.warn(`[DAILY BLOCKED] IP ${ip} tentou claim em mais de 2 contas hoje.`);
      return res.status(403).json({
        success: false,
        error: "ip_limit",
        message: "Limite diário de resgates por conexão atingido."
      });
    }

    // 3. Verificar VPN/proxy (assíncrono, não bloqueia se API falhar)
    const vpn = await isVPNOrProxy(ip);
    if (vpn) {
      console.warn(`[DAILY VPN] IP ${ip} detectado como VPN/proxy — bloqueado para userId ${userId}`);
      return res.status(403).json({
        success: false,
        error: "vpn_detected",
        message: "VPN e proxies não são permitidos para resgatar o daily. Desative e tente novamente."
      });
    }

    // 4. Processar o daily
    const activeSub = await getActiveSubscription(userId);
    const baseAmount = Math.floor(Math.random() * 501) + 500;
    const amount = activeSub ? baseAmount * 3 : baseAmount;
    const isPremium = !!activeSub;

    user.money = (user.money || 0) + amount;
    user.lastDaily = now;
    user.dailyCount = (user.dailyCount || 0) + 1;
    saveEconomy(economy);

    res.json({ success: true, amount, isPremium, newBalance: user.money });
  } catch (err) {
    console.error("Erro no daily:", err);
    res.status(500).json({ error: "Erro interno" });
  }
});


app.get("/api/balance", authMiddleware, (req, res) => {
  try {
    const userId = req.userSession.user.id;
    const economy = loadEconomy();
    const user = economy[userId] || { money: 0, lastDaily: 0 };
    
    const now = Date.now();
    const cooldown = 24 * 60 * 60 * 1000;
    const canClaimDaily = now - (user.lastDaily || 0) >= cooldown;
    const hoursRemaining = canClaimDaily ? 0 : Math.ceil((cooldown - (now - user.lastDaily)) / 3600000);
    
    res.json({ 
      balance: user.money || 0,
      canClaimDaily: canClaimDaily,
      hoursRemaining: hoursRemaining
    });
  } catch (err) {
    res.status(500).json({ error: "Erro interno" });
  }
});

// ================= LOJA PREMIUM =================
app.get("/api/premium/products", (req, res) => {
  res.json(PREMIUM_PRODUCTS);
});

app.get("/api/premium/inventory", authMiddleware, async (req, res) => {
  try {
    const userId = req.userSession.user.id;
    const items = await getUserPremiumItems(userId);
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: "Erro ao buscar inventário" });
  }
});

app.get("/api/premium/history", authMiddleware, async (req, res) => {
  try {
    const userId = req.userSession.user.id;
    const history = await getPurchaseHistory(userId);
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: "Erro ao buscar histórico" });
  }
});

app.post("/api/premium/checkout", authMiddleware, async (req, res) => {
  try {
    const userId = req.userSession.user.id;
    const { productId } = req.body;
    
    const product = getProductById(productId);
    if (!product) {
      return res.status(400).json({ error: "Produto não encontrado" });
    }
    
    if (['badges', 'frames', 'banners', 'titles'].includes(product.category)) {
      const hasItem = await hasPremiumItem(userId, productId);
      if (hasItem) {
        return res.status(400).json({ error: "Você já possui este item" });
      }
    }
    
    const baseUrl = `https://${process.env.REPLIT_DOMAINS?.split(',')[0] || req.get('host')}`;
    const { MercadoPagoConfig, Payment } = require("mercadopago");
    
    if (!process.env.MERCADOPAGO_ACCESS_TOKEN) {
      return res.status(500).json({ error: "Sistema de pagamento não configurado" });
    }
    
    const mpClient = new MercadoPagoConfig({ accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN });
    const payment = new Payment(mpClient);
    
    const externalReference = `premium_${userId}_${productId}_${Date.now()}`;
    
    const paymentData = await payment.create({
      body: {
        transaction_amount: product.price / 100,
        description: `${product.name} - Dednx Bot`,
        payment_method_id: "pix",
        external_reference: externalReference,
        notification_url: `${baseUrl}/api/mercadopago/webhook`,
        metadata: {
          user_id: userId,
          product_id: productId,
          category: product.category
        },
        payer: {
          email: "comprador@dednx.com"
        }
      }
    });
    
    const pixData = paymentData.point_of_interaction?.transaction_data;
    
    if (!pixData || !pixData.qr_code) {
      return res.status(500).json({ error: "Erro ao gerar código Pix" });
    }
    
    res.json({ 
      pix: true,
      qrCode: pixData.qr_code,
      qrCodeBase64: pixData.qr_code_base64,
      value: (product.price / 100).toFixed(2).replace('.', ','),
      productName: product.name,
      paymentId: paymentData.id
    });
  } catch (err) {
    console.error("Erro no checkout:", err);
    res.status(500).json({ error: "Erro ao criar checkout" });
  }
});

// ================= PREMIUM MENSAL - SUBSCRIPTION =================

// Verifica pagamento diretamente no MercadoPago e ativa se aprovado
app.post("/api/subscription/verify-payment", authMiddleware, async (req, res) => {
  try {
    const userId = req.userSession.user.id;
    const { paymentId } = req.body;
    if (!paymentId) return res.status(400).json({ error: "paymentId obrigatório" });

    // Verifica se já está ativo
    const existing = await getActiveSubscription(userId);
    if (existing) return res.json({ status: "active", activated: false });

    // Consulta diretamente no MercadoPago
    const { MercadoPagoConfig, Payment } = require("mercadopago");
    const mpClient = new MercadoPagoConfig({ accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN });
    const paymentClient = new Payment(mpClient);
    const paymentDetails = await paymentClient.get({ id: paymentId });

    if (paymentDetails.status !== "approved") {
      return res.json({ status: paymentDetails.status, activated: false });
    }

    // Valida que o pagamento pertence a este usuário
    const extRef = paymentDetails.external_reference || "";
    const metaUserId = paymentDetails.metadata?.user_id;
    const refUserId = extRef.startsWith("subscription_") ? extRef.split("_")[1] : null;
    if (metaUserId !== userId && refUserId !== userId) {
      return res.status(403).json({ error: "Pagamento não pertence a este usuário" });
    }

    // Ativa a assinatura
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await vipPool.query(
      `INSERT INTO premium_subscriptions (user_id, expires_at, mp_payment_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET expires_at = $2, mp_payment_id = $3, renewed_count = premium_subscriptions.renewed_count + 1`,
      [userId, expiresAt, paymentId.toString()]
    );
    console.log(`✅ Subscription manually verified and activated for ${userId}`);
    return res.json({ status: "active", activated: true, expiresAt });
  } catch (err) {
    console.error("Erro ao verificar pagamento:", err.message);
    res.status(500).json({ error: "Erro ao verificar pagamento" });
  }
});

app.get("/api/subscription/status", authMiddleware, async (req, res) => {
  const userId = req.userSession.user.id;
  const sub = await getActiveSubscription(userId);
  const today = getTodayRotation();
  res.json({ 
    active: !!sub,
    expiresAt: sub ? sub.expires_at : null,
    today,
    price: (SUBSCRIPTION_PRICE / 100).toFixed(2).replace('.', ',')
  });
});

app.post("/api/subscription/checkout", authMiddleware, async (req, res) => {
  try {
    const userId = req.userSession.user.id;
    const baseUrl = `https://${process.env.REPLIT_DOMAINS?.split(',')[0] || req.get('host')}`;
    const { MercadoPagoConfig, Payment } = require("mercadopago");

    if (!process.env.MERCADOPAGO_ACCESS_TOKEN) {
      return res.status(500).json({ error: "Sistema de pagamento não configurado" });
    }

    const mpClient = new MercadoPagoConfig({ accessToken: process.env.MERCADOPAGO_ACCESS_TOKEN });
    const payment = new Payment(mpClient);
    const externalReference = `subscription_${userId}_${Date.now()}`;

    const paymentData = await payment.create({
      body: {
        transaction_amount: SUBSCRIPTION_PRICE / 100,
        description: "Premium Mensal - Denoxis Bot",
        payment_method_id: "pix",
        external_reference: externalReference,
        notification_url: `${baseUrl}/api/mercadopago/webhook`,
        metadata: { user_id: userId, type: 'subscription' },
        payer: { email: "comprador@dednx.com" }
      }
    });

    const pixData = paymentData.point_of_interaction?.transaction_data;
    if (!pixData || !pixData.qr_code) {
      return res.status(500).json({ error: "Erro ao gerar código Pix" });
    }

    res.json({
      pix: true,
      qrCode: pixData.qr_code,
      qrCodeBase64: pixData.qr_code_base64,
      value: (SUBSCRIPTION_PRICE / 100).toFixed(2).replace('.', ','),
      productName: "Premium Mensal",
      paymentId: paymentData.id
    });
  } catch (err) {
    console.error("Erro no checkout subscription:", err);
    res.status(500).json({ error: "Erro ao criar checkout" });
  }
});

app.post("/api/subscription/claim-daily", authMiddleware, async (req, res) => {
  try {
    const userId = req.userSession.user.id;

    const sub = await getActiveSubscription(userId);
    if (!sub) {
      return res.status(403).json({ error: "Você precisa de uma assinatura ativa para resgatar." });
    }

    const today = getTodayRotation();
    const todayStr = new Date().toISOString().slice(0, 10);
    const claimMarkerId = `daily_claim_${todayStr}`;

    const { Pool } = require('pg');
    const pool = new (Pool)({ connectionString: process.env.DATABASE_URL });

    const alreadyClaimed = await pool.query(
      `SELECT id FROM premium_inventory WHERE user_id = $1 AND product_id = $2`,
      [userId, claimMarkerId]
    );
    if (alreadyClaimed.rows.length > 0) {
      return res.status(409).json({ error: "Você já resgatou os itens de hoje. Volte amanhã!" });
    }

    await pool.query(
      `INSERT INTO premium_inventory (user_id, product_id, category) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [userId, claimMarkerId, 'daily_claim']
    );

    const badgeExists = await pool.query(
      `SELECT id FROM premium_inventory WHERE user_id = $1 AND product_id = $2 AND category = 'badges'`,
      [userId, today.badge]
    );
    if (badgeExists.rows.length === 0) {
      await pool.query(
        `INSERT INTO premium_inventory (user_id, product_id, category) VALUES ($1, $2, 'badges')`,
        [userId, today.badge]
      );
    }

    const frameExists = await pool.query(
      `SELECT id FROM premium_inventory WHERE user_id = $1 AND product_id = $2 AND category = 'frames'`,
      [userId, today.frame]
    );
    if (frameExists.rows.length === 0) {
      await pool.query(
        `INSERT INTO premium_inventory (user_id, product_id, category) VALUES ($1, $2, 'frames')`,
        [userId, today.frame]
      );
    }

    res.json({
      success: true,
      badge: { id: today.badge, name: today.badgeName, emoji: today.badgeEmoji },
      frame: { id: today.frame, name: today.frameName, emoji: today.frameEmoji }
    });
  } catch (err) {
    console.error("Erro ao resgatar itens do dia:", err);
    res.status(500).json({ error: "Erro interno ao resgatar itens." });
  }
});

app.get("/api/subscription/claimed-today", authMiddleware, async (req, res) => {
  try {
    const userId = req.userSession.user.id;
    const todayStr = new Date().toISOString().slice(0, 10);
    const claimMarkerId = `daily_claim_${todayStr}`;
    const { Pool } = require('pg');
    const pool = new (Pool)({ connectionString: process.env.DATABASE_URL });
    const result = await pool.query(
      `SELECT id FROM premium_inventory WHERE user_id = $1 AND product_id = $2`,
      [userId, claimMarkerId]
    );
    res.json({ claimed: result.rows.length > 0 });
  } catch (err) {
    res.json({ claimed: false });
  }
});


// ================= ROLETA PREMIUM =================
const ROULETTE_PRIZES_SERVER = [
  { key: 'noxis_100',  label: '100 Noxis',    noxis: 100,  index: 0, weight: 30 },
  { key: 'noxis_300',  label: '300 Noxis',    noxis: 300,  index: 1, weight: 25 },
  { key: 'noxis_750',  label: '750 Noxis',    noxis: 750,  index: 2, weight: 20 },
  { key: 'noxis_1500', label: '1.500 Noxis',  noxis: 1500, index: 3, weight: 10 },
  { key: 'noxis_3000', label: '3.000 Noxis',  noxis: 3000, index: 4, weight: 7  },
  { key: 'xp_boost',   label: 'XP Boost 1h',  noxis: 0,    index: 5, weight: 5  },
  { key: 'badge_luck', label: 'Badge Sorte',   noxis: 0,    index: 6, weight: 2  },
  { key: 'noxis_5000', label: '5.000 Noxis',  noxis: 5000, index: 7, weight: 1  }
];

function weightedRandom(prizes) {
  const total = prizes.reduce((s, p) => s + p.weight, 0);
  let r = Math.random() * total;
  for (const p of prizes) { r -= p.weight; if (r <= 0) return p; }
  return prizes[prizes.length - 1];
}

app.post("/api/subscription/spin-roulette", authMiddleware, async (req, res) => {
  try {
    const userId = req.userSession.user.id;
    const sub = await getActiveSubscription(userId);
    if (!sub) return res.status(403).json({ error: "Você precisa de uma assinatura Premium para usar a roleta." });

    const todayStr = new Date().toISOString().slice(0, 10);
    const spinMarkerId = `spin_${todayStr}`;
    const { Pool: PgPool } = require('pg');
    const pool2 = new PgPool({ connectionString: process.env.DATABASE_URL });

    const alreadySpun = await pool2.query(
      `SELECT id FROM premium_inventory WHERE user_id = $1 AND product_id = $2`,
      [userId, spinMarkerId]
    );
    if (alreadySpun.rows.length > 0) return res.status(409).json({ error: "Você já girou a roleta hoje. Volte amanhã!" });

    const prize = weightedRandom(ROULETTE_PRIZES_SERVER);

    await pool2.query(
      `INSERT INTO premium_inventory (user_id, product_id, category) VALUES ($1, $2, 'spin') ON CONFLICT DO NOTHING`,
      [userId, spinMarkerId]
    );

    if (prize.noxis > 0) {
      let economy = {};
      try { economy = JSON.parse(fs.readFileSync('./economy.json', 'utf8')); } catch(e) {}
      if (!economy[userId]) economy[userId] = { money: 0, lastDaily: 0 };
      economy[userId].money = (economy[userId].money || 0) + prize.noxis;
      fs.writeFileSync('./economy.json', JSON.stringify(economy, null, 2));
    } else if (prize.key === 'xp_boost') {
      let inv = {};
      try { inv = JSON.parse(fs.readFileSync('./inventory.json', 'utf8')); } catch(e) {}
      if (!inv[userId]) inv[userId] = [];
      inv[userId].push('xp_boost');
      fs.writeFileSync('./inventory.json', JSON.stringify(inv, null, 2));
    } else if (prize.key === 'badge_luck') {
      await pool2.query(
        `INSERT INTO premium_inventory (user_id, product_id, category) VALUES ($1, 'badge_star', 'badges') ON CONFLICT DO NOTHING`,
        [userId]
      );
    }

    res.json({ success: true, prizeIndex: prize.index, label: prize.label, noxis: prize.noxis });
  } catch (err) {
    console.error("Erro na roleta:", err);
    res.status(500).json({ error: "Erro interno na roleta." });
  }
});

app.get("/api/subscription/spun-today", authMiddleware, async (req, res) => {
  try {
    const userId = req.userSession.user.id;
    const todayStr = new Date().toISOString().slice(0, 10);
    const { Pool: PgPool } = require('pg');
    const pool2 = new PgPool({ connectionString: process.env.DATABASE_URL });
    const result = await pool2.query(
      `SELECT id FROM premium_inventory WHERE user_id = $1 AND product_id = $2`,
      [userId, `spin_${todayStr}`]
    );
    res.json({ spun: result.rows.length > 0 });
  } catch(e) { res.json({ spun: false }); }
});

// ================= PERFIL =================
const PROFILES_FILE = "./profiles.json";

function loadProfiles() {
  try {
    if (fs.existsSync(PROFILES_FILE)) {
      return JSON.parse(fs.readFileSync(PROFILES_FILE, "utf8"));
    }
  } catch (e) {}
  return {};
}

function saveProfiles(data) {
  fs.writeFileSync(PROFILES_FILE, JSON.stringify(data, null, 2));
}

app.get("/api/profile", authMiddleware, async (req, res) => {
  try {
    const userId = req.userSession.user.id;
    const profiles = loadProfiles();
    const activeSub = await getActiveSubscription(userId);
    res.json({ profile: profiles[userId] || null, isPremium: !!activeSub });
  } catch (err) {
    res.status(500).json({ error: "Erro interno" });
  }
});

const SUBSCRIBER_BANNERS = ['sub_cosmic','sub_matrix','sub_mystic','sub_ember','sub_crystal','sub_void','sub_aurora2','sub_prism','storm','tropical','rose_gold','neon_city','lava','arctic','velvet','toxic','void2','cyberpink','forest'];

app.put("/api/profile", authMiddleware, async (req, res) => {
  try {
    const userId = req.userSession.user.id;
    const { color, banner, frame, bio } = req.body;
    const profiles = loadProfiles();
    
    const activeSub = await getActiveSubscription(userId);
    const isPremium = !!activeSub;
    const maxBio = isPremium ? 200 : 100;

    if (banner && SUBSCRIBER_BANNERS.includes(banner) && !isPremium) {
      return res.status(403).json({ error: 'Este banner é exclusivo para assinantes Premium.' });
    }
    
    const existing = profiles[userId] || {};
    profiles[userId] = {
      color: color || '#5865f2',
      banner: banner || 'gradient1',
      frame: frame || 'none',
      bio: (bio || '').substring(0, maxBio),
      settings: existing.settings || {
        hideBalance: false,
        hideLevel: false,
        dmNotifications: true,
        levelUpNotifications: true
      }
    };
    
    saveProfiles(profiles);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Erro interno" });
  }
});

// ================= API: CONFIGURAÇÕES =================
app.put("/api/settings", authMiddleware, (req, res) => {
  try {
    const userId = req.userSession.user.id;
    const { hideBalance, hideLevel, dmNotifications, levelUpNotifications } = req.body;
    const profiles = loadProfiles();
    
    const existing = profiles[userId] || {};
    profiles[userId] = {
      color: existing.color || '#5865f2',
      banner: existing.banner || 'gradient1',
      frame: existing.frame || 'none',
      bio: existing.bio || '',
      settings: {
        hideBalance: hideBalance || false,
        hideLevel: hideLevel || false,
        dmNotifications: dmNotifications !== false,
        levelUpNotifications: levelUpNotifications !== false
      }
    };
    
    saveProfiles(profiles);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Erro interno" });
  }
});

app.get("/api/settings", authMiddleware, (req, res) => {
  try {
    const userId = req.userSession.user.id;
    const profiles = loadProfiles();
    const userProfile = profiles[userId] || {};
    res.json({ 
      settings: userProfile.settings || {
        hideBalance: false,
        hideLevel: false,
        dmNotifications: true,
        levelUpNotifications: true
      }
    });
  } catch (err) {
    res.status(500).json({ error: "Erro interno" });
  }
});

// ================= SERVIDORES PARCEIROS =================
app.get("/api/partner-servers", async (req, res) => {
  try {
    const result = await vipPool.query(
      "SELECT user_id, guild_id, guild_name, guild_icon, invite_link, description, added_at FROM partner_servers ORDER BY added_at DESC"
    );
    res.json({ partners: result.rows });
  } catch (e) {
    res.status(500).json({ error: "Erro ao buscar parceiros" });
  }
});

app.post("/api/partner-servers", authMiddleware, async (req, res) => {
  try {
    const userId = req.userSession.user.id;
    const sub = await getActiveSubscription(userId);
    if (!sub) return res.status(403).json({ error: "Apenas assinantes Premium podem cadastrar servidores parceiros." });

    const { guild_id, guild_name, guild_icon, invite_link, description } = req.body;
    if (!guild_id || !guild_name || !invite_link) return res.status(400).json({ error: "Campos obrigatórios: guild_id, guild_name, invite_link" });
    if (description && description.length > 150) return res.status(400).json({ error: "Descrição máxima: 150 caracteres" });
    if (!invite_link.match(/^https?:\/\/(discord\.gg|discord\.com\/invite)\/.+/)) return res.status(400).json({ error: "Link de convite Discord inválido. Use discord.gg/... ou discord.com/invite/..." });

    // Verifica se o usuário já tem um servidor cadastrado
    const existing = await vipPool.query("SELECT id, guild_id FROM partner_servers WHERE user_id = $1", [userId]);
    if (existing.rows.length > 0) {
      // Atualiza o servidor existente do usuário
      await vipPool.query(
        "UPDATE partner_servers SET guild_id=$1, guild_name=$2, guild_icon=$3, invite_link=$4, description=$5, added_at=NOW() WHERE user_id=$6",
        [guild_id, guild_name, guild_icon || null, invite_link, description || null, userId]
      );
      return res.json({ success: true, updated: true });
    }

    await vipPool.query(
      "INSERT INTO partner_servers (user_id, guild_id, guild_name, guild_icon, invite_link, description) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (guild_id) DO UPDATE SET user_id=$1, guild_name=$3, guild_icon=$4, invite_link=$5, description=$6, added_at=NOW()",
      [userId, guild_id, guild_name, guild_icon || null, invite_link, description || null]
    );
    res.json({ success: true });
  } catch (e) {
    console.error("Erro partner POST:", e.message);
    res.status(500).json({ error: "Erro ao cadastrar servidor parceiro" });
  }
});

app.delete("/api/partner-servers", authMiddleware, async (req, res) => {
  try {
    const userId = req.userSession.user.id;
    const result = await vipPool.query("DELETE FROM partner_servers WHERE user_id = $1 RETURNING guild_name", [userId]);
    if (result.rowCount === 0) return res.status(404).json({ error: "Nenhum servidor parceiro encontrado para remover." });
    res.json({ success: true, removed: result.rows[0].guild_name });
  } catch (e) {
    res.status(500).json({ error: "Erro ao remover parceiro" });
  }
});

// ================= EMOJIS DO BOT =================
app.get("/api/bot-emojis", (req, res) => {
  try {
    const fs = require("fs");
    if (!fs.existsSync("./emoji_urls.json")) return res.json({});
    const data = JSON.parse(fs.readFileSync("./emoji_urls.json", "utf-8"));
    res.json(data);
  } catch {
    res.json({});
  }
});

// ================= COMANDOS =================
app.get("/commands", (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Comandos - Dednx</title>
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet">
        <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: 'Poppins', sans-serif; background: linear-gradient(135deg, #0f0f23 0%, #1a1a35 50%, #0f0f23 100%); color: white; min-height: 100vh; padding: 2rem; }
            .container { max-width: 900px; margin: 0 auto; }
            .header { text-align: center; margin-bottom: 3rem; }
            .logo { font-size: 2rem; font-weight: 700; background: linear-gradient(135deg, #5865f2, #7c3aed); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
            .subtitle { color: #8080a0; margin-top: 0.5rem; }
            .category { margin-bottom: 2rem; }
            .category-title { display: flex; align-items: center; gap: 10px; font-size: 1.2rem; font-weight: 600; color: #5865f2; margin-bottom: 1rem; padding-bottom: 0.5rem; border-bottom: 1px solid rgba(88, 101, 242, 0.3); }
            .category-icon { font-size: 1.3rem; }
            .commands-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1rem; }
            .command-card { background: rgba(30, 30, 60, 0.6); border-radius: 12px; padding: 1rem; border: 1px solid rgba(255,255,255,0.05); transition: all 0.2s; }
            .command-card:hover { border-color: rgba(88, 101, 242, 0.3); transform: translateY(-2px); }
            .command-name { font-weight: 600; color: #10b981; margin-bottom: 4px; }
            .command-desc { font-size: 0.85rem; color: #a0a0b0; }
            .back-btn { display: inline-flex; align-items: center; gap: 8px; color: #5865f2; text-decoration: none; margin-bottom: 2rem; font-size: 0.9rem; }
            .back-btn:hover { text-decoration: underline; }
            @media (max-width: 600px) { body { padding: 1rem; } .commands-grid { grid-template-columns: 1fr; } }
        </style>
    </head>
    <body>
        <div class="container">
            <a href="/" class="back-btn">&#8592; Voltar ao Dashboard</a>
            <div class="header">
                <div class="logo">DENOXIS</div>
                <div class="subtitle">Lista de Comandos</div>
            </div>
            
            <div class="category">
                <div class="category-title"><span class="category-icon">&#128172;</span> Atendimento Emocional</div>
                <div class="commands-grid">
                    <div class="command-card">
                        <div class="command-name">/atendimento</div>
                        <div class="command-desc">Abre um ticket privado para conversar com o suporte emocional</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/fechar</div>
                        <div class="command-desc">Fecha o ticket de atendimento atual</div>
                    </div>
                </div>
            </div>
            
            <div class="category">
                <div class="category-title"><span class="category-icon">&#128176;</span> Economia</div>
                <div class="commands-grid">
                    <div class="command-card">
                        <div class="command-name">/saldo</div>
                        <div class="command-desc">Veja quanto Noxis você tem na carteira</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/daily</div>
                        <div class="command-desc">Resgate sua recompensa diária de Noxis</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/pagar</div>
                        <div class="command-desc">Transfira Noxis para outro usuário</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/loteria</div>
                        <div class="command-desc">Tentar a sorte na loteria</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/apostar</div>
                        <div class="command-desc">Apostar Noxis em jogos</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/presente</div>
                        <div class="command-desc">Dar um presente para alguém</div>
                    </div>
                </div>
            </div>
            
            <div class="category">
                <div class="category-title"><span class="category-icon">&#11088;</span> XP e Níveis</div>
                <div class="commands-grid">
                    <div class="command-card">
                        <div class="command-name">/rank</div>
                        <div class="command-desc">Veja seu nível, XP e posição no ranking</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/top</div>
                        <div class="command-desc">Veja o ranking dos membros com mais XP</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/stats</div>
                        <div class="command-desc">Ver estatísticas de atividade (mensagens, voz, canais)</div>
                    </div>
                </div>
            </div>
            
            <div class="category">
                <div class="category-title"><span class="category-icon">&#127912;</span> Perfil</div>
                <div class="commands-grid">
                    <div class="command-card">
                        <div class="command-name">/perfil</div>
                        <div class="command-desc">Veja seu perfil personalizado (cor, bio, banner)</div>
                    </div>
                </div>
            </div>
            
            <div class="category">
                <div class="category-title"><span class="category-icon">&#128737;</span> Moderação</div>
                <div class="commands-grid">
                    <div class="command-card">
                        <div class="command-name">/ban</div>
                        <div class="command-desc">Banir um membro do servidor</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/unban</div>
                        <div class="command-desc">Desbanir um usuário pelo ID</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/kick</div>
                        <div class="command-desc">Expulsar um membro do servidor</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/mute</div>
                        <div class="command-desc">Silenciar um membro por tempo determinado</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/unmute</div>
                        <div class="command-desc">Remover silenciamento de um membro</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/warn</div>
                        <div class="command-desc">Dar um aviso a um membro</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/warns</div>
                        <div class="command-desc">Ver ou limpar avisos de um membro</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/clear</div>
                        <div class="command-desc">Limpar mensagens do canal</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/slowmode</div>
                        <div class="command-desc">Definir modo lento no canal</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/lock</div>
                        <div class="command-desc">Trancar o canal (impedir mensagens)</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/unlock</div>
                        <div class="command-desc">Destrancar o canal</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/hackban</div>
                        <div class="command-desc">Banir usuário pelo ID (mesmo fora do servidor)</div>
                    </div>
                </div>
            </div>
            
            <div class="category">
                <div class="category-title"><span class="category-icon">&#128736;</span> Utilidades</div>
                <div class="commands-grid">
                    <div class="command-card">
                        <div class="command-name">/avatar</div>
                        <div class="command-desc">Ver avatar de um usuário em tamanho grande</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/serverinfo</div>
                        <div class="command-desc">Ver informações do servidor</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/userinfo</div>
                        <div class="command-desc">Ver informações de um usuário</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/enquete</div>
                        <div class="command-desc">Criar uma enquete/votação</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/lembrete</div>
                        <div class="command-desc">Definir um lembrete pessoal</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/calcular</div>
                        <div class="command-desc">Calculadora matemática</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/clima</div>
                        <div class="command-desc">Ver a previsão do tempo de uma cidade</div>
                    </div>
                </div>
            </div>
            
            <div class="category">
                <div class="category-title"><span class="category-icon">&#127922;</span> Diversão</div>
                <div class="commands-grid">
                    <div class="command-card">
                        <div class="command-name">/8ball</div>
                        <div class="command-desc">Pergunte algo à bola mágica</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/dado</div>
                        <div class="command-desc">Rolar um dado</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/moeda</div>
                        <div class="command-desc">Jogar cara ou coroa</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/ship</div>
                        <div class="command-desc">Calcular compatibilidade entre pessoas</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/meme</div>
                        <div class="command-desc">Ver um meme aleatório</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/historia</div>
                        <div class="command-desc">Gerar uma história com IA</div>
                    </div>
                </div>
            </div>
            
            <div class="category">
                <div class="category-title"><span class="category-icon">&#128149;</span> Social</div>
                <div class="commands-grid">
                    <div class="command-card">
                        <div class="command-name">/casamento pedir</div>
                        <div class="command-desc">Pedir alguém em casamento</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/casamento ver</div>
                        <div class="command-desc">Ver casamento de alguém</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/abraco</div>
                        <div class="command-desc">Dar um abraço em alguém</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/beijar</div>
                        <div class="command-desc">Beijar alguém</div>
                    </div>
                    <div class="command-card">
                        <div class="command-name">/tapa</div>
                        <div class="command-desc">Dar um tapa em alguém</div>
                    </div>
                </div>
            </div>
        </div>
    </body>
    </html>
  `);
});

// ================= LOGOUT =================
app.get("/logout", (req, res) => {
  const token = req.query.token;
  if (token) {
    const tokens = loadTokens();
    delete tokens[token];
    saveTokens(tokens);
  }
  res.redirect("/");
});

// ================= HTML TEMPLATES =================
function getLoginHTML() {
  return `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Login - Dednx</title>
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet">
        <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: 'Poppins', sans-serif; background: linear-gradient(135deg, #0f0f23 0%, #1a1a35 50%, #0f0f23 100%); color: white; min-height: 100vh; display: flex; align-items: center; justify-content: center; overflow: hidden; position: relative; }
            .bg-glow { position: absolute; width: 600px; height: 600px; background: radial-gradient(circle, rgba(88, 101, 242, 0.15) 0%, transparent 70%); top: 50%; left: 50%; transform: translate(-50%, -50%); pointer-events: none; }
            .bg-glow-2 { position: absolute; width: 400px; height: 400px; background: radial-gradient(circle, rgba(124, 58, 237, 0.1) 0%, transparent 70%); top: 30%; left: 30%; pointer-events: none; }
            .container { background: linear-gradient(135deg, rgba(30, 30, 60, 0.9) 0%, rgba(20, 20, 45, 0.95) 100%); padding: 3rem; border-radius: 24px; box-shadow: 0 20px 60px rgba(0,0,0,0.5), 0 0 40px rgba(88, 101, 242, 0.1); text-align: center; max-width: 420px; width: 90%; border: 1px solid rgba(88, 101, 242, 0.2); position: relative; z-index: 1; }
            .logo { font-size: 2.5rem; font-weight: 700; margin-bottom: 0.5rem; background: linear-gradient(135deg, #5865f2, #7c3aed); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; letter-spacing: 2px; }
            .tagline { color: #8080a0; margin-bottom: 2.5rem; font-size: 0.95rem; }
            .features { display: flex; justify-content: center; gap: 1.5rem; margin-bottom: 2rem; flex-wrap: wrap; }
            .feature { display: flex; flex-direction: column; align-items: center; gap: 6px; }
            .feature-icon { font-size: 1.5rem; }
            .feature-text { font-size: 0.7rem; color: #6b6b80; text-transform: uppercase; letter-spacing: 0.5px; }
            .btn { background: linear-gradient(135deg, #5865f2, #7c3aed); color: white; border: none; padding: 16px 32px; border-radius: 12px; cursor: pointer; font-size: 1rem; font-weight: 600; width: 100%; transition: all 0.3s; display: flex; align-items: center; justify-content: center; gap: 12px; text-decoration: none; font-family: inherit; }
            .btn:hover { transform: translateY(-3px); box-shadow: 0 15px 40px rgba(88, 101, 242, 0.4); }
            .discord-icon { width: 24px; height: 24px; }
            .loading { display: none; }
            .checking .btn { display: none; }
            .checking .loading { display: block; color: #6b6b80; }
            .btn-group { display: flex; flex-direction: column; gap: 12px; }
            .btn-secondary { background: linear-gradient(135deg, #7c3aed, #5865f2); }
        </style>
    </head>
    <body>
        <div class="bg-glow"></div>
        <div class="bg-glow-2"></div>
        <div class="container" id="login-container">
            <div class="logo">DENOXIS</div>
            <p class="tagline">Suporte emocional e diversão para seu servidor</p>
            <div class="features">
                <div class="feature">
                    <span class="feature-icon">&#128172;</span>
                    <span class="feature-text">Suporte</span>
                </div>
                <div class="feature">
                    <span class="feature-icon">&#128176;</span>
                    <span class="feature-text">Economia</span>
                </div>
                <div class="feature">
                    <span class="feature-icon">&#11088;</span>
                    <span class="feature-text">Níveis</span>
                </div>
                <div class="feature">
                    <span class="feature-icon">&#128737;</span>
                    <span class="feature-text">Moderação</span>
                </div>
            </div>
            <div class="btn-group">
                <a href="/login" class="btn">
                    <svg class="discord-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>
                    Painel de Controle
                </a>
                <a href="https://discord.com/oauth2/authorize?client_id=${process.env.CLIENT_ID}&permissions=8&scope=bot%20applications.commands" target="_blank" class="btn btn-secondary">
                    ➕ Adicionar Bot
                </a>
            </div>
            <div class="loading">Verificando sessão...</div>
        </div>
        <script>
            (async function() {
                const savedToken = localStorage.getItem('denoxis_token');
                if (savedToken) {
                    document.getElementById('login-container').classList.add('checking');
                    try {
                        const res = await fetch('/api/verify?token=' + savedToken);
                        const data = await res.json();
                        if (data.valid) {
                            window.location.href = '/?token=' + savedToken;
                            return;
                        }
                    } catch (e) {}
                    localStorage.removeItem('denoxis_token');
                    document.getElementById('login-container').classList.remove('checking');
                }
            })();
        </script>
    </body>
    </html>
  `;
}

function getDashboardHTML(user, token) {
  const avatarUrl = user.avatar 
    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png`
    : 'https://cdn.discordapp.com/embed/avatars/0.png';
    
  return `
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Dashboard - Dednx</title>
        <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet">
        <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: 'Poppins', sans-serif; background: #0f0f23; color: #e1e1e6; min-height: 100vh; display: flex; }
            
            .sidebar { width: 280px; background: linear-gradient(180deg, #1a1a35 0%, #12122a 100%); min-height: 100vh; padding: 0; position: fixed; left: 0; top: 0; border-right: 1px solid rgba(88, 101, 242, 0.2); }
            .sidebar-header { padding: 1.5rem; background: linear-gradient(135deg, #5865f2 0%, #7c3aed 100%); text-align: center; display: flex; flex-direction: column; align-items: center; gap: 10px; }
            .sidebar-bot-avatar { width: 64px; height: 64px; border-radius: 50%; border: 3px solid rgba(255,255,255,0.5); object-fit: cover; display: none; }
            .sidebar-logo { font-size: 1.8rem; font-weight: 700; color: white; letter-spacing: 1px; }
            .sidebar-subtitle { font-size: 0.75rem; color: rgba(255,255,255,0.7); margin-top: 4px; }
            
            .user-card { padding: 1.25rem; border-bottom: 1px solid rgba(255,255,255,0.1); display: flex; align-items: center; gap: 12px; }
            .user-avatar { width: 48px; height: 48px; border-radius: 50%; border: 3px solid #5865f2; }
            .user-details { flex: 1; }
            .user-name { font-weight: 600; color: white; font-size: 0.95rem; }
            .user-tag { font-size: 0.75rem; color: #a0a0b0; }
            
            .sidebar-nav { padding: 1rem 0; }
            .nav-section { padding: 0.5rem 1.25rem; font-size: 0.7rem; color: #6b6b80; text-transform: uppercase; letter-spacing: 1px; margin-top: 0.5rem; }
            .nav-item { display: flex; align-items: center; gap: 12px; padding: 0.85rem 1.25rem; color: #b0b0c0; cursor: pointer; transition: all 0.2s; border-left: 3px solid transparent; }
            .nav-item:hover { background: rgba(88, 101, 242, 0.1); color: white; }
            .nav-item.active { background: rgba(88, 101, 242, 0.15); color: #5865f2; border-left-color: #5865f2; }
            .nav-icon { font-size: 1.1rem; width: 24px; text-align: center; display: flex; align-items: center; justify-content: center; }
            .nav-icon img { width: 22px; height: 22px; object-fit: contain; border-radius: 4px; }
            
            .page { display: none; }
            .page.active { display: block; }
            
            .daily-page { display: flex; justify-content: center; align-items: center; min-height: 60vh; }
            .daily-card { background: linear-gradient(135deg, rgba(30, 30, 60, 0.9) 0%, rgba(20, 20, 45, 0.9) 100%); border-radius: 24px; padding: 3rem; text-align: center; border: 1px solid rgba(88, 101, 242, 0.3); max-width: 400px; width: 100%; }
            .daily-icon { font-size: 4rem; margin-bottom: 1rem; }
            .daily-card h2 { font-size: 1.5rem; margin-bottom: 0.5rem; color: white; }
            .daily-card p { color: #8080a0; margin-bottom: 2rem; font-size: 0.95rem; }
            .daily-card p strong { color: #10b981; }
            .daily-claim-btn { width: 100%; padding: 1rem 2rem; background: linear-gradient(135deg, #10b981, #059669); color: white; border: none; border-radius: 12px; cursor: pointer; font-family: inherit; font-weight: 600; font-size: 1.1rem; transition: all 0.3s; }
            .daily-claim-btn:hover { transform: translateY(-3px); box-shadow: 0 10px 30px rgba(16, 185, 129, 0.4); }
            .daily-claim-btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; background: #3a3a5a; }
            .daily-status { font-size: 0.9rem; margin-top: 1rem; min-height: 24px; }
            .daily-status.success { color: #10b981; font-weight: 600; }
            .daily-status.error { color: #ef4444; }
            .daily-status.cooldown { color: #f59e0b; }
            
            .logout-btn { margin: 1rem 1.25rem; padding: 0.75rem; background: rgba(239, 68, 68, 0.15); color: #ef4444; border: none; border-radius: 8px; cursor: pointer; font-family: inherit; font-weight: 500; width: calc(100% - 2.5rem); transition: all 0.2s; }
            .logout-btn:hover { background: rgba(239, 68, 68, 0.25); }
            .invite-btn { display: block; margin: 0.75rem 1rem; padding: 0.5rem 0.75rem; background: linear-gradient(135deg, #10b981, #059669); color: white; text-decoration: none; border-radius: 8px; font-weight: 500; font-size: 0.85rem; text-align: center; transition: all 0.3s; }
            .invite-btn:hover { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(16, 185, 129, 0.3); }
            
            .main-content { margin-left: 280px; flex: 1; min-height: 100vh; }
            .top-bar { background: rgba(26, 26, 53, 0.8); backdrop-filter: blur(10px); padding: 1rem 2rem; border-bottom: 1px solid rgba(255,255,255,0.05); position: sticky; top: 0; z-index: 10; }
            .top-bar h1 { font-size: 1.3rem; font-weight: 600; color: white; }
            .top-bar-subtitle { font-size: 0.85rem; color: #8080a0; }
            
            .content { padding: 2rem; }
            
            .servers-carousel-wrapper { position: relative; max-width: 100%; overflow: hidden; }
            .servers-carousel { display: flex; gap: 1.5rem; overflow-x: auto; scroll-behavior: smooth; padding: 1rem 0.5rem 2rem; scrollbar-width: none; -ms-overflow-style: none; cursor: grab; }
            .servers-carousel::-webkit-scrollbar { display: none; }
            .servers-carousel.dragging { cursor: grabbing; scroll-behavior: auto; }
            
            .carousel-nav { display: flex; justify-content: center; gap: 1rem; margin-top: 1rem; }
            .carousel-btn { width: 48px; height: 48px; border-radius: 50%; background: linear-gradient(135deg, #5865f2, #7c3aed); border: none; color: white; font-size: 1.3rem; cursor: pointer; transition: all 0.3s; display: flex; align-items: center; justify-content: center; }
            .carousel-btn:hover { transform: scale(1.1); box-shadow: 0 8px 25px rgba(88, 101, 242, 0.4); }
            .carousel-btn:disabled { opacity: 0.3; cursor: not-allowed; transform: none; }
            .carousel-dots { display: flex; align-items: center; gap: 8px; }
            .carousel-dot { width: 10px; height: 10px; border-radius: 50%; background: rgba(88, 101, 242, 0.3); cursor: pointer; transition: all 0.3s; }
            .carousel-dot.active { background: #5865f2; transform: scale(1.3); }
            .carousel-dot:hover { background: rgba(88, 101, 242, 0.6); }
            
            .server-card { min-width: 320px; max-width: 320px; background: linear-gradient(135deg, rgba(30, 30, 60, 0.9) 0%, rgba(20, 20, 45, 0.9) 100%); border-radius: 20px; border: 2px solid rgba(88, 101, 242, 0.2); overflow: hidden; transition: all 0.3s; flex-shrink: 0; }
            .server-card:hover { border-color: rgba(88, 101, 242, 0.5); transform: translateY(-8px); box-shadow: 0 20px 50px rgba(88, 101, 242, 0.2); }
            .server-card.selected { border-color: #5865f2; box-shadow: 0 0 30px rgba(88, 101, 242, 0.4); }
            
            .server-card-header { padding: 1.5rem; text-align: center; background: linear-gradient(180deg, rgba(88, 101, 242, 0.1) 0%, transparent 100%); }
            .server-card-icon { width: 80px; height: 80px; border-radius: 20px; background: linear-gradient(135deg, #5865f2, #7c3aed); display: flex; align-items: center; justify-content: center; font-size: 2rem; font-weight: 700; color: white; overflow: hidden; margin: 0 auto 1rem; box-shadow: 0 10px 30px rgba(88, 101, 242, 0.3); }
            .server-card-icon img { width: 100%; height: 100%; object-fit: cover; }
            .server-card-name { font-size: 1.2rem; font-weight: 700; color: white; margin-bottom: 4px; }
            .server-card-id { font-size: 0.7rem; color: #6b6b80; }
            
            .server-card-body { padding: 0 1.5rem 1.5rem; }
            .server-card-btn { width: 100%; padding: 14px; background: linear-gradient(135deg, #5865f2, #7c3aed); color: white; border: none; border-radius: 12px; cursor: pointer; font-family: inherit; font-weight: 600; font-size: 1rem; transition: all 0.3s; }
            .server-card-btn:hover { transform: translateY(-2px); box-shadow: 0 10px 30px rgba(88, 101, 242, 0.4); }
            
            .server-config-panel { display: none; margin-top: 2rem; animation: slideIn 0.3s ease; }
            .server-config-panel.active { display: block; }
            @keyframes slideIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
            
            .config-panel-header { display: flex; align-items: center; gap: 16px; margin-bottom: 1.5rem; padding-bottom: 1rem; border-bottom: 1px solid rgba(255,255,255,0.1); }
            .config-panel-icon { width: 48px; height: 48px; border-radius: 12px; background: linear-gradient(135deg, #5865f2, #7c3aed); display: flex; align-items: center; justify-content: center; font-size: 1.2rem; font-weight: 700; color: white; overflow: hidden; }
            .config-panel-icon img { width: 100%; height: 100%; object-fit: cover; }
            .config-panel-title { font-size: 1.3rem; font-weight: 700; color: white; }
            .config-panel-close { margin-left: auto; width: 36px; height: 36px; border-radius: 50%; background: rgba(239, 68, 68, 0.15); border: none; color: #ef4444; font-size: 1.2rem; cursor: pointer; transition: all 0.2s; }
            .config-panel-close:hover { background: rgba(239, 68, 68, 0.3); }
            
            .config-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1rem; }
            .config-card { background: rgba(15, 15, 35, 0.6); border-radius: 12px; padding: 1.25rem; border: 1px solid rgba(255,255,255,0.05); }
            .config-card-title { display: flex; align-items: center; gap: 8px; font-size: 0.85rem; font-weight: 600; color: #5865f2; margin-bottom: 1rem; text-transform: uppercase; letter-spacing: 0.5px; }
            .config-card-icon { font-size: 1rem; }
            
            .config-row { display: flex; justify-content: space-between; align-items: center; padding: 0.75rem 0; border-bottom: 1px solid rgba(255,255,255,0.05); }
            .config-row:last-child { border-bottom: none; }
            .config-label { font-size: 0.9rem; color: #b0b0c0; }
            .config-hint { font-size: 0.7rem; color: #6b6b80; margin-top: 2px; }
            
            .toggle { position: relative; width: 48px; height: 26px; }
            .toggle input { opacity: 0; width: 0; height: 0; }
            .toggle-slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background: #3a3a5a; border-radius: 26px; transition: 0.3s; }
            .toggle-slider:before { position: absolute; content: ""; height: 20px; width: 20px; left: 3px; bottom: 3px; background: white; border-radius: 50%; transition: 0.3s; }
            .toggle input:checked + .toggle-slider { background: linear-gradient(135deg, #10b981, #059669); }
            .toggle input:checked + .toggle-slider:before { transform: translateX(22px); }
            
            .input-field { width: 80px; padding: 8px 12px; border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; background: rgba(15, 15, 35, 0.8); color: white; font-size: 0.9rem; font-family: inherit; text-align: center; transition: all 0.2s; }
            .input-field:focus { outline: none; border-color: #5865f2; box-shadow: 0 0 0 3px rgba(88, 101, 242, 0.2); }
            .input-field.wide { width: 160px; text-align: left; }
            .textarea-field { width: 100%; min-height: 70px; padding: 10px 12px; border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; background: rgba(15, 15, 35, 0.8); color: white; font-size: 0.85rem; font-family: inherit; resize: vertical; margin-top: 8px; transition: all 0.2s; }
            .textarea-field:focus { outline: none; border-color: #5865f2; box-shadow: 0 0 0 3px rgba(88, 101, 242, 0.2); }
            .config-card-wide { grid-column: 1 / -1; }
            .config-row.full-width { flex-direction: column; align-items: stretch; }
            
            .save-section { margin-top: 1.25rem; display: flex; gap: 1rem; align-items: center; }
            .save-btn { background: linear-gradient(135deg, #5865f2, #7c3aed); color: white; border: none; padding: 12px 32px; border-radius: 10px; cursor: pointer; font-family: inherit; font-weight: 600; font-size: 0.95rem; transition: all 0.3s; }
            .save-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 25px rgba(88, 101, 242, 0.35); }
            .save-btn:disabled { opacity: 0.6; cursor: not-allowed; transform: none; }
            .status-msg { font-size: 0.85rem; }
            .status-msg.success { color: #10b981; }
            .status-msg.error { color: #ef4444; }
            
            .loading { text-align: center; padding: 4rem; color: #6b6b80; }
            .loading-spinner { width: 40px; height: 40px; border: 3px solid rgba(88, 101, 242, 0.2); border-top-color: #5865f2; border-radius: 50%; animation: spin 1s linear infinite; margin: 0 auto 1rem; }
            @keyframes spin { to { transform: rotate(360deg); } }
            
            .no-servers { text-align: center; padding: 4rem 2rem; background: rgba(30, 30, 60, 0.5); border-radius: 16px; border: 1px solid rgba(255,255,255,0.05); }
            .no-servers-icon { font-size: 3rem; margin-bottom: 1rem; }
            .no-servers h3 { color: white; margin-bottom: 0.5rem; }
            .no-servers p { color: #6b6b80; font-size: 0.9rem; }
            
            .profile-page { display: grid; grid-template-columns: 300px 1fr; gap: 2rem; max-width: 900px; }
            .profile-preview { position: sticky; top: 100px; }
            .preview-card { background: linear-gradient(135deg, rgba(30, 30, 60, 0.9) 0%, rgba(20, 20, 45, 0.9) 100%); border-radius: 16px; overflow: hidden; border: 2px solid #5865f2; transition: all 0.3s; }
            .preview-banner { height: 80px; background: linear-gradient(135deg, #5865f2, #7c3aed); }
            .preview-avatar { width: 70px; height: 70px; border-radius: 50%; border: 4px solid #1a1a35; margin: -35px auto 0; overflow: hidden; background: #2a2a4a; transition: all 0.3s; }
            .preview-avatar img { width: 100%; height: 100%; object-fit: cover; }
            .preview-avatar.frame-gold { border: 4px solid #ffd700; box-shadow: 0 0 15px rgba(255, 215, 0, 0.5); }
            .preview-avatar.frame-fire { border: 4px solid #ff4500; box-shadow: 0 0 20px rgba(255, 69, 0, 0.7), 0 0 40px rgba(255, 165, 0, 0.4); }
            .preview-avatar.frame-ice { border: 4px solid #00bfff; box-shadow: 0 0 20px rgba(0, 191, 255, 0.7), 0 0 40px rgba(135, 206, 250, 0.4); }
            .preview-avatar.frame-emerald { border: 4px solid #50c878; box-shadow: 0 0 20px rgba(80, 200, 120, 0.7), 0 0 40px rgba(80, 200, 120, 0.3); }
            .preview-avatar.frame-ruby { border: 4px solid #e0115f; box-shadow: 0 0 20px rgba(224, 17, 95, 0.7), 0 0 40px rgba(224, 17, 95, 0.3); }
            .preview-avatar.frame-amethyst { border: 4px solid #9966cc; box-shadow: 0 0 20px rgba(153, 102, 204, 0.7), 0 0 40px rgba(153, 102, 204, 0.3); }
            .preview-avatar.frame-silver { border: 4px solid #c0c0c0; box-shadow: 0 0 15px rgba(192, 192, 192, 0.6), 0 0 30px rgba(255, 255, 255, 0.3); }
            .preview-avatar.frame-diamond { border: 4px solid #b9f2ff; box-shadow: 0 0 25px rgba(185, 242, 255, 0.8), 0 0 50px rgba(255, 255, 255, 0.5); animation: diamond-sparkle 2s ease-in-out infinite; }
            .preview-info { text-align: center; padding: 0.75rem 1rem; }
            .preview-name { font-size: 1.1rem; font-weight: 600; color: white; }
            .preview-bio { font-size: 0.8rem; color: #8080a0; margin-top: 4px; min-height: 20px; }
            .preview-stats { display: flex; justify-content: space-around; padding: 1rem; border-top: 1px solid rgba(255,255,255,0.1); }
            .preview-stat { text-align: center; }
            .preview-stat span { display: block; font-size: 0.7rem; color: #6b6b80; text-transform: uppercase; }
            .preview-stat strong { font-size: 1rem; color: white; }
            .preview-label { text-align: center; margin-top: 1rem; font-size: 0.8rem; color: #6b6b80; }
            
            .profile-options { display: flex; flex-direction: column; gap: 1.5rem; }
            .option-card { background: rgba(30, 30, 60, 0.6); border-radius: 12px; padding: 1.25rem; border: 1px solid rgba(255,255,255,0.05); }
            .option-title { font-size: 1rem; font-weight: 600; color: white; margin-bottom: 1rem; }
            
            .color-grid { display: flex; gap: 10px; flex-wrap: wrap; }
            .color-option { width: 40px; height: 40px; border-radius: 10px; cursor: pointer; transition: all 0.2s; border: 3px solid transparent; }
            .color-option:hover { transform: scale(1.1); }
            .color-option.selected { border-color: white; box-shadow: 0 0 15px currentColor; }
            
            .bio-input { width: 100%; min-height: 80px; padding: 12px; border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; background: rgba(15, 15, 35, 0.8); color: white; font-size: 0.9rem; font-family: inherit; resize: none; }
            .bio-input:focus { outline: none; border-color: #5865f2; }
            .bio-counter { text-align: right; font-size: 0.75rem; color: #6b6b80; margin-top: 4px; }
            
            .banner-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
            .banner-option { border-radius: 10px; overflow: hidden; cursor: pointer; border: 3px solid transparent; transition: all 0.2s; }
            .banner-option:hover { transform: scale(1.02); }
            .banner-option.selected { border-color: #5865f2; }
            
            .frame-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; }
            .frame-option { text-align: center; cursor: pointer; padding: 10px; border-radius: 12px; border: 2px solid transparent; transition: all 0.2s; background: rgba(20, 20, 45, 0.5); }
            .frame-option:hover { border-color: rgba(88, 101, 242, 0.5); transform: scale(1.02); }
            .frame-option.selected { border-color: #5865f2; background: rgba(88, 101, 242, 0.1); }
            .frame-option.locked { opacity: 0.5; }
            .frame-option span { display: block; margin-top: 8px; font-size: 0.8rem; color: #a0a0c0; }
            .frame-preview { width: 60px; height: 60px; border-radius: 50%; margin: 0 auto; overflow: hidden; position: relative; }
            .frame-preview img { width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
            .frame-none { border: 3px solid #4a4a6a; }
            .frame-gold { border: 4px solid; border-image: linear-gradient(135deg, #ffd700, #ffaa00, #ffd700) 1; border-radius: 50%; box-shadow: 0 0 15px rgba(255, 215, 0, 0.5); }
            .frame-gold img { border-radius: 50%; border: 4px solid #ffd700; }
            .frame-fire img { border-radius: 50%; border: 4px solid #ff4500; box-shadow: 0 0 20px rgba(255, 69, 0, 0.7), 0 0 40px rgba(255, 165, 0, 0.4); }
            .frame-ice img { border-radius: 50%; border: 4px solid #00bfff; box-shadow: 0 0 20px rgba(0, 191, 255, 0.7), 0 0 40px rgba(135, 206, 250, 0.4); }
            .frame-emerald img { border-radius: 50%; border: 4px solid #50c878; box-shadow: 0 0 20px rgba(80, 200, 120, 0.7), 0 0 40px rgba(80, 200, 120, 0.3); }
            .frame-ruby img { border-radius: 50%; border: 4px solid #e0115f; box-shadow: 0 0 20px rgba(224, 17, 95, 0.7), 0 0 40px rgba(224, 17, 95, 0.3); }
            .frame-amethyst img { border-radius: 50%; border: 4px solid #9966cc; box-shadow: 0 0 20px rgba(153, 102, 204, 0.7), 0 0 40px rgba(153, 102, 204, 0.3); }
            .frame-silver img { border-radius: 50%; border: 4px solid #c0c0c0; box-shadow: 0 0 15px rgba(192, 192, 192, 0.6), 0 0 30px rgba(255, 255, 255, 0.3); }
            .frame-diamond img { border-radius: 50%; border: 4px solid #b9f2ff; box-shadow: 0 0 25px rgba(185, 242, 255, 0.8), 0 0 50px rgba(255, 255, 255, 0.5); animation: diamond-sparkle 2s ease-in-out infinite; }
            @keyframes diamond-sparkle { 0%, 100% { box-shadow: 0 0 25px rgba(185, 242, 255, 0.8); } 50% { box-shadow: 0 0 35px rgba(255, 255, 255, 1), 0 0 60px rgba(185, 242, 255, 0.9); } }
            .frame-lava img { border-radius: 50%; border: 4px solid #ff6600; box-shadow: 0 0 20px rgba(255,102,0,0.85), 0 0 45px rgba(255,50,0,0.5); animation: lava-pulse 1.5s ease-in-out infinite; }
            @keyframes lava-pulse { 0%,100% { box-shadow: 0 0 20px rgba(255,102,0,0.85), 0 0 45px rgba(255,50,0,0.5); } 50% { box-shadow: 0 0 30px rgba(255,140,0,1), 0 0 60px rgba(255,80,0,0.7); } }
            .frame-arctic img { border-radius: 50%; border: 4px solid #aaddff; box-shadow: 0 0 20px rgba(170,221,255,0.75), 0 0 40px rgba(200,230,255,0.4); }
            .frame-toxic img { border-radius: 50%; border: 4px solid #99ff33; box-shadow: 0 0 22px rgba(153,255,51,0.8), 0 0 45px rgba(100,220,0,0.5); animation: toxic-glow 2s ease-in-out infinite; }
            @keyframes toxic-glow { 0%,100% { box-shadow: 0 0 22px rgba(153,255,51,0.8); } 50% { box-shadow: 0 0 32px rgba(180,255,0,1), 0 0 55px rgba(100,255,0,0.6); } }
            .frame-rose img { border-radius: 50%; border: 4px solid #ffb0c0; box-shadow: 0 0 18px rgba(255,176,192,0.75), 0 0 38px rgba(255,200,210,0.5); }
            .frame-storm img { border-radius: 50%; border: 4px solid #5050ff; box-shadow: 0 0 22px rgba(80,80,255,0.85), 0 0 50px rgba(100,100,255,0.5); animation: storm-flicker 1.8s ease-in-out infinite; }
            @keyframes storm-flicker { 0%,100% { box-shadow: 0 0 22px rgba(80,80,255,0.85); } 50% { box-shadow: 0 0 35px rgba(120,120,255,1), 0 0 65px rgba(80,80,255,0.7); } }
            .frame-sunset img { border-radius: 50%; border: 4px solid #ff9933; box-shadow: 0 0 18px rgba(255,153,51,0.8), 0 0 38px rgba(255,100,0,0.4); }
            .preview-avatar.frame-lava { border: 4px solid #ff6600; box-shadow: 0 0 20px rgba(255,102,0,0.85), 0 0 45px rgba(255,50,0,0.5); animation: lava-pulse 1.5s ease-in-out infinite; }
            .preview-avatar.frame-arctic { border: 4px solid #aaddff; box-shadow: 0 0 20px rgba(170,221,255,0.75), 0 0 40px rgba(200,230,255,0.4); }
            .preview-avatar.frame-toxic { border: 4px solid #99ff33; box-shadow: 0 0 22px rgba(153,255,51,0.8), 0 0 45px rgba(100,220,0,0.5); animation: toxic-glow 2s ease-in-out infinite; }
            .preview-avatar.frame-rose { border: 4px solid #ffb0c0; box-shadow: 0 0 18px rgba(255,176,192,0.75), 0 0 38px rgba(255,200,210,0.5); }
            .preview-avatar.frame-storm { border: 4px solid #5050ff; box-shadow: 0 0 22px rgba(80,80,255,0.85), 0 0 50px rgba(100,100,255,0.5); animation: storm-flicker 1.8s ease-in-out infinite; }
            .preview-avatar.frame-sunset { border: 4px solid #ff9933; box-shadow: 0 0 18px rgba(255,153,51,0.8), 0 0 38px rgba(255,100,0,0.4); }
            .roulette-section { background: linear-gradient(135deg, rgba(15,15,40,0.9), rgba(30,10,50,0.8)); border: 1px solid rgba(245,158,11,0.3); border-radius: 20px; padding: 2rem 1.75rem; margin-bottom: 1.5rem; text-align: center; }
            .roulette-title { font-size: 1.4rem; font-weight: 800; color: #f59e0b; margin-bottom: 0.3rem; letter-spacing: -0.5px; }
            .roulette-desc { color: #a0a0c0; font-size: 0.9rem; margin-bottom: 1.5rem; }
            .roulette-wheel-wrap { position: relative; width: 260px; height: 260px; margin: 0 auto 1.5rem; }
            .roulette-wheel { width: 260px; height: 260px; border-radius: 50%; background: conic-gradient(#f59e0b 0deg 45deg, #22c55e 45deg 90deg, #3b82f6 90deg 135deg, #a855f7 135deg 180deg, #ef4444 180deg 225deg, #06b6d4 225deg 270deg, #fbbf24 270deg 315deg, #ec4899 315deg 360deg); box-shadow: 0 0 50px rgba(245,158,11,0.4), 0 0 100px rgba(168,85,247,0.2); transition: transform 5s cubic-bezier(0.17,0.67,0.12,0.99); border: 5px solid rgba(255,255,255,0.15); }
            .roulette-center { position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%); width: 64px; height: 64px; border-radius: 50%; background: linear-gradient(135deg, #0f0f23, #1a1a3e); border: 3px solid rgba(255,255,255,0.2); display: flex; align-items: center; justify-content: center; font-size: 1.6rem; z-index: 2; box-shadow: 0 0 20px rgba(0,0,0,0.6); }
            .roulette-pointer { position: absolute; top: -14px; left: 50%; transform: translateX(-50%); font-size: 1.8rem; color: #f59e0b; z-index: 3; filter: drop-shadow(0 0 8px rgba(245,158,11,0.8)); }
            .roulette-labels { display: flex; gap: 0.4rem; flex-wrap: wrap; justify-content: center; margin-bottom: 1.2rem; }
            .roulette-label { display: flex; align-items: center; gap: 4px; font-size: 0.72rem; padding: 3px 8px; border-radius: 6px; font-weight: 600; }
            .spin-btn { background: linear-gradient(135deg, #f59e0b, #ef4444); color: white; border: none; border-radius: 12px; padding: 0.85rem 2.5rem; font-size: 1.05rem; font-weight: 700; cursor: pointer; transition: all 0.2s; box-shadow: 0 4px 20px rgba(245,158,11,0.4); font-family: inherit; }
            .spin-btn:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 6px 28px rgba(245,158,11,0.6); }
            .spin-btn:disabled { opacity: 0.6; cursor: not-allowed; transform: none; }
            .spin-result { margin-top: 1.2rem; }
            .spin-prize-card { display: inline-block; border-radius: 16px; padding: 1.5rem 2rem; animation: prize-appear 0.5s ease; }
            @keyframes prize-appear { from { transform: scale(0.7); opacity: 0; } to { transform: scale(1); opacity: 1; } }
            
            .settings-list { display: flex; flex-direction: column; gap: 12px; }
            .setting-item { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px; background: rgba(20, 20, 45, 0.5); border-radius: 10px; cursor: pointer; transition: all 0.2s; }
            .setting-item:hover { background: rgba(30, 30, 55, 0.6); }
            .setting-item span { color: #c0c0d0; font-size: 0.9rem; }
            .setting-item input[type="checkbox"] { width: 20px; height: 20px; accent-color: #5865f2; cursor: pointer; }
            .banner-preview { height: 50px; }
            
            .save-profile-btn { width: 100%; padding: 14px; background: linear-gradient(135deg, #5865f2, #7c3aed); color: white; border: none; border-radius: 12px; cursor: pointer; font-family: inherit; font-weight: 600; font-size: 1rem; transition: all 0.3s; }
            .save-profile-btn:hover { transform: translateY(-2px); box-shadow: 0 10px 30px rgba(88, 101, 242, 0.4); }
            .inventory-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 1rem; margin-top: 1rem; }
            .inventory-item { background: rgba(88, 101, 242, 0.1); border: 1px solid rgba(88, 101, 242, 0.3); border-radius: 12px; padding: 1rem; display: flex; align-items: center; gap: 0.75rem; transition: all 0.3s; }
            .inventory-item:hover { background: rgba(88, 101, 242, 0.2); transform: translateY(-2px); }
            .inventory-item-icon { font-size: 2rem; }
            .inventory-item-info { flex: 1; }
            .inventory-item-name { font-weight: 600; color: white; }
            .inventory-item-type { font-size: 0.8rem; color: rgba(255,255,255,0.6); text-transform: uppercase; }
            .inventory-empty { text-align: center; color: rgba(255,255,255,0.5); padding: 2rem; grid-column: 1 / -1; }
            .profile-status { text-align: center; margin-top: 1rem; font-size: 0.9rem; min-height: 24px; }
            .profile-status.success { color: #10b981; }
            .profile-status.error { color: #ef4444; }
            
            @media (max-width: 768px) {
                body { flex-direction: column; min-height: auto; }
                .sidebar { width: 100%; height: auto; position: relative; padding: 0; min-height: auto; }
                .sidebar-header { padding: 0.75rem 1rem; display: flex; flex-direction: row; align-items: center; justify-content: space-between; gap: 8px; }
                .sidebar-bot-avatar { display: none !important; }
                .sidebar-logo { font-size: 1.2rem; }
                .sidebar-subtitle { display: none; }
                .mobile-logout { display: block; background: rgba(239, 68, 68, 0.15); color: #ef4444; border: none; padding: 0.5rem 0.75rem; border-radius: 6px; font-size: 0.8rem; cursor: pointer; }
                .user-card { display: none; }
                .sidebar-nav { display: flex; overflow-x: auto; gap: 0; padding: 0; border-top: 1px solid rgba(255,255,255,0.1); }
                .nav-item { padding: 0.75rem 1rem; border-left: none; flex: 1; justify-content: center; text-align: center; white-space: nowrap; font-size: 0.85rem; }
                .nav-item .nav-icon { display: none; }
                .logout-btn { display: none; }
                .main-content { margin-left: 0; min-height: auto; }
                .config-grid { grid-template-columns: 1fr; }
                .top-bar { padding: 0.75rem 1rem; }
                .content { padding: 0.75rem; }
                .server-card { min-width: 280px; max-width: 280px; }
                .daily-page { min-height: auto; padding: 2rem 0; }
                .mobile-logout { display: block !important; background: rgba(239, 68, 68, 0.15); color: #ef4444; border: none; padding: 0.5rem 0.75rem; border-radius: 6px; font-size: 0.8rem; cursor: pointer; }
                .profile-page { grid-template-columns: 1fr; }
                .profile-preview { position: static; order: -1; }
                .banner-grid { grid-template-columns: repeat(2, 1fr); }
            }
            .mobile-logout { display: none; }
            
            .stats-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1.5rem; margin-bottom: 2rem; }
            .stat-card { background: linear-gradient(135deg, rgba(30, 30, 60, 0.9) 0%, rgba(20, 20, 45, 0.9) 100%); border-radius: 16px; padding: 1.5rem; text-align: center; border: 1px solid rgba(88, 101, 242, 0.2); transition: all 0.3s; }
            .stat-card:hover { transform: translateY(-5px); box-shadow: 0 15px 40px rgba(0,0,0,0.3); }
            .stat-card.primary { border-color: rgba(88, 101, 242, 0.4); }
            .stat-card.success { border-color: rgba(16, 185, 129, 0.4); }
            .stat-card.warning { border-color: rgba(245, 158, 11, 0.4); }
            .stat-card.info { border-color: rgba(6, 182, 212, 0.4); }
            .stat-icon { font-size: 2.5rem; margin-bottom: 0.75rem; }
            .stat-value { font-size: 2rem; font-weight: 700; color: white; }
            .stat-label { font-size: 0.85rem; color: #8080a0; margin-top: 0.25rem; }
            .stats-info { max-width: 600px; }
            .info-card { background: rgba(30, 30, 60, 0.6); border-radius: 12px; padding: 1.5rem; border: 1px solid rgba(255,255,255,0.05); }
            .info-card h3 { color: white; margin-bottom: 1rem; font-size: 1.1rem; }
            .info-card ul { list-style: none; }
            .info-card li { padding: 0.5rem 0; color: #b0b0c0; font-size: 0.9rem; border-bottom: 1px solid rgba(255,255,255,0.05); }
            .info-card li:last-child { border-bottom: none; }
            
            .ranking-tabs { display: flex; gap: 1rem; margin-bottom: 1.5rem; }
            .ranking-tab { padding: 0.75rem 1.5rem; background: rgba(30, 30, 60, 0.6); border: 1px solid rgba(88, 101, 242, 0.2); border-radius: 10px; color: #b0b0c0; cursor: pointer; font-family: inherit; font-size: 0.95rem; transition: all 0.2s; }
            .ranking-tab:hover { border-color: rgba(88, 101, 242, 0.5); color: white; }
            .ranking-tab.active { background: linear-gradient(135deg, #5865f2, #7c3aed); color: white; border-color: transparent; }
            .ranking-list { display: none; }
            .ranking-list.active { display: block; }
            .ranking-item { display: flex; align-items: center; gap: 1rem; padding: 1rem 1.25rem; background: rgba(30, 30, 60, 0.6); border-radius: 12px; margin-bottom: 0.75rem; border: 1px solid rgba(255,255,255,0.05); transition: all 0.2s; }
            .ranking-item:hover { background: rgba(40, 40, 80, 0.8); transform: translateX(5px); }
            .ranking-position { width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 1.1rem; }
            .ranking-position.gold { background: linear-gradient(135deg, #f59e0b, #d97706); color: white; }
            .ranking-position.silver { background: linear-gradient(135deg, #9ca3af, #6b7280); color: white; }
            .ranking-position.bronze { background: linear-gradient(135deg, #d97706, #b45309); color: white; }
            .ranking-position.normal { background: rgba(88, 101, 242, 0.2); color: #5865f2; }
            .ranking-avatar { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; border: 2px solid rgba(88, 101, 242, 0.5); }
            .ranking-info { flex: 1; }
            .ranking-name { font-weight: 600; color: white; font-size: 1rem; }
            .ranking-detail { font-size: 0.8rem; color: #6b6b80; }
            .ranking-value { font-weight: 700; font-size: 1.1rem; color: #10b981; }
            
            .achievements-header { margin-bottom: 2rem; text-align: center; }
            .achievements-progress { font-size: 1.5rem; font-weight: 700; color: white; margin-bottom: 0.75rem; }
            .achievements-bar { height: 12px; background: rgba(30, 30, 60, 0.8); border-radius: 6px; overflow: hidden; max-width: 400px; margin: 0 auto; }
            .achievements-bar-fill { height: 100%; background: linear-gradient(135deg, #10b981, #059669); border-radius: 6px; transition: width 0.5s ease; }
            .achievements-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1rem; }
            .achievement-card { background: rgba(30, 30, 60, 0.6); border-radius: 12px; padding: 1.25rem; border: 1px solid rgba(255,255,255,0.05); display: flex; align-items: center; gap: 1rem; transition: all 0.3s; }
            .achievement-card.unlocked { border-color: rgba(16, 185, 129, 0.4); background: rgba(16, 185, 129, 0.1); }
            .achievement-card.locked { opacity: 0.5; }
            .achievement-icon { font-size: 2.5rem; width: 60px; text-align: center; }
            .achievement-info { flex: 1; }
            .achievement-name { font-weight: 600; color: white; font-size: 1rem; margin-bottom: 0.25rem; }
            .achievement-desc { font-size: 0.8rem; color: #8080a0; }
            .achievement-status { font-size: 1.5rem; }
            
            .shop-header { margin-bottom: 2rem; text-align: center; }
            .shop-balance { display: inline-flex; align-items: center; gap: 0.75rem; background: linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(5, 150, 105, 0.2)); padding: 1rem 2rem; border-radius: 16px; border: 1px solid rgba(16, 185, 129, 0.3); }
            .balance-icon { font-size: 2rem; }
            .balance-value { font-size: 2rem; font-weight: 700; color: #10b981; }
            .balance-label { font-size: 1rem; color: #8080a0; }
            .shop-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1.25rem; }
            .shop-item { background: rgba(30, 30, 60, 0.8); border-radius: 16px; padding: 1.5rem; border: 1px solid rgba(255,255,255,0.05); text-align: center; transition: all 0.3s; }
            .shop-item:hover { transform: translateY(-5px); border-color: rgba(88, 101, 242, 0.3); box-shadow: 0 15px 40px rgba(0,0,0,0.3); }
            .shop-item.owned { border-color: rgba(16, 185, 129, 0.4); background: rgba(16, 185, 129, 0.1); }
            .shop-item-icon { font-size: 3rem; margin-bottom: 1rem; }
            .shop-item-name { font-weight: 600; color: white; font-size: 1.1rem; margin-bottom: 0.25rem; }
            .shop-item-desc { font-size: 0.85rem; color: #8080a0; margin-bottom: 1rem; }
            .shop-item-price { font-size: 1.25rem; font-weight: 700; color: #f59e0b; margin-bottom: 1rem; }
            .shop-buy-btn { width: 100%; padding: 0.75rem; background: linear-gradient(135deg, #5865f2, #7c3aed); color: white; border: none; border-radius: 10px; cursor: pointer; font-family: inherit; font-weight: 600; transition: all 0.3s; }
            .shop-buy-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 25px rgba(88, 101, 242, 0.4); }
            .shop-buy-btn:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
            .shop-buy-btn.owned { background: #10b981; cursor: default; }
            
            .sub-active-bar { background: linear-gradient(90deg, rgba(16,185,129,0.15), rgba(5,150,105,0.1)); border: 1px solid rgba(16,185,129,0.35); border-radius: 14px; padding: 0.9rem 1.4rem; display: flex; align-items: center; gap: 1rem; margin-bottom: 1.5rem; flex-wrap: wrap; }
            .sub-active-bar-icon { font-size: 1.5rem; }
            .sub-active-bar-text { flex: 1; }
            .sub-active-bar-title { color: #10b981; font-weight: 700; font-size: 1rem; }
            .sub-active-bar-sub { color: #8080a0; font-size: 0.8rem; margin-top: 0.1rem; }
            .sub-btn { padding: 0.75rem 1.5rem; background: linear-gradient(135deg, #5865f2, #7c3aed); color: white; border: none; border-radius: 10px; cursor: pointer; font-family: inherit; font-weight: 700; font-size: 0.9rem; transition: all 0.3s; display: inline-flex; align-items: center; gap: 0.5rem; }
            .sub-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 30px rgba(88,101,242,0.5); }
            .sub-btn:disabled { opacity: 0.6; cursor: not-allowed; transform: none; }
            .premium-hero { position: relative; overflow: hidden; background: linear-gradient(135deg, rgba(88,101,242,0.12) 0%, rgba(124,58,237,0.18) 50%, rgba(16,185,129,0.08) 100%); border: 1px solid rgba(88,101,242,0.25); border-radius: 24px; padding: 2.5rem 2rem 2rem; margin-bottom: 1.5rem; }
            .premium-hero::before { content: '⭐'; position: absolute; right: -20px; top: -20px; font-size: 10rem; opacity: 0.04; pointer-events: none; }
            .premium-hero-label { display: inline-flex; align-items: center; gap: 0.4rem; background: rgba(88,101,242,0.2); border: 1px solid rgba(88,101,242,0.4); border-radius: 20px; padding: 0.3rem 0.85rem; font-size: 0.75rem; font-weight: 700; color: #a0a8ff; letter-spacing: 0.05em; text-transform: uppercase; margin-bottom: 1rem; }
            .premium-hero-title { font-size: 2.2rem; font-weight: 900; background: linear-gradient(135deg, #a78bfa, #60a5fa, #34d399); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; margin-bottom: 0.5rem; line-height: 1.1; }
            .premium-hero-sub { color: #9090b0; font-size: 0.95rem; margin-bottom: 1.5rem; }
            .stat-bubbles { display: flex; gap: 0.75rem; flex-wrap: wrap; margin-bottom: 1.75rem; }
            .stat-bubble { background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 0.6rem 1rem; display: flex; flex-direction: column; align-items: center; min-width: 90px; }
            .stat-bubble-value { font-size: 1.2rem; font-weight: 800; color: #fff; }
            .stat-bubble-label { font-size: 0.65rem; color: #8080a0; text-transform: uppercase; letter-spacing: 0.05em; margin-top: 0.1rem; }
            .stat-bubble.highlight .stat-bubble-value { color: #10b981; }
            .stat-bubble.xp .stat-bubble-value { color: #f59e0b; }
            .hero-cta { display: flex; align-items: center; gap: 1.25rem; flex-wrap: wrap; }
            .hero-price { font-size: 2.4rem; font-weight: 900; color: #10b981; }
            .hero-price-period { font-size: 0.9rem; color: #8080a0; font-weight: 400; }
            .hero-cta-btn { padding: 1rem 2.2rem; background: linear-gradient(135deg, #5865f2, #7c3aed); color: white; border: none; border-radius: 14px; cursor: pointer; font-family: inherit; font-weight: 800; font-size: 1.05rem; transition: all 0.3s; display: inline-flex; align-items: center; gap: 0.6rem; box-shadow: 0 4px 20px rgba(88,101,242,0.35); }
            .hero-cta-btn:hover { transform: translateY(-3px); box-shadow: 0 10px 35px rgba(88,101,242,0.55); }
            .hero-cta-btn:disabled { opacity: 0.6; cursor: not-allowed; transform: none; }
            .benefit-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 1rem; margin-bottom: 1.5rem; }
            .benefit-card { background: rgba(15,15,40,0.8); border: 1px solid rgba(255,255,255,0.07); border-radius: 18px; padding: 1.5rem; display: flex; flex-direction: column; gap: 0.75rem; transition: border-color 0.3s, transform 0.3s; }
            .benefit-card:hover { border-color: rgba(88,101,242,0.35); transform: translateY(-3px); }
            .benefit-card.green { border-color: rgba(16,185,129,0.15); }
            .benefit-card.green:hover { border-color: rgba(16,185,129,0.4); }
            .benefit-card.gold { border-color: rgba(245,158,11,0.15); }
            .benefit-card.gold:hover { border-color: rgba(245,158,11,0.4); }
            .benefit-icon { width: 52px; height: 52px; border-radius: 14px; display: flex; align-items: center; justify-content: center; font-size: 1.6rem; }
            .benefit-icon.purple { background: rgba(88,101,242,0.15); }
            .benefit-icon.green { background: rgba(16,185,129,0.15); }
            .benefit-icon.gold { background: rgba(245,158,11,0.12); }
            .benefit-icon.pink { background: rgba(236,72,153,0.12); }
            .benefit-icon.blue { background: rgba(59,130,246,0.12); }
            .benefit-icon.teal { background: rgba(20,184,166,0.12); }
            .benefit-name { font-size: 1rem; font-weight: 700; color: #e0e0ff; }
            .benefit-desc { font-size: 0.82rem; color: #9090b0; line-height: 1.5; }
            .benefit-tag { display: inline-flex; align-items: center; font-size: 0.7rem; font-weight: 700; padding: 0.2rem 0.6rem; border-radius: 20px; margin-top: auto; width: fit-content; }
            .benefit-tag.green { background: rgba(16,185,129,0.15); color: #10b981; }
            .benefit-tag.gold { background: rgba(245,158,11,0.15); color: #f59e0b; }
            .benefit-tag.purple { background: rgba(88,101,242,0.2); color: #a0a8ff; }
            .compare-section { background: rgba(15,15,40,0.7); border: 1px solid rgba(255,255,255,0.07); border-radius: 20px; padding: 1.75rem; margin-bottom: 1.5rem; }
            .compare-title { font-size: 1.05rem; font-weight: 700; color: #c0c0e0; margin-bottom: 1.25rem; display: flex; align-items: center; gap: 0.5rem; }
            .compare-table { width: 100%; border-collapse: collapse; }
            .compare-table th { padding: 0.75rem 1rem; text-align: center; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.05em; color: #8080a0; border-bottom: 1px solid rgba(255,255,255,0.07); }
            .compare-table th.free { color: #8080a0; }
            .compare-table th.premium { color: #a78bfa; }
            .compare-table td { padding: 0.8rem 1rem; border-bottom: 1px solid rgba(255,255,255,0.05); font-size: 0.85rem; }
            .compare-table tr:last-child td { border-bottom: none; }
            .compare-table td:first-child { color: #c0c0e0; font-weight: 500; }
            .compare-table td:not(:first-child) { text-align: center; }
            .compare-table .val-free { color: #8080a0; }
            .compare-table .val-premium { color: #10b981; font-weight: 600; }
            .compare-table .val-no { color: #6b7280; }
            .compare-table tr:hover td { background: rgba(255,255,255,0.02); }
            .rotation-section { margin-bottom: 1.5rem; }
            .rotation-title { font-size: 1.1rem; font-weight: 700; color: #c0c0e0; margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem; }
            .rotation-cards { display: flex; gap: 1rem; flex-wrap: wrap; }
            .rotation-card { background: rgba(20,20,50,0.6); border: 1px solid rgba(255,255,255,0.08); border-radius: 16px; padding: 1.25rem; flex: 1; min-width: 160px; max-width: 220px; display: flex; flex-direction: column; align-items: center; gap: 0.5rem; text-align: center; transition: border-color 0.3s; }
            .rotation-card:hover { border-color: rgba(88,101,242,0.4); }
            .rotation-card-emoji { font-size: 2.5rem; }
            .rotation-card-name { font-weight: 600; color: #e0e0ff; font-size: 0.9rem; }
            .rotation-card-type { font-size: 0.75rem; color: #8080a0; }
            .rotation-badge { background: linear-gradient(135deg, #f59e0b, #ef4444); color: white; padding: 0.2rem 0.6rem; border-radius: 20px; font-size: 0.65rem; font-weight: 700; }
            .bottom-cta { background: linear-gradient(135deg, rgba(88,101,242,0.1), rgba(124,58,237,0.15)); border: 1px solid rgba(88,101,242,0.2); border-radius: 20px; padding: 2rem; text-align: center; margin-bottom: 1.5rem; }
            .bottom-cta-title { font-size: 1.4rem; font-weight: 800; color: #e0e0ff; margin-bottom: 0.5rem; }
            .bottom-cta-sub { color: #9090b0; font-size: 0.9rem; margin-bottom: 1.5rem; }
            .bottom-cta-price { font-size: 2rem; font-weight: 900; color: #10b981; margin-bottom: 1rem; }
            .bottom-cta-price span { font-size: 0.9rem; color: #8080a0; font-weight: 400; }
            .demo-section { background: rgba(15,15,40,0.7); border: 1px solid rgba(255,255,255,0.07); border-radius: 20px; padding: 1.75rem; margin-bottom: 1.5rem; }
            .demo-title { font-size: 1.05rem; font-weight: 700; color: #c0c0e0; margin-bottom: 1.25rem; display: flex; align-items: center; gap: 0.5rem; }
            .demo-mock-profile { display: flex; gap: 1.5rem; align-items: center; flex-wrap: wrap; background: linear-gradient(135deg, #0d0d1a, #1a1a2e); border-radius: 16px; padding: 1.5rem; margin-bottom: 1.5rem; border: 1px solid rgba(255,255,255,0.05); }
            .demo-avatar-wrap { position: relative; flex-shrink: 0; }
            .demo-avatar { width: 80px; height: 80px; border-radius: 50%; background: linear-gradient(135deg, #5865f2, #7c3aed); display: flex; align-items: center; justify-content: center; font-size: 2.2rem; }
            .demo-frame-ring { position: absolute; inset: -5px; border-radius: 50%; border: 4px solid var(--frame-color, #b9f2ff); box-shadow: 0 0 16px var(--frame-glow, rgba(185,242,255,0.7)); pointer-events: none; }
            .demo-profile-info { flex: 1; }
            .demo-profile-name { font-weight: 800; font-size: 1.2rem; color: #fff; margin-bottom: 0.25rem; }
            .demo-profile-level { color: #8080a0; font-size: 0.85rem; margin-bottom: 0.6rem; }
            .demo-badges-row { display: flex; gap: 0.4rem; flex-wrap: wrap; }
            .demo-badge-pill { background: rgba(88,101,242,0.2); border: 1px solid rgba(88,101,242,0.3); border-radius: 20px; padding: 0.2rem 0.6rem; font-size: 0.75rem; color: #a0a8ff; }
            .gallery-scroll { display: flex; gap: 0.75rem; overflow-x: auto; padding-bottom: 0.5rem; scrollbar-width: thin; scrollbar-color: rgba(88,101,242,0.4) transparent; }
            .gallery-scroll::-webkit-scrollbar { height: 4px; }
            .gallery-scroll::-webkit-scrollbar-track { background: transparent; }
            .gallery-scroll::-webkit-scrollbar-thumb { background: rgba(88,101,242,0.4); border-radius: 4px; }
            .gallery-badge-card { flex-shrink: 0; width: 90px; background: rgba(20,20,50,0.7); border: 1px solid rgba(255,255,255,0.07); border-radius: 14px; padding: 0.85rem 0.5rem; display: flex; flex-direction: column; align-items: center; gap: 0.35rem; text-align: center; cursor: pointer; transition: all 0.25s; }
            .gallery-badge-card:hover { border-color: rgba(88,101,242,0.5); transform: translateY(-3px); background: rgba(88,101,242,0.12); }
            .gallery-badge-card.active { border-color: #5865f2; background: rgba(88,101,242,0.2); box-shadow: 0 0 12px rgba(88,101,242,0.3); }
            .gallery-badge-emoji { font-size: 1.8rem; }
            .gallery-badge-name { font-size: 0.65rem; color: #9090b0; font-weight: 500; line-height: 1.2; }
            .gallery-frame-card { flex-shrink: 0; width: 80px; display: flex; flex-direction: column; align-items: center; gap: 0.5rem; cursor: pointer; padding: 0.5rem; border-radius: 12px; transition: all 0.25s; border: 1px solid transparent; }
            .gallery-frame-card:hover { border-color: rgba(255,255,255,0.15); background: rgba(255,255,255,0.04); }
            .gallery-frame-card.active { border-color: #5865f2; background: rgba(88,101,242,0.12); }
            .gallery-frame-ring { width: 52px; height: 52px; border-radius: 50%; border: 4px solid var(--fc); box-shadow: 0 0 12px var(--fg); display: flex; align-items: center; justify-content: center; font-size: 1.2rem; }
            .gallery-frame-name { font-size: 0.65rem; color: #9090b0; text-align: center; line-height: 1.2; }
            .demo-tabs { display: flex; gap: 0.5rem; margin-bottom: 1rem; }
            .demo-tab { padding: 0.4rem 1rem; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.03); color: #8080a0; font-size: 0.85rem; cursor: pointer; font-family: inherit; font-weight: 500; transition: all 0.2s; }
            .demo-tab.active { background: rgba(88,101,242,0.25); border-color: rgba(88,101,242,0.5); color: #a0a8ff; }
            .shop-item { position: relative; }

            /* ===== SERVIDORES PARCEIROS ===== */
            .partner-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1.5rem; flex-wrap: wrap; gap: 1rem; }
            .partner-count { font-size: 0.85rem; color: #6b6b80; background: rgba(88,101,242,0.1); padding: 0.4rem 0.9rem; border-radius: 20px; border: 1px solid rgba(88,101,242,0.2); }
            .partner-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1.25rem; margin-bottom: 2rem; }
            .partner-card { background: rgba(30, 30, 60, 0.7); border: 1px solid rgba(88,101,242,0.2); border-radius: 16px; padding: 1.5rem; display: flex; flex-direction: column; gap: 1rem; transition: all 0.2s; }
            .partner-card:hover { border-color: rgba(88,101,242,0.5); transform: translateY(-3px); box-shadow: 0 8px 24px rgba(88,101,242,0.15); }
            .partner-card-header { display: flex; align-items: center; gap: 1rem; }
            .partner-icon { width: 52px; height: 52px; border-radius: 50%; object-fit: cover; border: 2px solid rgba(88,101,242,0.4); background: rgba(88,101,242,0.1); }
            .partner-icon-placeholder { width: 52px; height: 52px; border-radius: 50%; background: linear-gradient(135deg,#5865f2,#7c3aed); display: flex; align-items: center; justify-content: center; font-size: 1.4rem; flex-shrink:0; }
            .partner-name { font-weight: 700; font-size: 1.05rem; color: white; }
            .partner-date { font-size: 0.75rem; color: #6b6b80; margin-top: 2px; }
            .partner-desc { font-size: 0.88rem; color: #a0a0b8; line-height: 1.5; flex: 1; }
            .partner-invite-btn { display: block; text-align: center; padding: 0.65rem 1rem; background: linear-gradient(135deg,#5865f2,#7c3aed); color: white; text-decoration: none; border-radius: 10px; font-size: 0.9rem; font-weight: 600; transition: opacity 0.2s; }
            .partner-invite-btn:hover { opacity: 0.85; }
            .partner-badge { display: inline-flex; align-items: center; gap: 4px; font-size: 0.7rem; background: rgba(16,185,129,0.15); color: #10b981; border: 1px solid rgba(16,185,129,0.3); border-radius: 20px; padding: 2px 8px; }
            .partner-empty { text-align: center; padding: 3rem 1rem; color: #6b6b80; }
            .partner-empty-icon { font-size: 3rem; margin-bottom: 1rem; }
            /* Formulário de cadastro */
            .partner-form-card { background: linear-gradient(135deg, rgba(88,101,242,0.12), rgba(124,58,237,0.08)); border: 1px solid rgba(88,101,242,0.3); border-radius: 16px; padding: 1.5rem; margin-bottom: 2rem; }
            .partner-form-title { font-size: 1.1rem; font-weight: 700; color: white; margin-bottom: 0.3rem; }
            .partner-form-sub { font-size: 0.85rem; color: #8080a0; margin-bottom: 1.25rem; }
            .partner-form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
            .partner-form-full { grid-column: 1 / -1; }
            .partner-label { font-size: 0.8rem; color: #8080a0; margin-bottom: 0.4rem; display: block; }
            .partner-input, .partner-select, .partner-textarea { width: 100%; background: rgba(10,10,30,0.6); border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; padding: 0.65rem 0.9rem; color: white; font-family: inherit; font-size: 0.9rem; transition: border-color 0.2s; }
            .partner-input:focus, .partner-select:focus, .partner-textarea:focus { outline: none; border-color: rgba(88,101,242,0.6); }
            .partner-select option { background: #1a1a35; }
            .partner-textarea { resize: vertical; min-height: 70px; }
            .partner-form-actions { display: flex; gap: 0.75rem; margin-top: 1.25rem; flex-wrap: wrap; }
            .partner-submit-btn { padding: 0.7rem 1.5rem; background: linear-gradient(135deg,#5865f2,#7c3aed); color: white; border: none; border-radius: 10px; font-size: 0.9rem; font-weight: 600; cursor: pointer; font-family: inherit; transition: opacity 0.2s; }
            .partner-submit-btn:hover { opacity: 0.85; }
            .partner-remove-btn { padding: 0.7rem 1.2rem; background: rgba(239,68,68,0.15); color: #ef4444; border: 1px solid rgba(239,68,68,0.3); border-radius: 10px; font-size: 0.9rem; cursor: pointer; font-family: inherit; transition: all 0.2s; }
            .partner-remove-btn:hover { background: rgba(239,68,68,0.25); }
            .partner-locked-card { background: rgba(88,101,242,0.06); border: 1px dashed rgba(88,101,242,0.25); border-radius: 16px; padding: 1.5rem; margin-bottom: 2rem; text-align: center; }
            .partner-locked-icon { font-size: 2rem; margin-bottom: 0.5rem; }
            .partner-locked-title { font-weight: 700; color: white; margin-bottom: 0.3rem; }
            .partner-locked-sub { font-size: 0.85rem; color: #6b6b80; }
            .partner-msg { padding: 0.75rem 1rem; border-radius: 10px; font-size: 0.88rem; margin-bottom: 1rem; display: none; }
            .partner-msg.success { background: rgba(16,185,129,0.15); color: #10b981; border: 1px solid rgba(16,185,129,0.3); display: block; }
            .partner-msg.error { background: rgba(239,68,68,0.15); color: #ef4444; border: 1px solid rgba(239,68,68,0.3); display: block; }

            @media (max-width: 768px) {
                .stats-grid { grid-template-columns: repeat(2, 1fr); gap: 1rem; }
                .ranking-tabs { flex-wrap: wrap; }
                .partner-form-grid { grid-template-columns: 1fr; }
                .partner-grid { grid-template-columns: 1fr; }
            }
        </style>
    </head>
    <body>
        <aside class="sidebar">
            <div class="sidebar-header">
                <img id="bot-avatar-img" class="sidebar-bot-avatar" src="" alt="Denoxis">
                <div>
                    <div class="sidebar-logo">DENOXIS</div>
                    <div class="sidebar-subtitle">Painel de Controle</div>
                </div>
                <button class="mobile-logout" onclick="logout()">Sair</button>
            </div>
            
            <div class="user-card">
                <img class="user-avatar" src="${avatarUrl}" alt="Avatar">
                <div class="user-details">
                    <div class="user-name">${user.username}</div>
                    <div class="user-tag">Administrador</div>
                </div>
            </div>
            
                        
            <nav class="sidebar-nav">
                <div class="nav-section">Principal</div>
                <div class="nav-item active" onclick="showPage('servers')">
                    <span class="nav-icon" data-emoji-key="info">🏠</span>
                    <span>Servidores</span>
                </div>
                <div class="nav-item" onclick="showPage('stats')">
                    <span class="nav-icon" data-emoji-key="stats">📊</span>
                    <span>Estatísticas</span>
                </div>
                <div class="nav-item" onclick="showPage('daily')">
                    <span class="nav-icon" data-emoji-key="noxis">🎁</span>
                    <span>Recompensa Diária</span>
                </div>
                
                <div class="nav-section">Comunidade</div>
                <div class="nav-item" onclick="showPage('ranking')">
                    <span class="nav-icon" data-emoji-key="xp">🏆</span>
                    <span>Ranking</span>
                </div>
                <div class="nav-item" onclick="showPage('achievements')">
                    <span class="nav-icon" data-emoji-key="progressao">🎖️</span>
                    <span>Conquistas</span>
                </div>
                <div class="nav-item" onclick="showPage('partners')">
                    <span class="nav-icon" data-emoji-key="social">🤝</span>
                    <span>Servidores Parceiros</span>
                </div>
                
                <div class="nav-section">Extras</div>
                <div class="nav-item" onclick="showPage('premium')">
                    <span class="nav-icon" data-emoji-key="vip">⭐</span>
                    <span>Premium</span>
                </div>
                <div class="nav-item" onclick="showPage('roleta')">
                    <span class="nav-icon">&#127920;</span>
                    <span>Roleta</span>
                </div>
                <div class="nav-item" onclick="showPage('profile')">
                    <span class="nav-icon" data-emoji-key="denoxis">🎨</span>
                    <span>Personalização</span>
                </div>
                <div class="nav-item" onclick="window.open('/commands', '_blank')">
                    <span class="nav-icon" data-emoji-key="acolhimento">📄</span>
                    <span>Comandos</span>
                </div>
                
            </nav>
            
            <button class="logout-btn" onclick="logout()">&#128682; Sair da Conta</button>
        </aside>
        
        <main class="main-content">
            <div id="page-servers" class="page active">
                <div class="top-bar">
                    <h1>Seus Servidores</h1>
                    <div class="top-bar-subtitle">Deslize para o lado para escolher um servidor</div>
                </div>
                <div class="content">
                    <div id="servers-container" class="loading">
                        <div class="loading-spinner"></div>
                        <p>Carregando servidores...</p>
                    </div>
                    <div id="server-config-panel" class="server-config-panel"></div>
                </div>
            </div>
            
            <div id="page-daily" class="page">
                <div class="top-bar">
                    <h1>Recompensa Diária</h1>
                    <div class="top-bar-subtitle">Colete sua recompensa diária de Noxis</div>
                </div>
                <div class="content">
                    <div class="daily-page">
                        <div class="daily-card">
                            <div class="daily-icon">&#127873;</div>
                            <h2>Recompensa Diária</h2>
                            <p>Colete sua recompensa de <strong>Noxis</strong> a cada 24 horas!</p>
                            <button class="daily-claim-btn" id="daily-btn" onclick="claimDaily()">
                                <span id="daily-btn-text">Coletar Recompensa</span>
                            </button>
                            <div class="daily-status" id="daily-status"></div>
                        </div>
                    </div>
                </div>
            </div>
            
            <div id="page-profile" class="page">
                <div class="top-bar">
                    <h1>Personalização</h1>
                    <div class="top-bar-subtitle">Customize seu perfil do Dednx</div>
                </div>
                <div class="content">
                    <div class="profile-page">
                        <div class="profile-preview">
                            <div class="preview-card" id="preview-card">
                                <div class="preview-banner" id="preview-banner"></div>
                                <div class="preview-avatar">
                                    <img src="${avatarUrl}" alt="Avatar">
                                </div>
                                <div class="preview-info">
                                    <div class="preview-name">${user.username}</div>
                                    <div class="preview-bio" id="preview-bio">Olá! Sou novo por aqui.</div>
                                </div>
                                <div class="preview-stats">
                                    <div class="preview-stat"><span>Nível</span><strong>1</strong></div>
                                    <div class="preview-stat"><span>XP</span><strong>0</strong></div>
                                    <div class="preview-stat"><span>Noxis</span><strong>0</strong></div>
                                </div>
                            </div>
                            <div class="preview-label">Prévia do seu perfil</div>
                        </div>
                        
                        <div class="profile-options">
                            <div class="option-card">
                                <div class="option-title">&#127912; Cor do Perfil</div>
                                <div class="color-grid">
                                    <div class="color-option" data-color="#5865f2" style="background: #5865f2;" onclick="selectColor('#5865f2')"></div>
                                    <div class="color-option" data-color="#7c3aed" style="background: #7c3aed;" onclick="selectColor('#7c3aed')"></div>
                                    <div class="color-option" data-color="#10b981" style="background: #10b981;" onclick="selectColor('#10b981')"></div>
                                    <div class="color-option" data-color="#f59e0b" style="background: #f59e0b;" onclick="selectColor('#f59e0b')"></div>
                                    <div class="color-option" data-color="#ef4444" style="background: #ef4444;" onclick="selectColor('#ef4444')"></div>
                                    <div class="color-option" data-color="#ec4899" style="background: #ec4899;" onclick="selectColor('#ec4899')"></div>
                                    <div class="color-option" data-color="#06b6d4" style="background: #06b6d4;" onclick="selectColor('#06b6d4')"></div>
                                    <div class="color-option" data-color="#8b5cf6" style="background: #8b5cf6;" onclick="selectColor('#8b5cf6')"></div>
                                </div>
                            </div>
                            
                            <div class="option-card">
                                <div class="option-title">&#128196; Sua Bio</div>
                                <textarea class="bio-input" id="bio-input" maxlength="200" placeholder="Escreva algo sobre você..." oninput="updateBioPreview()"></textarea>
                                <div class="bio-counter"><span id="bio-count">0</span>/<span id="bio-max">100</span> <span id="bio-premium-hint" style="display:none;color:#f59e0b;font-size:11px;">⭐ 200 chars</span></div>
                            </div>
                            
                            <div class="option-card">
                                <div class="option-title">&#127749; Banner do Perfil</div>
                                <div class="banner-grid">
                                    <div class="banner-option selected" data-banner="gradient1" onclick="selectBanner('gradient1')">
                                        <div class="banner-preview" style="background: linear-gradient(135deg, #5865f2, #7c3aed);"></div>
                                        <span style="font-size:10px;color:#888;">Roxo</span>
                                    </div>
                                    <div class="banner-option" data-banner="gradient2" onclick="selectBanner('gradient2')">
                                        <div class="banner-preview" style="background: linear-gradient(135deg, #10b981, #06b6d4);"></div>
                                        <span style="font-size:10px;color:#888;">Esmeralda</span>
                                    </div>
                                    <div class="banner-option" data-banner="gradient3" onclick="selectBanner('gradient3')">
                                        <div class="banner-preview" style="background: linear-gradient(135deg, #f59e0b, #ef4444);"></div>
                                        <span style="font-size:10px;color:#888;">Laranja</span>
                                    </div>
                                    <div class="banner-option" data-banner="gradient4" onclick="selectBanner('gradient4')">
                                        <div class="banner-preview" style="background: linear-gradient(135deg, #ec4899, #8b5cf6);"></div>
                                        <span style="font-size:10px;color:#888;">Rosa</span>
                                    </div>
                                    <div class="banner-option" data-banner="gradient5" onclick="selectBanner('gradient5')">
                                        <div class="banner-preview" style="background: linear-gradient(135deg, #1a1a35, #2d2d5a);"></div>
                                        <span style="font-size:10px;color:#888;">Noite</span>
                                    </div>
                                    <div class="banner-option" data-banner="gradient6" onclick="selectBanner('gradient6')">
                                        <div class="banner-preview" style="background: linear-gradient(135deg, #0f172a, #1e3a5f);"></div>
                                        <span style="font-size:10px;color:#888;">Oceano</span>
                                    </div>
                                </div>
                                <div id="sub-banners-section" style="display:none; margin-top:16px;">
                                    <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">
                                        <span style="font-size:13px;font-weight:600;color:#f59e0b;">⭐ Banners Exclusivos de Assinante</span>
                                    </div>
                                    <div class="banner-grid">
                                        <div class="banner-option" data-banner="sub_cosmic" onclick="selectBanner('sub_cosmic')">
                                            <div class="banner-preview" style="background: linear-gradient(135deg, #1a0533, #7c3aed, #c084fc);"></div>
                                            <span style="font-size:10px;color:#c084fc;">Cósmico</span>
                                        </div>
                                        <div class="banner-option" data-banner="sub_matrix" onclick="selectBanner('sub_matrix')">
                                            <div class="banner-preview" style="background: linear-gradient(135deg, #001a00, #003300, #00cc44);"></div>
                                            <span style="font-size:10px;color:#00cc44;">Matrix</span>
                                        </div>
                                        <div class="banner-option" data-banner="sub_mystic" onclick="selectBanner('sub_mystic')">
                                            <div class="banner-preview" style="background: linear-gradient(135deg, #1a0040, #7b00d4, #bf00ff);"></div>
                                            <span style="font-size:10px;color:#bf00ff;">Místico</span>
                                        </div>
                                        <div class="banner-option" data-banner="sub_ember" onclick="selectBanner('sub_ember')">
                                            <div class="banner-preview" style="background: linear-gradient(135deg, #1a0500, #cc3300, #ff6600);"></div>
                                            <span style="font-size:10px;color:#ff6600;">Brasa</span>
                                        </div>
                                        <div class="banner-option" data-banner="sub_crystal" onclick="selectBanner('sub_crystal')">
                                            <div class="banner-preview" style="background: linear-gradient(135deg, #001a3d, #0080ff, #e0f7ff);"></div>
                                            <span style="font-size:10px;color:#00aaff;">Cristal</span>
                                        </div>
                                        <div class="banner-option" data-banner="sub_void" onclick="selectBanner('sub_void')">
                                            <div class="banner-preview" style="background: linear-gradient(135deg, #000000, #0d0d1a, #2d0066);"></div>
                                            <span style="font-size:10px;color:#9966ff;">Vazio</span>
                                        </div>
                                        <div class="banner-option" data-banner="sub_aurora2" onclick="selectBanner('sub_aurora2')">
                                            <div class="banner-preview" style="background: linear-gradient(135deg, #001a3d, #006633, #00ff99);"></div>
                                            <span style="font-size:10px;color:#00ff99;">Aurora</span>
                                        </div>
                                        <div class="banner-option" data-banner="sub_prism" onclick="selectBanner('sub_prism')">
                                            <div class="banner-preview" style="background: linear-gradient(90deg, #ff0080, #8000ff, #0080ff, #00ff80);"></div>
                                            <span style="font-size:10px;color:#ff80ff;">Prisma</span>
                                        </div>
                                        <div class="banner-option" data-banner="storm" onclick="selectBanner('storm')">
                                            <div class="banner-preview" style="background: linear-gradient(135deg, #0a0a2e, #1a1a6e, #5050ff);"></div>
                                            <span style="font-size:10px;color:#8080ff;">Tempestade</span>
                                        </div>
                                        <div class="banner-option" data-banner="tropical" onclick="selectBanner('tropical')">
                                            <div class="banner-preview" style="background: linear-gradient(135deg, #004d00, #00cc00, #ffcc00);"></div>
                                            <span style="font-size:10px;color:#aaff00;">Tropical</span>
                                        </div>
                                        <div class="banner-option" data-banner="rose_gold" onclick="selectBanner('rose_gold')">
                                            <div class="banner-preview" style="background: linear-gradient(135deg, #3d0015, #b55070, #ffd4d8);"></div>
                                            <span style="font-size:10px;color:#ffb0c0;">Ouro Rosê</span>
                                        </div>
                                        <div class="banner-option" data-banner="neon_city" onclick="selectBanner('neon_city')">
                                            <div class="banner-preview" style="background: linear-gradient(180deg, #000020, #0000bb, #ff5500);"></div>
                                            <span style="font-size:10px;color:#ff7733;">Cidade Neon</span>
                                        </div>
                                        <div class="banner-option" data-banner="lava" onclick="selectBanner('lava')">
                                            <div class="banner-preview" style="background: linear-gradient(135deg, #1a0000, #cc2200, #ffcc00);"></div>
                                            <span style="font-size:10px;color:#ff6600;">Magma</span>
                                        </div>
                                        <div class="banner-option" data-banner="arctic" onclick="selectBanner('arctic')">
                                            <div class="banner-preview" style="background: linear-gradient(135deg, #001030, #0055cc, #aaddff);"></div>
                                            <span style="font-size:10px;color:#aaddff;">Ártico</span>
                                        </div>
                                        <div class="banner-option" data-banner="velvet" onclick="selectBanner('velvet')">
                                            <div class="banner-preview" style="background: linear-gradient(135deg, #110022, #5500aa, #cc55ff);"></div>
                                            <span style="font-size:10px;color:#cc55ff;">Veludo</span>
                                        </div>
                                        <div class="banner-option" data-banner="toxic" onclick="selectBanner('toxic')">
                                            <div class="banner-preview" style="background: linear-gradient(135deg, #0a1500, #2a6600, #99ff33);"></div>
                                            <span style="font-size:10px;color:#99ff33;">Tóxico</span>
                                        </div>
                                        <div class="banner-option" data-banner="void2" onclick="selectBanner('void2')">
                                            <div class="banner-preview" style="background: linear-gradient(135deg, #000000, #0d0030, #330099);"></div>
                                            <span style="font-size:10px;color:#6633cc;">Vazio</span>
                                        </div>
                                        <div class="banner-option" data-banner="cyberpink" onclick="selectBanner('cyberpink')">
                                            <div class="banner-preview" style="background: linear-gradient(135deg, #200030, #aa0099, #ff80ee);"></div>
                                            <span style="font-size:10px;color:#ff55dd;">Cyber Rosa</span>
                                        </div>
                                        <div class="banner-option" data-banner="forest" onclick="selectBanner('forest')">
                                            <div class="banner-preview" style="background: linear-gradient(180deg, #010f01, #0a5510, #2dcc33);"></div>
                                            <span style="font-size:10px;color:#44dd44;">Floresta</span>
                                        </div>
                                    </div>
                                </div>
                                <div id="sub-banners-locked" style="margin-top:12px;color:#888;font-size:12px;">&#128081; <a href="/premium" style="color:#a855f7;text-decoration:none;">Assine o Premium</a> para desbloquear 19 banners exclusivos</div>
                            </div>
                            
                            <div class="option-card">
                                <div class="option-title">&#128142; Moldura do Avatar</div>
                                <div class="frame-grid">
                                    <div class="frame-option selected" data-frame="none" onclick="selectFrame('none')">
                                        <div class="frame-preview frame-none">
                                            <img src="${avatarUrl}" alt="avatar">
                                        </div>
                                        <span>Nenhuma</span>
                                    </div>
                                    <div class="frame-option" data-frame="gold" onclick="selectFrame('gold')">
                                        <div class="frame-preview frame-gold">
                                            <img src="${avatarUrl}" alt="avatar">
                                        </div>
                                        <span>Ouro</span>
                                    </div>
                                    <div class="frame-option" data-frame="fire" onclick="selectFrame('fire')">
                                        <div class="frame-preview frame-fire">
                                            <img src="${avatarUrl}" alt="avatar">
                                        </div>
                                        <span>Fogo</span>
                                    </div>
                                    <div class="frame-option" data-frame="ice" onclick="selectFrame('ice')">
                                        <div class="frame-preview frame-ice">
                                            <img src="${avatarUrl}" alt="avatar">
                                        </div>
                                        <span>Gelo</span>
                                    </div>
                                    <div class="frame-option" data-frame="emerald" onclick="selectFrame('emerald')">
                                        <div class="frame-preview frame-emerald">
                                            <img src="${avatarUrl}" alt="avatar">
                                        </div>
                                        <span>Esmeralda</span>
                                    </div>
                                    <div class="frame-option" data-frame="ruby" onclick="selectFrame('ruby')">
                                        <div class="frame-preview frame-ruby">
                                            <img src="${avatarUrl}" alt="avatar">
                                        </div>
                                        <span>Rubi</span>
                                    </div>
                                    <div class="frame-option" data-frame="amethyst" onclick="selectFrame('amethyst')">
                                        <div class="frame-preview frame-amethyst">
                                            <img src="${avatarUrl}" alt="avatar">
                                        </div>
                                        <span>Ametista</span>
                                    </div>
                                    <div class="frame-option" data-frame="silver" onclick="selectFrame('silver')">
                                        <div class="frame-preview frame-silver">
                                            <img src="${avatarUrl}" alt="avatar">
                                        </div>
                                        <span>Prata</span>
                                    </div>
                                    <div class="frame-option locked" data-frame="diamond" onclick="selectFrame('diamond')">
                                        <div class="frame-preview frame-diamond">
                                            <img src="${avatarUrl}" alt="avatar">
                                        </div>
                                        <span>&#128274; Diamante</span>
                                    </div>
                                    <div class="frame-option locked" data-frame="lava" onclick="selectFrame('lava')">
                                        <div class="frame-preview frame-lava">
                                            <img src="${avatarUrl}" alt="avatar">
                                        </div>
                                        <span>&#128274; Lava</span>
                                    </div>
                                    <div class="frame-option locked" data-frame="arctic" onclick="selectFrame('arctic')">
                                        <div class="frame-preview frame-arctic">
                                            <img src="${avatarUrl}" alt="avatar">
                                        </div>
                                        <span>&#128274; Ártica</span>
                                    </div>
                                    <div class="frame-option locked" data-frame="toxic" onclick="selectFrame('toxic')">
                                        <div class="frame-preview frame-toxic">
                                            <img src="${avatarUrl}" alt="avatar">
                                        </div>
                                        <span>&#128274; Tóxica</span>
                                    </div>
                                    <div class="frame-option locked" data-frame="rose" onclick="selectFrame('rose')">
                                        <div class="frame-preview frame-rose">
                                            <img src="${avatarUrl}" alt="avatar">
                                        </div>
                                        <span>&#128274; Rosa Gold</span>
                                    </div>
                                    <div class="frame-option locked" data-frame="storm" onclick="selectFrame('storm')">
                                        <div class="frame-preview frame-storm">
                                            <img src="${avatarUrl}" alt="avatar">
                                        </div>
                                        <span>&#128274; Tempestade</span>
                                    </div>
                                    <div class="frame-option locked" data-frame="sunset" onclick="selectFrame('sunset')">
                                        <div class="frame-preview frame-sunset">
                                            <img src="${avatarUrl}" alt="avatar">
                                        </div>
                                        <span>&#128274; Pôr do Sol</span>
                                    </div>
                                </div>
                            </div>
                            
                            
                            <div class="option-card">
                                <div class="option-title">&#128274; Privacidade</div>
                                <div class="settings-list">
                                    <label class="setting-item">
                                        <span>Ocultar saldo no perfil</span>
                                        <input type="checkbox" id="hide-balance" onchange="saveSettings()">
                                    </label>
                                    <label class="setting-item">
                                        <span>Ocultar nível no perfil</span>
                                        <input type="checkbox" id="hide-level" onchange="saveSettings()">
                                    </label>
                                </div>
                            </div>
                            
                            <div class="option-card">
                                <div class="option-title">&#128276; Notificações</div>
                                <div class="settings-list">
                                    <label class="setting-item">
                                        <span>Receber DMs do bot</span>
                                        <input type="checkbox" id="dm-notifications" checked onchange="saveSettings()">
                                    </label>
                                    <label class="setting-item">
                                        <span>Notificações de level up</span>
                                        <input type="checkbox" id="levelup-notifications" checked onchange="saveSettings()">
                                    </label>
                                </div>
                            </div>
                            
                            <div class="option-card" id="inventory-section">
                                <div class="option-title">&#127873; Meus Itens</div>
                                <div id="profile-inventory" class="inventory-grid">
                                    <div class="loading-spinner"></div>
                                </div>
                            </div>
                            
                            <button class="save-profile-btn" onclick="saveProfile()">Salvar Personalização</button>
                            <div class="profile-status" id="profile-status"></div>
                        </div>
                    </div>
                </div>
            </div>
            
            <div id="page-stats" class="page">
                <div class="top-bar">
                    <h1>Minhas Estatísticas</h1>
                    <div class="top-bar-subtitle">Veja seu progresso no Dednx</div>
                </div>
                <div class="content">
                    <div class="stats-grid">
                        <div class="stat-card primary">
                            <div class="stat-icon">&#128176;</div>
                            <div class="stat-value" id="stat-balance">0</div>
                            <div class="stat-label">Noxis</div>
                        </div>
                        <div class="stat-card success">
                            <div class="stat-icon">&#11088;</div>
                            <div class="stat-value" id="stat-xp">0</div>
                            <div class="stat-label">XP Total</div>
                        </div>
                        <div class="stat-card warning">
                            <div class="stat-icon">&#127942;</div>
                            <div class="stat-value" id="stat-level">1</div>
                            <div class="stat-label">Maior Nível</div>
                        </div>
                        <div class="stat-card info">
                            <div class="stat-icon">&#127968;</div>
                            <div class="stat-value" id="stat-servers">0</div>
                            <div class="stat-label">Servidores Ativos</div>
                        </div>
                    </div>
                    <div class="stats-info">
                        <div class="info-card">
                            <h3>&#128161; Dicas</h3>
                            <ul>
                                <li>Colete sua recompensa diária para ganhar Noxis</li>
                                <li>Converse nos servidores para ganhar XP</li>
                                <li>Compre itens na loja com seus Noxis</li>
                                <li>Desbloqueie conquistas para mostrar seu progresso</li>
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
            
            <div id="page-ranking" class="page">
                <div class="top-bar">
                    <h1>Ranking Global</h1>
                    <div class="top-bar-subtitle">Os melhores usuários do Dednx</div>
                </div>
                <div class="content">
                    <div class="ranking-tabs">
                        <button class="ranking-tab active" onclick="showRankingTab('dnx')">&#128176; Riqueza (₦)</button>
                        <button class="ranking-tab" onclick="showRankingTab('xp')">&#11088; Nível (XP)</button>
                    </div>
                    <div id="ranking-dnx" class="ranking-list active">
                        <div class="loading"><div class="loading-spinner"></div><p>Carregando ranking...</p></div>
                    </div>
                    <div id="ranking-xp" class="ranking-list">
                        <div class="loading"><div class="loading-spinner"></div><p>Carregando ranking...</p></div>
                    </div>
                </div>
            </div>
            
            <div id="page-achievements" class="page">
                <div class="top-bar">
                    <h1>Conquistas</h1>
                    <div class="top-bar-subtitle">Desbloqueie todas as conquistas</div>
                </div>
                <div class="content">
                    <div class="achievements-header">
                        <div class="achievements-progress">
                            <span id="achievements-count">0/0</span> Desbloqueadas
                        </div>
                        <div class="achievements-bar">
                            <div class="achievements-bar-fill" id="achievements-bar" style="width: 0%"></div>
                        </div>
                    </div>
                    <div id="achievements-grid" class="achievements-grid">
                        <div class="loading"><div class="loading-spinner"></div><p>Carregando conquistas...</p></div>
                    </div>
                </div>
            </div>
            
            <div id="page-premium" class="page">
                <div class="top-bar">
                    <h1>&#11088; Premium Mensal</h1>
                    <div class="top-bar-subtitle">Benefícios reais que fazem diferença no seu perfil e na sua economia</div>
                </div>
                <div class="content">

                    <div id="sub-active-bar-container"></div>

                    <div class="premium-hero">
                        <div class="premium-hero-label">&#11088; Denoxis Premium</div>
                        <div class="premium-hero-title">Tudo que você merece,<br>todo mês.</div>
                        <div class="premium-hero-sub">Badges rotativos, molduras exclusivas, bônus de Noxis e multiplicador de XP — tudo por um preço justo.</div>
                        <div class="stat-bubbles">
                            <div class="stat-bubble highlight"><div class="stat-bubble-value">3x</div><div class="stat-bubble-label">Daily Noxis</div></div>
                            <div class="stat-bubble xp"><div class="stat-bubble-value">1.5x</div><div class="stat-bubble-label">XP por msg</div></div>
                            <div class="stat-bubble"><div class="stat-bubble-value">30</div><div class="stat-bubble-label">Itens no ciclo</div></div>
                            <div class="stat-bubble"><div class="stat-bubble-value">12</div><div class="stat-bubble-label">Badges</div></div>
                            <div class="stat-bubble"><div class="stat-bubble-value">8</div><div class="stat-bubble-label">Molduras</div></div>
                        </div>
                        <div class="hero-cta" id="hero-cta-section">
                            <div>
                                <div class="hero-price" id="hero-price-display">R$ 14,99 <span class="hero-price-period">/ mês</span></div>
                            </div>
                            <button class="hero-cta-btn" onclick="subscribeNow()" id="sub-cta-btn">
                                &#128176; Assinar agora
                            </button>
                        </div>
                    </div>

                    <div class="benefit-grid">
                        <div class="benefit-card green">
                            <div class="benefit-icon green">&#128176;</div>
                            <div class="benefit-name">3x Noxis na Recompensa Diária</div>
                            <div class="benefit-desc">Sua recompensa diária triplica: em vez de 500–1.000, você recebe 1.500–3.000 Noxis todo dia automaticamente.</div>
                            <div class="benefit-tag green">&#9989; Benefício real</div>
                        </div>
                        <div class="benefit-card gold">
                            <div class="benefit-icon gold">&#9889;</div>
                            <div class="benefit-name">1,5x XP em Todas as Mensagens</div>
                            <div class="benefit-desc">Cada mensagem que você manda ganha 50% mais XP. Suba de nível muito mais rápido em todos os servidores com o bot.</div>
                            <div class="benefit-tag gold">&#9889; Ganho de nível acelerado</div>
                        </div>
                        <div class="benefit-card">
                            <div class="benefit-icon purple">&#127942;</div>
                            <div class="benefit-name">Badge &amp; Moldura Rotativos Diários</div>
                            <div class="benefit-desc">Um badge e uma moldura exclusivos aparecem no seu perfil todo dia. O ciclo tem 30 combinações únicas que mudam à meia-noite.</div>
                            <div class="benefit-tag purple">&#128197; Renova todo dia</div>
                        </div>
                        <div class="benefit-card">
                            <div class="benefit-icon pink">&#11088;</div>
                            <div class="benefit-name">Badge Permanente de Assinante</div>
                            <div class="benefit-desc">Enquanto sua assinatura estiver ativa, um badge exclusivo de assinante fica sempre visível no seu perfil, mostrando seu status premium.</div>
                            <div class="benefit-tag purple">&#128081; Sempre ativo</div>
                        </div>
                        <div class="benefit-card">
                            <div class="benefit-icon blue">&#127775;</div>
                            <div class="benefit-name">Destaque no Ranking Global</div>
                            <div class="benefit-desc">Seu nome aparece com um marcador especial no ranking de Noxis e XP, diferenciando você dos usuários sem premium.</div>
                            <div class="benefit-tag purple">&#127775; Visível no ranking</div>
                        </div>
                        <div class="benefit-card">
                            <div class="benefit-icon teal">&#128302;</div>
                            <div class="benefit-name">Suporte Prioritário</div>
                            <div class="benefit-desc">Acesso a atendimento preferencial no servidor oficial. Suas dúvidas e sugestões têm prioridade sobre usuários gratuitos.</div>
                            <div class="benefit-tag purple">&#128302; Canal exclusivo</div>
                        </div>
                    </div>

                    <div class="compare-section">
                        <div class="compare-title">&#9878; Gratuito vs Premium — comparação completa</div>
                        <table class="compare-table">
                            <thead>
                                <tr>
                                    <th style="text-align:left;">Recurso</th>
                                    <th class="free">Gratuito</th>
                                    <th class="premium">&#11088; Premium</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr><td>Recompensa Diária</td><td class="val-free">500–1.000 Noxis</td><td class="val-premium">1.500–3.000 Noxis &#128176;</td></tr>
                                <tr><td>XP por mensagem</td><td class="val-free">15 XP base</td><td class="val-premium">22 XP (1,5x) &#9889;</td></tr>
                                <tr><td>Badge no perfil</td><td class="val-no">&#10060; Nenhum</td><td class="val-premium">&#9989; Rotativo diário</td></tr>
                                <tr><td>Moldura no avatar</td><td class="val-no">&#10060; Padrão</td><td class="val-premium">&#9989; Rotativa diária</td></tr>
                                <tr><td>Badge de assinante</td><td class="val-no">&#10060;</td><td class="val-premium">&#9989; Permanente</td></tr>
                                <tr><td>Destaque no ranking</td><td class="val-no">&#10060;</td><td class="val-premium">&#9989; Marcador &#11088;</td></tr>
                                <tr><td>Itens no ciclo</td><td class="val-no">—</td><td class="val-premium">30 combinações</td></tr>
                                <tr><td>Suporte prioritário</td><td class="val-no">&#10060;</td><td class="val-premium">&#9989;</td></tr>
                            </tbody>
                        </table>
                    </div>

                    <div class="bottom-cta" id="bottom-cta-section">
                        <div class="bottom-cta-title">Pronto para ter Premium?</div>
                        <div class="bottom-cta-sub">Cancele quando quiser. Pagamento via Pix pelo MercadoPago, aprovado na hora.</div>
                        <div class="bottom-cta-price" id="bottom-cta-price">R$ 14,99 <span>/ mês</span></div>
                        <button class="hero-cta-btn" onclick="subscribeNow()" id="sub-cta-btn-bottom">
                            &#128176; Assinar agora via Pix
                        </button>
                    </div>
                </div>
            </div>

            <!-- ===== PÁGINA: ROLETA ===== -->
            <div id="page-roleta" class="page">
                <div class="top-bar">
                    <h1>&#127920; Roleta Premium</h1>
                    <div class="top-bar-subtitle">Uma rodada por dia para ganhar Noxis e itens exclusivos</div>
                </div>
                <div class="content">
                    <div class="roulette-section" id="roulette-premium-section" style="max-width:600px;margin:0 auto;">
                        <div class="roulette-desc" style="font-size:1rem;margin-bottom:1.5rem;">Gire a roleta uma vez por dia e ganhe Noxis, XP Boost ou badges raras!</div>
                        <div class="roulette-wheel-wrap">
                            <div class="roulette-pointer">&#9660;</div>
                            <div class="roulette-wheel" id="roulette-wheel"></div>
                            <div class="roulette-center">&#127920;</div>
                        </div>
                        <div class="roulette-labels" id="roulette-labels"></div>
                        <button class="spin-btn" id="spin-btn" onclick="spinRoulette()">&#127919; Girar Roleta!</button>
                        <div class="spin-result" id="spin-result"></div>
                        <div id="roulette-sub-msg" style="margin-top:0.8rem;color:#8080a0;font-size:0.85rem;display:none;">&#128081; Disponível apenas para assinantes Premium &mdash; <a href="javascript:void(0)" onclick="showPage('premium')" style="color:#a855f7;">Ver plano</a></div>
                    </div>
                </div>
            </div>

            <!-- ===== PÁGINA: SERVIDORES PARCEIROS ===== -->
            <div id="page-partners" class="page">
                <div class="top-bar">
                    <h1>🤝 Servidores Parceiros</h1>
                    <div class="top-bar-subtitle">Servidores divulgados pela comunidade Denoxis Premium</div>
                </div>
                <div class="content">
                    <!-- Bloco do assinante: formulário -->
                    <div id="partner-premium-section"></div>
                    <!-- Lista de parceiros -->
                    <div id="partner-list-container">
                        <div class="loading-spinner" style="margin:3rem auto;display:block;"></div>
                    </div>
                </div>
            </div>

        </main>

        <script>
            const TOKEN = '${token}';
            
            if (window.location.search.includes('token=')) {
                const cleanUrl = window.location.origin + window.location.pathname;
                window.history.replaceState({}, document.title, cleanUrl);
                localStorage.setItem('denoxis_token', TOKEN);
            }
            
            function getToken() {
                return localStorage.getItem('denoxis_token') || TOKEN;
            }
            
            function logout() {
                const t = getToken();
                localStorage.removeItem('denoxis_token');
                window.location.href = '/logout?token=' + t;
            }
            
            async function checkDailyStatus() {
                try {
                    const res = await fetch('/api/balance?token=' + getToken());
                    const data = await res.json();
                    const btn = document.getElementById('daily-btn');
                    const status = document.getElementById('daily-status');
                    
                    if (data.canClaimDaily) {
                        btn.disabled = false;
                        document.getElementById('daily-btn-text').textContent = 'Coletar Recompensa';
                        status.textContent = '';
                    } else {
                        btn.disabled = true;
                        document.getElementById('daily-btn-text').textContent = 'Aguarde...';
                        status.className = 'daily-status cooldown';
                        status.textContent = 'Disponível em ' + data.hoursRemaining + ' horas';
                    }
                } catch (err) {}
            }
            
            let serversData = [];
            let selectedServerId = null;
            
            function initCarouselDrag() {
                const carousel = document.querySelector('.servers-carousel');
                if (!carousel) return;
                
                let isDown = false;
                let startX;
                let scrollLeft;
                
                carousel.addEventListener('mousedown', (e) => {
                    isDown = true;
                    carousel.classList.add('dragging');
                    startX = e.pageX - carousel.offsetLeft;
                    scrollLeft = carousel.scrollLeft;
                });
                
                carousel.addEventListener('mouseleave', () => {
                    isDown = false;
                    carousel.classList.remove('dragging');
                });
                
                carousel.addEventListener('mouseup', () => {
                    isDown = false;
                    carousel.classList.remove('dragging');
                });
                
                carousel.addEventListener('mousemove', (e) => {
                    if (!isDown) return;
                    e.preventDefault();
                    const x = e.pageX - carousel.offsetLeft;
                    const walk = (x - startX) * 2;
                    carousel.scrollLeft = scrollLeft - walk;
                });
                
                carousel.addEventListener('scroll', updateCarouselDots);
            }
            
            function updateCarouselDots() {
                const carousel = document.querySelector('.servers-carousel');
                const dots = document.querySelectorAll('.carousel-dot');
                if (!carousel || dots.length === 0) return;
                
                const cardWidth = 320 + 24;
                const currentIndex = Math.round(carousel.scrollLeft / cardWidth);
                
                dots.forEach((dot, i) => {
                    dot.classList.toggle('active', i === currentIndex);
                });
            }
            
            function scrollCarousel(direction) {
                const carousel = document.querySelector('.servers-carousel');
                if (!carousel) return;
                const cardWidth = 320 + 24;
                carousel.scrollBy({ left: direction * cardWidth, behavior: 'smooth' });
            }
            
            function scrollToServer(index) {
                const carousel = document.querySelector('.servers-carousel');
                if (!carousel) return;
                const cardWidth = 320 + 24;
                carousel.scrollTo({ left: index * cardWidth, behavior: 'smooth' });
            }
            
            function selectServer(serverId) {
                const server = serversData.find(s => s.id === serverId);
                if (!server) return;
                
                selectedServerId = serverId;
                
                document.querySelectorAll('.server-card').forEach(card => {
                    card.classList.toggle('selected', card.dataset.id === serverId);
                });
                
                showConfigPanel(server);
            }
            
            function closeConfigPanel() {
                selectedServerId = null;
                document.querySelectorAll('.server-card').forEach(card => card.classList.remove('selected'));
                document.getElementById('server-config-panel').classList.remove('active');
            }
            
            async function loadServers() {
                try {
                    const res = await fetch('/api/guilds?token=' + getToken());
                    const servers = await res.json();
                    
                    if (!Array.isArray(servers) || servers.length === 0) {
                        document.getElementById('servers-container').innerHTML = \`
                            <div class="no-servers">
                                <div class="no-servers-icon">&#128532;</div>
                                <h3>Nenhum servidor encontrado</h3>
                                <p>Adicione o Dednx a um servidor onde você tenha permissão de gerenciar.</p>
                            </div>
                        \`;
                        return;
                    }
                    
                    serversData = servers;
                    const container = document.getElementById('servers-container');
                    
                    const dotsHtml = servers.map((_, i) => \`<div class="carousel-dot \${i === 0 ? 'active' : ''}" onclick="scrollToServer(\${i})"></div>\`).join('');
                    
                    container.className = 'servers-carousel-wrapper';
                    container.innerHTML = \`
                        <div class="servers-carousel">
                            \${servers.map(s => createServerCard(s)).join('')}
                        </div>
                        <div class="carousel-nav">
                            <button class="carousel-btn" onclick="scrollCarousel(-1)">&#10094;</button>
                            <div class="carousel-dots">\${dotsHtml}</div>
                            <button class="carousel-btn" onclick="scrollCarousel(1)">&#10095;</button>
                        </div>
                    \`;
                    
                    initCarouselDrag();
                } catch (err) {
                    document.getElementById('servers-container').innerHTML = \`
                        <div class="no-servers">
                            <div class="no-servers-icon">&#9888;</div>
                            <h3>Erro ao carregar</h3>
                            <p>Tente fazer login novamente.</p>
                        </div>
                    \`;
                }
            }
            
            function createServerCard(server) {
                const iconUrl = server.icon 
                    ? 'https://cdn.discordapp.com/icons/' + server.id + '/' + server.icon + '.png'
                    : null;
                const iconHtml = iconUrl 
                    ? '<img src="' + iconUrl + '">'
                    : server.name.charAt(0).toUpperCase();
                
                return \`
                    <div class="server-card" data-id="\${server.id}">
                        <div class="server-card-header">
                            <div class="server-card-icon">\${iconHtml}</div>
                            <div class="server-card-name">\${server.name}</div>
                            <div class="server-card-id">ID: \${server.id}</div>
                        </div>
                        <div class="server-card-body">
                            <button class="server-card-btn" onclick="selectServer('\${server.id}')">
                                &#9881; Configurar
                            </button>
                        </div>
                    </div>
                \`;
            }
            
            async function showConfigPanel(server) {
                const cfg = server.config;
                const iconUrl = server.icon 
                    ? 'https://cdn.discordapp.com/icons/' + server.id + '/' + server.icon + '.png'
                    : null;
                const iconHtml = iconUrl 
                    ? '<img src="' + iconUrl + '">'
                    : server.name.charAt(0).toUpperCase();
                
                let channels = [];
                let roles = [];
                try {
                    const [chRes, rolesRes] = await Promise.all([
                        fetch('/api/guilds/' + server.id + '/channels?token=' + getToken()),
                        fetch('/api/guilds/' + server.id + '/roles?token=' + getToken())
                    ]);
                    if (chRes.ok) channels = await chRes.json();
                    if (rolesRes.ok) roles = await rolesRes.json();
                } catch (e) { console.error('Erro ao buscar canais/cargos:', e); }
                
                const panel = document.getElementById('server-config-panel');
                panel.innerHTML = createConfigPanelContent(server, cfg, iconHtml, channels, roles);
                panel.classList.add('active');
                
                panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
                
                loadVipPlans(server.id);
                loadVipConfig(server.id);
            }
            
            async function checkMpTokenStatus(guildId) {
                try {
                    const res = await fetch('/api/guilds/' + guildId + '/vip/token-status?token=' + getToken());
                    const data = await res.json();
                    const input = document.getElementById('mptoken-' + guildId);
                    if (input && data.hasToken) {
                        input.placeholder = '••••••••• (configurado)';
                    }
                } catch (err) {}
            }
            
            function createChannelSelect(id, selectedId, channels) {
                let options = '<option value="">Nenhum</option>';
                channels.forEach(ch => {
                    const selected = ch.id === selectedId ? 'selected' : '';
                    options += '<option value="' + ch.id + '" ' + selected + '>#' + ch.name + '</option>';
                });
                return '<select class="input-field wide channel-select" id="' + id + '">' + options + '</select>';
            }
            
            function createRoleSelect(id, selectedId, roles) {
                let options = '<option value="">Nenhum cargo</option>';
                roles.forEach(role => {
                    const selected = role.id === selectedId ? 'selected' : '';
                    options += '<option value="' + role.id + '" ' + selected + '>@' + role.name + '</option>';
                });
                return '<select class="input-field wide channel-select" id="' + id + '">' + options + '</select>';
            }

            function createMultiRoleSelects(baseId, selectedIds, roles) {
                const arr = Array.isArray(selectedIds) ? selectedIds : (selectedIds ? [selectedIds] : []);
                let html = '<div style="display:flex;flex-direction:column;gap:6px;min-width:160px">';
                for (let i = 0; i < 5; i++) {
                    const sel = arr[i] || '';
                    let options = '<option value="">— Nenhum —</option>';
                    roles.forEach(role => {
                        const isSelected = role.id === sel ? 'selected' : '';
                        options += '<option value="' + role.id + '" ' + isSelected + '>@' + role.name + '</option>';
                    });
                    html += '<select class="input-field wide channel-select" id="' + baseId + '-' + i + '" style="font-size:12px">' + options + '</select>';
                }
                html += '</div>';
                return html;
            }
            
            function createConfigPanelContent(server, cfg, iconHtml, channels, roles) {
                channels = channels || [];
                roles = roles || [];
                
                return \`
                    <div class="config-panel-header">
                        <div class="config-panel-icon">\${iconHtml}</div>
                        <div class="config-panel-title">Configurando: \${server.name}</div>
                        <button class="config-panel-close" onclick="closeConfigPanel()">&#10005;</button>
                    </div>
                    <div class="config-grid">
                                <div class="config-card">
                                    <div class="config-card-title">
                                        <span class="config-card-icon">&#9881;</span>
                                        Configurações Gerais
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Prefixo do Bot</div>
                                            <div class="config-hint">Prefixo para comandos de texto</div>
                                        </div>
                                        <input type="text" class="input-field" id="prefix-\${server.id}" value="\${cfg.prefix || 'd.'}" placeholder="d." maxlength="5" style="width: 70px;">
                                    </div>
                                </div>
                                
                                <div class="config-card">
                                    <div class="config-card-title">
                                        <span class="config-card-icon">&#128172;</span>
                                        Atendimento Emocional
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Ativar Atendimento</div>
                                            <div class="config-hint">Permite abrir tickets de suporte</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="atendimento-\${server.id}" \${cfg.atendimentoAtivo ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Auto-fechar (min)</div>
                                            <div class="config-hint">Tempo de inatividade</div>
                                        </div>
                                        <input type="number" class="input-field" id="autoclose-\${server.id}" value="\${cfg.autoCloseTime || 15}" min="1" max="60">
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Canal de Logs</div>
                                            <div class="config-hint">Canal para resumos de atendimento</div>
                                        </div>
                                        \${createChannelSelect('logchannel-' + server.id, cfg.logChannel, channels)}
                                    </div>
                                </div>
                                
                                <div class="config-card config-card-wide">
                                    <div class="config-card-title">
                                        <span class="config-card-icon">&#128075;</span>
                                        Boas-vindas e Despedida
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Ativar Boas-vindas</div>
                                            <div class="config-hint">Mensagem ao entrar</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="welcome-\${server.id}" \${cfg.welcomeAtivo ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Canal de Boas-vindas</div>
                                            <div class="config-hint">Canal para mensagens de boas-vindas</div>
                                        </div>
                                        \${createChannelSelect('welcomechannel-' + server.id, cfg.welcomeChannel, channels)}
                                    </div>
                                    <div class="config-row full-width">
                                        <div style="width: 100%;">
                                            <div class="config-label">Mensagem de Boas-vindas</div>
                                            <div class="config-hint">{user} = menção, {username} = nome, {server} = servidor</div>
                                            <textarea class="textarea-field" id="welcomemsg-\${server.id}" placeholder="Bem-vindo ao {server}, {user}!">\${cfg.welcomeMessage || ''}</textarea>
                                        </div>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Ativar Despedida</div>
                                            <div class="config-hint">Mensagem ao sair</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="goodbye-\${server.id}" \${cfg.goodbyeAtivo ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row full-width">
                                        <div style="width: 100%;">
                                            <div class="config-label">Mensagem de Despedida</div>
                                            <div class="config-hint">{username} = nome do usuário</div>
                                            <textarea class="textarea-field" id="goodbyemsg-\${server.id}" placeholder="{username} saiu do servidor...">\${cfg.goodbyeMessage || ''}</textarea>
                                        </div>
                                    </div>
                                </div>
                                
                                <div class="config-card">
                                    <div class="config-card-title">
                                        <span class="config-card-icon">&#128737;</span>
                                        Moderação
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Anti-Link</div>
                                            <div class="config-hint">Bloquear links externos</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="antilink-\${server.id}" \${cfg.antiLink ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Anti-Invite</div>
                                            <div class="config-hint">Bloquear convites Discord</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="antiinvite-\${server.id}" \${cfg.antiInvite ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Anti-Spam</div>
                                            <div class="config-hint">Prevenir flood de mensagens</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="antispam-\${server.id}" \${cfg.antiSpam ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Limite Spam (msgs)</div>
                                            <div class="config-hint">Msgs em 5s para aviso</div>
                                        </div>
                                        <input type="number" class="input-field" id="spamlimit-\${server.id}" value="\${cfg.spamLimit || 5}" min="3" max="15">
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Anti-Caps</div>
                                            <div class="config-hint">Bloquear CAPS excessivo</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="anticaps-\${server.id}" \${cfg.antiCaps ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Anti-Palavrões</div>
                                            <div class="config-hint">Filtrar palavras ofensivas</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="badwords-\${server.id}" \${cfg.antiBadWords ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Canal de Logs Mod</div>
                                            <div class="config-hint">Canal para logs de moderação</div>
                                        </div>
                                        \${createChannelSelect('modlog-' + server.id, cfg.modLogChannel, channels)}
                                    </div>
                                    <div class="config-row" style="align-items:flex-start">
                                        <div>
                                            <div class="config-label">Cargos Ignorados</div>
                                            <div class="config-hint">Até 5 cargos que ignoram a moderação automática</div>
                                        </div>
                                        \${createMultiRoleSelects('modignoredrole-' + server.id, cfg.modIgnoredRoles || (cfg.modIgnoredRole ? [cfg.modIgnoredRole] : []), roles)}
                                    </div>
                                </div>
                                
                                <div class="config-card">
                                    <div class="config-card-title">
                                        <span class="config-card-icon">&#129302;</span>
                                        Moderação com IA
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Detector de Toxicidade</div>
                                            <div class="config-hint">IA analisa mensagens tóxicas</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="toxicity-\${server.id}" \${cfg.toxicityDetector ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Filtro de Conteúdo</div>
                                            <div class="config-hint">IA detecta conteúdo inapropriado</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="contentfilter-\${server.id}" \${cfg.contentFilter ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Canal de Logs IA</div>
                                            <div class="config-hint">Canal para logs de moderação IA</div>
                                        </div>
                                        \${createChannelSelect('ailogchannel-' + server.id, cfg.aiLogChannel, channels)}
                                    </div>
                                    <div class="config-row" style="align-items:flex-start">
                                        <div>
                                            <div class="config-label">Cargos Ignorados</div>
                                            <div class="config-hint">Até 5 cargos que ignoram a moderação por IA</div>
                                        </div>
                                        \${createMultiRoleSelects('aiignoredrole-' + server.id, cfg.aiIgnoredRoles || (cfg.aiIgnoredRole ? [cfg.aiIgnoredRole] : []), roles)}
                                    </div>
                                </div>
                                
                                <div class="config-card">
                                    <div class="config-card-title">
                                        <span class="config-card-icon">&#9888;</span>
                                        Punições Automáticas
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Ação para Infrações</div>
                                            <div class="config-hint">O que fazer após violar regras</div>
                                        </div>
                                        <select class="input-field wide" id="modaction-\${server.id}">
                                            <option value="warn" \${cfg.modAction === 'warn' ? 'selected' : ''}>Avisar</option>
                                            <option value="mute" \${cfg.modAction === 'mute' ? 'selected' : ''}>Silenciar</option>
                                            <option value="kick" \${cfg.modAction === 'kick' ? 'selected' : ''}>Expulsar</option>
                                            <option value="ban" \${cfg.modAction === 'ban' ? 'selected' : ''}>Banir</option>
                                        </select>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Avisos para Punir</div>
                                            <div class="config-hint">Quantos warns antes de punir</div>
                                        </div>
                                        <input type="number" class="input-field" id="warnlimit-\${server.id}" value="\${cfg.warnLimit || 3}" min="1" max="10">
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Tempo Mute (min)</div>
                                            <div class="config-hint">Duração do silenciamento</div>
                                        </div>
                                        <input type="number" class="input-field" id="mutetime-\${server.id}" value="\${cfg.muteTime || 10}" min="1" max="1440">
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Cargo Mute</div>
                                            <div class="config-hint">ID do cargo de mute</div>
                                        </div>
                                        <input type="text" class="input-field wide" id="muterole-\${server.id}" value="\${cfg.muteRole || ''}" placeholder="ID do cargo">
                                    </div>
                                </div>
                                
                                <div class="config-card">
                                    <div class="config-card-title">
                                        <span class="config-card-icon">&#128220;</span>
                                        Logs do Servidor
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Logs de Entrada/Saída</div>
                                            <div class="config-hint">Registrar membros</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="logjoin-\${server.id}" \${cfg.logJoin ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Logs de Msgs Deletadas</div>
                                            <div class="config-hint">Registrar exclusões</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="logdelete-\${server.id}" \${cfg.logDelete ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Logs de Msgs Editadas</div>
                                            <div class="config-hint">Registrar edições</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="logedit-\${server.id}" \${cfg.logEdit ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Canal de Logs Gerais</div>
                                            <div class="config-hint">Canal para logs do servidor</div>
                                        </div>
                                        \${createChannelSelect('logchannelgeneral-' + server.id, cfg.logChannelGeneral, channels)}
                                    </div>
                                </div>
                                
                                <div class="config-card">
                                    <div class="config-card-title">
                                        <span class="config-card-icon">&#128274;</span>
                                        Permissões
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Cargo Imune</div>
                                            <div class="config-hint">Cargo que ignora moderação</div>
                                        </div>
                                        <input type="text" class="input-field wide" id="immunerole-\${server.id}" value="\${cfg.immuneRole || ''}" placeholder="ID do cargo">
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Cargo Moderador</div>
                                            <div class="config-hint">Cargo com acesso à mod</div>
                                        </div>
                                        <input type="text" class="input-field wide" id="modrole-\${server.id}" value="\${cfg.modRole || ''}" placeholder="ID do cargo">
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Canal Ignorado</div>
                                            <div class="config-hint">Canal sem moderação automática</div>
                                        </div>
                                        \${createChannelSelect('ignoredchannel-' + server.id, cfg.ignoredChannel, channels)}
                                    </div>
                                </div>
                                
                                <div class="config-card">
                                    <div class="config-card-title">
                                        <span class="config-card-icon">&#128100;</span>
                                        Auto-Role
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Ativar Auto-Role</div>
                                            <div class="config-hint">Cargo automático ao entrar</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="autorole-\${server.id}" \${cfg.autoRoleAtivo ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Cargo Automático</div>
                                            <div class="config-hint">ID do cargo</div>
                                        </div>
                                        <input type="text" class="input-field wide" id="autoroleid-\${server.id}" value="\${cfg.autoRoleId || ''}" placeholder="ID do cargo">
                                    </div>
                                </div>
                                
                                <div class="config-card">
                                    <div class="config-card-title">
                                        <span class="config-card-icon">&#11088;</span>
                                        XP e Níveis
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Sistema de XP</div>
                                            <div class="config-hint">Ganhe XP ao conversar</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="xp-\${server.id}" \${cfg.xpAtivo !== false ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Canal Level Up</div>
                                            <div class="config-hint">Anúncio de níveis</div>
                                        </div>
                                        \${createChannelSelect('levelchannel-' + server.id, cfg.levelUpChannel, channels)}
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">XP por Mensagem</div>
                                            <div class="config-hint">Quantidade base</div>
                                        </div>
                                        <input type="number" class="input-field" id="xpbase-\${server.id}" value="\${cfg.xpBase || 15}" min="1" max="100">
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Multiplicador XP</div>
                                            <div class="config-hint">1.0 = normal, 2.0 = dobro</div>
                                        </div>
                                        <input type="number" class="input-field" id="xpmult-\${server.id}" value="\${cfg.xpMultiplier || 1}" min="0.5" max="5" step="0.1">
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Avisar Level Up</div>
                                            <div class="config-hint">Anunciar quando subir</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="levelnotify-\${server.id}" \${cfg.levelNotify !== false ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                </div>
                                
                                <div class="config-card">
                                    <div class="config-card-title">
                                        <span class="config-card-icon">&#11088;</span>
                                        Starboard
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Ativar Starboard</div>
                                            <div class="config-hint">Destacar mensagens populares</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="starboard-\${server.id}" \${cfg.starboardAtivo ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Canal Starboard</div>
                                            <div class="config-hint">ID do canal de destaque</div>
                                        </div>
                                        <input type="text" class="input-field wide" id="starboardchannel-\${server.id}" value="\${cfg.starboardChannel || ''}" placeholder="ID do canal">
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Emoji Starboard</div>
                                            <div class="config-hint">Emoji para destacar</div>
                                        </div>
                                        <input type="text" class="input-field" id="starboardemoji-\${server.id}" value="\${cfg.starboardEmoji || '⭐'}" placeholder="⭐">
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Mínimo de Reações</div>
                                            <div class="config-hint">Quantas para destacar</div>
                                        </div>
                                        <input type="number" class="input-field" id="starboardmin-\${server.id}" value="\${cfg.starboardMin || 3}" min="1" max="50">
                                    </div>
                                </div>
                                
                                <div class="config-card">
                                    <div class="config-card-title">
                                        <span class="config-card-icon">&#128161;</span>
                                        Sugestões
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Ativar Sugestões</div>
                                            <div class="config-hint">Sistema de ideias</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="suggest-\${server.id}" \${cfg.suggestAtivo ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Canal Sugestões</div>
                                            <div class="config-hint">ID do canal</div>
                                        </div>
                                        <input type="text" class="input-field wide" id="suggestchannel-\${server.id}" value="\${cfg.suggestChannel || ''}" placeholder="ID do canal">
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Votos Automáticos</div>
                                            <div class="config-hint">Adicionar 👍 👎 auto</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="suggestvote-\${server.id}" \${cfg.suggestVote !== false ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                </div>
                                
                                <div class="config-card">
                                    <div class="config-card-title">
                                        <span class="config-card-icon">&#128290;</span>
                                        Contagem
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Ativar Contagem</div>
                                            <div class="config-hint">Jogo de contar números</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="counting-\${server.id}" \${cfg.countingAtivo ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Canal Contagem</div>
                                            <div class="config-hint">ID do canal</div>
                                        </div>
                                        <input type="text" class="input-field wide" id="countingchannel-\${server.id}" value="\${cfg.countingChannel || ''}" placeholder="ID do canal">
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Resetar ao Errar</div>
                                            <div class="config-hint">Voltar ao 0 se errar</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="countingreset-\${server.id}" \${cfg.countingReset !== false ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                </div>
                                
                                <div class="config-card">
                                    <div class="config-card-title">
                                        <span class="config-card-icon">&#128164;</span>
                                        Sistema AFK
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Ativar AFK</div>
                                            <div class="config-hint">Comando /afk disponível</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="afk-\${server.id}" \${cfg.afkAtivo !== false ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Alterar Nick AFK</div>
                                            <div class="config-hint">Adicionar [AFK] no nome</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="afknick-\${server.id}" \${cfg.afkNick ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                </div>
                                
                                <div class="config-card">
                                    <div class="config-card-title">
                                        <span class="config-card-icon">&#127912;</span>
                                        Embed Padrão
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Cor Principal</div>
                                            <div class="config-hint">Cor dos embeds do bot</div>
                                        </div>
                                        <input type="color" class="input-field" id="embedcolor-\${server.id}" value="\${cfg.embedColor || '#5865f2'}" style="width: 60px; height: 35px; padding: 2px;">
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Footer Personalizado</div>
                                            <div class="config-hint">Texto no rodapé</div>
                                        </div>
                                        <input type="text" class="input-field wide" id="embedfooter-\${server.id}" value="\${cfg.embedFooter || ''}" placeholder="Texto do footer">
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Mostrar Timestamp</div>
                                            <div class="config-hint">Data/hora nos embeds</div>
                                        </div>
                                        <label class="toggle">
                                            <input type="checkbox" id="embedtimestamp-\${server.id}" \${cfg.embedTimestamp !== false ? 'checked' : ''}>
                                            <span class="toggle-slider"></span>
                                        </label>
                                    </div>
                                </div>
                                
                                <div class="config-card config-card-wide">
                                    <div class="config-card-title">
                                        <span class="config-card-icon">&#128232;</span>
                                        Mensagens Personalizadas
                                    </div>
                                    <div class="config-row full-width">
                                        <div style="width: 100%;">
                                            <div class="config-label">Mensagem de Level Up</div>
                                            <div class="config-hint">{user} = menção, {level} = nível, {title} = título</div>
                                            <textarea class="textarea-field" id="levelmsg-\${server.id}" placeholder="Parabéns {user}! Você subiu para o nível {level}!">\${cfg.levelUpMessage || ''}</textarea>
                                        </div>
                                    </div>
                                    <div class="config-row full-width">
                                        <div style="width: 100%;">
                                            <div class="config-label">Mensagem de Ticket Aberto</div>
                                            <div class="config-hint">{user} = menção do usuário</div>
                                            <textarea class="textarea-field" id="ticketmsg-\${server.id}" placeholder="Olá {user}, como posso ajudar você hoje?">\${cfg.ticketOpenMessage || ''}</textarea>
                                        </div>
                                    </div>
                                </div>
                                
                                <div class="config-card config-card-wide" style="display:none;">
                                    <div class="config-card-title">
                                        <span class="config-card-icon">&#128081;</span>
                                        Sistema VIP
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Modo de Pagamento</div>
                                            <div class="config-hint">Escolha como receber pagamentos VIP</div>
                                        </div>
                                        <select class="select-field" id="paymentmode-\${server.id}" onchange="savePaymentMode('\${server.id}')" style="width: 200px;">
                                            <option value="auto">Automático (usa o disponível)</option>
                                            <option value="mercadopago">Mercado Pago (QR Code)</option>
                                            <option value="pix_manual">Chave Pix (Manual)</option>
                                        </select>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Chave Pix (Manual)</div>
                                            <div class="config-hint">CPF, email, telefone ou chave aleatória</div>
                                        </div>
                                        <div style="display: flex; gap: 8px; align-items: center;">
                                            <input type="text" class="input-field wide" id="pixkey-\${server.id}" placeholder="email@exemplo.com ou CPF" style="width: 200px;">
                                            <button class="save-btn" style="padding: 8px 12px; font-size: 12px;" onclick="savePixKey('\${server.id}')">Salvar</button>
                                            <span id="pixkey-status-\${server.id}" style="font-size: 12px;"></span>
                                        </div>
                                    </div>
                                    <div class="config-row">
                                        <div>
                                            <div class="config-label">Token Mercado Pago</div>
                                            <div class="config-hint">Access Token para QR code automático</div>
                                        </div>
                                        <div style="display: flex; gap: 8px; align-items: center;">
                                            <input type="password" class="input-field wide" id="mptoken-\${server.id}" placeholder="APP_USR-..." style="width: 200px;">
                                            <button class="save-btn" style="padding: 8px 12px; font-size: 12px;" onclick="saveMpToken('\${server.id}')">Salvar</button>
                                            <span id="mptoken-status-\${server.id}" style="font-size: 12px;"></span>
                                        </div>
                                    </div>
                                    <div style="background: rgba(88, 101, 242, 0.1); border-radius: 8px; padding: 12px; margin-top: 8px; font-size: 12px; color: #a0a0a0;">
                                        <strong style="color: #5865f2;">Como obter o Token do MercadoPago:</strong><br>
                                        1. Acesse <a href="https://www.mercadopago.com.br/developers" target="_blank" style="color: #5865f2;">mercadopago.com.br/developers</a><br>
                                        2. Crie ou acesse seu aplicativo<br>
                                        3. Vá em "Credenciais de produção"<br>
                                        4. Copie o "Access Token" (começa com APP_USR-)
                                    </div>
                                    <div style="margin-top: 1rem; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 1rem;">
                                        <div class="config-row full-width">
                                            <div style="width: 100%;">
                                                <div class="config-label">Título da Loja VIP</div>
                                                <div class="config-hint">Título exibido na loja VIP (opcional)</div>
                                                <input type="text" class="input-field" id="viptitle-\${server.id}" placeholder="Loja VIP do Servidor" style="width: 100%;">
                                            </div>
                                        </div>
                                        <div class="config-row full-width">
                                            <div style="width: 100%;">
                                                <div class="config-label">Descrição da Loja VIP</div>
                                                <div class="config-hint">Texto exibido na loja VIP (opcional)</div>
                                                <textarea class="textarea-field" id="vipdesc-\${server.id}" placeholder="Seja VIP e ganhe benefícios exclusivos!"></textarea>
                                            </div>
                                        </div>
                                        <button class="save-btn" style="margin-top: 8px; padding: 8px 16px; font-size: 12px;" onclick="saveVipTexts('\${server.id}')">Salvar Textos VIP</button>
                                    </div>
                                    <div style="margin-top: 1rem; border-top: 1px solid rgba(255,255,255,0.1); padding-top: 1rem;">
                                        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                                            <div class="config-label" style="margin: 0;">Planos VIP</div>
                                            <button class="save-btn" style="padding: 8px 16px; font-size: 12px; background: #10b981;" onclick="showAddVipPlan('\${server.id}')">+ Adicionar Plano</button>
                                        </div>
                                        <div id="vip-plans-\${server.id}" style="display: flex; flex-direction: column; gap: 8px;">
                                            <div style="color: #888; font-size: 14px;">Carregando planos...</div>
                                        </div>
                                    </div>
                                </div>
                    </div>
                    
                    <div class="save-section">
                        <button class="save-btn" onclick="saveConfig('\${server.id}')">Salvar Alterações</button>
                        <span class="status-msg" id="status-\${server.id}"></span>
                    </div>
                \`;
            }
            
            async function saveConfig(guildId) {
                const btn = event.target;
                const statusEl = document.getElementById('status-' + guildId);
                
                btn.disabled = true;
                btn.textContent = 'Salvando...';
                statusEl.textContent = '';
                
                const config = {
                    prefix: document.getElementById('prefix-' + guildId).value || 'd.',
                    atendimentoAtivo: document.getElementById('atendimento-' + guildId).checked,
                    autoCloseTime: parseInt(document.getElementById('autoclose-' + guildId).value) || 15,
                    logChannel: document.getElementById('logchannel-' + guildId).value || '',
                    welcomeAtivo: document.getElementById('welcome-' + guildId).checked,
                    welcomeChannel: document.getElementById('welcomechannel-' + guildId).value || '',
                    welcomeMessage: document.getElementById('welcomemsg-' + guildId).value || '',
                    goodbyeAtivo: document.getElementById('goodbye-' + guildId).checked,
                    goodbyeMessage: document.getElementById('goodbyemsg-' + guildId).value || '',
                    antiLink: document.getElementById('antilink-' + guildId).checked,
                    antiInvite: document.getElementById('antiinvite-' + guildId).checked,
                    antiSpam: document.getElementById('antispam-' + guildId).checked,
                    spamLimit: parseInt(document.getElementById('spamlimit-' + guildId).value) || 5,
                    antiCaps: document.getElementById('anticaps-' + guildId).checked,
                    antiBadWords: document.getElementById('badwords-' + guildId).checked,
                    modLogChannel: document.getElementById('modlog-' + guildId).value || '',
                    toxicityDetector: document.getElementById('toxicity-' + guildId).checked,
                    contentFilter: document.getElementById('contentfilter-' + guildId).checked,
                    aiLogChannel: document.getElementById('ailogchannel-' + guildId).value || '',
                    modIgnoredRoles: [0,1,2,3,4].map(i => { const el = document.getElementById('modignoredrole-' + guildId + '-' + i); return el ? el.value : ''; }).filter(Boolean),
                    aiIgnoredRoles: [0,1,2,3,4].map(i => { const el = document.getElementById('aiignoredrole-' + guildId + '-' + i); return el ? el.value : ''; }).filter(Boolean),
                    modAction: document.getElementById('modaction-' + guildId).value || 'warn',
                    warnLimit: parseInt(document.getElementById('warnlimit-' + guildId).value) || 3,
                    muteTime: parseInt(document.getElementById('mutetime-' + guildId).value) || 10,
                    muteRole: document.getElementById('muterole-' + guildId).value || '',
                    logJoin: document.getElementById('logjoin-' + guildId).checked,
                    logDelete: document.getElementById('logdelete-' + guildId).checked,
                    logEdit: document.getElementById('logedit-' + guildId).checked,
                    logChannelGeneral: document.getElementById('logchannelgeneral-' + guildId).value || '',
                    immuneRole: document.getElementById('immunerole-' + guildId).value || '',
                    modRole: document.getElementById('modrole-' + guildId).value || '',
                    ignoredChannel: document.getElementById('ignoredchannel-' + guildId).value || '',
                    autoRoleAtivo: document.getElementById('autorole-' + guildId).checked,
                    autoRoleId: document.getElementById('autoroleid-' + guildId).value || '',
                    xpAtivo: document.getElementById('xp-' + guildId).checked,
                    levelUpChannel: document.getElementById('levelchannel-' + guildId).value || '',
                    xpBase: parseInt(document.getElementById('xpbase-' + guildId).value) || 15,
                    xpMultiplier: parseFloat(document.getElementById('xpmult-' + guildId).value) || 1,
                    levelNotify: document.getElementById('levelnotify-' + guildId).checked,
                    levelUpMessage: document.getElementById('levelmsg-' + guildId).value || '',
                    ticketOpenMessage: document.getElementById('ticketmsg-' + guildId).value || '',
                    starboardAtivo: document.getElementById('starboard-' + guildId).checked,
                    starboardChannel: document.getElementById('starboardchannel-' + guildId).value || '',
                    starboardEmoji: document.getElementById('starboardemoji-' + guildId).value || '⭐',
                    starboardMin: parseInt(document.getElementById('starboardmin-' + guildId).value) || 3,
                    suggestAtivo: document.getElementById('suggest-' + guildId).checked,
                    suggestChannel: document.getElementById('suggestchannel-' + guildId).value || '',
                    suggestVote: document.getElementById('suggestvote-' + guildId).checked,
                    countingAtivo: document.getElementById('counting-' + guildId).checked,
                    countingChannel: document.getElementById('countingchannel-' + guildId).value || '',
                    countingReset: document.getElementById('countingreset-' + guildId).checked,
                    afkAtivo: document.getElementById('afk-' + guildId).checked,
                    afkNick: document.getElementById('afknick-' + guildId).checked,
                    embedColor: document.getElementById('embedcolor-' + guildId).value || '#5865f2',
                    embedFooter: document.getElementById('embedfooter-' + guildId).value || '',
                    embedTimestamp: document.getElementById('embedtimestamp-' + guildId).checked
                };
                
                try {
                    const res = await fetch('/api/guilds/' + guildId + '/config?token=' + getToken(), {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(config)
                    });
                    
                    const result = await res.json();
                    
                    if (result.success) {
                        statusEl.className = 'status-msg success';
                        statusEl.textContent = '&#10004; Salvo com sucesso!';
                    } else {
                        throw new Error(result.error);
                    }
                } catch (err) {
                    statusEl.className = 'status-msg error';
                    statusEl.textContent = '&#10008; Erro ao salvar';
                }
                
                btn.disabled = false;
                btn.textContent = 'Salvar Alterações';
                
                setTimeout(() => { statusEl.textContent = ''; }, 4000);
            }
            
            async function saveMpToken(guildId) {
                const input = document.getElementById('mptoken-' + guildId);
                const status = document.getElementById('mptoken-status-' + guildId);
                const token = input.value.trim();
                
                if (!token) {
                    status.style.color = '#ef4444';
                    status.textContent = 'Digite o token';
                    return;
                }
                
                try {
                    const res = await fetch('/api/guilds/' + guildId + '/vip/token?token=' + getToken(), {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ mp_access_token: token })
                    });
                    const data = await res.json();
                    if (data.success) {
                        status.style.color = '#10b981';
                        status.textContent = 'Salvo!';
                        input.value = '';
                        input.placeholder = '••••••••• (configurado)';
                    } else {
                        throw new Error(data.error);
                    }
                } catch (err) {
                    status.style.color = '#ef4444';
                    status.textContent = 'Erro';
                }
                setTimeout(() => { status.textContent = ''; }, 3000);
            }
            
            async function savePixKey(guildId) {
                const input = document.getElementById('pixkey-' + guildId);
                const status = document.getElementById('pixkey-status-' + guildId);
                const pixKey = input.value.trim();
                
                if (!pixKey) {
                    status.style.color = '#ef4444';
                    status.textContent = 'Digite a chave';
                    return;
                }
                
                try {
                    const res = await fetch('/api/guilds/' + guildId + '/vip/pixkey?token=' + getToken(), {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ pix_key: pixKey })
                    });
                    const data = await res.json();
                    if (data.success) {
                        status.style.color = '#10b981';
                        status.textContent = 'Salvo!';
                        input.placeholder = pixKey.substring(0, 10) + '... (configurado)';
                        input.value = '';
                    } else {
                        throw new Error(data.error);
                    }
                } catch (err) {
                    status.style.color = '#ef4444';
                    status.textContent = 'Erro';
                }
                setTimeout(() => { status.textContent = ''; }, 3000);
            }
            
            async function checkPixKeyStatus(guildId) {
                try {
                    const res = await fetch('/api/guilds/' + guildId + '/vip/pixkey-status?token=' + getToken());
                    const data = await res.json();
                    if (data.hasPixKey && data.pixKeyPreview) {
                        const input = document.getElementById('pixkey-' + guildId);
                        if (input) input.placeholder = data.pixKeyPreview + '... (configurado)';
                    }
                } catch (err) {}
            }
            
            async function savePaymentMode(guildId) {
                const select = document.getElementById('paymentmode-' + guildId);
                const mode = select.value;
                
                try {
                    await fetch('/api/guilds/' + guildId + '/vip/payment-mode?token=' + getToken(), {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ payment_mode: mode })
                    });
                } catch (err) {}
            }
            
            async function saveVipTexts(guildId) {
                const title = document.getElementById('viptitle-' + guildId).value.trim();
                const desc = document.getElementById('vipdesc-' + guildId).value.trim();
                
                try {
                    const res = await fetch('/api/guilds/' + guildId + '/vip/texts?token=' + getToken(), {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ shop_title: title, shop_description: desc })
                    });
                    const data = await res.json();
                    if (data.success) {
                        alert('Textos salvos com sucesso!');
                    }
                } catch (err) {
                    alert('Erro ao salvar textos');
                }
            }
            
            async function loadVipConfig(guildId) {
                try {
                    const res = await fetch('/api/guilds/' + guildId + '/vip/config?token=' + getToken());
                    const data = await res.json();
                    
                    if (data.payment_mode) {
                        const select = document.getElementById('paymentmode-' + guildId);
                        if (select) select.value = data.payment_mode;
                    }
                    if (data.shop_title) {
                        const input = document.getElementById('viptitle-' + guildId);
                        if (input) input.value = data.shop_title;
                    }
                    if (data.shop_description) {
                        const textarea = document.getElementById('vipdesc-' + guildId);
                        if (textarea) textarea.value = data.shop_description;
                    }
                    if (data.hasPixKey && data.pixKeyPreview) {
                        const input = document.getElementById('pixkey-' + guildId);
                        if (input) input.placeholder = data.pixKeyPreview + '... (configurado)';
                    }
                    if (data.hasMpToken) {
                        const input = document.getElementById('mptoken-' + guildId);
                        if (input) input.placeholder = '••••••••• (configurado)';
                    }
                } catch (err) {}
            }
            
            async function loadVipPlans(guildId) {
                const container = document.getElementById('vip-plans-' + guildId);
                if (!container) return;
                
                try {
                    const res = await fetch('/api/guilds/' + guildId + '/vip/plans?token=' + getToken());
                    if (!res.ok) throw new Error('HTTP ' + res.status);
                    const plans = await res.json();
                    
                    if (!Array.isArray(plans) || plans.length === 0) {
                        container.innerHTML = '<div style="color: #888; font-size: 14px;">Nenhum plano VIP criado</div>';
                        return;
                    }
                    
                    container.innerHTML = plans.map(plan => {
                        const price = (plan.price_cents / 100).toFixed(2).replace('.', ',');
                        const statusBadge = plan.active 
                            ? '<span style="color: #10b981; font-size: 11px;">&#9679; Ativo</span>'
                            : '<span style="color: #888; font-size: 11px;">&#9679; Inativo</span>';
                        return \`
                            <div style="display: flex; justify-content: space-between; align-items: center; padding: 12px; background: rgba(0,0,0,0.2); border-radius: 8px;">
                                <div>
                                    <div style="font-weight: 600;">\${plan.plan_name} \${statusBadge}</div>
                                    <div style="color: #888; font-size: 12px;">R$ \${price} - \${plan.duration_days} dias</div>
                                </div>
                                <div style="display: flex; gap: 8px;">
                                    <button onclick="toggleVipPlan('\${guildId}', \${plan.id}, \${!plan.active})" style="padding: 6px 12px; border: none; border-radius: 4px; cursor: pointer; background: \${plan.active ? '#f59e0b' : '#10b981'}; color: white; font-size: 11px;">
                                        \${plan.active ? 'Desativar' : 'Ativar'}
                                    </button>
                                    <button onclick="deleteVipPlan('\${guildId}', \${plan.id})" style="padding: 6px 12px; border: none; border-radius: 4px; cursor: pointer; background: #ef4444; color: white; font-size: 11px;">
                                        Excluir
                                    </button>
                                </div>
                            </div>
                        \`;
                    }).join('');
                } catch (err) {
                    container.innerHTML = '<div style="color: #ef4444; font-size: 14px;">Erro ao carregar planos</div>';
                }
            }
            
            async function showAddVipPlan(guildId) {
                let rolesHtml = '<option value="">Nenhum cargo</option>';
                try {
                    const rolesRes = await fetch('/api/guilds/' + guildId + '/roles?token=' + getToken());
                    const roles = await rolesRes.json();
                    if (Array.isArray(roles)) {
                        rolesHtml += roles.map(r => '<option value="' + r.id + '" style="color:' + r.color + '">' + r.name + '</option>').join('');
                    }
                } catch (e) {}
                
                const modal = document.createElement('div');
                modal.id = 'vip-plan-modal';
                modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.8);display:flex;align-items:center;justify-content:center;z-index:9999;';
                modal.innerHTML = \`
                    <div style="background:#1a1a2e;border-radius:12px;padding:24px;width:400px;max-width:90vw;">
                        <h3 style="margin:0 0 16px;color:#fff;">Criar Plano VIP</h3>
                        <div style="display:flex;flex-direction:column;gap:12px;">
                            <div>
                                <label style="color:#888;font-size:12px;">Nome do Plano *</label>
                                <input type="text" id="vip-modal-name" class="input-field" placeholder="Ex: VIP Bronze" style="width:100%;">
                            </div>
                            <div>
                                <label style="color:#888;font-size:12px;">Descrição</label>
                                <input type="text" id="vip-modal-desc" class="input-field" placeholder="Benefícios do plano" style="width:100%;">
                            </div>
                            <div style="display:flex;gap:12px;">
                                <div style="flex:1;">
                                    <label style="color:#888;font-size:12px;">Preço (R$) *</label>
                                    <input type="number" id="vip-modal-price" class="input-field" placeholder="10" min="1" style="width:100%;">
                                </div>
                                <div style="flex:1;">
                                    <label style="color:#888;font-size:12px;">Duração (dias) *</label>
                                    <input type="number" id="vip-modal-days" class="input-field" placeholder="30" min="1" style="width:100%;">
                                </div>
                            </div>
                            <div>
                                <label style="color:#888;font-size:12px;">Cargo VIP (opcional)</label>
                                <select id="vip-modal-role" class="select-field" style="width:100%;">
                                    \${rolesHtml}
                                </select>
                            </div>
                        </div>
                        <div style="display:flex;gap:12px;margin-top:20px;justify-content:flex-end;">
                            <button onclick="document.getElementById('vip-plan-modal').remove()" style="padding:10px 20px;border:none;border-radius:8px;cursor:pointer;background:#333;color:#fff;">Cancelar</button>
                            <button onclick="submitVipPlan('\${guildId}')" style="padding:10px 20px;border:none;border-radius:8px;cursor:pointer;background:#10b981;color:#fff;">Criar Plano</button>
                        </div>
                    </div>
                \`;
                document.body.appendChild(modal);
            }
            
            async function submitVipPlan(guildId) {
                const name = document.getElementById('vip-modal-name').value.trim();
                const desc = document.getElementById('vip-modal-desc').value.trim();
                const price = document.getElementById('vip-modal-price').value;
                const days = document.getElementById('vip-modal-days').value;
                const roleId = document.getElementById('vip-modal-role').value;
                
                if (!name) { alert('Nome é obrigatório'); return; }
                if (!price || isNaN(price) || price <= 0) { alert('Preço inválido'); return; }
                if (!days || isNaN(days) || days <= 0) { alert('Duração inválida'); return; }
                
                try {
                    const res = await fetch('/api/guilds/' + guildId + '/vip/plans?token=' + getToken(), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ 
                            plan_name: name, 
                            plan_description: desc,
                            price_cents: parseInt(price) * 100, 
                            duration_days: parseInt(days),
                            role_id: roleId || null
                        })
                    });
                    const data = await res.json();
                    if (data.success) {
                        document.getElementById('vip-plan-modal').remove();
                        loadVipPlans(guildId);
                    } else {
                        alert('Erro: ' + data.error);
                    }
                } catch (err) {
                    alert('Erro ao criar plano');
                }
            }
            
            async function toggleVipPlan(guildId, planId, active) {
                try {
                    await fetch('/api/guilds/' + guildId + '/vip/plans/' + planId + '?token=' + getToken(), {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ active: active })
                    });
                    loadVipPlans(guildId);
                } catch (err) {
                    alert('Erro ao atualizar plano');
                }
            }
            
            async function deleteVipPlan(guildId, planId) {
                if (!confirm('Tem certeza que deseja excluir este plano?')) return;
                
                try {
                    const res = await fetch('/api/guilds/' + guildId + '/vip/plans/' + planId + '?token=' + getToken(), {
                        method: 'DELETE'
                    });
                    const data = await res.json();
                    if (data.success) {
                        loadVipPlans(guildId);
                    } else {
                        alert('Erro: ' + (data.error || 'Não foi possível excluir'));
                    }
                } catch (err) {
                    alert('Erro ao excluir plano: ' + err.message);
                }
            }
            
            async function claimDaily() {
                const btn = document.getElementById('daily-btn');
                const status = document.getElementById('daily-status');
                
                btn.disabled = true;
                document.getElementById('daily-btn-text').textContent = 'Coletando...';
                
                try {
                    const res = await fetch('/api/daily?token=' + getToken(), { method: 'POST' });
                    const data = await res.json();
                    
                    if (data.success) {
                        status.className = 'daily-status success';
                        const bonusText = data.isPremium ? ' ⭐ (3x Premium!)' : '';
                        status.textContent = '+' + data.amount + ' Noxis coletados!' + bonusText;
                        document.getElementById('daily-btn-text').textContent = 'Coletado!';
                        
                        setTimeout(() => {
                            document.getElementById('daily-btn-text').textContent = 'Aguarde...';
                            status.className = 'daily-status cooldown';
                            status.textContent = 'Disponível em 24 horas';
                        }, 3000);
                    } else if (data.error === 'vpn_detected') {
                        btn.disabled = true;
                        document.getElementById('daily-btn-text').textContent = 'Bloqueado';
                        status.className = 'daily-status error';
                        status.textContent = '🚫 VPN/proxy detectado. Desative e tente novamente.';
                    } else if (data.error === 'ip_limit') {
                        btn.disabled = true;
                        document.getElementById('daily-btn-text').textContent = 'Bloqueado';
                        status.className = 'daily-status error';
                        status.textContent = '🚫 Limite de resgates por conexão atingido hoje.';
                    } else {
                        btn.disabled = true;
                        document.getElementById('daily-btn-text').textContent = 'Aguarde...';
                        status.className = 'daily-status cooldown';
                        status.textContent = 'Disponível em ' + (data.hoursRemaining || 24) + ' horas';
                    }
                } catch (err) {
                    btn.disabled = false;
                    document.getElementById('daily-btn-text').textContent = 'Coletar Recompensa';
                    status.className = 'daily-status error';
                    status.textContent = 'Erro ao coletar. Tente novamente.';
                }
            }
            
            
            let selectedColor = '#5865f2';
            let selectedBanner = 'gradient1';
            let selectedFrame = 'none';
            const bannerStyles = {
                gradient1: "linear-gradient(135deg, #5865f2 0%, #7c3aed 50%, #9333ea 100%)",
                gradient2: "linear-gradient(135deg, #10b981 0%, #06b6d4 50%, #0ea5e9 100%)",
                gradient3: "linear-gradient(135deg, #f59e0b 0%, #f97316 50%, #ef4444 100%)",
                gradient4: "linear-gradient(135deg, #ec4899 0%, #d946ef 50%, #8b5cf6 100%)",
                gradient5: "linear-gradient(180deg, #1a1a35 0%, #2d2d5a 50%, #3d3d7a 100%)",
                gradient6: "linear-gradient(180deg, #0f172a 0%, #1e3a5f 50%, #0369a1 100%)",
                neon_purple: "linear-gradient(135deg, #9333ea 0%, #c026d3 50%, #7c3aed 100%)",
                cyber_blue: "linear-gradient(135deg, #0ea5e9 0%, #3b82f6 50%, #6366f1 100%)",
                midnight: "linear-gradient(180deg, #0f0f23 0%, #1a1a3e 40%, #2d1b4e 100%)",
                sunset: "linear-gradient(135deg, #ff6b35 0%, #f97316 30%, #ec4899 70%, #9333ea 100%)",
                aurora: "linear-gradient(135deg, #22d3ee 0%, #06b6d4 25%, #8b5cf6 75%, #a855f7 100%)",
                ocean: "linear-gradient(180deg, #0369a1 0%, #0891b2 40%, #164e63 100%)",
                fire: "linear-gradient(135deg, #7f1d1d 0%, #dc2626 35%, #f97316 65%, #fbbf24 100%)",
                sakura: "linear-gradient(135deg, #fce7f3 0%, #f9a8d4 30%, #f472b6 70%, #ec4899 100%)",
                galaxy: "linear-gradient(135deg, #0f0f23 0%, #1e1b4b 30%, #4c1d95 60%, #7c3aed 100%)",
                rainbow: "linear-gradient(90deg, #ef4444 0%, #f97316 17%, #eab308 33%, #22c55e 50%, #14b8a6 67%, #3b82f6 83%, #a855f7 100%)",
                sub_cosmic: "linear-gradient(135deg, #1a0533 0%, #4a1a8a 40%, #7c3aed 70%, #c084fc 100%)",
                sub_matrix: "linear-gradient(135deg, #001a00 0%, #003300 40%, #00cc44 80%, #00ff55 100%)",
                sub_mystic: "linear-gradient(135deg, #1a0040 0%, #3d0080 40%, #7b00d4 70%, #bf00ff 100%)",
                sub_ember: "linear-gradient(135deg, #1a0500 0%, #5c1200 40%, #cc3300 70%, #ff6600 100%)",
                sub_crystal: "linear-gradient(135deg, #001a3d 0%, #0033cc 40%, #00aaff 70%, #e0f7ff 100%)",
                sub_void: "linear-gradient(135deg, #000000 0%, #0d0d1a 40%, #1a0033 70%, #2d0066 100%)",
                sub_aurora2: "linear-gradient(135deg, #001a3d 0%, #003380 35%, #006633 65%, #00ff99 100%)",
                sub_prism: "linear-gradient(90deg, #ff0080 0%, #8000ff 33%, #0080ff 66%, #00ff80 100%)",
                storm: "linear-gradient(135deg, #0a0a2e 0%, #1a1a6e 35%, #2a2acf 60%, #5050ff 80%, #8080ff 100%)",
                tropical: "linear-gradient(135deg, #004d00 0%, #007700 30%, #00cc00 55%, #ffcc00 80%, #ff9900 100%)",
                rose_gold: "linear-gradient(135deg, #3d0015 0%, #7a1a2e 30%, #b55070 55%, #e8a0b0 80%, #ffd4d8 100%)",
                neon_city: "linear-gradient(180deg, #000020 0%, #000055 35%, #0000bb 55%, #cc00aa 75%, #ff5500 100%)",
                lava: "linear-gradient(135deg, #1a0000 0%, #550000 25%, #990000 50%, #dd4400 72%, #ff8800 88%, #ffcc00 100%)",
                arctic: "linear-gradient(135deg, #001030 0%, #002860 30%, #0055cc 55%, #44aaff 78%, #aaddff 92%, #ffffff 100%)",
                velvet: "linear-gradient(135deg, #110022 0%, #2a0055 30%, #5500aa 55%, #8800dd 78%, #cc55ff 100%)",
                toxic: "linear-gradient(135deg, #0a1500 0%, #1a3300 30%, #2a6600 55%, #55bb00 78%, #99ff33 100%)",
                void2: "linear-gradient(135deg, #000000 0%, #05000f 35%, #0d0030 65%, #1a0055 85%, #330099 100%)",
                cyberpink: "linear-gradient(135deg, #200030 0%, #500055 30%, #aa0099 55%, #ff00cc 75%, #ff80ee 100%)",
                forest: "linear-gradient(180deg, #010f01 0%, #042a04 30%, #0a5510 55%, #1a8822 75%, #2dcc33 100%)"
            };
            
            function selectColor(color) {
                selectedColor = color;
                document.querySelectorAll('.color-option').forEach(el => {
                    el.classList.toggle('selected', el.dataset.color === color);
                });
                document.getElementById('preview-card').style.borderColor = color;
            }
            
            function selectBanner(banner) {
                selectedBanner = banner;
                document.querySelectorAll('.banner-option').forEach(el => {
                    el.classList.toggle('selected', el.dataset.banner === banner);
                });
                document.getElementById('preview-banner').style.background = bannerStyles[banner];
            }
            
            function selectFrame(frame) {
                const frameEl = document.querySelector('[data-frame="' + frame + '"]');
                if (!frameEl) return;
                if (frameEl.classList.contains('locked')) {
                    alert('Esta moldura está bloqueada! Compre na Loja para desbloquear.');
                    return;
                }
                selectedFrame = frame;
                document.querySelectorAll('.frame-option').forEach(el => {
                    el.classList.toggle('selected', el.dataset.frame === frame);
                });
                const avatar = document.querySelector('.preview-avatar');
                if (avatar) {
                    avatar.className = 'preview-avatar';
                    if (frame !== 'none') avatar.classList.add('frame-' + frame);
                }
            }
            
            
            function updateBioPreview() {
                const bio = document.getElementById('bio-input').value;
                document.getElementById('preview-bio').textContent = bio || 'Olá! Sou novo por aqui.';
                document.getElementById('bio-count').textContent = bio.length;
            }
            
            async function loadProfile() {
                try {
                    const res = await fetch('/api/profile?token=' + getToken());
                    const data = await res.json();
                    if (data.isPremium) {
                        document.getElementById('sub-banners-section').style.display = 'block';
                        document.getElementById('sub-banners-locked').style.display = 'none';
                        document.getElementById('bio-input').maxLength = 200;
                        document.getElementById('bio-max').textContent = '200';
                        document.getElementById('bio-premium-hint').style.display = 'inline';
                        const premiumFrameNames = { diamond:'Diamante', lava:'Lava', arctic:'Ártica', toxic:'Tóxica', rose:'Rosa Gold', storm:'Tempestade', sunset:'Pôr do Sol' };
                        Object.entries(premiumFrameNames).forEach(([f, label]) => {
                            const el = document.querySelector('[data-frame="' + f + '"]');
                            if (el) {
                                el.classList.remove('locked');
                                const span = el.querySelector('span');
                                if (span) span.textContent = label;
                            }
                        });
                    }
                    if (data.profile) {
                        if (data.profile.color) selectColor(data.profile.color);
                        if (data.profile.banner) selectBanner(data.profile.banner);
                        if (data.profile.frame) selectFrame(data.profile.frame);
                        if (data.profile.theme) selectTheme(data.profile.theme);
                        if (data.profile.bio) {
                            document.getElementById('bio-input').value = data.profile.bio;
                            updateBioPreview();
                        }
                    }
                } catch (err) {}
            }
            
            async function saveProfile() {
                const status = document.getElementById('profile-status');
                const bio = document.getElementById('bio-input').value;
                
                try {
                    const res = await fetch('/api/profile?token=' + getToken(), {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ color: selectedColor, banner: selectedBanner, frame: selectedFrame, bio: bio })
                    });
                    const data = await res.json();
                    if (data.success) {
                        status.className = 'profile-status success';
                        status.textContent = 'Perfil salvo com sucesso!';
                    } else {
                        status.className = 'profile-status error';
                        status.textContent = data.error || 'Erro ao salvar perfil';
                    }
                } catch (err) {
                    status.className = 'profile-status error';
                    status.textContent = 'Erro ao salvar perfil';
                }
                setTimeout(() => { status.textContent = ''; }, 3000);
            }
            
            async function loadInventory() {
                try {
                    const res = await fetch('/api/inventory?token=' + getToken());
                    const data = await res.json();
                    const container = document.getElementById('profile-inventory');
                    
                    if (data.items && data.items.length > 0) {
                        container.innerHTML = data.items.map(item => \`
                            <div class="inventory-item">
                                <div class="inventory-item-icon">\${item.icon}</div>
                                <div class="inventory-item-info">
                                    <div class="inventory-item-name">\${item.name}</div>
                                    <div class="inventory-item-type">\${item.type}</div>
                                </div>
                            </div>
                        \`).join('');
                        
                        data.items.forEach(item => {
                            if (item.id === 'frame_diamond') {
                                const el = document.querySelector('[data-frame="diamond"]');
                                if (el) { el.classList.remove('locked'); el.querySelector('span').textContent = 'Diamante'; }
                            }
                        });
                    } else {
                        container.innerHTML = '<div class="inventory-empty">Você ainda não possui itens. Visite a Loja para comprar!</div>';
                    }
                } catch (err) {
                    document.getElementById('profile-inventory').innerHTML = '<div class="inventory-empty">Erro ao carregar inventário</div>';
                }
            }
            
            loadServers();
            loadProfile();
            loadInventory();
            loadSettings();
            
            async function loadSettings() {
                try {
                    const res = await fetch('/api/settings?token=' + getToken());
                    const data = await res.json();
                    if (data.settings) {
                        document.getElementById('hide-balance').checked = data.settings.hideBalance || false;
                        document.getElementById('hide-level').checked = data.settings.hideLevel || false;
                        document.getElementById('dm-notifications').checked = data.settings.dmNotifications !== false;
                        document.getElementById('levelup-notifications').checked = data.settings.levelUpNotifications !== false;
                    }
                } catch (err) {
                    console.error('Erro ao carregar configurações:', err);
                }
            }
            
            async function saveSettings() {
                try {
                    const settings = {
                        hideBalance: document.getElementById('hide-balance').checked,
                        hideLevel: document.getElementById('hide-level').checked,
                        dmNotifications: document.getElementById('dm-notifications').checked,
                        levelUpNotifications: document.getElementById('levelup-notifications').checked
                    };
                    await fetch('/api/settings?token=' + getToken(), {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(settings)
                    });
                } catch (err) {
                    console.error('Erro ao salvar configurações:', err);
                }
            }
            
            async function loadStats() {
                try {
                    const res = await fetch('/api/stats?token=' + getToken());
                    const data = await res.json();
                    document.getElementById('stat-balance').textContent = data.balance.toLocaleString();
                    document.getElementById('stat-xp').textContent = data.totalXp.toLocaleString();
                    document.getElementById('stat-level').textContent = data.highestLevel;
                    document.getElementById('stat-servers').textContent = data.serversCount;
                } catch (err) {}
            }
            
            async function loadRanking() {
                try {
                    const res = await fetch('/api/ranking?token=' + getToken());
                    const data = await res.json();
                    
                    const noxisHtml = (data.noxis || []).length ? (data.noxis || []).map((u, i) => \`
                        <div class="ranking-item">
                            <div class="ranking-position \${i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : 'normal'}">\${i + 1}</div>
                            <img class="ranking-avatar" src="\${u.avatarURL || 'https://cdn.discordapp.com/embed/avatars/0.png'}" alt="avatar">
                            <div class="ranking-info">
                                <div class="ranking-name">\${u.username || 'Usuário ' + u.id.slice(-4)}</div>
                                <div class="ranking-detail">Nível \${u.level || '?'}</div>
                            </div>
                            <div class="ranking-value">\${u.balance.toLocaleString()} Noxis</div>
                        </div>
                    \`).join('') : '<p style="color:#6b6b80;text-align:center;padding:2rem;">Nenhum usuário no ranking ainda</p>';
                    
                    const xpHtml = data.xp.length ? data.xp.map((u, i) => \`
                        <div class="ranking-item">
                            <div class="ranking-position \${i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : 'normal'}">\${i + 1}</div>
                            <img class="ranking-avatar" src="\${u.avatarURL || 'https://cdn.discordapp.com/embed/avatars/0.png'}" alt="avatar">
                            <div class="ranking-info">
                                <div class="ranking-name">\${u.username || 'Usuário ' + u.id.slice(-4)}</div>
                                <div class="ranking-detail">Nível \${u.level}</div>
                            </div>
                            <div class="ranking-value">\${u.xp.toLocaleString()} XP</div>
                        </div>
                    \`).join('') : '<p style="color:#6b6b80;text-align:center;padding:2rem;">Nenhum usuário no ranking ainda</p>';
                    
                    document.getElementById('ranking-dnx').innerHTML = noxisHtml;
                    document.getElementById('ranking-xp').innerHTML = xpHtml;
                } catch (err) {
                    document.getElementById('ranking-dnx').innerHTML = '<p style="color:#ef4444;text-align:center;padding:2rem;">Erro ao carregar ranking</p>';
                }
            }
            
            function showRankingTab(tab) {
                document.querySelectorAll('.ranking-tab').forEach(t => t.classList.remove('active'));
                document.querySelectorAll('.ranking-list').forEach(l => l.classList.remove('active'));
                event.currentTarget.classList.add('active');
                document.getElementById('ranking-' + tab).classList.add('active');
            }
            
            async function loadAchievements() {
                try {
                    const res = await fetch('/api/achievements?token=' + getToken());
                    const data = await res.json();
                    
                    document.getElementById('achievements-count').textContent = data.unlocked + '/' + data.total;
                    document.getElementById('achievements-bar').style.width = (data.total > 0 ? (data.unlocked / data.total * 100) : 0) + '%';
                    
                    const html = data.achievements.map(a => \`
                        <div class="achievement-card \${a.unlocked ? 'unlocked' : 'locked'}">
                            <div class="achievement-icon">\${a.icon}</div>
                            <div class="achievement-info">
                                <div class="achievement-name">\${a.name}</div>
                                <div class="achievement-desc">\${a.desc}</div>
                            </div>
                            <div class="achievement-status">\${a.unlocked ? '&#9989;' : '&#128274;'}</div>
                        </div>
                    \`).join('');
                    
                    document.getElementById('achievements-grid').innerHTML = html || '<p style="color:#6b6b80;text-align:center;padding:2rem;">Nenhuma conquista disponível</p>';
                } catch (err) {
                    document.getElementById('achievements-grid').innerHTML = '<p style="color:#ef4444;text-align:center;padding:2rem;">Erro ao carregar conquistas</p>';
                }
            }
            
            const DEMO_BADGES = [
                { emoji: '👑', name: 'VIP' }, { emoji: '🏆', name: 'Lendário' }, { emoji: '💎', name: 'Premium' },
                { emoji: '🎖️', name: 'OG' }, { emoji: '✅', name: 'Verificado' }, { emoji: '🎮', name: 'Gamer' },
                { emoji: '🎵', name: 'Músico' }, { emoji: '🎨', name: 'Artista' }, { emoji: '💻', name: 'Programador' },
                { emoji: '⭐', name: 'Estrela' }, { emoji: '🔥', name: 'Fogo' }, { emoji: '❤️', name: 'Coração' }
            ];
            const DEMO_FRAMES = [
                { emoji: '💎', name: 'Diamante',  color: '#b9f2ff', glow: 'rgba(185,242,255,0.8)' },
                { emoji: '🌈', name: 'Arco-íris', color: '#ff6ec7', glow: 'rgba(255,110,199,0.7)' },
                { emoji: '💜', name: 'Neon',      color: '#bf5fff', glow: 'rgba(191,95,255,0.8)' },
                { emoji: '🌌', name: 'Galáxia',   color: '#6a0dad', glow: 'rgba(106,13,173,0.7)' },
                { emoji: '🌸', name: 'Sakura',    color: '#ffb7c5', glow: 'rgba(255,183,197,0.7)' },
                { emoji: '🤖', name: 'Cyber',     color: '#00fff9', glow: 'rgba(0,255,249,0.7)' },
                { emoji: '👑', name: 'Real',      color: '#ffd700', glow: 'rgba(255,215,0,0.6)' },
                { emoji: '🌿', name: 'Natureza',  color: '#56ab2f', glow: 'rgba(86,171,47,0.7)' }
            ];

            let demoActiveBadgeIdx = 1;
            let demoActiveFrameIdx = 0;

            function buildDemoGalleries() {
                const badgeGallery = document.getElementById('demo-gallery-badges');
                const frameGallery = document.getElementById('demo-gallery-frames');
                if (!badgeGallery || !frameGallery) return;

                badgeGallery.innerHTML = DEMO_BADGES.map((b, i) => \`
                    <div class="gallery-badge-card \${i === demoActiveBadgeIdx ? 'active' : ''}" onclick="selectDemoBadge(\${i})">
                        <div class="gallery-badge-emoji">\${b.emoji}</div>
                        <div class="gallery-badge-name">\${b.name}</div>
                    </div>
                \`).join('');

                frameGallery.innerHTML = DEMO_FRAMES.map((f, i) => \`
                    <div class="gallery-frame-card \${i === demoActiveFrameIdx ? 'active' : ''}" onclick="selectDemoFrame(\${i})">
                        <div class="gallery-frame-ring" style="--fc:\${f.color};--fg:\${f.glow};">\${f.emoji}</div>
                        <div class="gallery-frame-name">\${f.name}</div>
                    </div>
                \`).join('');

                applyDemoPreview();
            }

            function selectDemoBadge(i) {
                demoActiveBadgeIdx = i;
                document.querySelectorAll('.gallery-badge-card').forEach((c, idx) => c.classList.toggle('active', idx === i));
                applyDemoPreview();
            }

            function selectDemoFrame(i) {
                demoActiveFrameIdx = i;
                document.querySelectorAll('.gallery-frame-card').forEach((c, idx) => c.classList.toggle('active', idx === i));
                applyDemoPreview();
            }

            function applyDemoPreview() {
                const b = DEMO_BADGES[demoActiveBadgeIdx];
                const f = DEMO_FRAMES[demoActiveFrameIdx];
                const ring = document.getElementById('demo-frame-ring');
                const badge = document.getElementById('demo-active-badge');
                if (ring) { ring.style.setProperty('--frame-color', f.color); ring.style.setProperty('--frame-glow', f.glow); }
                if (badge) badge.textContent = b.emoji + ' ' + b.name;
            }

            function switchDemoTab(tab, btn) {
                document.querySelectorAll('.demo-tab').forEach(t => t.classList.remove('active'));
                btn.classList.add('active');
                document.getElementById('demo-gallery-badges').style.display = tab === 'badges' ? 'flex' : 'none';
                document.getElementById('demo-gallery-frames').style.display = tab === 'frames' ? 'flex' : 'none';
            }

            async function loadSubscriptionPage() {
                try {
                    const token = getToken();
                    const res = await fetch('/api/subscription/status?token=' + token);
                    const data = await res.json();
                    renderSubscriptionStatus(data);
                    renderSubscriptionOffer(data);
                } catch (err) {
                    document.getElementById('sub-active-bar-container').innerHTML = '<p style="color:#ef4444;padding:1rem;">Erro ao carregar página premium</p>';
                }
            }

            async function loadRoulettePage() {
                try {
                    const res = await fetch('/api/subscription/status?token=' + getToken());
                    const data = await res.json();
                    initRoulette(data.active);
                } catch (err) {
                    initRoulette(false);
                }
            }

            function renderSubscriptionStatus(data) {
                const bar = document.getElementById('sub-active-bar-container');
                const heroCtaSection = document.getElementById('hero-cta-section');
                const bottomCta = document.getElementById('bottom-cta-section');

                if (data.active) {
                    const expiry = new Date(data.expiresAt).toLocaleDateString('pt-BR', { day:'2-digit', month:'long', year:'numeric' });
                    bar.innerHTML = \`
                        <div class="sub-active-bar">
                            <div class="sub-active-bar-icon">&#11088;</div>
                            <div class="sub-active-bar-text">
                                <div class="sub-active-bar-title">&#9989; Premium Ativo — você tem todos os benefícios!</div>
                                <div class="sub-active-bar-sub">Válido até \${expiry} &bull; 3x Daily Noxis ativado &bull; 1,5x XP ativado</div>
                            </div>
                            <button class="sub-btn" onclick="subscribeNow()">&#128257; Renovar</button>
                        </div>
                    \`;
                    if (heroCtaSection) heroCtaSection.innerHTML = \`<div style="color:#10b981;font-weight:700;font-size:1.1rem;">&#9989; Assinatura ativa!</div>\`;
                    if (bottomCta) bottomCta.style.display = 'none';
                } else {
                    bar.innerHTML = '';
                    if (data.price) {
                        const priceEl = document.getElementById('hero-price-display');
                        const bottomPrice = document.getElementById('bottom-cta-price');
                        if (priceEl) priceEl.innerHTML = \`R$ \${data.price} <span class="hero-price-period">/ mês</span>\`;
                        if (bottomPrice) bottomPrice.innerHTML = \`R$ \${data.price} <span>/ mês</span>\`;
                    }
                }
            }

            function renderTodayRotation(today, isSubscriber, alreadyClaimed) {
                if (!today) return;
                document.getElementById('rotation-cards').innerHTML = \`
                    <div class="rotation-card">
                        <div class="rotation-card-emoji">\${today.badgeEmoji}</div>
                        <div class="rotation-card-name">\${today.badgeName}</div>
                        <div class="rotation-card-type">Badge do Dia</div>
                        <div class="rotation-badge">HOJE</div>
                    </div>
                    <div class="rotation-card">
                        <div class="rotation-card-emoji">\${today.frameEmoji}</div>
                        <div class="rotation-card-name">\${today.frameName}</div>
                        <div class="rotation-card-type">Moldura do Dia</div>
                        <div class="rotation-badge">HOJE</div>
                    </div>
                \`;
                const claimArea = document.getElementById('rotation-claim-area');
                if (!claimArea) return;
                if (isSubscriber) {
                    if (alreadyClaimed) {
                        claimArea.innerHTML = \`<div style="display:inline-block;background:rgba(16,185,129,0.15);border:1px solid rgba(16,185,129,0.3);color:#10b981;border-radius:10px;padding:0.6rem 1.4rem;font-size:0.9rem;font-weight:600;">&#9989; Itens de hoje já resgatados! Volte amanhã.</div>\`;
                    } else {
                        claimArea.innerHTML = \`<button id="claim-daily-btn" onclick="claimDailyItems()" style="background:linear-gradient(135deg,#f59e0b,#ef4444);color:white;border:none;border-radius:10px;padding:0.75rem 2rem;font-size:1rem;font-weight:700;cursor:pointer;transition:opacity 0.2s;box-shadow:0 4px 16px rgba(239,68,68,0.3);">&#127873; Resgatar Itens do Dia</button>\`;
                    }
                } else {
                    claimArea.innerHTML = '';
                }
            }

            async function claimDailyItems() {
                const btn = document.getElementById('claim-daily-btn');
                if (btn) { btn.disabled = true; btn.innerHTML = '&#8987; Resgatando...'; }
                try {
                    const res = await fetch('/api/subscription/claim-daily?token=' + getToken(), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' }
                    });
                    const data = await res.json();
                    if (res.ok && data.success) {
                        const claimArea = document.getElementById('rotation-claim-area');
                        if (claimArea) claimArea.innerHTML = \`<div style="display:inline-block;background:rgba(16,185,129,0.15);border:1px solid rgba(16,185,129,0.3);color:#10b981;border-radius:10px;padding:0.6rem 1.4rem;font-size:0.9rem;font-weight:600;">&#9989; Itens de hoje já resgatados! Volte amanhã.</div>\`;
                        const msg = document.createElement('div');
                        msg.style.cssText = 'position:fixed;bottom:24px;right:24px;background:linear-gradient(135deg,#10b981,#059669);color:white;padding:14px 20px;border-radius:12px;font-weight:600;font-size:0.95rem;z-index:9999;box-shadow:0 8px 24px rgba(0,0,0,0.4);max-width:320px;';
                        msg.innerHTML = \`&#127873; \${data.badge.emoji} <b>\${data.badge.name}</b> e \${data.frame.emoji} <b>\${data.frame.name}</b> adicionados ao seu perfil!\`;
                        document.body.appendChild(msg);
                        setTimeout(() => msg.remove(), 6000);
                    } else {
                        if (btn) { btn.disabled = false; btn.innerHTML = '&#127873; Resgatar Itens do Dia'; }
                        alert(data.error || 'Erro ao resgatar itens.');
                    }
                } catch (err) {
                    if (btn) { btn.disabled = false; btn.innerHTML = '&#127873; Resgatar Itens'; }
                    alert('Erro ao conectar. Tente novamente.');
                }
            }

            const ROULETTE_PRIZES_CLIENT = [
                { label: '100 Noxis',   emoji: '&#129689;', color: '#f59e0b' },
                { label: '300 Noxis',   emoji: '&#128176;', color: '#22c55e' },
                { label: '750 Noxis',   emoji: '&#128181;', color: '#3b82f6' },
                { label: '1.500 Noxis', emoji: '&#128142;', color: '#a855f7' },
                { label: '3.000 Noxis', emoji: '&#127942;', color: '#ef4444' },
                { label: 'XP Boost',    emoji: '&#9889;',   color: '#06b6d4' },
                { label: 'Badge Sorte', emoji: '&#127894;', color: '#fbbf24' },
                { label: '5.000 Noxis', emoji: '&#128081;', color: '#ec4899' }
            ];

            function initRoulette(isSubscriber) {
                const wheel = document.getElementById('roulette-wheel');
                const labelsEl = document.getElementById('roulette-labels');
                const spinBtn = document.getElementById('spin-btn');
                const subMsg = document.getElementById('roulette-sub-msg');
                if (!wheel) return;

                const colors = ROULETTE_PRIZES_CLIENT.map(p => p.color);
                const seg = 360 / 8;
                const stops = colors.map((c, i) => \`\${c} \${i*seg}deg \${(i+1)*seg}deg\`).join(', ');
                wheel.style.background = \`conic-gradient(\${stops})\`;

                if (labelsEl) {
                    labelsEl.innerHTML = ROULETTE_PRIZES_CLIENT.map(p =>
                        \`<span class="roulette-label" style="background:\${p.color}22;border:1px solid \${p.color}44;color:\${p.color};">\${p.emoji} \${p.label}</span>\`
                    ).join('');
                }

                if (!isSubscriber) {
                    if (spinBtn) { spinBtn.disabled = true; spinBtn.innerHTML = '&#128274; Apenas Premium'; }
                    if (subMsg) subMsg.style.display = 'block';
                    return;
                }

                fetch('/api/subscription/spun-today?token=' + getToken()).then(r => r.json()).then(d => {
                    if (d.spun && spinBtn) {
                        spinBtn.disabled = true;
                        spinBtn.innerHTML = '&#9989; Já girado hoje — volte amanhã!';
                    }
                }).catch(() => {});
            }

            let rouletteRotation = 0;

            async function spinRoulette() {
                const btn = document.getElementById('spin-btn');
                const wheel = document.getElementById('roulette-wheel');
                const resultEl = document.getElementById('spin-result');
                if (!btn || !wheel) return;

                btn.disabled = true;
                btn.innerHTML = '&#8987; Girando...';
                if (resultEl) resultEl.innerHTML = '';

                try {
                    const res = await fetch('/api/subscription/spin-roulette?token=' + getToken(), {
                        method: 'POST', headers: { 'Content-Type': 'application/json' }
                    });
                    const data = await res.json();

                    if (!res.ok) {
                        if (resultEl) resultEl.innerHTML = \`<div style="color:#ef4444;margin-top:1rem;padding:0.8rem;background:rgba(239,68,68,0.1);border-radius:10px;">\${data.error}</div>\`;
                        btn.disabled = false;
                        btn.innerHTML = '&#127919; Girar Roleta!';
                        return;
                    }

                    const prizeIndex = data.prizeIndex;
                    const seg = 360 / 8;
                    const targetOffset = 360 - (prizeIndex * seg + seg / 2) + 90;
                    rouletteRotation += 360 * 7 + ((targetOffset - rouletteRotation % 360 + 360) % 360);
                    wheel.style.transform = \`rotate(\${rouletteRotation}deg)\`;

                    setTimeout(() => {
                        const prize = ROULETTE_PRIZES_CLIENT[prizeIndex];
                        if (resultEl) {
                            resultEl.innerHTML = \`
                                <div class="spin-prize-card" style="background:\${prize.color}18;border:2px solid \${prize.color}55;">
                                    <div style="font-size:2.5rem;">\${prize.emoji}</div>
                                    <div style="font-size:1.25rem;font-weight:800;color:\${prize.color};margin:0.4rem 0;">\${prize.label}</div>
                                    <div style="color:#a0a0c0;font-size:0.82rem;">\${data.noxis > 0 ? 'adicionado ao seu saldo!' : 'adicionado ao seu inventário!'}</div>
                                </div>
                            \`;
                        }
                        btn.innerHTML = '&#9989; Já girado hoje — volte amanhã!';
                    }, 5200);

                } catch(err) {
                    if (resultEl) resultEl.innerHTML = '<div style="color:#ef4444;margin-top:1rem;">Erro ao conectar. Tente novamente.</div>';
                    btn.disabled = false;
                    btn.innerHTML = '&#127919; Girar Roleta!';
                }
            }

            function renderSubscriptionOffer(data) { }

            async function subscribeNow() {
                const btn = document.getElementById('sub-cta-btn') || document.activeElement;
                if (btn) { btn.disabled = true; btn.innerHTML = '&#8987; Gerando Pix...'; }
                try {
                    const res = await fetch('/api/subscription/checkout?token=' + getToken(), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' }
                    });
                    const data = await res.json();
                    if (data.pix) {
                        showPixModal(data);
                        if (btn) { btn.disabled = false; btn.innerHTML = '&#128176; Assinar agora'; }
                    } else {
                        alert(data.error || 'Erro ao processar assinatura');
                        if (btn) { btn.disabled = false; btn.innerHTML = '&#128176; Assinar agora'; }
                    }
                } catch (err) {
                    alert('Erro ao processar assinatura');
                    if (btn) { btn.disabled = false; btn.innerHTML = '&#128176; Assinar agora'; }
                }
            }
            
            let _pixPollInterval = null;

            function showPixModal(data) {
                const existing = document.getElementById('pix-modal');
                if (existing) existing.remove();
                if (_pixPollInterval) { clearInterval(_pixPollInterval); _pixPollInterval = null; }
                
                const modal = document.createElement('div');
                modal.id = 'pix-modal';
                modal.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;background:rgba(0,0,0,0.9);display:flex;align-items:center;justify-content:center;z-index:9999;';
                modal.innerHTML = \`
                    <div style="background:linear-gradient(135deg,#1a1a2e,#16213e);border-radius:16px;padding:24px;width:420px;max-width:95vw;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,0.5);">
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
                            <h3 style="margin:0;color:#fff;font-size:18px;">&#128179; Pagamento Pix</h3>
                            <button onclick="closePixModal()" style="background:none;border:none;color:#888;font-size:24px;cursor:pointer;">&times;</button>
                        </div>
                        <div style="background:#fff;padding:16px;border-radius:12px;margin-bottom:16px;">
                            <img src="data:image/png;base64,\${data.qrCodeBase64}" alt="QR Code Pix" style="width:200px;height:200px;">
                        </div>
                        <div style="margin-bottom:16px;">
                            <div style="color:#10b981;font-size:24px;font-weight:700;">R$ \${data.value}</div>
                            <div style="color:#888;font-size:14px;">\${data.productName}</div>
                        </div>
                        <div style="margin-bottom:16px;">
                            <div style="color:#888;font-size:12px;margin-bottom:8px;">Pix Copia e Cola:</div>
                            <div style="background:rgba(0,0,0,0.3);padding:12px;border-radius:8px;font-family:monospace;font-size:11px;color:#aaa;word-break:break-all;max-height:80px;overflow-y:auto;" id="pix-code">\${data.qrCode}</div>
                        </div>
                        <button onclick="copyPixCode()" style="width:100%;padding:12px;background:linear-gradient(135deg,#8b5cf6,#6366f1);border:none;border-radius:8px;color:#fff;font-weight:600;cursor:pointer;font-size:14px;">
                            &#128203; Copiar Código Pix
                        </button>
                        <div style="margin-top:12px;color:#f59e0b;font-size:12px;">&#9888;&#65039; O pagamento expira em 30 minutos</div>
                        <div id="pix-status" style="margin-top:10px;padding:8px 12px;border-radius:8px;background:rgba(88,101,242,0.15);color:#a5b4fc;font-size:12px;display:flex;align-items:center;justify-content:center;gap:6px;">
                            <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:#a5b4fc;animation:pixpulse 1.2s infinite;"></span>
                            Aguardando pagamento...
                        </div>
                    </div>
                \`;
                if (!document.getElementById('pix-pulse-style')) {
                    const s = document.createElement('style');
                    s.id = 'pix-pulse-style';
                    s.textContent = '@keyframes pixpulse{0%,100%{opacity:1}50%{opacity:0.3}}';
                    document.head.appendChild(s);
                }
                document.body.appendChild(modal);

                // Polling a cada 5s para verificar pagamento
                let pollCount = 0;
                _pixPollInterval = setInterval(async () => {
                    pollCount++;
                    if (pollCount > 72) { clearInterval(_pixPollInterval); return; } // max 6 min
                    try {
                        const r = await fetch('/api/subscription/verify-payment?token=' + getToken(), {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ paymentId: data.paymentId })
                        });
                        const result = await r.json();
                        if (result.status === 'active') {
                            clearInterval(_pixPollInterval);
                            _pixPollInterval = null;
                            const statusEl = document.getElementById('pix-status');
                            if (statusEl) statusEl.innerHTML = '<span style="color:#10b981;font-size:18px;">&#9989;</span> <span style="color:#10b981;font-weight:700;">Premium ativado com sucesso!</span>';
                            setTimeout(() => { closePixModal(); loadSubscriptionPage(); }, 2500);
                        }
                    } catch(e) {}
                }, 5000);
            }

            function closePixModal() {
                if (_pixPollInterval) { clearInterval(_pixPollInterval); _pixPollInterval = null; }
                const m = document.getElementById('pix-modal');
                if (m) m.remove();
            }
            
            function copyPixCode() {
                const code = document.getElementById('pix-code').textContent;
                navigator.clipboard.writeText(code).then(() => {
                    alert('Código Pix copiado!');
                }).catch(() => {
                    const textarea = document.createElement('textarea');
                    textarea.value = code;
                    document.body.appendChild(textarea);
                    textarea.select();
                    document.execCommand('copy');
                    document.body.removeChild(textarea);
                    alert('Código Pix copiado!');
                });
            }
            
            async function loadNavEmojis() {
                try {
                    const res = await fetch('/api/bot-emojis');
                    const emojis = await res.json();
                    // Atualiza ícones do nav com emojis do bot
                    document.querySelectorAll('.nav-icon[data-emoji-key]').forEach(span => {
                        const key = span.getAttribute('data-emoji-key');
                        const url = emojis[key];
                        if (url) {
                            span.innerHTML = '<img src="' + url + '" alt="' + key + '">';
                        }
                    });
                    // Exibe avatar do bot no cabeçalho da sidebar
                    if (emojis['_botAvatar']) {
                        const avatarEl = document.getElementById('bot-avatar-img');
                        if (avatarEl) {
                            avatarEl.src = emojis['_botAvatar'];
                            avatarEl.style.display = 'block';
                        }
                    }
                } catch(e) {}
            }
            loadNavEmojis();

            function showPage(pageName) {
                document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
                document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
                document.getElementById('page-' + pageName).classList.add('active');
                event.currentTarget.classList.add('active');
                
                if (pageName === 'daily') checkDailyStatus();
                if (pageName === 'stats') loadStats();
                if (pageName === 'ranking') loadRanking();
                if (pageName === 'achievements') loadAchievements();
                if (pageName === 'premium') loadSubscriptionPage();
                if (pageName === 'roleta') loadRoulettePage();
                if (pageName === 'partners') loadPartners();
                if (pageName === 'profile') { loadProfile(); loadInventory(); }
            }

            // ===== SERVIDORES PARCEIROS =====
            let partnerGuilds = [];

            async function loadPartners() {
                const token = getToken();

                // Verifica status premium do usuário
                let isPremium = false;
                let userPartner = null;
                try {
                    const subRes = await fetch('/api/subscription/status?token=' + token);
                    const subData = await subRes.json();
                    isPremium = subData.active === true;
                } catch(e) {}

                // Busca lista de todos os parceiros
                const res = await fetch('/api/partner-servers?token=' + token);
                const data = await res.json();
                const partners = data.partners || [];

                // Verifica se o usuário já tem um servidor cadastrado
                try {
                    const guildsRes = await fetch('/api/guilds?token=' + token);
                    const guildsData = await guildsRes.json();
                    partnerGuilds = Array.isArray(guildsData) ? guildsData : (guildsData.guilds || []);
                } catch(e) {}

                // Detecta servidor do usuário logado (pelo userId)
                const verifyRes = await fetch('/api/verify?token=' + token).catch(() => null);
                if (verifyRes && verifyRes.ok) {
                    const vd = await verifyRes.json().catch(() => ({}));
                    const userId = vd.user?.id;
                    if (userId) userPartner = partners.find(p => p.user_id === userId) || null;
                }

                renderPartnerPremiumSection(isPremium, userPartner);
                renderPartnerList(partners);
            }

            function renderPartnerPremiumSection(isPremium, userPartner) {
                const el = document.getElementById('partner-premium-section');
                if (!el) return;

                if (!isPremium) {
                    el.innerHTML = \`
                        <div class="partner-locked-card">
                            <div class="partner-locked-icon">🔒</div>
                            <div class="partner-locked-title">Benefício exclusivo Premium</div>
                            <div class="partner-locked-sub">Assinantes Premium podem cadastrar seu servidor aqui gratuitamente como forma de divulgação para toda a comunidade Denoxis.</div>
                            <button class="hero-cta-btn" style="margin-top:1rem;font-size:0.9rem;padding:0.65rem 1.5rem;" onclick="showPage('premium')">⭐ Ver Premium</button>
                        </div>
                    \`;
                    return;
                }

                const guildsOptions = partnerGuilds.map(g =>
                    \`<option value="\${g.id}" data-name="\${g.name}" data-icon="\${g.icon ? 'https://cdn.discordapp.com/icons/'+g.id+'/'+g.icon+'.png' : ''}" \${userPartner && userPartner.guild_id === g.id ? 'selected' : ''}>\${g.name}</option>\`
                ).join('');

                el.innerHTML = \`
                    <div class="partner-form-card">
                        <div class="partner-form-title">🤝 \${userPartner ? 'Seu servidor parceiro' : 'Cadastrar servidor parceiro'}</div>
                        <div class="partner-form-sub">\${userPartner ? 'Você pode atualizar as informações do seu servidor a qualquer momento.' : 'Divulgue seu servidor para toda a comunidade Denoxis. Cada assinante pode cadastrar um servidor.'}</div>
                        <div id="partner-msg" class="partner-msg"></div>
                        <div class="partner-form-grid">
                            <div>
                                <label class="partner-label">Servidor *</label>
                                <select class="partner-select" id="pf-guild" onchange="onPartnerGuildChange()">
                                    <option value="">Selecione um servidor...</option>
                                    \${guildsOptions}
                                </select>
                            </div>
                            <div>
                                <label class="partner-label">Link de convite * (discord.gg/...)</label>
                                <input class="partner-input" id="pf-invite" type="url" placeholder="https://discord.gg/meuservidor" value="\${userPartner ? userPartner.invite_link : ''}" />
                            </div>
                            <div class="partner-form-full">
                                <label class="partner-label">Descrição (máx. 150 caracteres)</label>
                                <textarea class="partner-textarea" id="pf-desc" maxlength="150" placeholder="Fale um pouco sobre seu servidor...">\${userPartner ? (userPartner.description || '') : ''}</textarea>
                            </div>
                        </div>
                        <div class="partner-form-actions">
                            <button class="partner-submit-btn" onclick="submitPartner()">\${userPartner ? '💾 Atualizar servidor' : '🚀 Cadastrar servidor'}</button>
                            \${userPartner ? '<button class="partner-remove-btn" onclick="removePartner()">🗑️ Remover parceria</button>' : ''}
                        </div>
                    </div>
                \`;

                if (!userPartner && partnerGuilds.length > 0) {
                    document.getElementById('pf-guild').value = partnerGuilds[0].id;
                }
            }

            function onPartnerGuildChange() {}

            async function submitPartner() {
                const token = getToken();
                const guildEl = document.getElementById('pf-guild');
                const inviteEl = document.getElementById('pf-invite');
                const descEl = document.getElementById('pf-desc');
                const msgEl = document.getElementById('partner-msg');
                if (!guildEl || !inviteEl) return;

                const guildId = guildEl.value;
                const selectedOption = guildEl.options[guildEl.selectedIndex];
                const guildName = selectedOption?.dataset?.name || selectedOption?.text || '';
                const guildIcon = selectedOption?.dataset?.icon || '';
                const inviteLink = inviteEl.value.trim();
                const description = descEl?.value?.trim() || '';

                if (!guildId) { showPartnerMsg('error', 'Selecione um servidor.'); return; }
                if (!inviteLink) { showPartnerMsg('error', 'Informe o link de convite.'); return; }

                const btn = document.querySelector('.partner-submit-btn');
                if (btn) { btn.textContent = 'Salvando...'; btn.disabled = true; }

                try {
                    const res = await fetch('/api/partner-servers?token=' + token, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ guild_id: guildId, guild_name: guildName, guild_icon: guildIcon, invite_link: inviteLink, description })
                    });
                    const data = await res.json();
                    if (data.success) {
                        showPartnerMsg('success', data.updated ? '✅ Servidor atualizado com sucesso!' : '✅ Servidor cadastrado com sucesso!');
                        setTimeout(() => loadPartners(), 1500);
                    } else {
                        showPartnerMsg('error', data.error || 'Erro ao cadastrar.');
                    }
                } catch(e) {
                    showPartnerMsg('error', 'Erro de conexão.');
                } finally {
                    if (btn) { btn.textContent = btn.textContent.includes('Atualizar') ? '💾 Atualizar servidor' : '🚀 Cadastrar servidor'; btn.disabled = false; }
                }
            }

            async function removePartner() {
                if (!confirm('Tem certeza que deseja remover seu servidor da lista de parceiros?')) return;
                const token = getToken();
                try {
                    const res = await fetch('/api/partner-servers?token=' + token, { method: 'DELETE' });
                    const data = await res.json();
                    if (data.success) {
                        showPartnerMsg('success', '✅ Parceria removida com sucesso.');
                        setTimeout(() => loadPartners(), 1200);
                    } else {
                        showPartnerMsg('error', data.error || 'Erro ao remover.');
                    }
                } catch(e) {
                    showPartnerMsg('error', 'Erro de conexão.');
                }
            }

            function showPartnerMsg(type, text) {
                const el = document.getElementById('partner-msg');
                if (!el) return;
                el.className = 'partner-msg ' + type;
                el.textContent = text;
                setTimeout(() => { if (el) el.className = 'partner-msg'; }, 4000);
            }

            function renderPartnerList(partners) {
                const el = document.getElementById('partner-list-container');
                if (!el) return;

                if (!partners.length) {
                    el.innerHTML = \`
                        <div class="partner-header">
                            <h2 style="font-size:1.1rem;color:white;">Servidores cadastrados</h2>
                            <span class="partner-count">0 servidores</span>
                        </div>
                        <div class="partner-empty">
                            <div class="partner-empty-icon">🏰</div>
                            <p>Nenhum servidor parceiro ainda.</p>
                            <p style="font-size:0.8rem;margin-top:0.5rem;">Seja o primeiro a cadastrar o seu!</p>
                        </div>
                    \`;
                    return;
                }

                const cards = partners.map(p => {
                    const date = new Date(p.added_at).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
                    const icon = p.guild_icon
                        ? \`<img class="partner-icon" src="\${p.guild_icon}" alt="\${p.guild_name}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">\`
                        : '';
                    const placeholder = \`<div class="partner-icon-placeholder" \${p.guild_icon ? 'style="display:none"' : ''}>🏰</div>\`;
                    return \`
                        <div class="partner-card">
                            <div class="partner-card-header">
                                \${icon}\${placeholder}
                                <div>
                                    <div class="partner-name">\${p.guild_name}</div>
                                    <div class="partner-date">Parceiro desde \${date}</div>
                                </div>
                            </div>
                            \${p.description ? \`<div class="partner-desc">\${p.description}</div>\` : ''}
                            <span class="partner-badge">✅ Parceiro Verificado</span>
                            <a class="partner-invite-btn" href="\${p.invite_link}" target="_blank" rel="noopener">🔗 Entrar no servidor</a>
                        </div>
                    \`;
                }).join('');

                el.innerHTML = \`
                    <div class="partner-header">
                        <h2 style="font-size:1.1rem;color:white;">Servidores cadastrados</h2>
                        <span class="partner-count">\${partners.length} \${partners.length === 1 ? 'servidor' : 'servidores'}</span>
                    </div>
                    <div class="partner-grid">\${cards}</div>
                \`;
            }
        </script>
    </body>
    </html>
  `;
}

// ================= API: RANKING =================
app.get("/api/ranking", authMiddleware, (req, res) => {
  try {
    let economy = {};
    try { economy = JSON.parse(fs.readFileSync("./economy.json", "utf8")); } catch(e) {}
    
    let xp = {};
    try { xp = JSON.parse(fs.readFileSync("./xp.json", "utf8")); } catch(e) {}
    
    const noxisRanking = Object.entries(economy)
      .map(([id, data]) => {
        let username = null, avatarURL = null, level = 0;
        for (const guildId in xp) {
          if (xp[guildId][id]) {
            username = xp[guildId][id].username || username;
            avatarURL = xp[guildId][id].avatarURL || avatarURL;
            level = Math.max(level, xp[guildId][id].level || 0);
          }
        }
        const totalBalance = data.money || 0;
        return { id, balance: totalBalance, username, avatarURL, level };
      })
      .sort((a, b) => b.balance - a.balance)
      .slice(0, 10);
    
    const xpRanking = [];
    for (const guildId in xp) {
      for (const oderId in xp[guildId]) {
        const userData = xp[guildId][oderId] || {};
        const userXp = userData.xp || 0;
        const userLevel = userData.level || 1;
        xpRanking.push({ id: oderId, xp: userXp, level: userLevel, guildId, username: userData.username, avatarURL: userData.avatarURL });
      }
    }
    xpRanking.sort((a, b) => b.level - a.level || b.xp - a.xp);
    
    res.json({ noxis: noxisRanking, xp: xpRanking.slice(0, 10) });
  } catch (err) {
    res.json({ noxis: [], xp: [] });
  }
});

// ================= API: ESTATÍSTICAS DO USUÁRIO =================
app.get("/api/stats", authMiddleware, (req, res) => {
  try {
    const userId = req.userSession.user.id;
    
    let economy = {};
    try { economy = JSON.parse(fs.readFileSync("./economy.json", "utf8")); } catch(e) {}
    
    let xpData = {};
    try { xpData = JSON.parse(fs.readFileSync("./xp.json", "utf8")); } catch(e) {}
    
    const userEconomy = economy[userId] || { money: 0, balance: 0 };
    let totalXp = 0, highestLevel = 1, serversCount = 0;
    
    for (const guildId in xpData) {
      if (xpData[guildId] && xpData[guildId][userId]) {
        const userData = xpData[guildId][userId];
        totalXp += userData.xp || 0;
        highestLevel = Math.max(highestLevel, userData.level || 1);
        serversCount++;
      }
    }
    
    const totalBalance = userEconomy.money || 0;
    
    res.json({
      balance: totalBalance,
      totalXp,
      highestLevel,
      serversCount,
      dailyClaimed: userEconomy.lastDaily ? Date.now() - userEconomy.lastDaily < 24 * 60 * 60 * 1000 : false
    });
  } catch (err) {
    console.error("Erro stats:", err);
    res.json({ balance: 0, totalXp: 0, highestLevel: 1, serversCount: 0, dailyClaimed: false });
  }
});

// ================= API: CONQUISTAS =================
const ACHIEVEMENTS = [
  { id: 'first_daily', name: 'Primeira Recompensa', desc: 'Colete sua primeira recompensa diária', icon: '🎁', check: (u) => u.dailyCount >= 1 },
  { id: 'rich_100', name: 'Poupador', desc: 'Acumule 100 Noxis', icon: '💰', check: (u) => u.balance >= 100 },
  { id: 'rich_1000', name: 'Milionário', desc: 'Acumule 1.000 Noxis', icon: '💎', check: (u) => u.balance >= 1000 },
  { id: 'rich_10000', name: 'Magnata', desc: 'Acumule 10.000 Noxis', icon: '👑', check: (u) => u.balance >= 10000 },
  { id: 'level_5', name: 'Iniciante', desc: 'Alcance o nível 5', icon: '⭐', check: (u) => u.highestLevel >= 5 },
  { id: 'level_20', name: 'Veterano', desc: 'Alcance o nível 20', icon: '🌟', check: (u) => u.highestLevel >= 20 },
  { id: 'level_50', name: 'Lendário', desc: 'Alcance o nível 50', icon: '✨', check: (u) => u.highestLevel >= 50 },
  { id: 'daily_streak_7', name: 'Dedicado', desc: 'Colete diárias 7 vezes', icon: '🔥', check: (u) => u.dailyCount >= 7 },
  { id: 'daily_streak_30', name: 'Leal', desc: 'Colete diárias 30 vezes', icon: '🏆', check: (u) => u.dailyCount >= 30 }
];

app.get("/api/achievements", authMiddleware, (req, res) => {
  try {
    const userId = req.userSession.user.id;
    
    let economy = {};
    try { economy = JSON.parse(fs.readFileSync("./economy.json", "utf8")); } catch(e) {}
    
    let xpData = {};
    try { xpData = JSON.parse(fs.readFileSync("./xp.json", "utf8")); } catch(e) {}
    
    const userEconomy = economy[userId] || { money: 0, dailyCount: 0 };
    
    let highestLevel = 1;
    for (const guildId in xpData) {
      if (xpData[guildId] && xpData[guildId][userId]) {
        const userLevel = xpData[guildId][userId].level || 1;
        highestLevel = Math.max(highestLevel, userLevel);
      }
    }
    
    const dailyCount = userEconomy.dailyCount || (userEconomy.lastDaily ? 1 : 0);
    const totalBalance = userEconomy.money || 0;
    
    const userData = {
      balance: totalBalance,
      dailyCount: dailyCount,
      highestLevel
    };
    
    const achievements = ACHIEVEMENTS.map(a => ({
      ...a,
      unlocked: a.check(userData)
    }));
    
    res.json({ achievements, unlocked: achievements.filter(a => a.unlocked).length, total: achievements.length });
  } catch (err) {
    console.error("Erro conquistas:", err);
    res.json({ achievements: [], unlocked: 0, total: 0 });
  }
});

// ================= API: LOJA =================
const SHOP_ITEMS = [
  { id: 'title_vip', name: 'Título VIP', desc: 'Um título especial para seu perfil', price: 500, icon: '👑', type: 'title' },
  { id: 'title_legend', name: 'Título Lendário', desc: 'Mostre que você é uma lenda', price: 2000, icon: '🌟', type: 'title' },
  { id: 'badge_fire', name: 'Badge de Fogo', desc: 'Uma badge ardente para seu perfil', price: 300, icon: '🔥', type: 'badge' },
  { id: 'badge_diamond', name: 'Badge Diamante', desc: 'Brilhe como um diamante', price: 1500, icon: '💎', type: 'badge' },
  { id: 'xp_boost', name: 'Boost de XP', desc: '+50% XP por 1 hora', price: 200, icon: '⚡', type: 'boost' },
  { id: 'lottery_ticket', name: 'Bilhete de Loteria', desc: 'Tente a sorte!', price: 100, icon: '🎰', type: 'consumable' },
  { id: 'frame_diamond', name: 'Moldura Diamante', desc: 'Moldura brilhante e exclusiva para seu avatar', price: 3000, icon: '💠', type: 'frame' }
];

app.get("/api/shop", authMiddleware, (req, res) => {
  try {
    const userId = req.userSession.user.id;
    const economy = JSON.parse(fs.readFileSync("./economy.json", "utf8") || "{}");
    let inventory = {};
    try { inventory = JSON.parse(fs.readFileSync("./inventory.json", "utf8") || "{}"); } catch(e) {}
    
    const userBalance = economy[userId]?.money || 0;
    const userInventory = inventory[userId] || [];
    
    const items = SHOP_ITEMS.map(item => ({
      ...item,
      owned: userInventory.includes(item.id),
      canBuy: userBalance >= item.price && !userInventory.includes(item.id)
    }));
    
    res.json({ items, balance: userBalance });
  } catch (err) {
    res.json({ items: SHOP_ITEMS.map(i => ({ ...i, owned: false, canBuy: false })), balance: 0 });
  }
});

app.post("/api/shop/buy", authMiddleware, (req, res) => {
  try {
    const userId = req.userSession.user.id;
    const { itemId } = req.body;
    
    const item = SHOP_ITEMS.find(i => i.id === itemId);
    if (!item) return res.status(400).json({ error: "Item não encontrado" });
    
    const economy = JSON.parse(fs.readFileSync("./economy.json", "utf8") || "{}");
    let inventory = {};
    try { inventory = JSON.parse(fs.readFileSync("./inventory.json", "utf8") || "{}"); } catch(e) {}
    
    if (!economy[userId]) economy[userId] = { money: 0 };
    if (!inventory[userId]) inventory[userId] = [];
    
    if ((economy[userId].money || 0) < item.price) {
      return res.status(400).json({ error: "Saldo insuficiente" });
    }
    
    if (inventory[userId].includes(itemId)) {
      return res.status(400).json({ error: "Você já possui este item" });
    }
    
    economy[userId].money = (economy[userId].money || 0) - item.price;
    inventory[userId].push(itemId);
    
    fs.writeFileSync("./economy.json", JSON.stringify(economy, null, 2));
    fs.writeFileSync("./inventory.json", JSON.stringify(inventory, null, 2));
    
    res.json({ success: true, newBalance: economy[userId].money, item: item.name });
  } catch (err) {
    res.status(500).json({ error: "Erro ao comprar item" });
  }
});

// ================= API: INVENTÁRIO =================
app.get("/api/inventory", authMiddleware, async (req, res) => {
  try {
    const userId = req.userSession.user.id;
    let inventory = {};
    try { inventory = JSON.parse(fs.readFileSync("./inventory.json", "utf8") || "{}"); } catch(e) {}

    const userInventory = inventory[userId] || [];
    const seenIds = new Set();
    const items = userInventory.map(itemId => {
      if (seenIds.has(itemId)) return null;
      seenIds.add(itemId);
      const shopItem = SHOP_ITEMS.find(i => i.id === itemId);
      return shopItem ? { ...shopItem, owned: true } : null;
    }).filter(Boolean);

    try {
      const premResult = await vipPool.query(
        `SELECT product_id, category FROM premium_inventory WHERE user_id = $1 AND category IN ('badges','frames','titles')`,
        [userId]
      );
      const allPremiumProducts = getAllProducts();
      for (const row of premResult.rows) {
        if (seenIds.has(row.product_id)) continue;
        seenIds.add(row.product_id);
        const prod = allPremiumProducts.find(p => p.id === row.product_id);
        if (prod) {
          items.push({ id: prod.id, name: prod.name, icon: prod.emoji || '🎖️', type: row.category === 'frames' ? 'frame' : row.category === 'titles' ? 'title' : 'badge', owned: true, premium: true, desc: prod.description });
        } else {
          const shopItem = SHOP_ITEMS.find(s => s.id === row.product_id);
          if (shopItem) items.push({ ...shopItem, owned: true, premium: true });
        }
      }
    } catch(e) {
      console.error('[inventory] Erro ao buscar premium_inventory:', e.message);
    }

    res.json({ items });
  } catch (err) {
    res.json({ items: [] });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log("Servidor OAuth rodando na porta " + PORT);
});
