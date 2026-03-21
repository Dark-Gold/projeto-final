const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const fs = require("fs");

const ECONOMY_FILE = "./economy.json";
const GAMES_FILE = "./blackjack_games.json";

function loadEconomy() {
  if (!fs.existsSync(ECONOMY_FILE)) fs.writeFileSync(ECONOMY_FILE, "{}");
  return JSON.parse(fs.readFileSync(ECONOMY_FILE, "utf8"));
}
function saveEconomy(data) { fs.writeFileSync(ECONOMY_FILE, JSON.stringify(data, null, 2)); }

function loadGames() {
  try {
    if (fs.existsSync(GAMES_FILE)) return JSON.parse(fs.readFileSync(GAMES_FILE, "utf8"));
  } catch (e) {}
  return {};
}
function saveGames(data) {
  try { fs.writeFileSync(GAMES_FILE, JSON.stringify(data, null, 2)); } catch (e) {}
}

const SUITS = ["♠️", "♥️", "♦️", "♣️"];
const VALUES = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

function makeDeck() {
  const deck = [];
  for (const suit of SUITS) for (const val of VALUES) deck.push({ val, suit });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function cardValue(card) {
  if (["J", "Q", "K"].includes(card.val)) return 10;
  if (card.val === "A") return 11;
  return parseInt(card.val);
}

function handValue(hand) {
  let total = hand.reduce((s, c) => s + cardValue(c), 0);
  let aces = hand.filter(c => c.val === "A").length;
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return total;
}

function handStr(hand) {
  return hand.map(c => `${c.val}${c.suit}`).join("  ");
}

const COOLDOWNS = new Map();

module.exports = {
  data: new SlashCommandBuilder()
    .setName("blackjack")
    .setDescription("🃏 Jogue Blackjack contra o dealer!")
    .addIntegerOption(opt =>
      opt.setName("aposta").setDescription("💸 Quantidade de Noxis a apostar no Blackjack (mínimo: 50)").setRequired(true).setMinValue(50)
    ),

  async execute(interaction) {
    const userId = interaction.user.id;
    const aposta = interaction.options.getInteger("aposta");

    if (!aposta) {
      const helpEmbed = new EmbedBuilder()
        .setTitle("🃏 Blackjack — Como jogar")
        .setColor(0x1a1a2e)
        .setDescription("Jogue contra o dealer e tente chegar o mais perto de **21** sem ultrapassar!\nBateu 21 exato = **Blackjack** (paga 2.5x a aposta).")
        .addFields(
          { name: "📋 Uso", value: "`d.blackjack <aposta>`\nEx: `d.blackjack 500`", inline: false },
          { name: "💰 Aposta mínima", value: "50 Noxis", inline: true },
          { name: "🎲 Cooldown", value: "15 segundos", inline: true },
          { name: "🃏 Ações disponíveis", value:
            "**Hit** — Pega mais uma carta\n" +
            "**Stand** — Para com as cartas atuais\n" +
            "**Double** — Dobra a aposta e pega só 1 carta",
            inline: false },
          { name: "🏆 Pagamentos", value:
            "Blackjack natural → **2.5x**\nVitória → **2x**\nEmpate → **1x** (devolve aposta)\nDerrota → **perde tudo**",
            inline: false },
        )
        .setFooter({ text: "Blackjack • Aposta mínima: 50 Noxis" });
      return interaction.reply({ embeds: [helpEmbed], ephemeral: true });
    }

    const now = Date.now();
    const last = COOLDOWNS.get(userId) || 0;
    if (now - last < 15000) {
      const restante = Math.ceil((15000 - (now - last)) / 1000);
      return interaction.reply({ content: `${getEmoji("error")} | Aguarde **${restante}s** para jogar novamente.`, ephemeral: true });
    }

    const games = loadGames();
    if (games[userId]) {
      return interaction.reply({ content: `${getEmoji("error")} | Você já tem uma partida em andamento! Use os botões para continuar ou aguarde o tempo esgotar.`, ephemeral: true });
    }

    const economy = loadEconomy();
    const user = economy[userId] || { money: 0 };
    const saldo = user.money || 0;

    if (aposta > saldo) {
      return interaction.reply({ content: `${getEmoji("error")} | Saldo insuficiente! Você tem **${saldo.toLocaleString()} Noxis**.`, ephemeral: true });
    }

    await interaction.deferReply();
    COOLDOWNS.set(userId, now);

    const deck = makeDeck();
    const playerHand = [deck.pop(), deck.pop()];
    const dealerHand = [deck.pop(), deck.pop()];

    const game = { deck, playerHand, dealerHand, aposta, userId, expiresAt: Date.now() + 120000 };
    games[userId] = game;
    saveGames(games);

    // Blackjack natural imediato
    if (handValue(playerHand) === 21) {
      delete games[userId];
      saveGames(games);
      const ganho = Math.floor(aposta * 2.5);
      user.money = saldo - aposta + ganho;
      economy[userId] = user;
      saveEconomy(economy);
      return interaction.editReply({ embeds: [buildEmbed(game, "blackjack", ganho - aposta)], components: [] });
    }

    await interaction.editReply({ embeds: [buildEmbed(game, "playing", 0)], components: [buildRow()] });

    // Timeout de 2 min
    setTimeout(() => {
      const currentGames = loadGames();
      if (currentGames[userId]) {
        delete currentGames[userId];
        saveGames(currentGames);
        const eco2 = loadEconomy();
        const u2 = eco2[userId] || { money: 0 };
        u2.money = Math.max(0, (u2.money || 0) - aposta);
        eco2[userId] = u2;
        saveEconomy(eco2);
        interaction.editReply({ embeds: [buildEmbed(game, "timeout", -aposta)], components: [] }).catch(() => {});
      }
    }, 120000);
  },

  async handleButton(interaction) {
    const userId = interaction.user.id;
    const games = loadGames();
    const game = games[userId];

    if (!game) {
      return interaction.reply({ content: `${getEmoji("error")} | Jogo não encontrado. Inicie um novo com \`d.blackjack <valor>\`.`, ephemeral: true });
    }

    // Verifica se o jogo expirou
    if (game.expiresAt && Date.now() > game.expiresAt) {
      delete games[userId];
      saveGames(games);
      const economy = loadEconomy();
      const user = economy[userId] || { money: 0 };
      user.money = Math.max(0, (user.money || 0) - game.aposta);
      economy[userId] = user;
      saveEconomy(economy);
      return interaction.update({ embeds: [buildEmbed(game, "timeout", -game.aposta)], components: [] });
    }

    await interaction.deferUpdate();

    const action = interaction.customId.replace("bj_", "");
    const economy = loadEconomy();
    const user = economy[userId] || { money: 0 };

    if (action === "hit") {
      game.playerHand.push(game.deck.pop());
      const pv = handValue(game.playerHand);

      if (pv > 21) {
        delete games[userId];
        saveGames(games);
        user.money = Math.max(0, (user.money || 0) - game.aposta);
        economy[userId] = user;
        saveEconomy(economy);
        return interaction.editReply({ embeds: [buildEmbed(game, "bust", -game.aposta, `💥 **Ultrapassou 21!** Sua mão ficou em **${pv}**. Você perdeu **${game.aposta.toLocaleString()} Noxis**!`)], components: [] });
      }

      if (pv === 21) {
        games[userId] = game;
        saveGames(games);
        return finishDealer(interaction, game, economy, user, games);
      }

      games[userId] = game;
      saveGames(games);
      await interaction.editReply({ embeds: [buildEmbed(game, "playing", 0)], components: [buildRow()] });

    } else if (action === "stand") {
      await finishDealer(interaction, game, economy, user, games);

    } else if (action === "double") {
      const saldo = user.money || 0;
      if (saldo < game.aposta) {
        return interaction.followUp({ content: `${getEmoji("error")} | Saldo insuficiente para dobrar!`, ephemeral: true });
      }
      game.aposta *= 2;
      game.playerHand.push(game.deck.pop());
      const pv = handValue(game.playerHand);

      if (pv > 21) {
        delete games[userId];
        saveGames(games);
        user.money = Math.max(0, (user.money || 0) - game.aposta);
        economy[userId] = user;
        saveEconomy(economy);
        return interaction.editReply({ embeds: [buildEmbed(game, "bust", -game.aposta, `💥 **Ultrapassou 21!** Sua mão ficou em **${pv}**. Você perdeu **${game.aposta.toLocaleString()} Noxis** (dobrado)!`)], components: [] });
      }

      await finishDealer(interaction, game, economy, user, games);
    }
  }
};

async function finishDealer(interaction, game, economy, user, games) {
  delete games[game.userId];
  saveGames(games);

  while (handValue(game.dealerHand) < 17) {
    game.dealerHand.push(game.deck.pop());
  }

  const pv = handValue(game.playerHand);
  const dv = handValue(game.dealerHand);
  let resultado, lucro, ganho, status;

  if (dv > 21 || pv > dv) {
    ganho = game.aposta * 2;
    lucro = game.aposta;
    resultado = `🎉 **Você ganhou!** Sua mão (${pv}) bateu o dealer (${dv > 21 ? `${dv} — ultrapassou!` : dv}).`;
    status = "win";
  } else if (pv === dv) {
    ganho = game.aposta;
    lucro = 0;
    resultado = `🤝 **Empate!** Ambos fizeram **${pv}**. Sua aposta foi devolvida.`;
    status = "push";
  } else {
    ganho = 0;
    lucro = -game.aposta;
    resultado = `😔 **Dealer ganhou!** Dealer (${dv}) bateu sua mão (${pv}).`;
    status = "lose";
  }

  user.money = Math.max(0, (user.money || 0) - game.aposta + ganho);
  economy[game.userId] = user;
  saveEconomy(economy);

  await interaction.editReply({ embeds: [buildEmbed(game, status, lucro, resultado)], components: [] });
}

function buildEmbed(game, status, lucro, resultadoMsg) {
  const pv = handValue(game.playerHand);
  const dv = handValue(game.dealerHand);
  const hideDealer = status === "playing";

  const COLORS = { playing: 0x5865f2, win: 0x10b981, lose: 0xef4444, push: 0xf59e0b, bust: 0xef4444, blackjack: 0xffd700, timeout: 0x6b7280 };
  const TITLES = {
    playing:   "🃏 Blackjack — Sua vez",
    win:       "🃏 Blackjack — Você ganhou! 🎉",
    lose:      "🃏 Blackjack — Dealer ganhou",
    push:      "🃏 Blackjack — Empate 🤝",
    bust:      "🃏 Blackjack — Estourou! 💥",
    blackjack: "🃏 BLACKJACK! 🌟",
    timeout:   "🃏 Blackjack — Tempo esgotado ⏱️"
  };

  const DEFAULT_MSGS = {
    playing:   "Escolha sua ação:",
    bust:      `💥 Ultrapassou 21! Você perdeu ${(game.aposta || 0).toLocaleString()} Noxis.`,
    timeout:   "⏱️ Tempo esgotado! Sua aposta foi perdida.",
    blackjack: `🌟 Blackjack Natural! Você ganhou **${Math.floor((game.aposta || 0) * 1.5).toLocaleString()} Noxis** de bônus!`,
    win:       "🎉 Você ganhou!",
    lose:      "😔 Dealer ganhou.",
    push:      "🤝 Empate! Aposta devolvida."
  };

  const description = resultadoMsg || DEFAULT_MSGS[status] || "Resultado apurado.";

  const dealerShow = hideDealer
    ? `${game.dealerHand[0].val}${game.dealerHand[0].suit}  🂠  (${cardValue(game.dealerHand[0])}+?)`
    : `${handStr(game.dealerHand)}  **(${dv})**`;

  const lucroStr = lucro > 0 ? `+${lucro.toLocaleString()}` : (lucro || 0).toLocaleString();

  const embed = new EmbedBuilder()
    .setTitle(TITLES[status] || "🃏 Blackjack")
    .setColor(COLORS[status] || 0x5865f2)
    .setDescription(description)
    .addFields(
      { name: "🎴 Dealer", value: dealerShow, inline: false },
      { name: "🃏 Sua mão", value: `${handStr(game.playerHand)}  **(${pv})**`, inline: false },
      { name: "💸 Aposta", value: `${(game.aposta || 0).toLocaleString()} Noxis`, inline: true },
      ...(status !== "playing" ? [{ name: "📊 Resultado", value: `${lucroStr} Noxis`, inline: true }] : [])
    )
    .setFooter({ text: "Blackjack • Objetivo: chegar mais perto de 21 sem ultrapassar" })
    .setTimestamp();

  return embed;
}

function buildRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("bj_hit").setLabel("🃏 Pedir").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("bj_stand").setLabel("✋ Parar").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("bj_double").setLabel("💎 Dobrar").setStyle(ButtonStyle.Success)
  );
}
