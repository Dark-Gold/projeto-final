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

const gifts = [
  { name: "Flores", emoji: "💐", price: 100 },
  { name: "Chocolate", emoji: "🍫", price: 150 },
  { name: "Urso de Pelúcia", emoji: "🧸", price: 300 },
  { name: "Coração", emoji: "💝", price: 500 },
  { name: "Anel", emoji: "💍", price: 1000 },
  { name: "Carro", emoji: "🚗", price: 5000 },
  { name: "Casa", emoji: "🏠", price: 10000 }
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName("presente")
    .setDescription("🎁 Dar um presente para alguém")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("🎁 Mencione o usuário que vai receber o presente")
        .setRequired(true)
    )
    .addStringOption(opt => {
      const option = opt.setName("tipo")
        .setDescription("🎀 Escolha o tipo de presente a enviar")
        .setRequired(true);
      
      gifts.forEach(g => {
        option.addChoices({ name: `${g.emoji} ${g.name} (${g.price}₦)`, value: g.name });
      });
      
      return option;
    }),

  async execute(interaction) {
    const target = interaction.options.getUser("usuario");
    const giftName = interaction.options.getString("tipo");
    const gift = gifts.find(g => g.name === giftName);

    if (!target) {
      return interaction.reply({ content: `${getEmoji("error")} | Mencione alguém para dar o presente. Uso: \`d.presente @usuario <tipo>\``, ephemeral: true });
    }

    if (!gift) {
      return interaction.reply({ content: `${getEmoji("error")} | Tipo de presente inválido.`, ephemeral: true });
    }

    if (target.id === interaction.user.id) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não pode dar presentes para si mesmo!`, ephemeral: true });
    }

    if (target.bot) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não pode dar presentes para bots!`, ephemeral: true });
    }

    const eco = loadEconomy();
    const userId = interaction.user.id;
    
    if (!eco[userId]) eco[userId] = { money: 0, lastDaily: 0 };
    
    if (eco[userId].money < gift.price) {
      return interaction.reply({ 
        content: `${getEmoji("error")} | Você não tem Noxis suficiente. Precisa de **${gift.price}₦**, tem **${eco[userId].money}₦**`, 
        ephemeral: true 
      });
    }

    eco[userId].money -= gift.price;
    saveEconomy(eco);

    const embed = new EmbedBuilder()
      .setColor(0xFF69B4)
      .setTitle(`${getEmoji("presente")} | Presente Enviado!`)
      .setDescription(`**${interaction.user.username}** enviou um(a) **${gift.name}** ${gift.emoji} para **${target.username}**!`)
      .addFields(
        { name: "Valor", value: `${gift.price}₦`, inline: true },
        { name: "Seu Saldo", value: `${eco[userId].money}₦`, inline: true }
      )
      .setFooter({ text: "Que fofo! 💕" })
      .setTimestamp();

    await interaction.reply({ embeds: [embed] });
  }
};
