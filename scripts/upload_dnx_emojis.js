const { Client, GatewayIntentBits } = require("discord.js");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

// Servidor 1: 722831862623633488 (lotado — 50/50)
// Servidor 2: 926482945802403891 (48 slots livres)
const GUILD_ID = "926482945802403891";
const IMG_DIR = "/tmp/dnx_emojis";

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once("ready", async () => {
  console.log("Bot conectado:", client.user.tag);
  const guild = await client.guilds.fetch(GUILD_ID);
  const files = fs.readdirSync(IMG_DIR).filter(f => f.endsWith(".png"));
  const uploaded = {};
  let ok = 0, skip = 0, fail = 0;

  // Pega emojis já existentes
  const existing = await guild.emojis.fetch();
  const existingNames = new Set(existing.map(e => e.name));

  for (const file of files) {
    const name = path.basename(file, ".png");
    if (existingNames.has(name)) {
      console.log("⏭️  já existe:", name);
      const e = existing.find(e => e.name === name);
      uploaded[name] = { id: e.id, name: e.name, guildId: GUILD_ID };
      skip++;
      continue;
    }
    try {
      const img = fs.readFileSync(path.join(IMG_DIR, file));
      const emoji = await guild.emojis.create({
        attachment: img,
        name
      });
      uploaded[name] = { id: emoji.id, name: emoji.name, guildId: GUILD_ID };
      console.log("✅ uploadado:", name, "->", emoji.id);
      ok++;
      await new Promise(r => setTimeout(r, 600)); // rate limit
    } catch (e) {
      console.error("❌ erro em", name, ":", e.message);
      fail++;
    }
  }

  // Salva resultado
  const out = "assets/dnx_emoji_ids.json";
  fs.writeFileSync(out, JSON.stringify(uploaded, null, 2));
  console.log(`\n🎉 Pronto! ${ok} novos, ${skip} já existiam, ${fail} falhas`);
  console.log("📁 IDs salvos em", out);
  client.destroy();
});

client.login(process.env.TOKEN);
