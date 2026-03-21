const fs = require("fs");

const WATCHLIST_FILE = "./userwatchlist.json";
const OWNER_ID = "722828613530943569";

// ===== TIPOS DE INFRAÇÃO =====
const FLAG_TYPES = {
  SPAM: "spam_comandos",
  PERM_BYPASS: "tentativa_bypass_permissao",
  ECONOMY_EXPLOIT: "exploit_economia",
  AI_ABUSE: "abuso_ia",
  HARASSMENT: "assedio_com_bot",
  SUSPICIOUS: "comportamento_suspeito",
};

// ===== ARMAZENAMENTO PERSISTENTE =====
function loadWatchlist() {
  if (!fs.existsSync(WATCHLIST_FILE)) fs.writeFileSync(WATCHLIST_FILE, "{}");
  try { return JSON.parse(fs.readFileSync(WATCHLIST_FILE, "utf8")); } catch { return {}; }
}

function saveWatchlist(data) {
  fs.writeFileSync(WATCHLIST_FILE, JSON.stringify(data, null, 2));
}

function getUser(userId) {
  const list = loadWatchlist();
  return list[userId] || null;
}

function isBannedFromBot(userId) {
  if (userId === OWNER_ID) return false;
  const user = getUser(userId);
  return user?.status === "banned";
}

function isRestricted(userId) {
  if (userId === OWNER_ID) return false;
  const user = getUser(userId);
  return user?.status === "restricted" || user?.status === "banned";
}

function flagUser(userId, username, type, detail, severity = "warning") {
  const list = loadWatchlist();
  if (!list[userId]) {
    list[userId] = { username, flags: [], status: "ok", flagCount: 0 };
  }

  list[userId].username = username;
  list[userId].flags.push({
    type,
    detail,
    severity,
    at: new Date().toISOString(),
  });
  list[userId].flagCount = (list[userId].flagCount || 0) + 1;

  // Auto-escalação por acúmulo de flags
  if (list[userId].status !== "banned") {
    const count = list[userId].flagCount;
    if (count >= 10) {
      list[userId].status = "banned";
      list[userId].bannedAt = new Date().toISOString();
      list[userId].banReason = "Acúmulo automático de 10+ infrações";
    } else if (count >= 5) {
      list[userId].status = "restricted";
    }
  }

  saveWatchlist(list);
  return list[userId];
}

function banUser(userId, username, reason, bannedBy = "AUTO") {
  const list = loadWatchlist();
  if (!list[userId]) list[userId] = { username, flags: [], flagCount: 0 };
  list[userId].username = username;
  list[userId].status = "banned";
  list[userId].bannedAt = new Date().toISOString();
  list[userId].banReason = reason;
  list[userId].bannedBy = bannedBy;
  saveWatchlist(list);
}

function unbanUser(userId) {
  const list = loadWatchlist();
  if (!list[userId]) return false;
  list[userId].status = "ok";
  list[userId].flagCount = 0;
  delete list[userId].bannedAt;
  delete list[userId].banReason;
  delete list[userId].bannedBy;
  saveWatchlist(list);
  return true;
}

function getAllFlagged() {
  const list = loadWatchlist();
  return Object.entries(list).filter(([, v]) => v.flagCount > 0 || v.status !== "ok");
}

// ===== RATE LIMITING (em memória) =====
// { userId: [timestamp, timestamp, ...] }
const commandLog = new Map();
// Cooldown separado para comandos de economia por usuário
const economyCooldown = new Map();

// Comandos de economia com cooldown extra monitorado
const ECONOMY_COMMANDS = ["work", "rob", "pay", "loteria", "apostar", "slots", "crash", "blackjack", "mines", "roleta"];
// Comandos exclusivos de admin/mod — se tentados sem permissão → flag
const PRIVILEGED_COMMANDS = ["ban", "kick", "mute", "warn", "clear", "lock", "unlock", "slowmode", "blacklist", "hackban", "unban", "unmute"];

/**
 * Verifica e registra uso de comando. Retorna objeto com resultado:
 * { allowed: bool, reason?: string, flagged: bool }
 */
function checkAndRecord(userId, username, commandName, hasPermission) {
  if (userId === OWNER_ID) return { allowed: true, flagged: false };

  // 1. Verificar se está banido
  if (isBannedFromBot(userId)) {
    return { allowed: false, flagged: false, reason: "banned" };
  }

  const now = Date.now();
  const WINDOW = 6000; // 6 segundos
  const MAX_CMDS = 8;  // máximo de comandos na janela

  // 2. Rate limiting global
  if (!commandLog.has(userId)) commandLog.set(userId, []);
  const log = commandLog.get(userId);

  // Remover timestamps fora da janela
  const recent = log.filter(t => now - t < WINDOW);
  recent.push(now);
  commandLog.set(userId, recent);

  if (recent.length > MAX_CMDS) {
    const userData = flagUser(userId, username, FLAG_TYPES.SPAM,
      `${recent.length} comandos em ${WINDOW / 1000}s (limite: ${MAX_CMDS})`,
      recent.length > MAX_CMDS * 2 ? "alta" : "media"
    );
    return {
      allowed: false,
      flagged: true,
      reason: "rate_limit",
      status: userData.status,
    };
  }

  // 3. Verificar tentativa de bypass de permissão em comandos privilegiados
  if (PRIVILEGED_COMMANDS.includes(commandName) && !hasPermission) {
    const userData = flagUser(userId, username, FLAG_TYPES.PERM_BYPASS,
      `Tentou usar /${commandName} sem permissão`,
      "media"
    );
    return {
      allowed: true, // Deixa o comando recusar normalmente
      flagged: true,
      status: userData.status,
    };
  }

  // 4. Verificar cooldown de economia (adicional ao existente no comando)
  if (ECONOMY_COMMANDS.includes(commandName)) {
    const lastEcon = economyCooldown.get(`${userId}_${commandName}`) || 0;
    const MIN_INTERVAL = 500; // mínimo 0.5s entre chamadas do mesmo cmd (evita exploits)
    if (now - lastEcon < MIN_INTERVAL) {
      flagUser(userId, username, FLAG_TYPES.ECONOMY_EXPLOIT,
        `Chamou /${commandName} ${(now - lastEcon)}ms após o último (possível exploit/macro)`,
        "alta"
      );
    }
    economyCooldown.set(`${userId}_${commandName}`, now);
  }

  return { allowed: true, flagged: false };
}

/**
 * Registra abuso de IA detectado externamente (pelo aiPsychologist ou contentFilter)
 */
function flagAIAbuse(userId, username, detail) {
  return flagUser(userId, username, FLAG_TYPES.AI_ABUSE, detail, "alta");
}

/**
 * Registra assédio usando o bot (ex: usar comandos de interação para atacar o mesmo usuário várias vezes)
 */
const harassmentLog = new Map();
function checkHarassment(userId, username, targetId) {
  if (userId === OWNER_ID || !targetId) return;
  const key = `${userId}_${targetId}`;
  const now = Date.now();
  if (!harassmentLog.has(key)) harassmentLog.set(key, []);
  const log = harassmentLog.get(key);
  const recent = log.filter(t => now - t < 60000); // últimos 60s
  recent.push(now);
  harassmentLog.set(key, recent);

  if (recent.length >= 5) {
    flagUser(userId, username, FLAG_TYPES.HARASSMENT,
      `Usou comandos de interação ${recent.length}x contra o mesmo usuário <@${targetId}> em 60s`,
      "alta"
    );
  }
}

module.exports = {
  isBannedFromBot,
  isRestricted,
  flagUser,
  banUser,
  unbanUser,
  getAllFlagged,
  getUser,
  checkAndRecord,
  flagAIAbuse,
  checkHarassment,
  FLAG_TYPES,
  OWNER_ID,
};
