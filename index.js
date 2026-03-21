const {
  Client,
  GatewayIntentBits,
  Collection,
  ChannelType,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder
} = require("discord.js");

const fs = require("fs");
const path = require("path");
require("dotenv").config();
const { getActiveSubscription } = require("./subscriptionUtils");
const subCache = new Map();
const { isBlacklisted, addToBlacklist, scanGuild, formatViolations } = require("./utils/blacklist");
const { checkAndRecord, isBannedFromBot, checkHarassment, flagUser, FLAG_TYPES } = require("./utils/userWatch");
const { getUser } = require("./economy");
const OWNER_ID = "722828613530943569";

// ===============================
// 🤖 CLIENT
// ===============================
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates
  ],
});

// ===============================
// 🧠 IA
// ===============================
const { psychologistReply } = require("./utils/aiPsychologist");
const { generateEmotionalSummary } = require("./utils/emotionalSummary");
const { detectToxicity } = require("./utils/toxicityDetector");
const { filterContent } = require("./utils/contentFilter");
const { trackMessage, handleVoiceStateUpdate } = require("./utils/statsTracker");
const { loadEmojis, getEmoji } = require("./utils/emojis");
const { setClient } = require("./utils/discordClient");

// ===============================
// ⚙️ CONFIG (PAINEL)
// ===============================
const CONFIG_FILE = "./config.json";
const STAFF_LOG_CHANNEL_ID = "1437675778161774633";

function loadConfig() {
  if (!fs.existsSync(CONFIG_FILE)) {
    fs.writeFileSync(
      CONFIG_FILE,
      JSON.stringify(
        {
          default: {
            atendimentoAtivo: true,
            autoCloseTime: 15,
            logChannel: STAFF_LOG_CHANNEL_ID
          }
        },
        null,
        2
      )
    );
  }

  return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
}

// ===============================
// 📌 XP (opcional)
// ===============================
const XP_FILE = "./xp.json";
const xpCooldown = new Map();

function loadXP() {
  if (!fs.existsSync(XP_FILE)) fs.writeFileSync(XP_FILE, "{}");
  return JSON.parse(fs.readFileSync(XP_FILE, "utf8"));
}

function saveXP(db) {
  fs.writeFileSync(XP_FILE, JSON.stringify(db, null, 2));
}

// ===============================
// 🛡️ MODERAÇÃO (Anti-Spam & Anti-Link)
// ===============================
const spamTracker = new Map();
const spamWarnings = new Map();

function getGuildConfig(guildId) {
  const config = loadConfig();
  return config[guildId] || config.default || {};
}

// ===============================
// ⚠️ AUTO-WARN + PUNIÇÃO AUTOMÁTICA
// ===============================
const WARNS_FILE = "./warns.json";

function loadWarns() {
  try {
    if (fs.existsSync(WARNS_FILE)) return JSON.parse(fs.readFileSync(WARNS_FILE, "utf8"));
  } catch {}
  return {};
}

function saveWarns(data) {
  fs.writeFileSync(WARNS_FILE, JSON.stringify(data, null, 2));
}

async function autoWarn(guild, member, reason) {
  const guildId = guild.id;
  const userId = member.user.id;

  // Registrar warn
  const warns = loadWarns();
  if (!warns[guildId]) warns[guildId] = {};
  if (!warns[guildId][userId]) warns[guildId][userId] = [];
  warns[guildId][userId].push({
    id: Date.now().toString(36),
    reason,
    moderator: "auto",
    moderatorTag: "Sistema de Moderação",
    date: new Date().toISOString(),
  });
  saveWarns(warns);

  const warnCount = warns[guildId][userId].length;

  // Verificar punição automática
  const cfg = getGuildConfig(guildId);
  const modAction = cfg.modAction || "warn";
  const warnLimit = cfg.warnLimit || 3;
  const muteTime = cfg.muteTime || 10;

  if (modAction !== "warn" && warnCount >= warnLimit) {
    const punishReason = `Punição automática: ${warnCount} avisos acumulados`;

    // DM antes de punir
    try {
      const labels = { mute: "silenciado", kick: "expulso", ban: "banido" };
      await member.user.send({
        embeds: [new EmbedBuilder()
          .setColor(0xED4245)
          .setTitle(`🚨 Você foi ${labels[modAction] || "punido"} automaticamente`)
          .setDescription(`Servidor: **${guild.name}**`)
          .addFields(
            { name: "Motivo", value: `\`${punishReason}\`` },
            { name: "Avisos acumulados", value: `\`${warnCount}\`` }
          )
          .setTimestamp()
        ]
      });
    } catch {}

    try {
      if (modAction === "mute") {
        await member.timeout(muteTime * 60 * 1000, punishReason);
      } else if (modAction === "kick") {
        await member.kick(punishReason);
      } else if (modAction === "ban") {
        await guild.bans.create(userId, { reason: punishReason });
      }
      // Resetar warns após punição
      warns[guildId][userId] = [];
      saveWarns(warns);
    } catch {}
  }

  return warnCount;
}

async function sendModLog(guild, guildConfig, message) {
  const logChannelId = guildConfig.modLogChannel;
  if (!logChannelId) return;
  
  const logChannel = guild.channels.cache.get(logChannelId);
  if (logChannel) {
    try {
      await logChannel.send(message);
    } catch (e) {}
  }
}

async function sendAILog(guild, guildConfig, embed) {
  const logChannelId = guildConfig.aiLogChannel;
  if (!logChannelId) return;
  
  const logChannel = guild.channels.cache.get(logChannelId);
  if (logChannel) {
    try {
      await logChannel.send({ embeds: [embed] });
    } catch (e) {}
  }
}

client.on("messageCreate", async (message) => {
  if (message.author.bot || !message.guild) return;
  
  const guildConfig = getGuildConfig(message.guild.id);
  
  // Verifica se membro tem cargo ignorado de moderação ou IA
  const _modMember = message.member;
  // Suporte a múltiplos cargos ignorados (array) com backward compat (string)
  const modIgnoredRoles = Array.isArray(guildConfig.modIgnoredRoles) ? guildConfig.modIgnoredRoles
    : (guildConfig.modIgnoredRole ? [guildConfig.modIgnoredRole] : []);
  const aiIgnoredRoles = Array.isArray(guildConfig.aiIgnoredRoles) ? guildConfig.aiIgnoredRoles
    : (guildConfig.aiIgnoredRole ? [guildConfig.aiIgnoredRole] : []);
  const modIgnored = _modMember && modIgnoredRoles.some(id => id && _modMember.roles.cache.has(id));
  const aiIgnored = _modMember && aiIgnoredRoles.some(id => id && _modMember.roles.cache.has(id));
  
  // Anti-Link
  if (guildConfig.antiLink && !modIgnored) {
    const linkRegex = /(https?:\/\/[^\s]+)|(discord\.gg\/[^\s]+)|(www\.[^\s]+)/gi;
    if (linkRegex.test(message.content)) {
      const member = message.member;
      if (member && !member.permissions.has(PermissionFlagsBits.ManageMessages)) {
        try {
          await message.delete();
          const warnCount = await autoWarn(message.guild, member, "Envio de link não permitido");
          const warnMsg = await message.channel.send(`⚠️ ${message.author}, links não são permitidos! (Aviso ${warnCount})`);
          setTimeout(() => warnMsg.delete().catch(() => {}), 5000);
          await sendModLog(message.guild, guildConfig,
            `🔗 **Anti-Link** | ${message.author.tag} tentou enviar um link em <#${message.channel.id}> (Aviso ${warnCount})`
          );
        } catch (e) {}
        return;
      }
    }
  }
  
  // Anti-Palavrões
  if (guildConfig.antiBadWords && !modIgnored) {
    const badWords = ["porra", "caralho", "merda", "foda", "pqp", "vsf", "fdp", "puta", "viado", "arrombado", "cuzão", "buceta", "piroca"];
    const lowerContent = message.content.toLowerCase();
    const hasBadWord = badWords.some(word => lowerContent.includes(word));
    
    if (hasBadWord) {
      const member = message.member;
      if (member && !member.permissions.has(PermissionFlagsBits.ManageMessages)) {
        try {
          await message.delete();
          const warnCount = await autoWarn(message.guild, member, "Uso de palavras ofensivas");
          const warnMsg = await message.channel.send(`⚠️ ${message.author}, palavras ofensivas não são permitidas! (Aviso ${warnCount})`);
          setTimeout(() => warnMsg.delete().catch(() => {}), 5000);
          await sendModLog(message.guild, guildConfig,
            `🤬 **Anti-Palavrões** | ${message.author.tag} usou palavras ofensivas em <#${message.channel.id}> (Aviso ${warnCount})`
          );
        } catch (e) {}
        return;
      }
    }
  }
  
  // Anti-Spam
  if (guildConfig.antiSpam && !modIgnored) {
    const member = message.member;
    if (member && !member.permissions.has(PermissionFlagsBits.ManageMessages)) {
      const key = `${message.guild.id}:${message.author.id}`;
      const now = Date.now();
      
      if (!spamTracker.has(key)) {
        spamTracker.set(key, []);
      }
      
      const timestamps = spamTracker.get(key);
      timestamps.push(now);
      
      // Keep only messages from last 5 seconds
      const recentMessages = timestamps.filter(t => now - t < 5000);
      spamTracker.set(key, recentMessages);
      
      // Use configurable spam limit
      const spamLimit = guildConfig.spamLimit || 5;
      if (recentMessages.length >= spamLimit) {
        const warnings = (spamWarnings.get(key) || 0) + 1;
        spamWarnings.set(key, warnings);
        
        try {
          await message.delete();
          
          if (warnings >= 3) {
            // Timeout user for 5 minutes after 3 warnings
            await member.timeout(5 * 60 * 1000, "Anti-spam: flood de mensagens");
            await message.channel.send(`🔇 ${message.author} foi silenciado por 5 minutos por spam.`);
            
            await sendModLog(message.guild, guildConfig,
              `🚫 **Anti-Spam** | ${message.author.tag} foi silenciado por spam em <#${message.channel.id}>`
            );
            
            spamWarnings.delete(key);
          } else {
            const warn = await message.channel.send(`⚠️ ${message.author}, pare de enviar mensagens tão rápido! (Aviso ${warnings}/3)`);
            setTimeout(() => warn.delete().catch(() => {}), 5000);
          }
        } catch (e) {}
        
        spamTracker.set(key, []);
        return;
      }
    }
  }
  
  // Pula análise de IA para tentativas de comando com prefixo
  const _botPrefix = (guildConfig.prefix || 'd.').toLowerCase();
  const _isCommandAttempt = message.content.toLowerCase().startsWith(_botPrefix) || message.content.toLowerCase().startsWith('d.');

  // IA: Detector de Toxicidade
  if (guildConfig.toxicityDetector && !aiIgnored && !_isCommandAttempt) {
    const member = message.member;
    if (member && !member.permissions.has(PermissionFlagsBits.ManageMessages)) {
      try {
        const result = await detectToxicity(message.content);
        
        if (result.toxic && result.score >= 70) {
          await message.delete();
          
          const severity = result.score >= 80 ? "alta" : "média";
          const warnCount = await autoWarn(message.guild, member, `Conteúdo tóxico detectado (${severity})`);
          const warnMsg = await message.channel.send(
            `⚠️ ${message.author}, sua mensagem foi removida por conteúdo tóxico (${severity}). (Aviso ${warnCount})`
          );
          setTimeout(() => warnMsg.delete().catch(() => {}), 5000);
          
          const embed = new EmbedBuilder()
            .setColor(result.score >= 80 ? 0xFF0000 : 0xFFA500)
            .setTitle("🧠 Toxicidade Detectada")
            .setThumbnail(message.author.displayAvatarURL({ dynamic: true }))
            .addFields(
              { name: "Usuário", value: message.author.tag, inline: true },
              { name: "Score", value: `${result.score}%`, inline: true },
              { name: "Severidade", value: severity, inline: true },
              { name: "Canal", value: `<#${message.channel.id}>`, inline: true },
              { name: "Avisos", value: `${warnCount}`, inline: true },
              { name: "Categorias", value: result.categories.join(", ") || "N/A" },
              { name: "Mensagem", value: message.content.substring(0, 1024) || "*Vazia*" }
            )
            .setFooter({ text: `ID: ${message.author.id}` })
            .setTimestamp();
          
          await sendAILog(message.guild, guildConfig, embed);
          return;
        }
      } catch (e) {
        console.error("Erro toxicidade:", e);
      }
    }
  }
  
  // IA: Filtro de Conteúdo
  if (guildConfig.contentFilter && !aiIgnored && !_isCommandAttempt) {
    const member = message.member;
    if (member && !member.permissions.has(PermissionFlagsBits.ManageMessages)) {
      try {
        const result = await filterContent(message.content);
        
        if (result.flagged && result.severity !== "baixa") {
          await message.delete();
          
          const flaggedCategories = Object.entries(result.categories)
            .filter(([_, v]) => v)
            .map(([k, _]) => k);

          const warnCount = await autoWarn(message.guild, member, `Conteúdo inapropriado (${result.severity})`);
          const warnMsg = await message.channel.send(
            `⚠️ ${message.author}, sua mensagem contém conteúdo inapropriado e foi removida. (Aviso ${warnCount})`
          );
          setTimeout(() => warnMsg.delete().catch(() => {}), 5000);
          
          const embed = new EmbedBuilder()
            .setColor(result.severity === "alta" ? 0xFF0000 : 0xFFA500)
            .setTitle("🔞 Conteúdo Inapropriado")
            .setThumbnail(message.author.displayAvatarURL({ dynamic: true }))
            .addFields(
              { name: "Usuário", value: message.author.tag, inline: true },
              { name: "Severidade", value: result.severity, inline: true },
              { name: "Canal", value: `<#${message.channel.id}>`, inline: true },
              { name: "Avisos", value: `${warnCount}`, inline: true },
              { name: "Categorias", value: flaggedCategories.join(", ") || "N/A" },
              { name: "Mensagem", value: message.content.substring(0, 1024) || "*Vazia*" }
            )
            .setFooter({ text: `ID: ${message.author.id}` })
            .setTimestamp();
          
          await sendAILog(message.guild, guildConfig, embed);
          return;
        }
      } catch (e) {
        console.error("Erro filtro:", e);
      }
    }
  }
});

// XP System with Level Up
const TITLES = {
  1: "Iniciante",
  20: "Aprendiz",
  40: "Experiente",
  70: "Veterano",
  90: "Mestre",
  110: "Grão-Mestre",
  140: "Lendário",
  200: "Mítico"
};

function getTitle(level) {
  let title = "Iniciante";
  for (const [lvl, t] of Object.entries(TITLES)) {
    if (level >= parseInt(lvl)) title = t;
  }
  return title;
}

function xpForLevel(level) {
  return level * 100;
}

const AFK_FILE = "./afk.json";
let afkCache = null;

function loadAFKData() {
  if (afkCache !== null) return afkCache;
  if (!fs.existsSync(AFK_FILE)) {
    afkCache = {};
    return afkCache;
  }
  try { 
    const content = fs.readFileSync(AFK_FILE, "utf8");
    afkCache = content ? JSON.parse(content) : {};
  } catch (e) { 
    afkCache = {}; 
  }
  return afkCache;
}

function saveAFKData(data) {
  afkCache = data;
  try {
    fs.writeFileSync(AFK_FILE, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error("Erro ao salvar AFK:", e);
  }
}

// ===============================
// 📝 COMANDOS COM PREFIXO (Adaptador Universal)
// ===============================

// Aliases para comandos (nome prefixo -> nome slash)
const commandAliases = {
  saldo: "balance",
  nivel: "rank",
  ranking: "top",
  enviar: "pay",
  transferir: "pay",
  pagar: "pay",
  info: "botinfo",
  usuario: "userinfo",
  servidor: "serverinfo",
  limpar: "clear",
  banir: "ban",
  expulsar: "kick",
  silenciar: "mute",
  avatar: "avatar",
  banner: "banner",
  loteria: "loteria",
  apostar: "apostar",
  perfil: "profile",
  historia: "historia",
  clima: "clima",
  moeda: "moeda",
  dado: "dado",
  enquete: "enquete",
  casamento: "casamento",
  abraco: "abraco",
  beijar: "beijar",
  tapa: "tapa",
  ship: "ship",
  "8ball": "8ball",
  afk: "afk",
  lembrete: "lembrete",
  meme: "meme",
  calcular: "calcular",
  sobremim: "sobremim",
  presente: "presente",
  rankglobal: "rankglobal",
  warns: "warns",
  warn: "warn",
  cacaniqueis: "slots",
  "caça-níqueis": "slots",
  slot: "slots",
  roulette: "roleta",
  bj: "blackjack",
  vinte1: "blackjack",
  "21": "blackjack",
  minas: "mines",
  foguete: "crash",
  fogueiro: "crash"
};

// Comandos que NÃO devem funcionar com prefixo (usam UI interativa complexa ou subcommands)
const excludedFromPrefix = ["ticket", "atendimento", "painel", "reload"];

// Cria um "fake interaction" a partir de uma mensagem
function createFakeInteraction(message, args, command) {
  let replied = false;
  let deferred = false;
  let replyMessage = null;
  
  // Parser de opções baseado nos argumentos
  const parsedOptions = {};
  const commandOptions = command.data?.options || [];
  
  // Parse argumentos baseado no tipo de opção
  let argIndex = 0;
  for (const opt of commandOptions) {
    if (argIndex >= args.length) break;
    const arg = args[argIndex];
    
    if (opt.type === 6) { // USER
      const mention = message.mentions.users.first();
      if (mention) {
        parsedOptions[opt.name] = mention;
        argIndex++;
      }
    } else if (opt.type === 4) { // INTEGER
      const num = parseInt(arg);
      if (!isNaN(num)) {
        parsedOptions[opt.name] = num;
        argIndex++;
      }
    } else if (opt.type === 3) { // STRING
      if (opt.name === "tema" || opt.name === "mensagem" || opt.name === "bio" || opt.name === "motivo" || opt.name === "reason" || opt.name === "pergunta" || opt.name === "texto" || opt.name === "expressao") {
        parsedOptions[opt.name] = args.slice(argIndex).join(" ");
        break;
      } else {
        parsedOptions[opt.name] = arg;
        argIndex++;
      }
    } else if (opt.type === 7) { // CHANNEL
      const channelMention = message.mentions.channels.first();
      if (channelMention) {
        parsedOptions[opt.name] = channelMention;
        argIndex++;
      }
    } else if (opt.type === 8) { // ROLE
      const roleMention = message.mentions.roles.first();
      if (roleMention) {
        parsedOptions[opt.name] = roleMention;
        argIndex++;
      }
    } else {
      parsedOptions[opt.name] = arg;
      argIndex++;
    }
  }
  
  return {
    user: message.author,
    member: message.member,
    guild: message.guild,
    channel: message.channel,
    client: message.client,
    createdTimestamp: message.createdTimestamp,
    replied,
    deferred,
    _isPrefix: true,
    _rawArgs: args,
    
    options: {
      getUser: (name) => parsedOptions[name] || null,
      getMember: (name) => {
        const user = parsedOptions[name];
        return user ? message.guild.members.cache.get(user.id) : null;
      },
      getInteger: (name) => parsedOptions[name] ?? null,
      getString: (name) => parsedOptions[name] ?? null,
      getChannel: (name) => parsedOptions[name] || null,
      getRole: (name) => parsedOptions[name] || null,
      getBoolean: (name) => parsedOptions[name] ?? null,
      getNumber: (name) => parsedOptions[name] ?? null,
      getSubcommand: () => null,
      get: (name) => ({ value: parsedOptions[name] })
    },
    
    async reply(content) {
      if (replied) return replyMessage;
      replied = true;
      
      if (typeof content === "string") {
        replyMessage = await message.reply(content);
      } else {
        const { ephemeral, ...rest } = content;
        replyMessage = await message.reply(rest);
      }
      return replyMessage;
    },
    
    async deferReply(options) {
      if (deferred || replied) return;
      deferred = true;
      replied = true;
      replyMessage = await message.reply("⏳ Processando...");
      return replyMessage;
    },
    
    async editReply(content) {
      if (replyMessage) {
        if (typeof content === "string") {
          return await replyMessage.edit(content);
        } else {
          return await replyMessage.edit(content);
        }
      } else {
        return await this.reply(content);
      }
    },
    
    async followUp(content) {
      if (typeof content === "string") {
        return await message.channel.send(content);
      } else {
        const { ephemeral, ...rest } = content;
        return await message.channel.send(rest);
      }
    },
    
    async deleteReply() {
      if (replyMessage) {
        try { await replyMessage.delete(); } catch (e) {}
      }
    },
    
    isCommand: () => true,
    isChatInputCommand: () => true,
    isButton: () => false,
    isSelectMenu: () => false,
    isContextMenuCommand: () => false
  };
}

// ===== URL do Dashboard =====
function getDashboardURL() {
  const domain = process.env.REPLIT_DOMAINS?.split(',')[0];
  return domain ? `https://${domain}` : null;
}

// Comandos especiais só para prefixo
const prefixOnlyCommands = {
  ping: {
    execute: async (message) => {
      const latency = Date.now() - message.createdTimestamp;
      await message.reply(`🏓 Pong! Latência: **${latency}ms**`);
    }
  },
  daily: {
    execute: async (message) => {
      const userId = message.author.id;
      const dashURL = getDashboardURL();

      // Verifica cooldown
      let lastDaily = 0;
      try {
        const userData = getUser(userId);
        lastDaily = userData.lastDaily || 0;
      } catch (e) {}

      const now = Date.now();
      const cooldown = 24 * 60 * 60 * 1000;
      const diff = now - lastDaily;
      const onCooldown = diff < cooldown;

      // Monta embed
      const embed = new EmbedBuilder()
        .setColor(onCooldown ? 0x5865F2 : 0x57F287)
        .setAuthor({
          name: `Daily de ${message.author.username}`,
          iconURL: message.author.displayAvatarURL({ dynamic: true })
        })
        .setThumbnail(message.client.user.displayAvatarURL());

      if (onCooldown) {
        const remaining = cooldown - diff;
        const hours = Math.floor(remaining / 3600000);
        const mins = Math.floor((remaining % 3600000) / 60000);
        const timeStr = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;

        embed
          .setTitle("⏳ Daily já coletado!")
          .setDescription(
            `Você já coletou seu daily hoje, **${message.author.username}**!\n\n` +
            `> ⏰ Disponível novamente em **${timeStr}**`
          );
      } else {
        embed
          .setTitle("🎁 Daily disponível!")
          .setDescription(
            `Seu daily está disponível, **${message.author.username}**!\n\n` +
            `> 💰 Ganhe entre **500 e 1000 Noxis** ao coletar\n` +
            `> ⭐ Assinantes Premium recebem **3x mais!**\n\n` +
            `Clique no botão abaixo para acessar o dashboard e resgatar sua recompensa:`
          );
      }

      embed
        .setFooter({ text: "Denoxis Bot • Reset diário às 24h do horário da coleta" })
        .setTimestamp();

      const row = new ActionRowBuilder();

      if (dashURL) {
        row.addComponents(
          new ButtonBuilder()
            .setLabel(onCooldown ? "Ver Dashboard" : "🎁 Coletar Daily")
            .setStyle(ButtonStyle.Link)
            .setURL(dashURL)
        );
      }

      await message.reply({
        embeds: [embed],
        ...(dashURL ? { components: [row] } : {})
      });
    }
  },
  ajuda: {
    execute: async (message) => {
      const guildConfig = getGuildConfig(message.guild.id);
      const prefix = guildConfig.prefix || 'd.';
      await message.reply(
        `**Comandos com Prefixo (${prefix})**\n\n` +
        `📌 **Básicos:** \`ping\`, \`ajuda\`, \`botinfo\`\n` +
        `💰 **Economia:** \`balance\`, \`pay\`, \`loteria\`, \`apostar\`\n` +
        `📊 **Ranking:** \`rank\`, \`leaderboard\`, \`rankglobal\`\n` +
        `👤 **Perfil:** \`profile\`, \`avatar\`, \`banner\`, \`userinfo\`\n` +
        `🎮 **Diversão:** \`8ball\`, \`moeda\`, \`dado\`, \`meme\`, \`historia\`\n` +
        `💕 **Social:** \`abraco\`, \`beijar\`, \`tapa\`, \`ship\`, \`casamento\`\n` +
        `🛡️ **Moderação:** \`ban\`, \`kick\`, \`mute\`, \`warn\`, \`clear\`\n` +
        `⚙️ **Utilidades:** \`clima\`, \`calcular\`, \`lembrete\`, \`afk\`\n\n` +
        `💡 Todos os comandos de barra (/) funcionam com prefixo!`
      );
    }
  }
};

client.on("messageCreate", async (message) => {
  if (message.author.bot || !message.guild) return;
  
  // Handler de comandos com prefixo
  const prefixConfig = getGuildConfig(message.guild.id);
  const prefix = prefixConfig.prefix || 'd.';
  
  if (message.content.toLowerCase().startsWith(prefix.toLowerCase())) {
    const args = message.content.slice(prefix.length).trim().split(/ +/);
    let commandName = args.shift().toLowerCase();
    
    // Primeiro verifica comandos especiais só para prefixo
    if (prefixOnlyCommands[commandName]) {
      try {
        await prefixOnlyCommands[commandName].execute(message, args);
      } catch (error) {
        console.error("Erro no comando com prefixo:", error);
        await message.reply("❌ Ocorreu um erro ao executar este comando.").catch(() => {});
      }
      return;
    }
    
    // Resolve alias para nome do comando real
    const resolvedName = commandAliases[commandName] || commandName;
    
    // Verifica se comando está excluído
    if (excludedFromPrefix.includes(resolvedName)) {
      return;
    }

    // Evita duplicação se o comando já foi processado (ex: profile)
    if (message._commandProcessed) return;
    message._commandProcessed = true;
    
    // Busca comando na collection do client
    const slashCommand = client.commands?.get(resolvedName);
    
    if (slashCommand) {
      try {
        const userId = message.author.id;
        const username = message.author.tag;

        // === Watchdog: verificar ban + rate limit ===
        const watch = checkAndRecord(userId, username, resolvedName, true);

        if (!watch.allowed) {
          if (watch.reason === "banned") {
            return message.reply("🚫 Você foi bloqueado de usar este bot por violações de uso.").catch(() => {});
          }
          if (watch.reason === "rate_limit") {
            return message.reply("⚠️ Você está enviando comandos rápido demais. Aguarde alguns segundos.").catch(() => {});
          }
          return;
        }

        // Verifica se o usuário tem a permissão necessária para o comando
        const requiredPerms = slashCommand.data?.default_member_permissions;
        if (requiredPerms) {
          const hasPermission = message.member.permissions.has(BigInt(requiredPerms));
          if (!hasPermission) {
            return message.reply(`${getEmoji("error")} | Você não tem permissão para usar este comando.`).catch(() => {});
          }
        }

        const fakeInteraction = createFakeInteraction(message, args, slashCommand);
        await slashCommand.execute(fakeInteraction);
      } catch (error) {
        console.error("Erro ao executar comando via prefixo:", error);
        await message.reply("❌ Ocorreu um erro ao executar este comando.").catch(() => {});
      }
      return;
    }
  }
  
  // ===== RESPOSTA À MENÇÃO DO BOT =====
  const botMentionRegex = new RegExp(`^<@!?${message.client.user.id}>\\s*$`);
  if (botMentionRegex.test(message.content.trim())) {
    const guildConfig = getGuildConfig(message.guild.id);
    const prefix = guildConfig.prefix || 'd.';
    const dashURL = getDashboardURL();

    const mentionEmbed = new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({
        name: message.client.user.username,
        iconURL: message.client.user.displayAvatarURL()
      })
      .setDescription(
        `Olá, **${message.author.username}**! 👋\n\n` +
        `Sou o **Denoxis**, bot de suporte emocional, economia e diversão!\n\n` +
        `> 📌 Meu prefixo aqui é \`${prefix}\`\n` +
        `> 📖 Use \`${prefix}ajuda\` para ver os comandos\n` +
        `> 🎁 Use \`${prefix}daily\` para coletar sua recompensa diária\n` +
        `> 💬 Use \`/\` para ver todos os comandos de barra`
      )
      .setFooter({ text: "Denoxis Bot", iconURL: message.client.user.displayAvatarURL() })
      .setTimestamp();

    const row = new ActionRowBuilder();
    if (dashURL) {
      row.addComponents(
        new ButtonBuilder()
          .setLabel("🌐 Acessar Dashboard")
          .setStyle(ButtonStyle.Link)
          .setURL(dashURL),
        new ButtonBuilder()
          .setLabel("🎁 Coletar Daily")
          .setStyle(ButtonStyle.Link)
          .setURL(dashURL)
      );
    }

    await message.reply({
      embeds: [mentionEmbed],
      ...(dashURL ? { components: [row] } : {})
    }).catch(() => {});
    return;
  }

  const afkData = loadAFKData();
  
  if (afkData[message.author.id]) {
    delete afkData[message.author.id];
    saveAFKData(afkData);
    const welcome = await message.reply(`👋 Bem-vindo de volta, **${message.author.username}**! Seu status AFK foi removido.`);
    setTimeout(() => welcome.delete().catch(() => {}), 5000);
  }
  
  if (message.mentions.users.size > 0) {
    for (const [userId, user] of message.mentions.users) {
      if (afkData[userId]) {
        const afkInfo = afkData[userId];
        const timeAgo = Math.floor((Date.now() - afkInfo.timestamp) / 60000);
        const timeText = timeAgo < 1 ? "agora mesmo" : timeAgo < 60 ? `${timeAgo}m atrás` : `${Math.floor(timeAgo / 60)}h atrás`;
        await message.reply(`💤 **${user.username}** está AFK: ${afkInfo.reason} (${timeText})`);
      }
    }
  }
  
  try {
    trackMessage(message.guild.id, message.author.id, message.channel.name);
  } catch (e) {}
  
  const guildConfig = getGuildConfig(message.guild.id);
  if (guildConfig.xpAtivo === false) return;

  const key = `${message.guild.id}:${message.author.id}`;
  const now = Date.now();
  if (now - (xpCooldown.get(key) || 0) < 30000) return;
  xpCooldown.set(key, now);

  const db = loadXP();
  if (!db[message.guild.id]) db[message.guild.id] = {};
  if (!db[message.guild.id][message.author.id]) {
    db[message.guild.id][message.author.id] = { xp: 0, level: 1 };
  }
  
  const userData = db[message.guild.id][message.author.id];
  userData.username = message.author.username;
  userData.avatarURL = message.author.displayAvatarURL({ format: 'png', size: 128 });

  const xpBase = guildConfig.xpBase || 15;
  const multiplier = guildConfig.xpMultiplier || 1;
  const userId = message.author.id;
  const cachedSub = subCache.get(userId);
  let subMultiplier = 1;
  if (cachedSub && cachedSub.expiry > Date.now()) {
    subMultiplier = cachedSub.active ? 1.5 : 1;
  } else {
    const sub = await getActiveSubscription(userId).catch(() => null);
    const active = !!sub;
    subCache.set(userId, { active, expiry: Date.now() + 10 * 60 * 1000 });
    subMultiplier = active ? 1.5 : 1;
  }
  const xpGain = Math.floor(xpBase * multiplier * subMultiplier);
  const oldLevel = userData.level;
  userData.xp += xpGain;
  
  // Check level up
  while (userData.xp >= xpForLevel(userData.level)) {
    userData.level++;
  }
  
  saveXP(db);
  
  // Level up notification
  if (userData.level > oldLevel && guildConfig.levelNotify !== false) {
    const title = getTitle(userData.level);
    let levelMsg = guildConfig.levelUpMessage || "Parabéns {user}! Você subiu para o **nível {level}**! 🎉";
    levelMsg = levelMsg
      .replace(/{user}/g, `<@${message.author.id}>`)
      .replace(/{level}/g, userData.level)
      .replace(/{title}/g, title);
    
    try {
      const channelId = guildConfig.levelUpChannel;
      const targetChannel = channelId 
        ? message.guild.channels.cache.get(channelId) 
        : message.channel;
      
      if (targetChannel) {
        await targetChannel.send(levelMsg);
      }
    } catch (e) {}
  }
});

// ===============================
// 👋 BOAS-VINDAS E DESPEDIDA
// ===============================
client.on("guildMemberAdd", async (member) => {
  const guildConfig = getGuildConfig(member.guild.id);
  
  // Log de entrada
  const joinLogChannelId = guildConfig.logChannelGeneral || guildConfig.logChannel;
  if (guildConfig.logJoin && joinLogChannelId) {
    const { EmbedBuilder } = require("discord.js");
    const embed = new EmbedBuilder()
      .setColor(0x4ADE80)
      .setTitle("📥 Membro Entrou")
      .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
      .addFields(
        { name: "Usuário", value: `${member.user.tag}`, inline: true },
        { name: "ID", value: member.id, inline: true },
        { name: "Conta criada", value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true },
        { name: "Membros", value: `${member.guild.memberCount}`, inline: true }
      )
      .setFooter({ text: `ID: ${member.id}` })
      .setTimestamp();
    
    const logChannel = member.guild.channels.cache.get(joinLogChannelId);
    if (logChannel) {
      try {
        await logChannel.send({ embeds: [embed] });
      } catch (e) {}
    }
  }
  
  // Auto-Role
  if (guildConfig.autoRoleAtivo && guildConfig.autoRoleId) {
    try {
      const role = member.guild.roles.cache.get(guildConfig.autoRoleId);
      if (role) {
        await member.roles.add(role);
      }
    } catch (e) {
      console.error("Erro ao adicionar auto-role:", e);
    }
  }
  
  // Boas-vindas
  if (!guildConfig.welcomeAtivo || !guildConfig.welcomeChannel) return;
  
  const channel = member.guild.channels.cache.get(guildConfig.welcomeChannel);
  if (!channel) return;
  
  let message = guildConfig.welcomeMessage || "Bem-vindo ao {server}, {user}!";
  message = message
    .replace(/{user}/g, `<@${member.id}>`)
    .replace(/{username}/g, member.user.username)
    .replace(/{server}/g, member.guild.name)
    .replace(/{memberCount}/g, member.guild.memberCount);
  
  try {
    await channel.send(message);
  } catch (e) {
    console.error("Erro ao enviar boas-vindas:", e);
  }
});

client.on("guildMemberRemove", async (member) => {
  const guildConfig = getGuildConfig(member.guild.id);
  
  // Log de saída
  const leaveLogChannelId = guildConfig.logChannelGeneral || guildConfig.logChannel;
  if (guildConfig.logJoin && leaveLogChannelId) {
    const { EmbedBuilder } = require("discord.js");
    const embed = new EmbedBuilder()
      .setColor(0xF87171)
      .setTitle("📤 Membro Saiu")
      .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
      .addFields(
        { name: "Usuário", value: `${member.user.tag}`, inline: true },
        { name: "ID", value: member.id, inline: true },
        { name: "Membros", value: `${member.guild.memberCount}`, inline: true }
      )
      .setFooter({ text: `ID: ${member.id}` })
      .setTimestamp();
    
    const logChannel = member.guild.channels.cache.get(leaveLogChannelId);
    if (logChannel) {
      try {
        await logChannel.send({ embeds: [embed] });
      } catch (e) {}
    }
  }
  
  if (!guildConfig.goodbyeAtivo || !guildConfig.welcomeChannel) return;
  
  const channel = member.guild.channels.cache.get(guildConfig.welcomeChannel);
  if (!channel) return;
  
  let message = guildConfig.goodbyeMessage || "{username} saiu do servidor...";
  message = message
    .replace(/{username}/g, member.user.username)
    .replace(/{server}/g, member.guild.name)
    .replace(/{memberCount}/g, member.guild.memberCount);
  
  try {
    await channel.send(message);
  } catch (e) {
    console.error("Erro ao enviar despedida:", e);
  }
});

// ===============================
// 🧠 ATENDIMENTO EMOCIONAL
// ===============================
const conversations = new Map();
const ticketTimeouts = new Map();

const palavrasRisco = [
  "quero morrer",
  "me matar",
  "suicídio",
  "não aguento mais",
  "me machucar"
];

function scheduleAutoClose(channel, guildConfig) {
  if (ticketTimeouts.has(channel.id)) {
    clearTimeout(ticketTimeouts.get(channel.id));
    ticketTimeouts.delete(channel.id);
  }

  const timeout = setTimeout(async () => {
    try {
      const history = conversations.get(channel.id);
      const summary = await generateEmotionalSummary(history);

      const logChannelId =
        guildConfig.logChannel || STAFF_LOG_CHANNEL_ID;

      const log = channel.guild.channels.cache.get(logChannelId);
      if (summary && log) {
        await log.send(
          `🧠 **Resumo emocional (auto-fechado)** — ${channel.name}\n\n` +
          "```" + summary + "```"
        );
      }

      conversations.delete(channel.id);
      await channel.delete();
    } catch (err) {
      console.error("Erro auto-fechar:", err);
    }
  }, (guildConfig.autoCloseTime || 15) * 60 * 1000);

  ticketTimeouts.set(channel.id, timeout);
}

// ===============================
// 🤖 IA RESPONDE
// ===============================
client.on("messageCreate", async (message) => {
  if (
    message.author.bot ||
    !message.guild ||
    !message.channel.name?.startsWith("atendimento-") ||
    message.content.length < 2
  ) return;

  const config = loadConfig();
  const guildConfig = config[message.guild.id] || config.default;

  if (!guildConfig.atendimentoAtivo) return;

  scheduleAutoClose(message.channel, guildConfig);

  if (!conversations.has(message.channel.id)) {
    conversations.set(message.channel.id, []);
  }

  const texto = message.content.toLowerCase();
  if (palavrasRisco.some(p => texto.includes(p))) {
    return message.channel.send(
      "💙 Sinto muito que você esteja passando por isso.\n\n" +
      "📞 **CVV – 188 (24h)**\n🌐 https://www.cvv.org.br"
    );
  }

  const history = conversations.get(message.channel.id);
  history.push({ role: "user", content: message.content });
  if (history.length > 12) history.shift();

  const reply = await psychologistReply(message.content, history);
  history.push({ role: "assistant", content: reply });

  await message.channel.send(reply);
});

// ===============================
// 🎉 SORTEIO - FINALIZAR
// ===============================
async function endGiveaway(giveawayId) {
  try {
    const sorteioCmd = require("./commands/sorteio");
    const { loadGiveaways, saveGiveaways } = sorteioCmd;
    
    const giveaways = loadGiveaways();
    const giveaway = giveaways[giveawayId];
    
    if (!giveaway || giveaway.ended) return;
    
    giveaway.ended = true;
    saveGiveaways(giveaways);
    
    const guild = client.guilds.cache.get(giveaway.guildId);
    if (!guild) return;
    
    const channel = guild.channels.cache.get(giveaway.channelId);
    if (!channel) return;
    
    let message;
    try {
      message = await channel.messages.fetch(giveaway.messageId);
    } catch (e) { return; }
    
    const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
    
    if (giveaway.participantes.length === 0) {
      const embed = new EmbedBuilder()
        .setColor(0x808080)
        .setTitle("🎉 SORTEIO ENCERRADO")
        .setDescription(`**${giveaway.premio}**\n\n❌ Nenhum participante!`)
        .setFooter({ text: "Sorteio sem vencedores" })
        .setTimestamp();
      
      await message.edit({ embeds: [embed], components: [] });
      return;
    }
    
    const shuffled = [...giveaway.participantes].sort(() => Math.random() - 0.5);
    const winners = shuffled.slice(0, Math.min(giveaway.vencedores, shuffled.length));
    
    const winnerMentions = winners.map(id => `<@${id}>`).join(", ");
    
    const embed = new EmbedBuilder()
      .setColor(0xFFD700)
      .setTitle("🎉 SORTEIO ENCERRADO")
      .setDescription(`**${giveaway.premio}**\n\n🏆 **Vencedor${winners.length > 1 ? "es" : ""}:** ${winnerMentions}`)
      .addFields(
        { name: "🎫 Total de participantes", value: `${giveaway.participantes.length}`, inline: true }
      )
      .setFooter({ text: `Parabéns aos vencedores!` })
      .setTimestamp();
    
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`giveaway_reroll_${giveawayId}`)
        .setLabel("🔄 Re-sortear")
        .setStyle(ButtonStyle.Primary)
    );
    
    await message.edit({ embeds: [embed], components: [row] });
    await channel.send(`🎉 Parabéns ${winnerMentions}! Vocês ganharam **${giveaway.premio}**!`);
  } catch (e) {
    console.error("Erro ao finalizar sorteio:", e);
  }
}

// ===============================
// 📌 SLASH COMMANDS
// ===============================
client.commands = new Collection();

function loadCommands(dir) {
  for (const file of fs.readdirSync(dir)) {
    const full = path.join(dir, file);
    if (fs.lstatSync(full).isDirectory()) loadCommands(full);
    else if (file.endsWith(".js")) {
      const cmd = require(full);
      if (cmd?.data?.name && !cmd.disabled) client.commands.set(cmd.data.name, cmd);
    }
  }
}

loadCommands(path.join(__dirname, "commands"));

// ===============================
// 🔊 VOICE STATE TRACKING
// ===============================
client.on("voiceStateUpdate", (oldState, newState) => {
  try {
    handleVoiceStateUpdate(oldState, newState);
  } catch (e) {}
});

// ===============================
// 🎯 INTERACTIONS
// ===============================
client.on("interactionCreate", async (interaction) => {
  try {
    // SLASH
    if (interaction.isChatInputCommand()) {
      const cmd = client.commands.get(interaction.commandName);
      if (!cmd) return;

      const userId = interaction.user.id;
      const username = interaction.user.tag;
      const cmdName = interaction.commandName;

      // === Verificar se o usuário tem permissão (para comandos com permissão mínima) ===
      const requiredPerms = cmd.data?.default_member_permissions;
      let hasPermission = true;
      if (requiredPerms && interaction.guild && interaction.member) {
        hasPermission = interaction.member.permissions.has(BigInt(requiredPerms));
      }

      // === Watchdog: rate limit + padrões suspeitos ===
      const watch = checkAndRecord(userId, username, cmdName, hasPermission);

      if (!watch.allowed) {
        if (watch.reason === "banned") {
          return interaction.reply({
            content: "🚫 Você foi bloqueado de usar este bot por violações de uso.",
            ephemeral: true
          }).catch(() => {});
        }
        if (watch.reason === "rate_limit") {
          return interaction.reply({
            content: "⚠️ Você está usando comandos rápido demais. Aguarde alguns segundos.",
            ephemeral: true
          }).catch(() => {});
        }
        return;
      }

      // === Verificar assédio em comandos sociais ===
      const SOCIAL_CMDS = ["abraco", "beijar", "tapa", "ship", "casamento"];
      if (SOCIAL_CMDS.includes(cmdName)) {
        const targetOpt = interaction.options.getUser("usuário") || interaction.options.getUser("user");
        if (targetOpt) checkHarassment(userId, username, targetOpt.id);
      }

      await cmd.execute(interaction);
      return;
    }

    // ABRIR ATENDIMENTO
    if (
      interaction.isButton() &&
      interaction.customId === "abrir_ticket_atendimento"
    ) {
      await interaction.deferReply({ ephemeral: true });

      const config = loadConfig();
      const guildConfig =
        config[interaction.guild.id] || config.default;

      if (!guildConfig.atendimentoAtivo) {
        return interaction.editReply({
          content: "❌ Atendimento desativado neste servidor."
        });
      }

      const existing = interaction.guild.channels.cache.find(
        c => c.name === `atendimento-${interaction.user.id}`
      );
      if (existing) {
        return interaction.editReply({
          content: "❌ Você já tem um atendimento aberto."
        });
      }

      const channel = await interaction.guild.channels.create({
        name: `atendimento-${interaction.user.id}`,
        type: ChannelType.GuildText,
        permissionOverwrites: [
          { id: interaction.guild.roles.everyone, deny: [PermissionFlagsBits.ViewChannel] },
          { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
          { id: client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }
        ]
      });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId("fechar_ticket")
          .setLabel("🔒 Fechar atendimento")
          .setStyle(ButtonStyle.Danger)
      );

      conversations.set(channel.id, []);
      scheduleAutoClose(channel, guildConfig);

      let ticketMessage = guildConfig.ticketOpenMessage || 
        "💙 Olá {user}, este é seu atendimento privado.\n⚠️ *Não substituo um profissional de saúde mental.*";
      ticketMessage = ticketMessage.replace(/{user}/g, `${interaction.user}`);
      
      await channel.send({
        content: ticketMessage,
        components: [row]
      });

      await interaction.editReply({
        content: `✅ Atendimento criado: ${channel}`
      });
    }

    // FECHAR ATENDIMENTO
    if (
      interaction.isButton() &&
      interaction.customId === "fechar_ticket"
    ) {
      await interaction.reply({
        content: "🔒 Encerrando atendimento...",
        ephemeral: true
      });

      if (ticketTimeouts.has(interaction.channel.id)) {
        clearTimeout(ticketTimeouts.get(interaction.channel.id));
        ticketTimeouts.delete(interaction.channel.id);
      }

      const config = loadConfig();
      const guildConfig = config[interaction.guild.id] || config.default;
      const history = conversations.get(interaction.channel.id);
      
      if (history && history.length > 0) {
        try {
          const summary = await generateEmotionalSummary(history);
          const logChannelId = guildConfig.logChannel || STAFF_LOG_CHANNEL_ID;
          const logChannel = interaction.guild.channels.cache.get(logChannelId);
          
          if (summary && logChannel) {
            await logChannel.send(
              `🧠 **Resumo emocional (fechado manualmente)** — ${interaction.channel.name}\n\n` +
              "```" + summary + "```"
            );
          }
        } catch (err) {
          console.error("Erro ao gerar resumo:", err);
        }
      }

      setTimeout(async () => {
        conversations.delete(interaction.channel.id);
        await interaction.channel.delete();
      }, 3000);
    }

    // NAVEGAÇÃO DO RANKING TOP
    if (interaction.isButton() && interaction.customId.startsWith("top_")) {
      const parts = interaction.customId.split("_");
      const action = parts[1];
      const currentPage = parseInt(parts[2]);
      const newPage = action === "prev" ? currentPage - 1 : currentPage + 1;
      const topCommand = client.commands.get("top");
      if (topCommand && topCommand.handlePagination) {
        await topCommand.handlePagination(interaction, newPage);
      }
      return;
    }

    // BOTÕES DO BLACKJACK
    if (interaction.isButton() && interaction.customId.startsWith("bj_")) {
      const bjCommand = client.commands.get("blackjack");
      if (bjCommand && bjCommand.handleButton) {
        await bjCommand.handleButton(interaction);
      }
      return;
    }

    // BOTÕES DE CONFIRMAÇÃO DE MODERAÇÃO (ban, kick, mute)
    if (interaction.isButton() && interaction.customId.startsWith("modconfirm_")) {
      // Formato: modconfirm_{type}_{moderatorId}_{timestamp}_{action}
      const parts = interaction.customId.split("_");
      // parts: ["modconfirm", type, moderatorId, timestamp, action]
      const action = parts[parts.length - 1]; // "confirm" ou "cancel"
      const confirmId = parts.slice(0, -1).join("_"); // tudo exceto o último
      const type = parts[1]; // "ban", "kick", "mute"

      // Só o moderador que iniciou pode confirmar
      const moderatorId = parts[2];
      if (interaction.user.id !== moderatorId) {
        return interaction.reply({ content: "❌ Apenas o moderador que iniciou esta ação pode confirmar.", ephemeral: true });
      }

      const cmdName = type; // "ban", "kick" ou "mute"
      const cmd = client.commands.get(cmdName);
      if (cmd && cmd.handleButton) {
        await cmd.handleButton(interaction, confirmId, action);
      }
      return;
    }

    // BOTÕES DO MINES
    if (interaction.isButton() && interaction.customId.startsWith("mines_")) {
      const minesCommand = client.commands.get("mines");
      if (minesCommand && minesCommand.handleButton) {
        await minesCommand.handleButton(interaction);
      }
      return;
    }

    // BOTÕES DO CRASH
    if (interaction.isButton() && interaction.customId === "crash_cashout") {
      const crashCommand = client.commands.get("crash");
      if (crashCommand && crashCommand.handleButton) {
        await crashCommand.handleButton(interaction);
      }
      return;
    }

    // BOTÕES DO RPG
    if (interaction.isButton() && interaction.customId.startsWith("rpg_")) {
      const rpgCommand = client.commands.get("rpg");
      if (rpgCommand && rpgCommand.handleButton) {
        await rpgCommand.handleButton(interaction);
      }
      return;
    }

    // BOTÕES DO VIP (desativado)
    if (interaction.isButton() && (interaction.customId.startsWith("vip_buy_") || interaction.customId.startsWith("vip_close_ticket_"))) {
      await interaction.reply({ content: "❌ O sistema VIP está temporariamente desativado.", ephemeral: true });
      return;
    }

    // BOTÕES DO VIPCONFIG (admin)
    if (interaction.isButton() && interaction.customId.startsWith("vipconfig_")) {
      const vipconfigCmd = client.commands.get("vipconfig");
      if (vipconfigCmd && vipconfigCmd.handleButton) {
        await vipconfigCmd.handleButton(interaction);
      }
      return;
    }

    // BOTÕES DO MEUVIP (usuário)
    if (interaction.isButton() && interaction.customId.startsWith("meuvip_")) {
      const meuvipCmd = client.commands.get("meuvip");
      if (meuvipCmd && meuvipCmd.handleButton) {
        await meuvipCmd.handleButton(interaction);
      }
      return;
    }

    // SELECT MENUS DO RPG
    if (interaction.isStringSelectMenu() && interaction.customId.startsWith("rpg_")) {
      const rpgCommand = client.commands.get("rpg");
      if (rpgCommand && rpgCommand.handleSelectMenu) {
        await rpgCommand.handleSelectMenu(interaction);
      }
      return;
    }

    // SELECT MENUS DO VIPCONFIG
    if (interaction.isStringSelectMenu() && interaction.customId.startsWith("vipconfig_select_")) {
      const vipconfigCmd = client.commands.get("vipconfig");
      if (vipconfigCmd && vipconfigCmd.handleSelect) {
        await vipconfigCmd.handleSelect(interaction);
      }
      return;
    }

    // SELECT MENUS DO MEUVIP
    if (interaction.isStringSelectMenu() && interaction.customId.startsWith("meuvip_select_")) {
      const meuvipCmd = client.commands.get("meuvip");
      if (meuvipCmd && meuvipCmd.handleSelect) {
        await meuvipCmd.handleSelect(interaction);
      }
      return;
    }

    // NAVEGAÇÃO DO RANKING RANK
    if (interaction.isButton() && interaction.customId.startsWith("rank_")) {
      const parts = interaction.customId.split("_");
      const action = parts[1];
      const currentPage = parseInt(parts[2]);
      
      const newPage = action === "prev" ? currentPage - 1 : currentPage + 1;
      
      const rankCommand = client.commands.get("rank");
      if (rankCommand && rankCommand.handlePagination) {
        await rankCommand.handlePagination(interaction, newPage);
      }
      return;
    }

    // SORTEIO - CONFIGURAÇÃO
    if (interaction.isButton() && interaction.customId.startsWith("giveaway_")) {
      const sorteioCmd = client.commands.get("sorteio");
      if (!sorteioCmd) return;
      
      const { giveawayDrafts, loadGiveaways, saveGiveaways } = sorteioCmd;
      const draft = giveawayDrafts.get(interaction.user.id);
      const action = interaction.customId.replace("giveaway_", "");
      
      if (action === "premio") {
        const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require("discord.js");
        const modal = new ModalBuilder()
          .setCustomId("giveaway_modal_premio")
          .setTitle("🎁 Definir Prêmio");
        
        const input = new TextInputBuilder()
          .setCustomId("premio_input")
          .setLabel("Qual é o prêmio?")
          .setStyle(TextInputStyle.Short)
          .setPlaceholder("Ex: Nitro, VIP, Robux...")
          .setRequired(true)
          .setMaxLength(100);
        
        modal.addComponents(new ActionRowBuilder().addComponents(input));
        await interaction.showModal(modal);
        return;
      }
      
      if (action === "duracao") {
        const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require("discord.js");
        const modal = new ModalBuilder()
          .setCustomId("giveaway_modal_duracao")
          .setTitle("⏱️ Definir Duração");
        
        const input = new TextInputBuilder()
          .setCustomId("duracao_input")
          .setLabel("Duração em minutos")
          .setStyle(TextInputStyle.Short)
          .setPlaceholder("Ex: 60 (1 hora), 1440 (1 dia)")
          .setRequired(true)
          .setMaxLength(10);
        
        modal.addComponents(new ActionRowBuilder().addComponents(input));
        await interaction.showModal(modal);
        return;
      }
      
      if (action === "vencedores") {
        const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require("discord.js");
        const modal = new ModalBuilder()
          .setCustomId("giveaway_modal_vencedores")
          .setTitle("👥 Quantidade de Vencedores");
        
        const input = new TextInputBuilder()
          .setCustomId("vencedores_input")
          .setLabel("Quantos vencedores?")
          .setStyle(TextInputStyle.Short)
          .setPlaceholder("Ex: 1, 2, 3...")
          .setRequired(true)
          .setMaxLength(2);
        
        modal.addComponents(new ActionRowBuilder().addComponents(input));
        await interaction.showModal(modal);
        return;
      }
      
      if (action === "requisito") {
        const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require("discord.js");
        const modal = new ModalBuilder()
          .setCustomId("giveaway_modal_requisito")
          .setTitle("📋 Requisito (Cargo)");
        
        const input = new TextInputBuilder()
          .setCustomId("requisito_input")
          .setLabel("ID do cargo necessário (ou deixe vazio)")
          .setStyle(TextInputStyle.Short)
          .setPlaceholder("Cole o ID do cargo ou deixe vazio")
          .setRequired(false)
          .setMaxLength(20);
        
        modal.addComponents(new ActionRowBuilder().addComponents(input));
        await interaction.showModal(modal);
        return;
      }
      
      if (action === "cor") {
        const { ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require("discord.js");
        const modal = new ModalBuilder()
          .setCustomId("giveaway_modal_cor")
          .setTitle("🎨 Cor do Embed");
        
        const input = new TextInputBuilder()
          .setCustomId("cor_input")
          .setLabel("Cor em HEX (ex: #FF5733)")
          .setStyle(TextInputStyle.Short)
          .setPlaceholder("#9B59B6")
          .setRequired(true)
          .setMaxLength(7);
        
        modal.addComponents(new ActionRowBuilder().addComponents(input));
        await interaction.showModal(modal);
        return;
      }
      
      if (action === "cancelar") {
        giveawayDrafts.delete(interaction.user.id);
        await interaction.update({ content: "❌ Sorteio cancelado.", embeds: [], components: [] });
        return;
      }
      
      if (action === "iniciar") {
        if (!draft) {
          return interaction.reply({ content: "❌ Configuração expirada. Use /sorteio novamente.", ephemeral: true });
        }
        
        const endTime = Date.now() + (draft.duracao * 60 * 1000);
        const giveawayId = `${interaction.guild.id}_${Date.now()}`;
        
        const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
        const embed = new EmbedBuilder()
          .setColor(draft.cor)
          .setTitle("🎉 SORTEIO")
          .setDescription(`**${draft.premio}**\n\nClique em 🎉 para participar!`)
          .addFields(
            { name: "⏰ Termina em", value: `<t:${Math.floor(endTime / 1000)}:R>`, inline: true },
            { name: "👥 Vencedores", value: `${draft.vencedores}`, inline: true },
            { name: "📋 Requisito", value: draft.requisito ? `<@&${draft.requisito}>` : "Nenhum", inline: true },
            { name: "🎫 Participantes", value: "0", inline: true }
          )
          .setFooter({ text: `ID: ${giveawayId} | Criado por ${interaction.user.tag}` })
          .setTimestamp();
        
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`giveaway_enter_${giveawayId}`)
            .setLabel("🎉 Participar")
            .setStyle(ButtonStyle.Success),
          new ButtonBuilder()
            .setCustomId(`giveaway_list_${giveawayId}`)
            .setLabel("👥 Ver Participantes")
            .setStyle(ButtonStyle.Secondary)
        );
        
        await interaction.update({ content: "✅ Sorteio iniciado!", embeds: [], components: [] });
        
        const msg = await interaction.channel.send({ embeds: [embed], components: [row] });
        
        const giveaways = loadGiveaways();
        giveaways[giveawayId] = {
          messageId: msg.id,
          channelId: msg.channel.id,
          guildId: interaction.guild.id,
          premio: draft.premio,
          vencedores: draft.vencedores,
          requisito: draft.requisito,
          cor: draft.cor,
          endTime: endTime,
          participantes: [],
          ended: false,
          hostId: interaction.user.id
        };
        saveGiveaways(giveaways);
        
        giveawayDrafts.delete(interaction.user.id);
        
        setTimeout(async () => {
          await endGiveaway(giveawayId);
        }, draft.duracao * 60 * 1000);
        
        return;
      }
      
      if (action.startsWith("enter_")) {
        const giveawayId = interaction.customId.replace("giveaway_enter_", "");
        const giveaways = loadGiveaways();
        const giveaway = giveaways[giveawayId];
        
        if (!giveaway || giveaway.ended) {
          return interaction.reply({ content: "❌ Este sorteio já terminou!", ephemeral: true });
        }
        
        if (giveaway.requisito) {
          const hasRole = interaction.member.roles.cache.has(giveaway.requisito);
          if (!hasRole) {
            return interaction.reply({ content: `❌ Você precisa do cargo <@&${giveaway.requisito}> para participar!`, ephemeral: true });
          }
        }
        
        if (giveaway.participantes.includes(interaction.user.id)) {
          return interaction.reply({ content: "❌ Você já está participando!", ephemeral: true });
        }
        
        giveaway.participantes.push(interaction.user.id);
        saveGiveaways(giveaways);
        
        const { EmbedBuilder } = require("discord.js");
        const embed = EmbedBuilder.from(interaction.message.embeds[0])
          .spliceFields(3, 1, { name: "🎫 Participantes", value: `${giveaway.participantes.length}`, inline: true });
        
        await interaction.update({ embeds: [embed] });
        await interaction.followUp({ content: "✅ Você entrou no sorteio! Boa sorte! 🍀", ephemeral: true });
        return;
      }
      
      if (action.startsWith("list_")) {
        const giveawayId = interaction.customId.replace("giveaway_list_", "");
        const giveaways = loadGiveaways();
        const giveaway = giveaways[giveawayId];
        
        if (!giveaway) {
          return interaction.reply({ content: "❌ Sorteio não encontrado!", ephemeral: true });
        }
        
        const count = giveaway.participantes.length;
        let list = count === 0 ? "Nenhum participante ainda!" : 
          giveaway.participantes.slice(0, 20).map(id => `<@${id}>`).join("\n");
        
        if (count > 20) list += `\n... e mais ${count - 20} participantes`;
        
        const { EmbedBuilder } = require("discord.js");
        const embed = new EmbedBuilder()
          .setColor(giveaway.cor)
          .setTitle(`👥 Participantes (${count})`)
          .setDescription(list);
        
        await interaction.reply({ embeds: [embed], ephemeral: true });
        return;
      }
      
      if (action.startsWith("reroll_")) {
        const giveawayId = interaction.customId.replace("giveaway_reroll_", "");
        const giveaways = loadGiveaways();
        const giveaway = giveaways[giveawayId];
        
        if (!giveaway) {
          return interaction.reply({ content: "❌ Sorteio não encontrado!", ephemeral: true });
        }
        
        if (giveaway.hostId !== interaction.user.id && !interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
          return interaction.reply({ content: "❌ Apenas o criador do sorteio ou um moderador pode re-sortear!", ephemeral: true });
        }
        
        if (giveaway.participantes.length === 0) {
          return interaction.reply({ content: "❌ Não há participantes para re-sortear!", ephemeral: true });
        }
        
        const shuffled = [...giveaway.participantes].sort(() => Math.random() - 0.5);
        const winners = shuffled.slice(0, Math.min(giveaway.vencedores, shuffled.length));
        const winnerMentions = winners.map(id => `<@${id}>`).join(", ");
        
        const { EmbedBuilder } = require("discord.js");
        const embed = EmbedBuilder.from(interaction.message.embeds[0])
          .setDescription(`**${giveaway.premio}**\n\n🏆 **Novo${winners.length > 1 ? "s" : ""} Vencedor${winners.length > 1 ? "es" : ""}:** ${winnerMentions}`);
        
        await interaction.update({ embeds: [embed] });
        await interaction.channel.send(`🔄 Novo sorteio! Parabéns ${winnerMentions}! Vocês ganharam **${giveaway.premio}**!`);
        return;
      }
      
      return;
    }
    
    // MODAIS DO VIPCONFIG
    if (interaction.isModalSubmit() && interaction.customId.startsWith("vipconfig_modal_")) {
      const vipconfigCmd = client.commands.get("vipconfig");
      if (vipconfigCmd && vipconfigCmd.handleModal) {
        await vipconfigCmd.handleModal(interaction);
      }
      return;
    }

    // MODAIS DO MEUVIP
    if (interaction.isModalSubmit() && interaction.customId.startsWith("meuvip_modal_")) {
      const meuvipCmd = client.commands.get("meuvip");
      if (meuvipCmd && meuvipCmd.handleModal) {
        await meuvipCmd.handleModal(interaction);
      }
      return;
    }

    // SORTEIO - MODAIS
    if (interaction.isModalSubmit() && interaction.customId.startsWith("giveaway_modal_")) {
      const sorteioCmd = client.commands.get("sorteio");
      if (!sorteioCmd) return;
      
      const { giveawayDrafts } = sorteioCmd;
      const draft = giveawayDrafts.get(interaction.user.id);
      
      if (!draft) {
        return interaction.reply({ content: "❌ Configuração expirada. Use /sorteio novamente.", ephemeral: true });
      }
      
      const modalType = interaction.customId.replace("giveaway_modal_", "");
      
      if (modalType === "premio") {
        draft.premio = interaction.fields.getTextInputValue("premio_input");
      } else if (modalType === "duracao") {
        const duracao = parseInt(interaction.fields.getTextInputValue("duracao_input"));
        if (isNaN(duracao) || duracao < 1 || duracao > 43200) {
          return interaction.reply({ content: "❌ Duração inválida! Use entre 1 e 43200 minutos.", ephemeral: true });
        }
        draft.duracao = duracao;
      } else if (modalType === "vencedores") {
        const vencedores = parseInt(interaction.fields.getTextInputValue("vencedores_input"));
        if (isNaN(vencedores) || vencedores < 1 || vencedores > 20) {
          return interaction.reply({ content: "❌ Número inválido! Use entre 1 e 20.", ephemeral: true });
        }
        draft.vencedores = vencedores;
      } else if (modalType === "requisito") {
        const req = interaction.fields.getTextInputValue("requisito_input").trim();
        draft.requisito = req || null;
      } else if (modalType === "cor") {
        let cor = interaction.fields.getTextInputValue("cor_input").trim();
        if (!cor.startsWith("#")) cor = "#" + cor;
        const hex = parseInt(cor.replace("#", ""), 16);
        if (isNaN(hex)) {
          return interaction.reply({ content: "❌ Cor inválida! Use formato HEX como #FF5733", ephemeral: true });
        }
        draft.cor = hex;
      }
      
      const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
      const embed = new EmbedBuilder()
        .setColor(draft.cor)
        .setTitle("🎉 Configurar Sorteio")
        .setDescription("Use os botões abaixo para personalizar seu sorteio!")
        .addFields(
          { name: "🎁 Prêmio", value: draft.premio, inline: true },
          { name: "⏱️ Duração", value: `${draft.duracao} minutos`, inline: true },
          { name: "👥 Vencedores", value: `${draft.vencedores}`, inline: true },
          { name: "📋 Requisito", value: draft.requisito ? `<@&${draft.requisito}>` : "Nenhum", inline: true }
        )
        .setFooter({ text: "Clique em Iniciar quando estiver pronto!" });
      
      const row1 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("giveaway_premio").setLabel("🎁 Prêmio").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId("giveaway_duracao").setLabel("⏱️ Duração").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId("giveaway_vencedores").setLabel("👥 Vencedores").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId("giveaway_requisito").setLabel("📋 Requisito").setStyle(ButtonStyle.Secondary)
      );
      
      const row2 = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("giveaway_cor").setLabel("🎨 Cor").setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId("giveaway_iniciar").setLabel("✅ Iniciar Sorteio").setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId("giveaway_cancelar").setLabel("❌ Cancelar").setStyle(ButtonStyle.Danger)
      );
      
      await interaction.update({ embeds: [embed], components: [row1, row2] });
      return;
    }

    // BOTÕES DE CASAMENTO
    if (interaction.isButton() && interaction.customId.startsWith("marry_")) {
      const parts = interaction.customId.split("_");
      const action = parts[1];
      const proposerId = parts[2];
      const targetId = parts[3];

      if (interaction.user.id !== targetId) {
        return interaction.reply({ content: "❌ Apenas a pessoa que recebeu o pedido pode responder!", ephemeral: true });
      }

      const MARRIAGES_FILE = "./marriages.json";
      let marriages = {};
      try {
        if (fs.existsSync(MARRIAGES_FILE)) {
          marriages = JSON.parse(fs.readFileSync(MARRIAGES_FILE, "utf8"));
        }
      } catch (e) {}

      if (action === "accept") {
        const proposer = await client.users.fetch(proposerId);
        const target = interaction.user;

        marriages[proposerId] = {
          partnerId: targetId,
          partnerName: target.username,
          date: new Date().toISOString()
        };
        marriages[targetId] = {
          partnerId: proposerId,
          partnerName: proposer.username,
          date: new Date().toISOString()
        };

        fs.writeFileSync(MARRIAGES_FILE, JSON.stringify(marriages, null, 2));

        const { EmbedBuilder } = require("discord.js");
        const embed = new EmbedBuilder()
          .setColor(0xFF69B4)
          .setTitle("💒 Casamento!")
          .setDescription(`🎉 **${proposer.username}** e **${target.username}** agora estão casados! 💕`)
          .setTimestamp();

        await interaction.update({ embeds: [embed], components: [] });
      } else {
        await interaction.update({
          content: `💔 **${interaction.user.username}** recusou o pedido de casamento.`,
          embeds: [],
          components: []
        });
      }
      return;
    }

  } catch (err) {
    console.error("Erro interaction:", err);
    try {
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({
          content: "❌ Erro inesperado.",
          flags: 64
        });
      }
    } catch (e) {}
  }
});

// ===============================
// 📋 LOGS (Delete/Edit)
// ===============================
async function sendGeneralLog(guild, embed) {
  const guildConfig = getGuildConfig(guild.id);
  const logChannelId = guildConfig.logChannelGeneral || guildConfig.logChannel;
  if (!logChannelId) return;
  
  const logChannel = guild.channels.cache.get(logChannelId);
  if (logChannel) {
    try {
      await logChannel.send({ embeds: [embed] });
    } catch (e) {
      console.error('Erro ao enviar log:', e.message);
    }
  }
}

client.on("messageDelete", async (message) => {
  if (!message.guild || message.author?.bot) return;
  
  const guildConfig = getGuildConfig(message.guild.id);
  if (!guildConfig.logDelete) return;
  
  const { EmbedBuilder } = require("discord.js");
  
  const embed = new EmbedBuilder()
    .setColor(0xFF6B6B)
    .setTitle("🗑️ Mensagem Deletada")
    .addFields(
      { name: "Autor", value: message.author?.tag || "Desconhecido", inline: true },
      { name: "Canal", value: `<#${message.channel.id}>`, inline: true },
      { name: "Conteúdo", value: message.content?.substring(0, 1024) || "*Sem conteúdo de texto*" }
    )
    .setFooter({ text: `ID: ${message.author?.id || "N/A"}` })
    .setTimestamp();
  
  await sendGeneralLog(message.guild, embed);
});

client.on("messageUpdate", async (oldMessage, newMessage) => {
  if (!newMessage.guild || newMessage.author?.bot) return;
  if (oldMessage.content === newMessage.content) return;
  
  const guildConfig = getGuildConfig(newMessage.guild.id);
  if (!guildConfig.logEdit) return;
  
  const { EmbedBuilder } = require("discord.js");
  
  const embed = new EmbedBuilder()
    .setColor(0xFFD93D)
    .setTitle("✏️ Mensagem Editada")
    .addFields(
      { name: "Autor", value: newMessage.author?.tag || "Desconhecido", inline: true },
      { name: "Canal", value: `<#${newMessage.channel.id}>`, inline: true },
      { name: "Antes", value: oldMessage.content?.substring(0, 1024) || "*Sem conteúdo*" },
      { name: "Depois", value: newMessage.content?.substring(0, 1024) || "*Sem conteúdo*" }
    )
    .setFooter({ text: `ID: ${newMessage.author?.id || "N/A"}` })
    .setTimestamp();
  
  await sendGeneralLog(newMessage.guild, embed);
});

// ===============================
// 🚀 READY
// ===============================
const BOT_GUILDS_FILE = "./bot_guilds.json";
const GUILD_CHANNELS_FILE = "./guild_channels.json";

function saveBotGuilds() {
  const guilds = client.guilds.cache.map(g => ({
    id: g.id,
    name: g.name
  }));
  fs.writeFileSync(BOT_GUILDS_FILE, JSON.stringify(guilds, null, 2));
  
  const guildChannels = {};
  client.guilds.cache.forEach(g => {
    guildChannels[g.id] = g.channels.cache
      .filter(c => c.type === 0)
      .map(c => ({ id: c.id, name: c.name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });
  fs.writeFileSync(GUILD_CHANNELS_FILE, JSON.stringify(guildChannels, null, 2));
  
  console.log(`📁 Lista de servidores salva (${guilds.length} servidores)`);
}

// ===== HELPER: sair de servidor blacklistado =====
async function leaveBlacklistedGuild(guild, reason) {
  console.log(`🚫 Saindo do servidor blacklistado: ${guild.name} (${guild.id}) — ${reason}`);
  try {
    // Tentar notificar o dono do servidor antes de sair
    const owner = await guild.fetchOwner().catch(() => null);
    if (owner) {
      await owner.send({
        embeds: [{
          color: 0xED4245,
          title: "🚫 Denoxis saiu do seu servidor",
          description:
            `Seu servidor **${guild.name}** foi identificado como violando os **Termos de Serviço do Discord** e/ou as **políticas do Denoxis**.\n\n` +
            `**Motivo:** ${reason}\n\n` +
            `Se acredita que isso é um engano, entre em contato com o suporte.`,
          timestamp: new Date().toISOString()
        }]
      }).catch(() => {});
    }
  } catch {}

  // Notificar o dono do bot
  try {
    const botOwner = await guild.client.users.fetch(OWNER_ID).catch(() => null);
    if (botOwner) {
      await botOwner.send({
        embeds: [{
          color: 0xED4245,
          title: "🤖 Bot saiu de um servidor — Blacklist automática",
          description: `Servidor **${guild.name}** (\`${guild.id}\`) foi detectado e removido.\n**Motivo:** ${reason}`,
          timestamp: new Date().toISOString()
        }]
      }).catch(() => {});
    }
  } catch {}

  await guild.leave().catch(() => {});
}

// ===== SCAN DE NOVO SERVIDOR =====
async function checkAndScanGuild(guild) {
  // 1. Já está na blacklist?
  if (isBlacklisted(guild.id)) {
    await leaveBlacklistedGuild(guild, "Servidor está na blacklist do bot");
    return;
  }

  // 2. Escanear conteúdo (sem IA num primeiro momento — apenas keywords críticas)
  try {
    await guild.members.fetch().catch(() => {});
    const violations = await scanGuild(guild);

    if (violations.length > 0) {
      const motivo = `Violações em: ${violations.map(v => v.field).join(", ")}`;
      addToBlacklist(guild.id, guild.name, motivo, "AUTO", violations);
      await leaveBlacklistedGuild(guild, motivo);
    }
  } catch (err) {
    console.error(`Erro ao escanear servidor ${guild.name}:`, err.message);
  }
}

client.once("clientReady", async () => {
  console.log(`🤖 Bot online como ${client.user.tag}`);
  setClient(client);
  saveBotGuilds();
  await loadEmojis(client);

  // Escanear todos os servidores atuais em background (com delay para não sobrecarregar)
  setTimeout(async () => {
    console.log("🔍 Iniciando scan de blacklist em todos os servidores...");
    let flagged = 0;
    for (const guild of client.guilds.cache.values()) {
      if (isBlacklisted(guild.id)) {
        await leaveBlacklistedGuild(guild, "Servidor está na blacklist do bot");
        flagged++;
        continue;
      }
      // Scan leve apenas com keywords (sem esperar IA para todos)
      try {
        await guild.members.fetch().catch(() => {});
        const violations = await scanGuild(guild);
        if (violations.length > 0) {
          const motivo = `Violações em: ${violations.map(v => v.field).join(", ")}`;
          addToBlacklist(guild.id, guild.name, motivo, "AUTO", violations);
          await leaveBlacklistedGuild(guild, motivo);
          flagged++;
        }
      } catch {}
      // Aguardar 2s entre cada servidor para não sobrecarregar
      await new Promise(r => setTimeout(r, 2000));
    }
    console.log(`✅ Scan de blacklist concluído. ${flagged} servidor(es) flagrado(s).`);
  }, 5000);
});

client.on("guildCreate", async (guild) => {
  saveBotGuilds();
  await checkAndScanGuild(guild);
});

client.on("guildDelete", () => saveBotGuilds());

client.login(process.env.TOKEN);