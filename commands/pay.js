const { SlashCommandBuilder } = require("discord.js");
const { getUser, addMoney, removeMoney } = require("../economy");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("pay")
    .setDescription("Envie dinheiro para outro usuário.")
    .addUserOption(option =>
      option
        .setName("user")
        .setDescription("Usuário para quem você quer enviar dinheiro")
        .setRequired(true)
    )
    .addIntegerOption(option =>
      option
        .setName("quantia")
        .setDescription("Quantidade de Noxis")
        .setRequired(true)
    ),

  async execute(interaction) {
    const senderId = interaction.user.id;
    const target = interaction.options.getUser("user");

    // 🔥 FIX AQUI: força conversão para número
    const amount = Number(interaction.options.getInteger("quantia"));

    if (isNaN(amount)) {
      return interaction.reply("❌ A quantia precisa ser um número válido!");
    }

    if (amount <= 0) {
      return interaction.reply("❌ Você não pode enviar valores menores ou iguais a 0.");
    }

    if (target.id === senderId) {
      return interaction.reply("❌ Você não pode enviar dinheiro para si mesmo.");
    }

    const sender = getUser(senderId);
    const receiver = getUser(target.id);

    // Verifica saldo
    if (sender.money < amount) {
      return interaction.reply("❌ Você **não tem dinheiro suficiente** para fazer essa transferência.");
    }

    // Realiza a transferência
    removeMoney(senderId, amount);
    addMoney(target.id, amount);

    return interaction.reply(
      `<:emoji_39:1324220379433799681> Pagamento enviado!\nVocê enviou **${amount} Noxis** para **${target.username}**.`
    );
  }
};
