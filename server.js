const express = require("express");
const path = require("path");
const fetch = require("node-fetch");
const fs = require("fs");
const crypto = require("crypto");
require("dotenv").config();

const app = express();
const PORT = 5000;

const TOKENS_FILE = "./tokens.json";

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

app.use(express.static(path.join(__dirname, "public")));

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
    return res.send(`
      <!DOCTYPE html>
      <html lang="pt-BR">
      <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Painel Denoxis - Logado</title>
          <style>
              body { font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; background-color: #2c2f33; color: white; margin: 0; }
              .container { background: #23272a; padding: 2.5rem; border-radius: 12px; box-shadow: 0 8px 24px rgba(0,0,0,0.4); text-align: center; max-width: 400px; width: 90%; }
              h1 { color: #43b581; margin-bottom: 0.5rem; }
              p { font-size: 1.1rem; color: #b9bbbe; margin-bottom: 1.5rem; }
              .user-info { display: flex; align-items: center; justify-content: center; gap: 10px; margin-bottom: 2rem; background: #2f3136; padding: 10px; border-radius: 8px; }
              .avatar { width: 40px; height: 40px; border-radius: 50%; }
              button { background: #5865f2; color: white; border: none; padding: 12px 24px; border-radius: 4px; cursor: pointer; font-size: 16px; font-weight: 500; transition: background 0.2s; width: 100%; }
              button:hover { background: #4752c4; }
              .logout-btn { background: #ed4245; margin-top: 10px; }
              .logout-btn:hover { background: #c03537; }
          </style>
      </head>
      <body>
          <div class="container">
              <h1>✅ Autenticado</h1>
              <div class="user-info">
                  ${user.avatar ? `<img class="avatar" src="https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png" alt="Avatar">` : ''}
                  <strong>${user.username}</strong>
              </div>
              <p>O seu login foi concluído com sucesso!</p>
              <button onclick="location.href='/logout?token=${token}'" class="logout-btn">Sair da Conta</button>
          </div>
      </body>
      </html>
    `);
  }
  
  return res.send(`
    <!DOCTYPE html>
    <html lang="pt-BR">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Login - Denoxis</title>
        <style>
            body { font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; background-color: #2c2f33; color: white; margin: 0; }
            .container { background: #23272a; padding: 2.5rem; border-radius: 12px; box-shadow: 0 8px 24px rgba(0,0,0,0.4); text-align: center; max-width: 400px; width: 90%; }
            button { background: #5865f2; color: white; border: none; padding: 12px 24px; border-radius: 4px; cursor: pointer; font-size: 16px; font-weight: 500; width: 100%; }
            button:hover { background: #4752c4; }
        </style>
    </head>
    <body>
        <div class="container">
            <h2>Bem-vindo ao Denoxis</h2>
            <p>Clique abaixo para entrar com sua conta do Discord.</p>
            <button onclick="location.href='/login'">Autorizar com Discord</button>
        </div>
    </body>
    </html>
  `);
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
    "&scope=identify" +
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
      headers: {
          Authorization: "Bearer " + tokenData.access_token
      }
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
      expiresAt: Date.now() + (24 * 60 * 60 * 1000)
    };
    saveTokens(tokens);

    console.log("Token gerado, redirecionando...");
    res.redirect("/?token=" + sessionToken);
  } catch (err) {
    console.error("Erro no processo de Auth:", err);
    res.status(500).send("Erro interno no OAuth.");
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

app.listen(PORT, "0.0.0.0", () => {
  console.log("Servidor OAuth rodando na porta " + PORT);
});
