const express = require("express");
const path = require("path");
const fetch = require("node-fetch");
const fs = require("fs");
const crypto = require("crypto");
require("dotenv").config();

const app = express();
const PORT = 5000;

const TOKENS_FILE = "./tokens.json";
const CONFIG_FILE = "./config.json";
const BOT_GUILDS_FILE = "./bot_guilds.json";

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
      expiresAt: Date.now() + (2 * 60 * 60 * 1000)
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
    
    const { atendimentoAtivo, autoCloseTime, logChannel, economiaAtiva, xpAtivo, dailyAmount, workMin, workMax } = req.body;
    
    if (typeof atendimentoAtivo === 'boolean') {
      config[guildId].atendimentoAtivo = atendimentoAtivo;
    }
    if (typeof autoCloseTime === 'number' && autoCloseTime >= 1 && autoCloseTime <= 60) {
      config[guildId].autoCloseTime = autoCloseTime;
    }
    if (typeof logChannel === 'string') {
      config[guildId].logChannel = logChannel;
    }
    if (typeof economiaAtiva === 'boolean') {
      config[guildId].economiaAtiva = economiaAtiva;
    }
    if (typeof xpAtivo === 'boolean') {
      config[guildId].xpAtivo = xpAtivo;
    }
    if (typeof dailyAmount === 'number' && dailyAmount >= 1 && dailyAmount <= 10000) {
      config[guildId].dailyAmount = dailyAmount;
    }
    if (typeof workMin === 'number' && workMin >= 1 && workMin <= 5000) {
      config[guildId].workMin = workMin;
    }
    if (typeof workMax === 'number' && workMax >= 1 && workMax <= 10000) {
      config[guildId].workMax = workMax;
    }
    
    saveConfig(config);
    res.json({ success: true, config: config[guildId] });
  } catch (err) {
    console.error("Erro ao salvar config:", err);
    res.status(500).json({ error: "Erro ao salvar configuração" });
  }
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
        <title>Login - Denoxis</title>
        <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: 'Segoe UI', sans-serif; background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%); color: white; min-height: 100vh; display: flex; align-items: center; justify-content: center; }
            .container { background: #23272a; padding: 3rem; border-radius: 16px; box-shadow: 0 10px 40px rgba(0,0,0,0.5); text-align: center; max-width: 400px; width: 90%; }
            h1 { font-size: 2rem; margin-bottom: 0.5rem; color: #5865f2; }
            p { color: #b9bbbe; margin-bottom: 2rem; }
            .btn { background: #5865f2; color: white; border: none; padding: 14px 28px; border-radius: 8px; cursor: pointer; font-size: 16px; font-weight: 600; width: 100%; transition: all 0.3s; display: flex; align-items: center; justify-content: center; gap: 10px; text-decoration: none; }
            .btn:hover { background: #4752c4; transform: translateY(-2px); }
            .discord-icon { width: 24px; height: 24px; }
        </style>
    </head>
    <body>
        <div class="container">
            <h1>Denoxis</h1>
            <p>Faça login com sua conta do Discord para acessar o painel de configuração.</p>
            <a href="/login" class="btn">
                <svg class="discord-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>
                Entrar com Discord
            </a>
        </div>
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
        <title>Painel - Denoxis</title>
        <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: 'Segoe UI', sans-serif; background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%); color: white; min-height: 100vh; }
            .header { background: #23272a; padding: 1rem 2rem; display: flex; justify-content: space-between; align-items: center; box-shadow: 0 2px 10px rgba(0,0,0,0.3); }
            .logo { font-size: 1.5rem; font-weight: bold; color: #5865f2; }
            .user-info { display: flex; align-items: center; gap: 12px; }
            .avatar { width: 40px; height: 40px; border-radius: 50%; }
            .username { font-weight: 500; }
            .logout-btn { background: #ed4245; color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-size: 14px; }
            .logout-btn:hover { background: #c03537; }
            .main { padding: 2rem; max-width: 1200px; margin: 0 auto; }
            h2 { margin-bottom: 1.5rem; color: #fff; }
            .servers-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 1.5rem; }
            .server-card { background: #2f3136; border-radius: 12px; padding: 1.5rem; transition: transform 0.2s, box-shadow 0.2s; }
            .server-card:hover { transform: translateY(-4px); box-shadow: 0 8px 25px rgba(0,0,0,0.3); }
            .server-header { display: flex; align-items: center; gap: 12px; margin-bottom: 1rem; }
            .server-icon { width: 48px; height: 48px; border-radius: 50%; background: #5865f2; display: flex; align-items: center; justify-content: center; font-size: 1.2rem; font-weight: bold; }
            .server-icon img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; }
            .server-name { font-size: 1.1rem; font-weight: 600; }
            .config-section { margin-top: 1rem; }
            .config-item { display: flex; justify-content: space-between; align-items: center; padding: 0.75rem 0; border-bottom: 1px solid #40444b; }
            .config-item:last-child { border-bottom: none; }
            .config-label { color: #b9bbbe; font-size: 0.9rem; }
            .toggle { position: relative; width: 50px; height: 26px; }
            .toggle input { opacity: 0; width: 0; height: 0; }
            .toggle-slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background: #72767d; border-radius: 26px; transition: 0.3s; }
            .toggle-slider:before { position: absolute; content: ""; height: 20px; width: 20px; left: 3px; bottom: 3px; background: white; border-radius: 50%; transition: 0.3s; }
            .toggle input:checked + .toggle-slider { background: #43b581; }
            .toggle input:checked + .toggle-slider:before { transform: translateX(24px); }
            .number-input { width: 60px; padding: 6px 10px; border: none; border-radius: 6px; background: #40444b; color: white; font-size: 14px; text-align: center; }
            .text-input { width: 140px; padding: 6px 10px; border: none; border-radius: 6px; background: #40444b; color: white; font-size: 14px; }
            .save-btn { background: #43b581; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; font-size: 14px; font-weight: 500; width: 100%; margin-top: 1rem; }
            .save-btn:hover { background: #3ca374; }
            .save-btn:disabled { background: #72767d; cursor: not-allowed; }
            .loading { text-align: center; padding: 3rem; color: #b9bbbe; }
            .no-servers { text-align: center; padding: 3rem; color: #b9bbbe; background: #2f3136; border-radius: 12px; }
            .status { font-size: 0.8rem; margin-top: 0.5rem; text-align: center; }
            .status.success { color: #43b581; }
            .status.error { color: #ed4245; }
            .section-title { color: #5865f2; font-weight: 600; font-size: 0.85rem; margin-top: 1rem; margin-bottom: 0.5rem; text-transform: uppercase; letter-spacing: 0.5px; }
            .section-title:first-child { margin-top: 0; }
        </style>
    </head>
    <body>
        <div class="header">
            <div class="logo">Denoxis</div>
            <div class="user-info">
                <img class="avatar" src="${avatarUrl}" alt="Avatar">
                <span class="username">${user.username}</span>
                <button class="logout-btn" onclick="logout()">Sair</button>
            </div>
        </div>
        
        <div class="main">
            <h2>Seus Servidores</h2>
            <div id="servers-container" class="loading">Carregando servidores...</div>
        </div>

        <script>
            const TOKEN = '${token}';
            
            if (window.location.search.includes('token=')) {
                const cleanUrl = window.location.origin + window.location.pathname;
                window.history.replaceState({}, document.title, cleanUrl);
                sessionStorage.setItem('denoxis_token', TOKEN);
            }
            
            function getToken() {
                return sessionStorage.getItem('denoxis_token') || TOKEN;
            }
            
            function logout() {
                const t = getToken();
                sessionStorage.removeItem('denoxis_token');
                window.location.href = '/logout?token=' + t;
            }
            
            async function loadServers() {
                try {
                    const res = await fetch('/api/guilds?token=' + getToken());
                    const servers = await res.json();
                    
                    if (!Array.isArray(servers) || servers.length === 0) {
                        document.getElementById('servers-container').innerHTML = '<div class="no-servers">Nenhum servidor encontrado onde o bot Denoxis esteja presente e você tenha permissão de gerenciar.</div>';
                        return;
                    }
                    
                    const container = document.getElementById('servers-container');
                    container.className = 'servers-grid';
                    container.innerHTML = servers.map(server => createServerCard(server)).join('');
                } catch (err) {
                    document.getElementById('servers-container').innerHTML = '<div class="no-servers">Erro ao carregar servidores. Tente fazer login novamente.</div>';
                }
            }
            
            function createServerCard(server) {
                const iconUrl = server.icon 
                    ? 'https://cdn.discordapp.com/icons/' + server.id + '/' + server.icon + '.png'
                    : null;
                    
                const iconHtml = iconUrl 
                    ? '<img src="' + iconUrl + '" alt="' + server.name + '">'
                    : server.name.charAt(0).toUpperCase();
                
                const cfg = server.config;
                
                return \`
                    <div class="server-card" data-guild-id="\${server.id}">
                        <div class="server-header">
                            <div class="server-icon">\${iconHtml}</div>
                            <div class="server-name">\${server.name}</div>
                        </div>
                        <div class="config-section">
                            <div class="section-title">Atendimento</div>
                            <div class="config-item">
                                <span class="config-label">Atendimento Ativo</span>
                                <label class="toggle">
                                    <input type="checkbox" id="atendimento-\${server.id}" \${cfg.atendimentoAtivo ? 'checked' : ''}>
                                    <span class="toggle-slider"></span>
                                </label>
                            </div>
                            <div class="config-item">
                                <span class="config-label">Auto-fechar (min)</span>
                                <input type="number" class="number-input" id="autoclose-\${server.id}" value="\${cfg.autoCloseTime || 15}" min="1" max="60">
                            </div>
                            <div class="config-item">
                                <span class="config-label">Canal de Logs (ID)</span>
                                <input type="text" class="text-input" id="logchannel-\${server.id}" value="\${cfg.logChannel || ''}" placeholder="ID do canal">
                            </div>
                            
                            <div class="section-title">Economia</div>
                            <div class="config-item">
                                <span class="config-label">Economia Ativa</span>
                                <label class="toggle">
                                    <input type="checkbox" id="economia-\${server.id}" \${cfg.economiaAtiva !== false ? 'checked' : ''}>
                                    <span class="toggle-slider"></span>
                                </label>
                            </div>
                            <div class="config-item">
                                <span class="config-label">Recompensa Daily</span>
                                <input type="number" class="number-input" id="daily-\${server.id}" value="\${cfg.dailyAmount || 500}" min="1" max="10000">
                            </div>
                            <div class="config-item">
                                <span class="config-label">Work Mínimo</span>
                                <input type="number" class="number-input" id="workmin-\${server.id}" value="\${cfg.workMin || 50}" min="1" max="5000">
                            </div>
                            <div class="config-item">
                                <span class="config-label">Work Máximo</span>
                                <input type="number" class="number-input" id="workmax-\${server.id}" value="\${cfg.workMax || 250}" min="1" max="10000">
                            </div>
                            
                            <div class="section-title">XP e Níveis</div>
                            <div class="config-item">
                                <span class="config-label">Sistema de XP</span>
                                <label class="toggle">
                                    <input type="checkbox" id="xp-\${server.id}" \${cfg.xpAtivo !== false ? 'checked' : ''}>
                                    <span class="toggle-slider"></span>
                                </label>
                            </div>
                            
                            <button class="save-btn" onclick="saveConfig('\${server.id}')">Salvar Configurações</button>
                            <div class="status" id="status-\${server.id}"></div>
                        </div>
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
                    atendimentoAtivo: document.getElementById('atendimento-' + guildId).checked,
                    autoCloseTime: parseInt(document.getElementById('autoclose-' + guildId).value) || 15,
                    logChannel: document.getElementById('logchannel-' + guildId).value || '',
                    economiaAtiva: document.getElementById('economia-' + guildId).checked,
                    xpAtivo: document.getElementById('xp-' + guildId).checked,
                    dailyAmount: parseInt(document.getElementById('daily-' + guildId).value) || 500,
                    workMin: parseInt(document.getElementById('workmin-' + guildId).value) || 50,
                    workMax: parseInt(document.getElementById('workmax-' + guildId).value) || 250
                };
                
                try {
                    const res = await fetch('/api/guilds/' + guildId + '/config?token=' + getToken(), {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(config)
                    });
                    
                    const result = await res.json();
                    
                    if (result.success) {
                        statusEl.className = 'status success';
                        statusEl.textContent = 'Configurações salvas!';
                    } else {
                        throw new Error(result.error);
                    }
                } catch (err) {
                    statusEl.className = 'status error';
                    statusEl.textContent = 'Erro ao salvar.';
                }
                
                btn.disabled = false;
                btn.textContent = 'Salvar Configurações';
                
                setTimeout(() => { statusEl.textContent = ''; }, 3000);
            }
            
            loadServers();
        </script>
    </body>
    </html>
  `;
}

app.listen(PORT, "0.0.0.0", () => {
  console.log("Servidor OAuth rodando na porta " + PORT);
});
