const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { roleplayChat, getCharacters, clearHistory, CHARACTERS } = require("../utils/roleplayAI");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("roleplay")
    .setDescription("Converse com personagens de anime, filmes e games!")
    .addSubcommand(sub =>
      sub.setName("chat")
        .setDescription("Conversar com um personagem")
        .addStringOption(opt =>
          opt.setName("personagem")
            .setDescription("Escolha o personagem")
            .setRequired(true)
            .addChoices(
              { name: "🍥 Naruto Uzumaki", value: "naruto" },
              { name: "🐉 Son Goku", value: "goku" },
              { name: "👒 Monkey D. Luffy", value: "luffy" },
              { name: "⚡ Pikachu", value: "pikachu" },
              { name: "👑 Vegeta", value: "vegeta" },
              { name: "🌸 Sakura Haruno", value: "sakura" },
              { name: "🦇 Batman", value: "batman" },
              { name: "🕷️ Homem-Aranha", value: "homemaranha" },
              { name: "🖤 Wednesday Addams", value: "wednesday" },
              { name: "❄️ Elsa", value: "elsa" }
            ))
        .addStringOption(opt =>
          opt.setName("mensagem")
            .setDescription("O que você quer dizer?")
            .setRequired(true)))
    .addSubcommand(sub =>
      sub.setName("lista")
        .setDescription("Ver todos os personagens disponíveis"))
    .addSubcommand(sub =>
      sub.setName("limpar")
        .setDescription("Limpar histórico de conversa com um personagem")
        .addStringOption(opt =>
          opt.setName("personagem")
            .setDescription("Personagem para limpar histórico")
            .setRequired(true)
            .addChoices(
              { name: "🍥 Naruto Uzumaki", value: "naruto" },
              { name: "🐉 Son Goku", value: "goku" },
              { name: "👒 Monkey D. Luffy", value: "luffy" },
              { name: "⚡ Pikachu", value: "pikachu" },
              { name: "👑 Vegeta", value: "vegeta" },
              { name: "🌸 Sakura Haruno", value: "sakura" },
              { name: "🦇 Batman", value: "batman" },
              { name: "🕷️ Homem-Aranha", value: "homemaranha" },
              { name: "🖤 Wednesday Addams", value: "wednesday" },
              { name: "❄️ Elsa", value: "elsa" }
            ))),

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();

    if (subcommand === "lista") {
      const characters = getCharacters();
      
      const embed = new EmbedBuilder()
        .setTitle("🎭 Personagens Disponíveis")
        .setDescription("Escolha um personagem para conversar usando `/roleplay chat`!")
        .setColor(0x9b59b6)
        .addFields(
          characters.map(c => ({
            name: `${c.avatar} ${c.name}`,
            value: `ID: \`${c.id}\``,
            inline: true
          }))
        )
        .setFooter({ text: "Use: /roleplay chat personagem:nome mensagem:sua mensagem" });

      return interaction.reply({ embeds: [embed] });
    }

    if (subcommand === "limpar") {
      const characterId = interaction.options.getString("personagem");
      const character = CHARACTERS[characterId];
      
      clearHistory(interaction.user.id, characterId);
      
      return interaction.reply({
        content: `✅ Histórico de conversa com **${character.name}** foi limpo!`,
        ephemeral: true
      });
    }

    if (subcommand === "chat") {
      const characterId = interaction.options.getString("personagem");
      const message = interaction.options.getString("mensagem");

      await interaction.deferReply();

      const result = await roleplayChat(interaction.user.id, characterId, message);

      if (!result.success) {
        return interaction.editReply({
          content: `❌ ${result.message}`,
          ephemeral: true
        });
      }

      const embed = new EmbedBuilder()
        .setAuthor({ name: `${result.avatar} ${result.character}` })
        .setDescription(result.message)
        .setColor(0x9b59b6)
        .setFooter({ text: `Conversando com ${interaction.user.username}` })
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    }
  }
};
