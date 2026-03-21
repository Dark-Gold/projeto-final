const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getEmoji } = require("../utils/emojis");
const fs = require("fs");

const ECONOMY_FILE = "./economy.json";

function loadEconomy() {
  if (!fs.existsSync(ECONOMY_FILE)) fs.writeFileSync(ECONOMY_FILE, "{}");
  return JSON.parse(fs.readFileSync(ECONOMY_FILE, "utf8"));
}

function saveEconomy(data) {
  fs.writeFileSync(ECONOMY_FILE, JSON.stringify(data, null, 2));
}

function getUser(id) {
  const eco = loadEconomy();
  if (!eco[id]) eco[id] = { money: 0, lastDaily: 0 };
  return eco[id];
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("loteria")
    .setDescription("🎰 Tentar a sorte na loteria")
    .addIntegerOption(opt =>
      opt.setName("aposta")
        .setDescription("💸 Quantidade de Noxis a apostar na loteria (mínimo: 100)")
        .setRequired(true)
        .setMinValue(100)
    ),

  async execute(interaction) {
    const bet = interaction.options.getInteger("aposta");
    
    if (!bet) {
      return interaction.reply({ content: `${getEmoji("error")} | Informe o valor da aposta. Uso: \`d.loteria <valor>\``, ephemeral: true });
    }

    if (bet < 100) {
      return interaction.reply({ content: `${getEmoji("error")} | A aposta mínima é 100₦.`, ephemeral: true });
    }

    const eco = loadEconomy();
    const userId = interaction.user.id;
    
    if (!eco[userId]) eco[userId] = { money: 0, lastDaily: 0 };
    
    if (eco[userId].money < bet) {
      return interaction.reply({ 
        content: `${getEmoji("error")} | Você não tem Noxis suficiente. Saldo: **${eco[userId].money}₦**`, 
        ephemeral: true 
      });
    }

    const numbers = [];
    for (let i = 0; i < 3; i++) {
      numbers.push(Math.floor(Math.random() * 10));
    }

    let multiplier = 0;
    let result = "";

    if (numbers[0] === numbers[1] && numbers[1] === numbers[2]) {
      if (numbers[0] === 7) {
        multiplier = 10;
        result = `${getEmoji("success")} | JACKPOT! Três 7s!`;
      } else {
        multiplier = 5;
        result = `${getEmoji("success")} | Incrível! Três números iguais!`;
      }
    } else if (numbers[0] === numbers[1] || numbers[1] === numbers[2] || numbers[0] === numbers[2]) {
      multiplier = 2;
      result = `${getEmoji("noxis")} | Dois números iguais!`;
    } else {
      multiplier = 0;
      result = `${getEmoji("error")} | Nenhuma combinação...`;
    }

    const winnings = bet * multiplier;
    eco[userId].money -= bet;
    eco[userId].money += winnings;
    saveEconomy(eco);

    const slotDisplay = `[ ${numbers[0]} | ${numbers[1]} | ${numbers[2]} ]`;
    const color = multiplier > 0 ? 0x57F287 : 0xED4245;

    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle(`${getEmoji("loteria")} | Loteria`)
      .setDescription(`**${slotDisplay}**`)
      .addFields(
        { name: "Resultado", value: result },
        { name: "Aposta", value: `${bet}₦`, inline: true },
        { name: "Ganhos", value: `${winnings}₦`, inline: true },
        { name: "Saldo Atual", value: `${eco[userId].money}₦`, inline: true }
      )
      .setFooter({ text: `Jogado por ${interaction.user.username}` });

    await interaction.reply({ embeds: [embed] });
  }
};
