const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const fs = require("fs");

const ECONOMY_FILE = "./economy.json";
const CRASH_FILE   = "./crash_games.json";

function loadEconomy() {
  if (!fs.existsSync(ECONOMY_FILE)) fs.writeFileSync(ECONOMY_FILE, "{}");
  return JSON.parse(fs.readFileSync(ECONOMY_FILE, "utf8"));
}
function saveEconomy(d) { fs.writeFileSync(ECONOMY_FILE, JSON.stringify(d, null, 2)); }
function loadCrash()    {
  try { if (fs.existsSync(CRASH_FILE)) return JSON.parse(fs.readFileSync(CRASH_FILE, "utf8")); } catch(e) {}
  return {};
}
function saveCrash(d)   { try { fs.writeFileSync(CRASH_FILE, JSON.stringify(d, null, 2)); } catch(e) {} }

// Gera ponto de crash (distribuição exponencial inversa — maioria entre 1x-3x, raramente >10x)
function generateCrashPoint() {
  const r = Math.random();
  if (r < 0.01) return 0.0; // 1% chance de crash imediato
  return Math.max(1.01, Math.floor(100 / r) / 100);
}

// Barra de progresso visual
function progressBar(current, max) {
  const pct = Math.min(current / max, 1);
  const filled = Math.round(pct * 12);
  return "🟩".repeat(filled) + "⬛".repeat(12 - filled);
}

function rocketLine(mult) {
  const steps = ["🚀", "🛸", "🌙", "⭐", "🌟", "☀️", "🔥", "💥"];
  const idx = Math.min(Math.floor((mult - 1) / 1.5), steps.length - 1);
  return steps[idx];
}

const COOLDOWNS = new Map();

module.exports = {
  data: new SlashCommandBuilder()
    .setName("crash")
    .setDescription("🚀 Aposte no Crash e saque antes que o foguete exploda!")
    .addIntegerOption(o => o.setName("aposta").setDescription("💸 Quantidade de Noxis a apostar no Crash (mínimo: 50)").setRequired(true).setMinValue(50))
    .addStringOption(o =>
      o.setName("saque_automatico")
        .setDescription("🎯 Multiplicador para saque automático (ex: 2.0x, 3.0x)")
        .setRequired(false)
        .addChoices(
          { name: "1.2x (seguro)", value: "1.2" },
          { name: "1.5x", value: "1.5" },
          { name: "2.0x", value: "2.0" },
          { name: "3.0x", value: "3.0" },
          { name: "5.0x", value: "5.0" },
          { name: "10.0x (alto risco)", value: "10.0" },
          { name: "Manual (clique para sacar)", value: "manual" },
        )
    ),

  async execute(interaction) {
    const userId       = interaction.user.id;
    const aposta       = interaction.options.getInteger("aposta");
    const autoStr      = interaction.options.getString("saque_automatico") || "manual";

    if (!aposta) {
      const helpEmbed = new EmbedBuilder()
        .setTitle("🚀 Crash — Como jogar")
        .setColor(0xa855f7)
        .setDescription("O foguete decola e o multiplicador sobe. Saque antes que ele exploda e leve o prêmio! Quanto mais esperar, mais arrisca.")
        .addFields(
          { name: "📋 Uso", value: "`d.crash <aposta> [saque_automatico]`\nEx: `d.crash 500` ou `d.crash 500 2.0`", inline: false },
          { name: "💰 Aposta mínima", value: "50 Noxis", inline: true },
          { name: "🎲 Cooldown", value: "12 segundos", inline: true },
          { name: "⚡ Modos de jogo", value:
            "**Automático** — Escolhe um multiplicador alvo (1.2x, 1.5x, 2x, 3x, 5x, 10x) e o resultado é instantâneo\n" +
            "**Manual** — Clica no botão 💰 Sacar enquanto o foguete sobe em tempo real",
            inline: false },
          { name: "📈 Como funciona o crash", value:
            "O ponto de crash é aleatório. Maioria entre 1x–3x, raramente ultrapassa 10x.\n1% de chance de crash instantâneo antes de 1x.",
            inline: false },
        )
        .setFooter({ text: "Crash • Aposta mínima: 50 Noxis" });
      return interaction.reply({ embeds: [helpEmbed], ephemeral: true });
    }

    const now = Date.now();
    if (now - (COOLDOWNS.get(userId) || 0) < 12000) {
      const r = Math.ceil((12000 - (now - COOLDOWNS.get(userId))) / 1000);
      return interaction.reply({ content: `${getEmoji("error")} | Aguarde **${r}s**.`, ephemeral: true });
    }

    const active = loadCrash();
    if (active[userId]) {
      // Limpa automaticamente sessões expiradas (>35s)
      if (Date.now() > (active[userId].startTime || 0) + 35000) {
        delete active[userId];
        saveCrash(active);
      } else {
        return interaction.reply({ content: `${getEmoji("error")} | Você já tem um jogo em andamento!`, ephemeral: true });
      }
    }

    const economy = loadEconomy();
    const user    = economy[userId] || { money: 0 };
    if (aposta > (user.money || 0)) {
      return interaction.reply({ content: `${getEmoji("error")} | Saldo insuficiente! Você tem **${(user.money||0).toLocaleString()} Noxis**.`, ephemeral: true });
    }

    await interaction.deferReply();
    COOLDOWNS.set(userId, now);

    const crashPoint = generateCrashPoint();
    const isManual   = autoStr === "manual";
    const autoAt     = isManual ? null : parseFloat(autoStr);

    // Crash imediato antes de 1x
    if (crashPoint < 1.01) {
      user.money = Math.max(0, (user.money || 0) - aposta);
      economy[userId] = user; saveEconomy(economy);

      const embed = new EmbedBuilder()
        .setTitle("🚀 Crash — 💥 CRASH INSTANTÂNEO!")
        .setColor(0xef4444)
        .setDescription(`**O foguete explodiu antes de decolar!**\n\n💥 Crash em: **${crashPoint.toFixed(2)}x**\n\nVocê perdeu **${aposta.toLocaleString()} Noxis**.`)
        .addFields({ name: "💸 Aposta", value: `${aposta.toLocaleString()} Noxis`, inline: true }, { name: "📊 Resultado", value: `-${aposta.toLocaleString()} Noxis`, inline: true })
        .setFooter({ text: "Crash • Tente novamente!" })
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    }

    // Saque automático — resultado imediato
    if (autoAt !== null) {
      if (autoAt <= crashPoint) {
        const payout = Math.floor(aposta * autoAt);
        const lucro  = payout - aposta;
        user.money = Math.max(0, (user.money || 0) - aposta + payout);
        economy[userId] = user; saveEconomy(economy);

        const embed = new EmbedBuilder()
          .setTitle("🚀 Crash — 🎉 Sacou na hora!")
          .setColor(0x10b981)
          .setDescription(
            `${rocketLine(autoAt)} O foguete subiu até **${crashPoint.toFixed(2)}x** antes de explodir!\n\n` +
            `Você sacou em **${autoAt.toFixed(2)}x** automaticamente.\n` +
            progressBar(autoAt, Math.max(crashPoint, autoAt + 2))
          )
          .addFields(
            { name: "💸 Aposta",   value: `${aposta.toLocaleString()} Noxis`, inline: true },
            { name: "📈 Sacou em", value: `${autoAt.toFixed(2)}x`,             inline: true },
            { name: "💰 Ganhou",   value: `+${lucro.toLocaleString()} Noxis`,  inline: true },
          )
          .setFooter({ text: "Crash • Tente novamente!" })
          .setTimestamp();

        return interaction.editReply({ embeds: [embed] });
      } else {
        // Crash antes do saque auto
        user.money = Math.max(0, (user.money || 0) - aposta);
        economy[userId] = user; saveEconomy(economy);

        const embed = new EmbedBuilder()
          .setTitle("🚀 Crash — 💥 Crash antes do saque!")
          .setColor(0xef4444)
          .setDescription(
            `💥 Crash em **${crashPoint.toFixed(2)}x** antes do seu saque automático de **${autoAt.toFixed(2)}x**!\n\n` +
            `Você perdeu **${aposta.toLocaleString()} Noxis**.`
          )
          .addFields(
            { name: "💸 Aposta",    value: `${aposta.toLocaleString()} Noxis`, inline: true },
            { name: "💥 Crash em",  value: `${crashPoint.toFixed(2)}x`,         inline: true },
            { name: "🎯 Saque era", value: `${autoAt.toFixed(2)}x`,             inline: true },
          )
          .setFooter({ text: "Crash • Tente novamente!" })
          .setTimestamp();

        return interaction.editReply({ embeds: [embed] });
      }
    }

    // Modo manual — botão de saque
    const game = {
      userId, aposta, crashPoint,
      currentMult: 1.01,
      startTime: Date.now(),
      expiresAt: Date.now() + 30000
    };
    active[userId] = game;
    saveCrash(active);

    // Simula o foguete subindo com edits periódicas
    const cashOutRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("crash_cashout")
        .setLabel("💰 Sacar agora!")
        .setStyle(ButtonStyle.Success)
    );

    const makeEmbed = (mult, crashed = false) => {
      const icon = crashed ? "💥" : rocketLine(mult);
      return new EmbedBuilder()
        .setTitle(`🚀 Crash — ${crashed ? "💥 CRASH!" : `${icon} ${mult.toFixed(2)}x`}`)
        .setColor(crashed ? 0xef4444 : mult > 5 ? 0xffd700 : mult > 2 ? 0xa855f7 : 0x5865f2)
        .setDescription(
          crashed
            ? `💥 **O foguete explodiu em ${crashPoint.toFixed(2)}x!**\nVocê perdeu **${aposta.toLocaleString()} Noxis**.`
            : `${progressBar(mult - 1, Math.max(crashPoint - 1, 1))}\n\n**Multiplicador atual:** ${mult.toFixed(2)}x\n**Potencial de saque:** ${Math.floor(aposta * mult).toLocaleString()} Noxis\n\n⚡ Clique em **Sacar** antes do crash!`
        )
        .addFields({ name: "💸 Aposta", value: `${aposta.toLocaleString()} Noxis`, inline: true })
        .setFooter({ text: "Crash • Clique SACAR antes que exploda!" })
        .setTimestamp();
    };

    await interaction.editReply({ embeds: [makeEmbed(1.01)], components: [cashOutRow] });

    // Tick a cada 2s — sobe multiplicador
    const tickInterval = setInterval(async () => {
      const currentActive = loadCrash();
      const g = currentActive[userId];

      if (!g) { clearInterval(tickInterval); return; }

      const elapsed = (Date.now() - g.startTime) / 1000;
      const newMult = parseFloat((1.01 + elapsed * 0.4).toFixed(2));

      if (newMult >= g.crashPoint) {
        clearInterval(tickInterval);
        delete currentActive[userId]; saveCrash(currentActive);

        const economy2 = loadEconomy();
        const u2 = economy2[userId] || { money: 0 };
        u2.money = Math.max(0, (u2.money || 0) - aposta);
        economy2[userId] = u2; saveEconomy(economy2);

        interaction.editReply({ embeds: [makeEmbed(g.crashPoint, true)], components: [] }).catch(() => {});
      } else {
        g.currentMult = newMult;
        currentActive[userId] = g; saveCrash(currentActive);
        interaction.editReply({ embeds: [makeEmbed(newMult)], components: [cashOutRow] }).catch(() => {});
      }
    }, 2500);

    // Timeout de segurança 30s
    setTimeout(() => {
      clearInterval(tickInterval);
      const leftover = loadCrash();
      if (leftover[userId]) {
        delete leftover[userId]; saveCrash(leftover);
      }
    }, 32000);
  },

  async handleButton(interaction) {
    const userId = interaction.user.id;
    const active = loadCrash();
    const game   = active[userId];

    if (!game) {
      return interaction.reply({ content: `${getEmoji("error")} | Jogo não encontrado ou já encerrado.`, ephemeral: true });
    }

    const mult = game.currentMult || 1.01;

    // Verifica se já crashou
    if (mult >= game.crashPoint) {
      delete active[userId]; saveCrash(active);
      return interaction.deferUpdate().catch(() => {});
    }

    delete active[userId]; saveCrash(active);
    await interaction.deferUpdate();

    const payout = Math.floor(game.aposta * mult);
    const lucro  = payout - game.aposta;

    const economy = loadEconomy();
    const user    = economy[userId] || { money: 0 };
    user.money    = Math.max(0, (user.money || 0) - game.aposta + payout);
    economy[userId] = user; saveEconomy(economy);

    const rocketLine2 = mult > 5 ? "🌟" : mult > 3 ? "⭐" : mult > 2 ? "🌙" : "🚀";
    const embed = new EmbedBuilder()
      .setTitle("🚀 Crash — 💰 Sacou!")
      .setColor(0x10b981)
      .setDescription(`${rocketLine2} Você sacou em **${mult.toFixed(2)}x** com sucesso!\n\n_(O foguete teria explodido em ${game.crashPoint.toFixed(2)}x)_`)
      .addFields(
        { name: "💸 Aposta",   value: `${game.aposta.toLocaleString()} Noxis`,   inline: true },
        { name: "📈 Sacou em", value: `${mult.toFixed(2)}x`,                      inline: true },
        { name: "💰 Ganhou",   value: `+${lucro.toLocaleString()} Noxis`,         inline: true },
      )
      .setFooter({ text: "Crash • Tente novamente!" })
      .setTimestamp();

    await interaction.editReply({ embeds: [embed], components: [] });
  }
};
