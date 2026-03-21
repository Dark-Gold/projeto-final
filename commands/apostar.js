const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const fs = require("fs");
const { getEmoji } = require("../utils/emojis");

const ECONOMY_FILE = "./economy.json";

function loadEconomy() {
  if (!fs.existsSync(ECONOMY_FILE)) fs.writeFileSync(ECONOMY_FILE, "{}");
  return JSON.parse(fs.readFileSync(ECONOMY_FILE, "utf8"));
}

function saveEconomy(data) {
  fs.writeFileSync(ECONOMY_FILE, JSON.stringify(data, null, 2));
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("apostar")
    .setDescription("🎲 Apostar Noxis em um jogo")
    .addStringOption(opt =>
      opt.setName("jogo")
        .setDescription("🎮 Escolha o tipo de jogo: maior/menor | par/ímpar | carta alta")
        .setRequired(true)
        .addChoices(
          { name: "🎯 Maior ou Menor", value: "maiormenor" },
          { name: "🎲 Par ou Ímpar", value: "parimpar" },
          { name: "🃏 Carta Alta", value: "carta" }
        )
    )
    .addIntegerOption(opt =>
      opt.setName("valor")
        .setDescription("💸 Quantidade de Noxis a apostar (mínimo: 50)")
        .setRequired(true)
        .setMinValue(50)
    )
    .addStringOption(opt =>
      opt.setName("escolha")
        .setDescription("✅ Sua escolha: maior | menor | par | impar | carta")
        .setRequired(true)
    ),

  async execute(interaction) {
    const game = interaction.options.getString("jogo");
    const bet = interaction.options.getInteger("valor");
    const choiceRaw = interaction.options.getString("escolha");

    if (!game || !bet || !choiceRaw) {
      return interaction.reply({ content: `${getEmoji('error')} | Uso: \`d.apostar <jogo> <valor> <escolha>\`\nJogos: maiormenor, parimpar, carta`, ephemeral: true });
    }

    const choice = choiceRaw.toLowerCase();
    
    const eco = loadEconomy();
    const userId = interaction.user.id;
    
    if (!eco[userId]) eco[userId] = { money: 0, lastDaily: 0 };
    
    if (eco[userId].money < bet) {
      return interaction.reply({ 
        content: `${getEmoji('error')} | Você não tem Noxis suficiente. Saldo: **${eco[userId].money}₦**`, 
        ephemeral: true 
      });
    }

    let won = false;
    let resultText = "";
    let gameEmoji = "";

    if (game === "maiormenor") {
      gameEmoji = "🎯";
      const number = Math.floor(Math.random() * 100) + 1;
      const isHigher = number > 50;
      
      if ((choice.includes("maior") && isHigher) || (choice.includes("menor") && !isHigher)) {
        won = true;
      }
      
      resultText = `O número foi **${number}** (${isHigher ? "maior" : "menor"} que 50)`;
      
    } else if (game === "parimpar") {
      gameEmoji = "🎲";
      const number = Math.floor(Math.random() * 100) + 1;
      const isEven = number % 2 === 0;
      
      if ((choice.includes("par") && !choice.includes("impar") && isEven) || 
          (choice.includes("impar") && !isEven)) {
        won = true;
      }
      
      resultText = `O número foi **${number}** (${isEven ? "par" : "ímpar"})`;
      
    } else if (game === "carta") {
      gameEmoji = "🃏";
      const cards = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"];
      const yourCard = Math.floor(Math.random() * 13);
      const botCard = Math.floor(Math.random() * 13);
      
      won = yourCard > botCard;
      
      resultText = `Sua carta: **${cards[yourCard]}** vs Bot: **${cards[botCard]}**`;
    }

    const winnings = won ? bet * 2 : 0;
    eco[userId].money -= bet;
    eco[userId].money += winnings;
    saveEconomy(eco);

    const profit = won ? bet : -bet;
    const color = won ? 0x57F287 : 0xED4245;

    const embed = new EmbedBuilder()
      .setColor(color)
      .setTitle(`${gameEmoji} ${won ? "Você ganhou!" : "Você perdeu!"}`)
      .setDescription(resultText)
      .addFields(
        { name: "Sua escolha", value: choice, inline: true },
        { name: "Resultado", value: `${profit > 0 ? "+" : ""}${profit}₦`, inline: true },
        { name: "Saldo Atual", value: `${eco[userId].money}₦`, inline: true }
      )
      .setFooter({ text: `Jogado por ${interaction.user.username}` });

    await interaction.reply({ embeds: [embed] });
  }
};
