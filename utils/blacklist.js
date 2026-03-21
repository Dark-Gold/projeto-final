const fs = require("fs");
const { filterContent } = require("./contentFilter");

const BLACKLIST_FILE = "./blacklist.json";
const OWNER_ID = "722828613530943569";

// ===== PALAVRAS-CHAVE PARA DETECÇÃO RÁPIDA (SEM IA) =====
const CRITICAL_KEYWORDS = [
  // Conteúdo sexual com menores (ToS Discord - banimento imediato)
  "cp", "csam", "loli", "shota", "menorproibido", "underage", "pedo",
  // Raids / Ataques coordenados
  "raid server", "raid bot", "mass dm", "massdm", "servidor de raid",
  "nuke bot", "server nuke", "discord nuker",
  // Hacking / Exploits
  "token grabber", "token logger", "account stealer", "ddos", "grabber",
  "booter", "stresser", "rat discord",
  // Scam / Phishing
  "nitro free", "gift card hack", "discord hack",
];

const SUSPICIOUS_KEYWORDS = [
  "nsfw extremo", "gore", "snuff", "self harm", "automutilação extrema",
  "drogas comprar", "comprar drogas", "venda ilegal", "armas ilegais",
];

// ===== ARMAZENAMENTO =====
function loadBlacklist() {
  if (!fs.existsSync(BLACKLIST_FILE)) {
    fs.writeFileSync(BLACKLIST_FILE, "{}");
  }
  try {
    return JSON.parse(fs.readFileSync(BLACKLIST_FILE, "utf8"));
  } catch {
    return {};
  }
}

function saveBlacklist(data) {
  fs.writeFileSync(BLACKLIST_FILE, JSON.stringify(data, null, 2));
}

function isBlacklisted(guildId) {
  const bl = loadBlacklist();
  return !!bl[guildId];
}

function getBlacklistEntry(guildId) {
  const bl = loadBlacklist();
  return bl[guildId] || null;
}

function addToBlacklist(guildId, guildName, motivo, addedBy = "AUTO", violations = []) {
  const bl = loadBlacklist();
  bl[guildId] = {
    guildName,
    motivo,
    violations,
    addedBy,
    addedAt: new Date().toISOString(),
    autoDetected: addedBy === "AUTO",
  };
  saveBlacklist(bl);
  return bl[guildId];
}

function removeFromBlacklist(guildId) {
  const bl = loadBlacklist();
  if (!bl[guildId]) return false;
  delete bl[guildId];
  saveBlacklist(bl);
  return true;
}

function getAllBlacklisted() {
  return loadBlacklist();
}

// ===== ANÁLISE DE CONTEÚDO DO SERVIDOR =====
function checkKeywords(text) {
  if (!text) return [];
  const lower = text.toLowerCase().replace(/[^a-z0-9 ]/g, " ");
  const found = [];
  for (const kw of CRITICAL_KEYWORDS) {
    if (lower.includes(kw)) found.push({ keyword: kw, severity: "critica" });
  }
  for (const kw of SUSPICIOUS_KEYWORDS) {
    if (lower.includes(kw)) found.push({ keyword: kw, severity: "alta" });
  }
  return found;
}

async function scanGuild(guild) {
  const violations = [];

  // 1. Checar nome do servidor
  const nameCheck = checkKeywords(guild.name);
  if (nameCheck.length > 0) {
    violations.push({ field: "nome do servidor", details: nameCheck });
  }

  // 2. Checar descrição do servidor
  if (guild.description) {
    const descCheck = checkKeywords(guild.description);
    if (descCheck.length > 0) {
      violations.push({ field: "descrição do servidor", details: descCheck });
    }
  }

  // 3. Checar nomes de canais
  const channelNames = guild.channels.cache.map(c => c.name).join(" ");
  const channelCheck = checkKeywords(channelNames);
  if (channelCheck.length > 0) {
    violations.push({ field: "nomes de canais", details: channelCheck });
  }

  // 4. Checar razão social (vanity url, etc.)
  if (guild.vanityURLCode) {
    const vanityCheck = checkKeywords(guild.vanityURLCode);
    if (vanityCheck.length > 0) {
      violations.push({ field: "vanity url", details: vanityCheck });
    }
  }

  // 5. Proporção suspeita de bots (>70% bots com poucos membros = bot farm)
  const botCount = guild.members.cache.filter(m => m.user.bot).size;
  const humanCount = guild.memberCount - botCount;
  if (guild.memberCount > 5 && botCount > humanCount * 3) {
    violations.push({
      field: "proporção de bots",
      details: [{ keyword: `${botCount} bots / ${humanCount} humanos`, severity: "alta" }]
    });
  }

  // 6. Se houver palavras suspeitas, usar IA para confirmar
  if (violations.length > 0) {
    const criticalViolations = violations.some(v =>
      v.details.some(d => d.severity === "critica")
    );

    if (criticalViolations) {
      // Violação crítica — não precisa confirmar com IA
      return violations;
    }

    // Violação alta — confirmar com IA
    const textToAnalyze = [
      guild.name,
      guild.description || "",
      guild.channels.cache.slice(0, 20).map(c => c.name).join(", ")
    ].join("\n");

    try {
      const aiResult = await filterContent(textToAnalyze);
      if (aiResult.flagged && aiResult.severity !== "baixa") {
        violations.push({
          field: "análise de IA",
          details: [{ keyword: aiResult.reason, severity: aiResult.severity }]
        });
      } else if (!aiResult.flagged) {
        // IA não confirmou — remover violações de baixa severidade
        return violations.filter(v =>
          v.details.some(d => d.severity === "critica")
        );
      }
    } catch {
      // Ignorar erros de IA, confiar nos keywords críticos
    }
  }

  return violations;
}

function formatViolations(violations) {
  return violations.map(v => {
    const details = v.details.map(d => `\`${d.keyword}\` (${d.severity})`).join(", ");
    return `**${v.field}**: ${details}`;
  }).join("\n");
}

module.exports = {
  isBlacklisted,
  getBlacklistEntry,
  addToBlacklist,
  removeFromBlacklist,
  getAllBlacklisted,
  scanGuild,
  formatViolations,
  OWNER_ID,
};
