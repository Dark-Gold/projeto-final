const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const fs = require("fs");

const ECONOMY_FILE = "./economy.json";
const MINES_FILE  = "./mines_games.json";

function loadEconomy() {
  if (!fs.existsSync(ECONOMY_FILE)) fs.writeFileSync(ECONOMY_FILE, "{}");
  return JSON.parse(fs.readFileSync(ECONOMY_FILE, "utf8"));
}
function saveEconomy(d) { fs.writeFileSync(ECONOMY_FILE, JSON.stringify(d, null, 2)); }
function loadMines()    {
  try { if (fs.existsSync(MINES_FILE)) return JSON.parse(fs.readFileSync(MINES_FILE, "utf8")); } catch(e) {}
  return {};
}
function saveMines(d)   { try { fs.writeFileSync(MINES_FILE, JSON.stringify(d, null, 2)); } catch(e) {} }

const TOTAL_CELLS = 24;

// Calcula multiplicador atual com 97% RTP
function calcMult(mines, picks) {
  if (picks === 0) return 1.00;
  let prob = 1;
  const safe = TOTAL_CELLS - mines;
  for (let i = 0; i < picks; i++) {
    prob *= (safe - i) / (TOTAL_CELLS - i);
  }
  return Math.floor((0.97 / prob) * 100) / 100;
}

function buildRows(game) {
  const rows = [];
  let cellIdx = 0;
  for (let r = 0; r < 5; r++) {
    const cols = [];
    for (let c = 0; c < 5; c++) {
      if (r === 4 && c === 4) {
        // Último botão = Cash Out
        const mult = calcMult(game.mines, game.revealed.length);
        const payout = Math.floor(game.aposta * mult);
        cols.push(
          new ButtonBuilder()
            .setCustomId("mines_cashout")
            .setLabel(`💰 ${mult.toFixed(2)}x = ${payout.toLocaleString()}`)
            .setStyle(ButtonStyle.Success)
            .setDisabled(game.revealed.length === 0 || game.over)
        );
      } else {
        const state = game.cells[cellIdx];
        let label = "⬜";
        let style = ButtonStyle.Secondary;
        let disabled = game.over;

        if (state === "gem")  { label = "💎"; style = ButtonStyle.Primary;  disabled = true; }
        if (state === "mine") { label = "💣"; style = ButtonStyle.Danger;   disabled = true; }

        cols.push(
          new ButtonBuilder()
            .setCustomId(`mines_pick_${cellIdx}`)
            .setLabel(label)
            .setStyle(style)
            .setDisabled(disabled)
        );
        cellIdx++;
      }
    }
    rows.push(new ActionRowBuilder().addComponents(cols));
  }
  return rows;
}

function buildEmbed(game, status) {
  const picks = game.revealed.length;
  const mult  = calcMult(game.mines, picks);
  const payout = Math.floor(game.aposta * mult);
  const COLORS = { playing: 0x5865f2, win: 0x10b981, lose: 0xef4444, cashout: 0xf59e0b };

  const MSGS = {
    playing: picks === 0
      ? `Clique nas células para revelar 💎 e fugir das 💣 (${game.mines} minas)\nCash out a qualquer momento!`
      : `✅ **${picks} ${picks === 1 ? "gema" : "gemas"}** encontradas! Multiplicador: **${mult.toFixed(2)}x**\nCash out para garantir **${payout.toLocaleString()} Noxis**.`,
    win:     `🎉 **Cash out em ${mult.toFixed(2)}x!** Você levou **${payout.toLocaleString()} Noxis**!`,
    cashout: `🎉 **Cash out em ${mult.toFixed(2)}x!** Você levou **${payout.toLocaleString()} Noxis**!`,
    lose:    `💥 **BOOM! Você bateu em uma mina!**\nHavia **${game.mines}** minas no campo.\nVocê perdeu **${game.aposta.toLocaleString()} Noxis**!`,
  };

  return new EmbedBuilder()
    .setTitle(`💣 Mines — ${game.mines} ${game.mines === 1 ? "Mina" : "Minas"}`)
    .setColor(COLORS[status] || 0x5865f2)
    .setDescription(MSGS[status] || MSGS.playing)
    .addFields(
      { name: "💸 Aposta",       value: `${game.aposta.toLocaleString()} Noxis`, inline: true },
      { name: "📊 Multiplicador", value: picks > 0 ? `${mult.toFixed(2)}x` : "1.00x", inline: true },
      { name: "💎 Gemas seguras", value: `${picks}/${TOTAL_CELLS - game.mines}`, inline: true },
    )
    .setFooter({ text: "Mines • Cash out antes de explodir!" })
    .setTimestamp();
}

// Revela todas minas ao perder
function revealAllMines(game) {
  game.minePositions.forEach(pos => {
    if (game.cells[pos] !== "gem") game.cells[pos] = "mine";
  });
  game.over = true;
}

const COOLDOWNS = new Map();

module.exports = {
  data: new SlashCommandBuilder()
    .setName("mines")
    .setDescription("💣 Jogue Mines e encontre as gemas evitando as bombas!")
    .addIntegerOption(o => o.setName("aposta").setDescription("💸 Quantidade de Noxis a apostar (mínimo: 50)").setRequired(true).setMinValue(50))
    .addIntegerOption(o => o.setName("minas").setDescription("💣 Quantidade de minas no campo (1-10, padrão: 3)").setRequired(false).setMinValue(1).setMaxValue(10)),

  async execute(interaction) {
    const userId = interaction.user.id;
    const aposta = interaction.options.getInteger("aposta");
    const mineCount = interaction.options.getInteger("minas") ?? 3;

    if (!aposta) {
      const helpEmbed = new EmbedBuilder()
        .setTitle("💣 Mines — Como jogar")
        .setColor(0x5865f2)
        .setDescription("Encontre todas as 💎 gemas escondidas num campo de 24 células sem pisar em nenhuma 💣 bomba!\nQuanto mais gemas você revelar, maior o multiplicador. Saque a qualquer momento.")
        .addFields(
          { name: "📋 Uso", value: "`d.mines <aposta> [minas]`\nEx: `d.mines 300` ou `d.mines 500 5`", inline: false },
          { name: "💣 Minas", value: "1 a 10 (padrão: 3)", inline: true },
          { name: "💰 Aposta mínima", value: "50 Noxis", inline: true },
          { name: "📈 Multiplicadores (3 minas)", value: "1 gema → **1.12x**\n3 gemas → **1.49x**\n5 gemas → **2.12x**\n10 gemas → **6.58x**", inline: false },
          { name: "⚡ Dica", value: "Mais minas = risco maior, mas multiplicadores muito maiores!", inline: false },
        )
        .setFooter({ text: "Mines • Aposta mínima: 50 Noxis" });
      return interaction.reply({ embeds: [helpEmbed], ephemeral: true });
    }

    const now = Date.now();
    if (now - (COOLDOWNS.get(userId) || 0) < 10000) {
      const r = Math.ceil((10000 - (now - COOLDOWNS.get(userId))) / 1000);
      return interaction.reply({ content: `${getEmoji("error")} | Aguarde **${r}s**.`, ephemeral: true });
    }

    const active = loadMines();
    if (active[userId]) {
      // Limpa automaticamente jogos expirados
      if (Date.now() > active[userId].expiresAt) {
        delete active[userId];
        saveMines(active);
      } else {
        return interaction.reply({ content: `${getEmoji("error")} | Você já tem um jogo em andamento! Use os botões para continuar.`, ephemeral: true });
      }
    }

    const economy = loadEconomy();
    const user    = economy[userId] || { money: 0 };
    if (aposta > (user.money || 0)) {
      return interaction.reply({ content: `${getEmoji("error")} | Saldo insuficiente! Você tem **${(user.money||0).toLocaleString()} Noxis**.`, ephemeral: true });
    }

    await interaction.deferReply();
    COOLDOWNS.set(userId, now);

    // Gera posições das minas aleatoriamente
    const positions = Array.from({ length: TOTAL_CELLS }, (_, i) => i);
    const minePositions = [];
    for (let i = 0; i < mineCount; i++) {
      const idx = Math.floor(Math.random() * (positions.length - i));
      minePositions.push(positions[idx]);
      positions[idx] = positions[positions.length - 1 - i];
    }

    const game = {
      userId, aposta, mines: mineCount,
      minePositions,
      cells:    Array(TOTAL_CELLS).fill(null), // null=hidden, "gem", "mine"
      revealed: [],
      over:     false,
      expiresAt: Date.now() + 180000
    };
    active[userId] = game;
    saveMines(active);

    await interaction.editReply({ embeds: [buildEmbed(game, "playing")], components: buildRows(game) });
  },

  async handleButton(interaction) {
    const userId = interaction.user.id;
    const active = loadMines();
    const game   = active[userId];

    if (!game) {
      return interaction.reply({ content: `${getEmoji("error")} | Jogo não encontrado. Inicie um novo com \`/mines\`.`, ephemeral: true });
    }
    if (game.over) {
      delete active[userId]; saveMines(active);
      return interaction.deferUpdate().catch(() => {});
    }
    if (Date.now() > game.expiresAt) {
      delete active[userId]; saveMines(active);
      const economy = loadEconomy();
      const user = economy[userId] || { money: 0 };
      user.money = Math.max(0, (user.money || 0) - game.aposta);
      economy[userId] = user; saveEconomy(economy);
      revealAllMines(game);
      return interaction.update({ embeds: [buildEmbed(game, "lose")], components: buildRows(game) });
    }

    await interaction.deferUpdate();
    const economy = loadEconomy();
    const user    = economy[userId] || { money: 0 };

    if (interaction.customId === "mines_cashout") {
      const picks  = game.revealed.length;
      const mult   = calcMult(game.mines, picks);
      const payout = Math.floor(game.aposta * mult);
      game.over = true;
      delete active[userId]; saveMines(active);

      user.money = Math.max(0, (user.money || 0) - game.aposta + payout);
      economy[userId] = user; saveEconomy(economy);

      // Revela todas as minas
      game.minePositions.forEach(pos => { game.cells[pos] = "mine"; });
      return interaction.editReply({ embeds: [buildEmbed(game, "cashout")], components: buildRows(game) });
    }

    // Clique em célula
    const cellIdx = parseInt(interaction.customId.replace("mines_pick_", ""));
    if (isNaN(cellIdx) || game.cells[cellIdx] !== null) return;

    if (game.minePositions.includes(cellIdx)) {
      // HIT MINE
      game.cells[cellIdx] = "mine";
      revealAllMines(game);
      delete active[userId]; saveMines(active);

      user.money = Math.max(0, (user.money || 0) - game.aposta);
      economy[userId] = user; saveEconomy(economy);

      return interaction.editReply({ embeds: [buildEmbed(game, "lose")], components: buildRows(game) });
    }

    // Safe pick
    game.cells[cellIdx] = "gem";
    game.revealed.push(cellIdx);

    // Ganhou tudo se revelou todas as gemas
    if (game.revealed.length === TOTAL_CELLS - game.mines) {
      const mult   = calcMult(game.mines, game.revealed.length);
      const payout = Math.floor(game.aposta * mult);
      game.over = true;
      delete active[userId]; saveMines(active);
      game.minePositions.forEach(pos => { game.cells[pos] = "mine"; });

      user.money = Math.max(0, (user.money || 0) - game.aposta + payout);
      economy[userId] = user; saveEconomy(economy);
      return interaction.editReply({ embeds: [buildEmbed(game, "win")], components: buildRows(game) });
    }

    active[userId] = game; saveMines(active);
    return interaction.editReply({ embeds: [buildEmbed(game, "playing")], components: buildRows(game) });
  }
};
