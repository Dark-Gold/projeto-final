const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const fs = require("fs");

const ECONOMY_FILE = "./economy.json";
function loadEconomy() {
  if (!fs.existsSync(ECONOMY_FILE)) fs.writeFileSync(ECONOMY_FILE, "{}");
  return JSON.parse(fs.readFileSync(ECONOMY_FILE, "utf8"));
}
function saveEconomy(data) { fs.writeFileSync(ECONOMY_FILE, JSON.stringify(data, null, 2)); }

const SYMBOLS = [
  { emoji: "🍒", weight: 30, mult: 2 },
  { emoji: "🍋", weight: 25, mult: 2.5 },
  { emoji: "🍊", weight: 20, mult: 3 },
  { emoji: "🍇", weight: 12, mult: 4 },
  { emoji: "💎", weight: 7,  mult: 6 },
  { emoji: "7️⃣",  weight: 4,  mult: 10 },
  { emoji: "⭐",  weight: 2,  mult: 20 },
];

const TOTAL_WEIGHT = SYMBOLS.reduce((s, sym) => s + sym.weight, 0);

function spin() {
  let r = Math.random() * TOTAL_WEIGHT;
  for (const sym of SYMBOLS) {
    r -= sym.weight;
    if (r <= 0) return sym;
  }
  return SYMBOLS[0];
}

function buildReels() {
  return [spin(), spin(), spin()];
}

const COOLDOWNS = new Map();

module.exports = {
  data: new SlashCommandBuilder()
    .setName("slots")
    .setDescription("🎰 Jogue na caça-níqueis e tente a sorte!")
    .addIntegerOption(opt =>
      opt.setName("aposta")
        .setDescription("💸 Quantidade de Noxis a apostar nos slots (mínimo: 50)")
        .setRequired(true)
        .setMinValue(50)
    ),

  async execute(interaction) {
    const userId = interaction.user.id;
    const aposta = interaction.options.getInteger("aposta");

    if (!aposta) {
      const helpEmbed = new EmbedBuilder()
        .setTitle("🎰 Slots — Como jogar")
        .setColor(0xffd700)
        .setDescription("Gire os rolos e torça para que os símbolos se alinhem! 3 iguais = jackpot, 2 iguais = prêmio menor.")
        .addFields(
          { name: "📋 Uso", value: "`d.slots <aposta>`\nEx: `d.slots 200`", inline: false },
          { name: "💰 Aposta mínima", value: "50 Noxis", inline: true },
          { name: "🎲 Cooldown", value: "10 segundos", inline: true },
          { name: "🏆 Prêmios (3 iguais)", value: "💎 Diamante → **10x**\n7️⃣ Sete → **7x**\n🍀 Trevo → **5x**\n🍇 Uva → **4x**\n🍊 Laranja → **3x**\n🍋 Limão → **2.5x**\n🍒 Cereja → **2x**\n🔔 Sino → **1.5x**", inline: true },
          { name: "✌️ Prêmios (2 iguais)", value: "Metade do multiplicador do trio!", inline: true },
        )
        .setFooter({ text: "Slots • Aposta mínima: 50 Noxis" });
      return interaction.reply({ embeds: [helpEmbed], ephemeral: true });
    }

    // Cooldown de 10s
    const now = Date.now();
    const last = COOLDOWNS.get(userId) || 0;
    if (now - last < 10000) {
      const restante = Math.ceil((10000 - (now - last)) / 1000);
      return interaction.reply({ content: `${getEmoji("error")} | Aguarde **${restante}s** para jogar novamente.`, ephemeral: true });
    }
    COOLDOWNS.set(userId, now);

    const economy = loadEconomy();
    const user = economy[userId] || { money: 0 };
    const saldo = user.money || 0;

    if (aposta > saldo) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não tem Noxis suficientes! Saldo: **${saldo.toLocaleString()} Noxis**`, ephemeral: true });
    }

    await interaction.deferReply();

    // Gira os rolos
    const reels = buildReels();
    const emojis = reels.map(r => r.emoji);
    const display = emojis.join(" | ");

    // Verifica resultado
    let ganho = 0;
    let resultado = "";
    let cor = 0xff4444;

    if (emojis[0] === emojis[1] && emojis[1] === emojis[2]) {
      // Jackpot — três iguais
      ganho = Math.floor(aposta * reels[0].mult);
      resultado = `🎉 **JACKPOT!** Três **${emojis[0]}** — você ganhou **${ganho.toLocaleString()} Noxis**!`;
      cor = 0xffd700;
    } else if (emojis[0] === emojis[1] || emojis[1] === emojis[2] || emojis[0] === emojis[2]) {
      // Dois iguais
      const sym = emojis[0] === emojis[1] ? reels[0] : (emojis[1] === emojis[2] ? reels[1] : reels[0]);
      ganho = Math.floor(aposta * (sym.mult * 0.5));
      resultado = `✨ **Quase lá!** Dois **${sym.emoji}** — você ganhou **${ganho.toLocaleString()} Noxis**!`;
      cor = 0xa855f7;
    } else {
      ganho = 0;
      resultado = `😔 **Sem sorte!** Você perdeu **${aposta.toLocaleString()} Noxis**.`;
      cor = 0xef4444;
    }

    const lucro = ganho - aposta;
    user.money = saldo - aposta + ganho;
    economy[userId] = user;
    saveEconomy(economy);

    const novoSaldo = user.money;
    const lucroStr = lucro >= 0 ? `+${lucro.toLocaleString()}` : lucro.toLocaleString();

    const embed = new EmbedBuilder()
      .setTitle("🎰 Caça-Níqueis")
      .setColor(cor)
      .setDescription(`> ${display}\n\n${resultado}`)
      .addFields(
        { name: "💸 Apostou", value: `${aposta.toLocaleString()} Noxis`, inline: true },
        { name: "📊 Resultado", value: `${lucroStr} Noxis`, inline: true },
        { name: "💰 Novo Saldo", value: `${novoSaldo.toLocaleString()} Noxis`, inline: true }
      )
      .setFooter({ text: `${interaction.user.username} • Use /slots para jogar novamente`, iconURL: interaction.user.displayAvatarURL() })
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  }
};
