const { SlashCommandBuilder, ChannelType, PermissionFlagsBits } = require("discord.js");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("ticket")
    .setDescription("🎫 Abrir ticket de apoio emocional"),

  async execute(interaction) {
    const guild = interaction.guild;
    const user = interaction.user;

    // evita tickets duplicados
    const existing = guild.channels.cache.find(
      c => c.name === `apoio-${user.id}`
    );
    if (existing) {
      return interaction.reply({
        content: `${getEmoji("error")} | Você já tem um ticket aberto.`,
        ephemeral: true
      });
    }

    const channel = await guild.channels.create({
      name: `apoio-${user.id}`,
      type: ChannelType.GuildText,
      permissionOverwrites: [
        {
          id: guild.roles.everyone,
          deny: [PermissionFlagsBits.ViewChannel]
        },
        {
          id: user.id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]
        },
        {
          id: interaction.client.user.id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]
        }
      ]
    });

    await channel.send(
      `💙 Olá ${user}, eu sou o **assistente de apoio emocional**.\n\n` +
      `Você pode conversar comigo aqui.\n` +
      `⚠️ *Não substituo um profissional de saúde mental.*\n\n` +
      `Quando quiser encerrar, use **/fechar**.`
    );

    await interaction.reply({
      content: `${getEmoji("success")} | Seu ticket foi criado: ${channel}`,
      ephemeral: true
    });
  }
};
