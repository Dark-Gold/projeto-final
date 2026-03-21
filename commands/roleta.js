const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const fs = require("fs");

const ECONOMY_FILE = "./economy.json";
function loadEconomy() {
  if (!fs.existsSync(ECONOMY_FILE)) fs.writeFileSync(ECONOMY_FILE, "{}");
  return JSON.parse(fs.readFileSync(ECONOMY_FILE, "utf8"));
}
function saveEconomy(data) { fs.writeFileSync(ECONOMY_FILE, JSON.stringify(data, null, 2)); }

const REDS = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
const BLACKS = [2,4,6,8,10,11,13,15,17,20,22,24,26,28,29,31,33,35];

function getColor(n) {
  if (n === 0) return "verde";
  if (REDS.includes(n)) return "vermelho";
  return "preto";
}

const COLOR_EMOJIS = { verde: "🟢", vermelho: "🔴", preto: "⚫" };

const COOLDOWNS = new Map();

module.exports = {
  data: new SlashCommandBuilder()
    .setName("roleta")
    .setDescription("🎡 Gire a roleta e aposte na cor ou número!")
    .addIntegerOption(opt =>
      opt.setName("aposta").setDescription("💸 Quantidade de Noxis a apostar na roleta (mínimo: 50)").setRequired(true).setMinValue(50)
    )
    .addStringOption(opt =>
      opt.setName("escolha")
        .setDescription("🎯 Escolha onde apostar: cor, par/ímpar ou faixa de número")
        .setRequired(true)
        .addChoices(
          { name: "🔴 Vermelho (2x)", value: "vermelho" },
          { name: "⚫ Preto (2x)", value: "preto" },
          { name: "🟢 Verde/Zero (14x)", value: "verde" },
          { name: "📊 Par (2x)", value: "par" },
          { name: "📊 Ímpar (2x)", value: "impar" },
          { name: "⬇️ Baixo 1-18 (2x)", value: "baixo" },
          { name: "⬆️ Alto 19-36 (2x)", value: "alto" },
        )
    ),

  async execute(interaction) {
    const userId = interaction.user.id;
    const aposta = interaction.options.getInteger("aposta");
    const escolha = interaction.options.getString("escolha");

    if (!aposta || !escolha) {
      const helpEmbed = new EmbedBuilder()
        .setTitle("🎡 Roleta — Como jogar")
        .setColor(0xe03c3c)
        .setDescription("A bola gira na roleta de 0 a 36. Escolha onde apostar e torça para acertar!")
        .addFields(
          { name: "📋 Uso", value: "`d.roleta <aposta> <escolha>`\nEx: `d.roleta 200 vermelho`", inline: false },
          { name: "💰 Aposta mínima", value: "50 Noxis", inline: true },
          { name: "🎲 Cooldown", value: "10 segundos", inline: true },
          { name: "🎯 Opções de aposta", value:
            "🔴 `vermelho` → **2x** (números vermelhos)\n" +
            "⚫ `preto` → **2x** (números pretos)\n" +
            "🟢 `verde` → **14x** (número 0)\n" +
            "🔢 `par` → **2x** (números pares)\n" +
            "🔢 `impar` → **2x** (números ímpares)\n" +
            "⬇️ `baixo` → **2x** (1 a 18)\n" +
            "⬆️ `alto` → **2x** (19 a 36)",
            inline: false },
        )
        .setFooter({ text: "Roleta • Aposta mínima: 50 Noxis" });
      return interaction.reply({ embeds: [helpEmbed], ephemeral: true });
    }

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

    const numero = Math.floor(Math.random() * 37); // 0 a 36
    const cor = getColor(numero);
    const corEmoji = COLOR_EMOJIS[cor];

    // Verifica vitória
    let multiplicador = 0;
    let ganhou = false;

    if (escolha === "vermelho" && cor === "vermelho") { multiplicador = 2; ganhou = true; }
    else if (escolha === "preto" && cor === "preto")   { multiplicador = 2; ganhou = true; }
    else if (escolha === "verde" && cor === "verde")   { multiplicador = 14; ganhou = true; }
    else if (escolha === "par" && numero !== 0 && numero % 2 === 0) { multiplicador = 2; ganhou = true; }
    else if (escolha === "impar" && numero % 2 !== 0)  { multiplicador = 2; ganhou = true; }
    else if (escolha === "baixo" && numero >= 1 && numero <= 18) { multiplicador = 2; ganhou = true; }
    else if (escolha === "alto" && numero >= 19 && numero <= 36) { multiplicador = 2; ganhou = true; }

    const ganho = ganhou ? Math.floor(aposta * multiplicador) : 0;
    const lucro = ganho - aposta;
    user.money = saldo - aposta + ganho;
    economy[userId] = user;
    saveEconomy(economy);

    const ESCOLHA_LABELS = {
      vermelho: "🔴 Vermelho", preto: "⚫ Preto", verde: "🟢 Verde/Zero",
      par: "📊 Par", impar: "📊 Ímpar", baixo: "⬇️ Baixo (1-18)", alto: "⬆️ Alto (19-36)"
    };

    const lucroStr = lucro >= 0 ? `+${lucro.toLocaleString()}` : lucro.toLocaleString();
    const cor_embed = ganhou ? (cor === "verde" ? 0x10b981 : cor === "vermelho" ? 0xef4444 : 0x374151) : 0x6b7280;

    const embed = new EmbedBuilder()
      .setTitle("🎡 Roleta")
      .setColor(ganhou ? 0x10b981 : 0xef4444)
      .setDescription(
        `A roleta girou e parou em...\n\n` +
        `# ${corEmoji} **${numero}** — ${cor.charAt(0).toUpperCase() + cor.slice(1)}\n\n` +
        (ganhou
          ? `🎉 **Você ganhou!** ${ESCOLHA_LABELS[escolha]} estava certo!\nPrêmio: **${ganho.toLocaleString()} Noxis** (${multiplicador}x)`
          : `😔 **Você perdeu.** Sua aposta em ${ESCOLHA_LABELS[escolha]} não acertou.`)
      )
      .addFields(
        { name: "🎯 Sua aposta", value: ESCOLHA_LABELS[escolha], inline: true },
        { name: "💸 Apostado", value: `${aposta.toLocaleString()} Noxis`, inline: true },
        { name: "📊 Resultado", value: `${lucroStr} Noxis`, inline: true },
        { name: "💰 Novo Saldo", value: `${user.money.toLocaleString()} Noxis`, inline: false }
      )
      .setFooter({ text: `${interaction.user.username} • Use /roleta para jogar novamente`, iconURL: interaction.user.displayAvatarURL() })
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  }
};
