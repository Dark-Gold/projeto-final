const { SlashCommandBuilder } = require("discord.js");
const { getUser, addMoney, removeMoney } = require("../economy");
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
    const guildConfig = getGuildConfig(interaction.guild.id);
    
    if (guildConfig.economiaAtiva === false) {
      return interaction.reply({ content: "❌ A economia está desativada neste servidor.", ephemeral: true });
    }
    
    const senderId = interaction.user.id;
    const target = interaction.options.getUser("user");
    const amount = Number(interaction.options.getInteger("quantia"));

    const { EmbedBuilder } = require("discord.js");
    const rawArgs = interaction._rawArgs || [];
    
    // Se não passou nenhum argumento, mostra ajuda
    if (rawArgs.length === 0 && !target && !amount) {
      const helpEmbed = new EmbedBuilder()
        .setColor(0x57F287)
        .setAuthor({ name: "Comando: pay", iconURL: interaction.client.user.displayAvatarURL() })
        .setDescription("Transfira Noxis para outro usuário.")
        .addFields(
          { name: "📝 Como usar", value: "`d.pay @usuario <quantia>`" },
          { name: "📋 Exemplos", value: "`d.pay @usuario 500`\n`d.pay @usuario 1000`" },
          { name: "💡 Sinônimos", value: "`d.pagar`, `d.enviar`", inline: true },
          { name: "📁 Categoria", value: "Economia", inline: true }
        )
        .setFooter({ text: `Solicitado por ${interaction.user.username}`, iconURL: interaction.user.displayAvatarURL() })
        .setTimestamp();
      return interaction.reply({ embeds: [helpEmbed] });
    }
    
    // Se passou argumentos mas usuário é inválido
    if (!target && rawArgs.length > 0) {
      return interaction.reply({ content: "❌ **Usuário inválido.** Mencione um usuário válido.\nExemplo: `d.pay @usuario 500`", ephemeral: true });
    }
    
    // Se passou argumentos mas quantia é inválida
    if (!amount || isNaN(amount)) {
      return interaction.reply({ content: "❌ **Quantia inválida.** Informe um número válido.\nExemplo: `d.pay @usuario 500`", ephemeral: true });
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
      `<:emoji_90:1460437482796613715> Pagamento enviado!\nVocê enviou **${amount} Noxis** para **${target.username}**.`
    );
  }
};
