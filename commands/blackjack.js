const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const fs = require("fs");

const ECONOMY_FILE = "./economy.json";
function loadEconomy() {
  if (!fs.existsSync(ECONOMY_FILE)) fs.writeFileSync(ECONOMY_FILE, "{}");
  return JSON.parse(fs.readFileSync(ECONOMY_FILE, "utf8"));
}
function saveEconomy(data) { fs.writeFileSync(ECONOMY_FILE, JSON.stringify(data, null, 2)); }

const SUITS = ["♠️","♥️","♦️","♣️"];
const VALUES = ["A","2","3","4","5","6","7","8","9","10","J","Q","K"];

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
  if (["J","Q","K"].includes(card.val)) return 10;
  if (card.val === "A") return 11;
  return parseInt(card.val);
}

function handValue(hand) {
  let total = hand.reduce((s, c) => s + cardValue(c), 0);
  let aces = hand.filter(c => c.val === "A").length;
  while (total > 21 && aces > 0) { total -= 10; aces--; }
  return total;
}

function handStr(hand, hideSecond = false) {
  return hand.map((c, i) => (hideSecond && i === 1) ? "🂠" : `${c.val}${c.suit}`).join("  ");
}

const GAMES = new Map();
const COOLDOWNS = new Map();

module.exports = {
  data: new SlashCommandBuilder()
    .setName("blackjack")
    .setDescription("🃏 Jogue Blackjack contra o dealer!")
    .addIntegerOption(opt =>
      opt.setName("aposta").setDescription("Quantidade de Noxis para apostar (mín. 50)").setRequired(true).setMinValue(50)
    ),

  async execute(interaction) {
    const userId = interaction.user.id;
    const aposta = interaction.options.getInteger("aposta");

    if (!aposta) {
      return interaction.reply({ content: `${getEmoji("error")} | Use: \`d.blackjack <valor>\`\nEx: \`d.blackjack 500\``, ephemeral: true });
    }

    const now = Date.now();
    const last = COOLDOWNS.get(userId) || 0;
    if (now - last < 15000) {
      const restante = Math.ceil((15000 - (now - last)) / 1000);
      return interaction.reply({ content: `${getEmoji("error")} | Aguarde **${restante}s** para jogar novamente.`, ephemeral: true });
    }

    if (GAMES.has(userId)) {
      return interaction.reply({ content: `${getEmoji("error")} | Você já tem uma partida em andamento!`, ephemeral: true });
    }

    const economy = loadEconomy();
    const user = economy[userId] || { money: 0 };
    const saldo = user.money || 0;

    if (aposta > saldo) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não tem Noxis suficientes! Saldo: **${saldo.toLocaleString()} Noxis**`, ephemeral: true });
    }

    await interaction.deferReply();
    COOLDOWNS.set(userId, now);

    const deck = makeDeck();
    const playerHand = [deck.pop(), deck.pop()];
    const dealerHand = [deck.pop(), deck.pop()];

    const game = { deck, playerHand, dealerHand, aposta, userId };
    GAMES.set(userId, game);

    // Blackjack imediato?
    if (handValue(playerHand) === 21) {
      GAMES.delete(userId);
      const ganho = Math.floor(aposta * 2.5);
      user.money = saldo - aposta + ganho;
      economy[userId] = user;
      saveEconomy(economy);

      return interaction.editReply({ embeds: [buildEmbed(game, "blackjack", ganho - aposta)], components: [] });
    }

    const embed = buildEmbed(game, "playing", 0);
    const row = buildRow();
    await interaction.editReply({ embeds: [embed], components: [row] });

    // Timeout de 2 min
    setTimeout(() => {
      if (GAMES.has(userId)) {
        GAMES.delete(userId);
        const economy2 = loadEconomy();
        const u2 = economy2[userId] || { money: 0 };
        u2.money = Math.max(0, (u2.money || 0) - aposta);
        economy2[userId] = u2;
        saveEconomy(economy2);
        interaction.editReply({ embeds: [buildEmbed(game, "timeout", -aposta)], components: [] }).catch(() => {});
      }
    }, 120000);
  },

  async handleButton(interaction) {
    const userId = interaction.user.id;
    const game = GAMES.get(userId);

    if (!game) {
      return interaction.reply({ content: "❌ Jogo não encontrado. Inicie um novo com `/blackjack`.", ephemeral: true });
    }

    if (interaction.user.id !== userId) {
      return interaction.reply({ content: "❌ Este não é o seu jogo!", ephemeral: true });
    }

    await interaction.deferUpdate();

    const action = interaction.customId.replace("bj_", "");
    const economy = loadEconomy();
    const user = economy[userId] || { money: 0 };

    if (action === "hit") {
      game.playerHand.push(game.deck.pop());
      const pv = handValue(game.playerHand);

      if (pv > 21) {
        GAMES.delete(userId);
        user.money = Math.max(0, (user.money || 0) - game.aposta);
        economy[userId] = user;
        saveEconomy(economy);
        return interaction.editReply({ embeds: [buildEmbed(game, "bust", -game.aposta)], components: [] });
      }

      if (pv === 21) {
        // Auto-stand
        return finishDealer(interaction, game, economy, user);
      }

      await interaction.editReply({ embeds: [buildEmbed(game, "playing", 0)], components: [buildRow()] });

    } else if (action === "stand") {
      await finishDealer(interaction, game, economy, user);

    } else if (action === "double") {
      const saldo = user.money || 0;
      if (saldo < game.aposta * 2) {
        return interaction.followUp({ content: "❌ Saldo insuficiente para dobrar!", ephemeral: true });
      }
      game.aposta *= 2;
      game.playerHand.push(game.deck.pop());
      const pv = handValue(game.playerHand);
      if (pv > 21) {
        GAMES.delete(userId);
        user.money = Math.max(0, (user.money || 0) - game.aposta);
        economy[userId] = user;
        saveEconomy(economy);
        return interaction.editReply({ embeds: [buildEmbed(game, "bust", -game.aposta)], components: [] });
      }
      await finishDealer(interaction, game, economy, user);
    }
  }
};

async function finishDealer(interaction, game, economy, user) {
  GAMES.delete(game.userId);

  // Dealer joga
  while (handValue(game.dealerHand) < 17) {
    game.dealerHand.push(game.deck.pop());
  }

  const pv = handValue(game.playerHand);
  const dv = handValue(game.dealerHand);
  let resultado, lucro, status;

  if (dv > 21 || pv > dv) {
    ganho = game.aposta * 2;
    lucro = game.aposta;
    resultado = `🎉 **Você ganhou!** Sua mão (${pv}) bateu o dealer (${dv > 21 ? "ultrapassou" : dv}).`;
    status = "win";
  } else if (pv === dv) {
    ganho = game.aposta;
    lucro = 0;
    resultado = `🤝 **Empate!** Ambos fizeram ${pv}.`;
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
    playing: "🃏 Blackjack — Sua vez",
    win: "🃏 Blackjack — Você ganhou!",
    lose: "🃏 Blackjack — Dealer ganhou",
    push: "🃏 Blackjack — Empate",
    bust: "🃏 Blackjack — Ultrapassou 21!",
    blackjack: "🃏 BLACKJACK! 🎉",
    timeout: "🃏 Blackjack — Tempo esgotado"
  };

  const dealerShow = hideDealer
    ? `${game.dealerHand[0].val}${game.dealerHand[0].suit}  🂠  (${cardValue(game.dealerHand[0])}+?)`
    : `${handStr(game.dealerHand)}  **(${dv})**`;

  const lucroStr = lucro > 0 ? `+${lucro.toLocaleString()}` : lucro.toLocaleString();

  const embed = new EmbedBuilder()
    .setTitle(TITLES[status] || "🃏 Blackjack")
    .setColor(COLORS[status] || 0x5865f2)
    .setDescription(
      status === "blackjack" ? `🌟 Blackjack Natural! Você ganhou **${(game.aposta * 1.5).toLocaleString()} Noxis** bônus!` :
      status === "timeout" ? "⏱️ Tempo esgotado! Sua aposta foi perdida." :
      (resultadoMsg || (status === "playing" ? "Escolha sua ação:" : ""))
    )
    .addFields(
      { name: "🎴 Dealer", value: dealerShow, inline: false },
      { name: "🃏 Sua mão", value: `${handStr(game.playerHand)}  **(${pv})**`, inline: false },
      { name: "💸 Aposta", value: `${game.aposta.toLocaleString()} Noxis`, inline: true },
      ...(status !== "playing" ? [{ name: "📊 Resultado", value: `${lucroStr} Noxis`, inline: true }] : [])
    )
    .setFooter({ text: "Blackjack • Objetivo: chegar mais perto de 21 sem ultrapassar" })
    .setTimestamp();

  return embed;
}

function buildRow(canDouble = true) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("bj_hit").setLabel("🃏 Pedir").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("bj_stand").setLabel("✋ Parar").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("bj_double").setLabel("💎 Dobrar").setStyle(ButtonStyle.Success)
  );
}
