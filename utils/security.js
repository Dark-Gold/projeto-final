// ===== SEGURANÇA DO DASHBOARD =====

// ===== 1. RATE LIMITER EM MEMÓRIA =====
// Estrutura: { ip: { count, resetAt } }
const rateLimitStore = new Map();

function getRealIP(req) {
  return (
    req.headers["cf-connecting-ip"] ||       // Cloudflare
    req.headers["x-real-ip"] ||              // Nginx
    req.headers["x-forwarded-for"]?.split(",")[0].trim() ||
    req.socket?.remoteAddress ||
    "0.0.0.0"
  );
}

/**
 * Cria middleware de rate limit.
 * @param {number} maxRequests Máximo de requisições na janela
 * @param {number} windowMs Janela de tempo em ms
 * @param {string} message Mensagem de erro
 */
function createRateLimit(maxRequests, windowMs, message = "Muitas requisições. Tente novamente em breve.") {
  return (req, res, next) => {
    const ip = getRealIP(req);
    const now = Date.now();
    const key = `${ip}_${req.path.split("/")[2] || "global"}`;

    if (!rateLimitStore.has(key)) {
      rateLimitStore.set(key, { count: 0, resetAt: now + windowMs });
    }

    const entry = rateLimitStore.get(key);

    if (now > entry.resetAt) {
      entry.count = 0;
      entry.resetAt = now + windowMs;
    }

    entry.count++;

    if (entry.count > maxRequests) {
      const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
      res.set("Retry-After", retryAfter);
      return res.status(429).json({ error: message, retryAfter });
    }

    next();
  };
}

// Limpeza periódica do store (evitar memory leak)
setInterval(() => {
  const now = Date.now();
  for (const [key, val] of rateLimitStore) {
    if (now > val.resetAt + 60000) rateLimitStore.delete(key);
  }
}, 5 * 60 * 1000);

// ===== 2. RASTREAMENTO DE DAILY POR IP =====
// Estrutura: { "ip_YYYY-MM-DD": Set<userId> }
const dailyIpStore = new Map();

function getTodayKey(ip) {
  const d = new Date();
  const date = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  return `${ip}_${date}`;
}

/**
 * Verifica e registra um claim de daily por IP.
 * Retorna { allowed: bool, count: number }
 */
function checkDailyIP(ip, userId, maxPerIP = 2) {
  // IPs locais/privados são sempre permitidos
  if (isPrivateIP(ip)) return { allowed: true, count: 0 };

  const key = getTodayKey(ip);
  if (!dailyIpStore.has(key)) dailyIpStore.set(key, new Set());
  const users = dailyIpStore.get(key);

  // Mesmo usuário sempre permitido (retry)
  if (users.has(userId)) return { allowed: true, count: users.size };

  if (users.size >= maxPerIP) {
    return { allowed: false, count: users.size };
  }

  users.add(userId);
  return { allowed: true, count: users.size };
}

// Limpeza do store de daily a cada hora (remove entradas de dias anteriores)
setInterval(() => {
  const todayPrefix = getTodayKey("").replace("_", "");
  for (const key of dailyIpStore.keys()) {
    if (!key.includes(todayPrefix.slice(-8))) dailyIpStore.delete(key);
  }
}, 60 * 60 * 1000);

// ===== 3. DETECÇÃO DE VPN/PROXY =====
// Cache de resultados para evitar chamadas repetidas
const vpnCache = new Map(); // ip -> { isVPN, checkedAt }
const VPN_CACHE_TTL = 6 * 60 * 60 * 1000; // 6 horas

async function isVPNOrProxy(ip) {
  if (isPrivateIP(ip)) return false;

  // Verificar cache
  const cached = vpnCache.get(ip);
  if (cached && Date.now() - cached.checkedAt < VPN_CACHE_TTL) {
    return cached.isVPN;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);

    const res = await fetch(
      `http://ip-api.com/json/${ip}?fields=status,proxy,hosting,mobile`,
      { signal: controller.signal }
    );
    clearTimeout(timeout);

    if (!res.ok) return false;

    const data = await res.json();
    const isVPN = data.status === "success" && (data.proxy === true || data.hosting === true) && data.mobile !== true;

    vpnCache.set(ip, { isVPN, checkedAt: Date.now() });
    return isVPN;
  } catch {
    return false; // Em caso de falha na API, não bloqueia
  }
}

// ===== 4. HEADERS DE SEGURANÇA =====
function securityHeaders(req, res, next) {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
    "X-XSS-Protection": "1; mode=block",
    "Referrer-Policy": "strict-origin-when-cross-origin",
  });
  next();
}

// ===== 5. BLOQUEIO DE BOTS/SCRAPERS =====
const BLOCKED_UA_PATTERNS = [
  /curl/i, /wget/i, /python-requests/i, /go-http-client/i,
  /scrapy/i, /bot(?!.*discord)/i, /crawler/i, /spider/i,
];

function blockSuspiciousUA(req, res, next) {
  const ua = req.headers["user-agent"] || "";
  // Bloquear apenas na API (não nas páginas HTML)
  if (req.path.startsWith("/api/")) {
    if (!ua) {
      return res.status(400).json({ error: "Requisição inválida." });
    }
    if (BLOCKED_UA_PATTERNS.some(p => p.test(ua))) {
      return res.status(403).json({ error: "Acesso negado." });
    }
  }
  next();
}

// ===== HELPERS =====
function isPrivateIP(ip) {
  return (
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    ip.startsWith("172.16.") ||
    ip.startsWith("172.17.") ||
    ip.startsWith("172.18.") ||
    ip.startsWith("172.19.") ||
    ip.startsWith("172.2") ||
    ip.startsWith("172.30.") ||
    ip.startsWith("172.31.") ||
    ip.startsWith("::ffff:127.") ||
    ip.startsWith("::ffff:10.") ||
    ip.startsWith("::ffff:192.168.")
  );
}

module.exports = {
  getRealIP,
  createRateLimit,
  checkDailyIP,
  isVPNOrProxy,
  securityHeaders,
  blockSuspiciousUA,
};
