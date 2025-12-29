const router = require("express").Router();
const fs = require("fs");

const FILE = "./config/guildConfig.json";

function load() {
  if (!fs.existsSync(FILE)) fs.writeFileSync(FILE, "{}");
  return JSON.parse(fs.readFileSync(FILE));
}

router.post("/api/config/:guildId", (req, res) => {
  const db = load();
  db[req.params.guildId] = req.body;
  fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
  res.json({ ok: true });
});

router.get("/api/config/:guildId", (req, res) => {
  const db = load();
  res.json(db[req.params.guildId] || {});
});

module.exports = router;