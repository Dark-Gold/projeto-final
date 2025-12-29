const router = require("express").Router();
const fetch = require("node-fetch");

router.get("/login", (req, res) => {
  const redirect = `https://discord.com/oauth2/authorize` +
    `?client_id=${process.env.CLIENT_ID}` +
    `&redirect_uri=${encodeURIComponent(process.env.REDIRECT_URI)}` +
    `&response_type=code&scope=identify guilds`;

  res.redirect(redirect);
});

router.get("/callback", async (req, res) => {
  const code = req.query.code;

  const data = await fetch("https://discord.com/api/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.CLIENT_ID,
      client_secret: process.env.CLIENT_SECRET,
      grant_type: "authorization_code",
      code,
      redirect_uri: process.env.REDIRECT_URI
    })
  }).then(r => r.json());

  const user = await fetch("https://discord.com/api/users/@me", {
    headers: { Authorization: `Bearer ${data.access_token}` }
  }).then(r => r.json());

  req.session.user = user;
  req.session.token = data.access_token;

  res.redirect("/dashboard");
});

module.exports = router;