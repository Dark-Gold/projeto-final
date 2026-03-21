const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { getUser, addMoney, removeMoney } = require("../economy");
const { getEmoji } = require("../utils/emojis");
const fs = require("fs");

const CONFIG_FILE = "./config.json";

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
    }
  } catch (e) {}
  return { default: { economiaAtiva: true } };
}

function getGuildConfig(guildId) {
  const config = loadConfig();
  return { ...config.default, ...config[guildId] };
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("pay")
    .setDescription("💸 Envie Noxis para outro usuário")
    .addUserOption(option =>
      option
        .setName("user")
        .setDescription("Usuário para quem você quer enviar dinheiro")
        .setRequired(true)
    )
    .addIntegerOption(option =>
      option
        .setName("quantia")
        .setDescription("Quantidade de Noxis a enviar (mín: 1)")
        .setRequired(true)
    ),

  async execute(interaction) {
    const guildConfig = getGuildConfig(interaction.guild.id);
    
    const senderId = interaction.user.id;
    const target = interaction.options.getUser("user");
    const amount = Number(interaction.options.getInteger("quantia"));

    const rawArgs = interaction._rawArgs || [];
    
    if (rawArgs.length === 0 && !target && !amount) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0x57F287)
        .setAuthor({ name: "Comando: pay", iconURL: interaction.client.user.displayAvatarURL() })
        .setDescription("Transfira Noxis para outro usuário.")
        .addFields(
          { name: "📝 Como usar", value: "`d.pay @usuario <quantia>`" },
          { name: "📋 Exemplos", value: "`d.pay @usuario 500`" },
          { name: "💡 Sinônimos", value: "`d.pagar`, `d.enviar`", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
    }
    
    if (!target && rawArgs.length > 0) {
      return interaction.reply({ content: `${getEmoji("error")} | **Usuário inválido.** Mencione um usuário válido.`, ephemeral: true });
    }
    
    if (!amount || isNaN(amount)) {
      return interaction.reply({ content: `${getEmoji("error")} | **Quantia inválida.** Informe um número válido.`, ephemeral: true });
    }

    if (amount <= 0) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não pode enviar valores menores ou iguais a 0.`, ephemeral: true });
    }

    if (target.id === senderId) {
      return interaction.reply({ content: `${getEmoji("error")} | Você não pode enviar dinheiro para si mesmo.`, ephemeral: true });
    }

    const sender = getUser(senderId);

    if (sender.money < amount) {
      return interaction.reply({ content: `${getEmoji("error")} | Você **não tem dinheiro suficiente** para fazer essa transferência.`, ephemeral: true });
    }

    removeMoney(senderId, amount);
    addMoney(target.id, amount);

    return interaction.reply(`${getEmoji("pay")} | Pagamento enviado! Você enviou **${amount} Noxis** para **${target.username}**.`);
  }
};
