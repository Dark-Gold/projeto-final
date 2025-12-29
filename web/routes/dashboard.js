const router = require("express").Router();
const fetch = require("node-fetch");

router.get("/dashboard", async (req, res) => {
  if (!req.session.user) return res.redirect("/login");

  const guilds = await fetch("https://discord.com/api/users/@me/guilds", {
    headers: { Authorization: `Bearer ${req.session.token}` }
  }).then(r => r.json());

  res.json({
    user: req.session.user,
    guilds: guilds.filter(g => (g.permissions & 0x20) === 0x20) // ADMIN
  });
});

module.exports = router;