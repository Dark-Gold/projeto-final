const express = require("express");
const path = require("path");
const fetch = require("node-fetch");
const session = require("express-session");
const FileStore = require("session-file-store")(session);
require("dotenv").config();

const app = express();
const PORT = 5000;

app.set('trust proxy', 1);

app.use(
  session({
    store: new FileStore({
      path: './sessions',
      ttl: 86400,
      retries: 0
    }),
    secret: process.env.SESSION_SECRET || "segredo",
    resave: false,
    saveUninitialized: false,
    name: 'discord_session',
    proxy: true,
    cookie: {
      secure: true,
      sameSite: 'none',
      httpOnly: false,
      maxAge: 24 * 60 * 60 * 1000,
      path: '/'
    }
  })
);

app.use(express.static(path.join(__dirname, "public")));

// ================= HOME =================
app.get("/", (req, res) => {
  console.log("Acessando / - ID da Sessão:", req.sessionID);
  console.log("Acessando / - Usuário na Sessão:", req.session.user ? "Logado" : "Deslogado");
  
  if (req.session.user) {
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
                  ${req.session.user.avatar ? `<img class="avatar" src="https://cdn.discordapp.com/avatars/${req.session.user.id}/${req.session.user.avatar}.png" alt="Avatar">` : ''}
                  <strong>${req.session.user.username}</strong>
              </div>
              <p>O seu login foi concluído com sucesso!</p>
              <button onclick="location.href='/logout'" class="logout-btn">Sair da Conta</button>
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

    const token = await tokenRes.json();

    if (!token.access_token) {
      console.log("Erro no token:", token);
      return res.send("Erro ao obter token do Discord.");
    }

    const userRes = await fetch("https://discord.com/api/users/@me", {
      headers: {
          Authorization: "Bearer " + token.access_token
      }
    });

    const user = await userRes.json();
    console.log("Usuário Discord obtido:", user.username);

    req.session.user = {
      id: user.id,
      username: user.username,
      avatar: user.avatar
    };

    req.session.save((err) => {
      if (err) {
        console.error("Erro ao salvar sessão:", err);
        return res.status(500).send("Erro ao salvar sessão");
      }
      console.log("Sessão salva com sucesso, redirecionando...");
      res.redirect("/");
    });
  } catch (err) {
    console.error("Erro no processo de Auth:", err);
    res.status(500).send("Erro interno no OAuth.");
  }
});

// ================= LOGOUT =================
app.get("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/"));
});

app.listen(PORT, "0.0.0.0", () => {
  console.log("Servidor OAuth rodando na porta " + PORT);
});
