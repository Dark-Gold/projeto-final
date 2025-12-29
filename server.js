const express = require("express");
const path = require("path");
const fetch = require("node-fetch");
const session = require("express-session");
require("dotenv").config();

const app = express();
const PORT = 5000;

app.use(
  session({
    secret: process.env.SESSION_SECRET || "segredo",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: true, // Necessário para HTTPS do Replit
      sameSite: 'none' // Necessário para iframes/proxies do Replit
    }
  })
);

app.use(express.static(path.join(__dirname, "public")));

// ================= HOME =================
app.get("/", (req, res) => {
  if (req.session.user) {
    return res.sendFile(path.join(__dirname, "public", "logado.html"));
  }
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

// ================= LOGIN =================
app.get("/login", (req, res) => {
  const url =
    "https://discord.com/oauth2/authorize" +
    `?client_id=${process.env.CLIENT_ID}` +
    "&response_type=code" +
    "&scope=identify" +
    `&redirect_uri=${encodeURIComponent(process.env.REDIRECT_URI)}`;

  res.redirect(url);
});

// ================= CALLBACK =================
app.get("/auth", async (req, res) => {
  const code = req.query.code;
  if (!code) return res.send("Código não recebido");

  try {
    const tokenRes = await fetch("https://discord.com/api/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.CLIENT_ID,
        client_secret: process.env.CLIENT_SECRET,
        grant_type: "authorization_code",
        code,
        redirect_uri: process.env.REDIRECT_URI
      })
    });

    const token = await tokenRes.json();

    if (!token.access_token) {
      console.log(token);
      return res.send("Erro ao obter token");
    }

    const userRes = await fetch("https://discord.com/api/users/@me", {
      headers: {
        Authorization: `Bearer ${token.access_token}`
      }
    });

    const user = await userRes.json();

    // 🔒 SALVA SESSÃO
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
      res.redirect("/");
    });
  } catch (err) {
    console.error(err);
    res.status(500).send("Erro interno no OAuth");
  }
});

// ================= LOGOUT =================
app.get("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/"));
});

app.listen(PORT, () => {
  console.log("Servidor OAuth rodando");
});