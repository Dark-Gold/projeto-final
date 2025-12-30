const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const { addMoney } = require("../economy");
const { getUserJob, getJobInfo } = require("../jobs");
const fs = require("fs");

const CONFIG_FILE = "./config.json";

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
    }
  } catch (e) {}
  return { default: { economiaAtiva: true, workMin: 50, workMax: 250 } };
}

function getGuildConfig(guildId) {
  const config = loadConfig();
  return { ...config.default, ...config[guildId] };
}

const WORK_MESSAGES = {
  desempregado: [
    "Você catou latinhas na rua",
    "Você pediu esmola na esquina",
    "Você ajudou a carregar compras"
  ],
  faxineiro: [
    "Você limpou um escritório inteiro",
    "Você esfregou o chão de uma mansão",
    "Você lavou todas as janelas do prédio"
  ],
  garcom: [
    "Você serviu várias mesas cheias",
    "Você recebeu gorjetas generosas",
    "Você atendeu uma festa de aniversário"
  ],
  vendedor: [
    "Você bateu a meta do dia",
    "Você vendeu produtos para vários clientes",
    "Você fechou uma venda grande"
  ],
  motorista: [
    "Você fez várias corridas hoje",
    "Você entregou encomendas pela cidade",
    "Você transportou passageiros VIP"
  ],
  programador: [
    "Você desenvolveu um sistema completo",
    "Você corrigiu bugs críticos",
    "Você criou um aplicativo inovador"
  ],
  medico: [
    "Você salvou vidas no hospital",
    "Você fez várias consultas hoje",
    "Você realizou uma cirurgia de sucesso"
  ],
  advogado: [
    "Você venceu um caso importante",
    "Você defendeu um cliente inocente",
    "Você fechou um acordo milionário"
  ],
  empresario: [
    "Sua empresa lucrou muito hoje",
    "Você fechou novos contratos",
    "Seus negócios estão prosperando"
  ],
  ceo: [
    "Suas ações valorizaram muito",
    "Você comprou outra empresa",
    "Sua corporação dominou o mercado"
  ]
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName("work")
    .setDescription("Trabalhe e ganhe dinheiro!"),

  cooldowns: new Map(),
  
  async execute(interaction) {
    const guildConfig = getGuildConfig(interaction.guild.id);
    
    if (guildConfig.economiaAtiva === false) {
      return interaction.reply({ content: "❌ A economia está desativada neste servidor.", ephemeral: true });
    }
    
    const cooldownMinutes = guildConfig.workCooldown || 30;
    const cooldownMs = cooldownMinutes * 60 * 1000;
    const now = Date.now();
    const userId = interaction.user.id;
    
    if (this.cooldowns.has(userId)) {
      const expirationTime = this.cooldowns.get(userId) + cooldownMs;
      if (now < expirationTime) {
        const remaining = Math.ceil((expirationTime - now) / 60000);
        return interaction.reply({ 
          content: `⏰ Você precisa esperar **${remaining} minuto(s)** para trabalhar novamente!`, 
          ephemeral: true 
        });
      }
    }
    
    this.cooldowns.set(userId, now);
    
    const currentJob = getUserJob(userId);
    const jobInfo = getJobInfo(currentJob);
    
    const min = jobInfo.minSalary;
    const max = jobInfo.maxSalary;
    const amount = Math.floor(Math.random() * (max - min + 1)) + min;
    
    addMoney(userId, amount);

    const messages = WORK_MESSAGES[currentJob] || WORK_MESSAGES.desempregado;
    const message = messages[Math.floor(Math.random() * messages.length)];

    const embed = new EmbedBuilder()
      .setColor("#43b581")
      .setTitle(`${jobInfo.emoji} Trabalho Concluído!`)
      .setDescription(`${message} e ganhou **${amount} Noxis!**`)
      .addFields(
        { name: "💼 Emprego", value: jobInfo.name, inline: true },
        { name: "💰 Ganhos", value: `${amount} Noxis`, inline: true }
      )
      .setFooter({ text: "Use /empregos para ver outros empregos!" });

    await interaction.reply({ embeds: [embed] });
  }
};
