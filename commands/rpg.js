const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { startAdventure, continueAdventure, getSession, endSession, getScenarios, getClasses, SCENARIOS, CLASSES } = require("../utils/rpgMaster");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("rpg")
    .setDescription("Aventuras de RPG narradas por IA!")
    .addSubcommand(sub =>
      sub.setName("iniciar")
        .setDescription("Começar uma nova aventura")
        .addStringOption(opt =>
          opt.setName("nome")
            .setDescription("Nome do seu personagem")
            .setRequired(true))
        .addStringOption(opt =>
          opt.setName("classe")
            .setDescription("Classe do personagem")
            .setRequired(true)
            .addChoices(
              { name: "⚔️ Guerreiro", value: "guerreiro" },
              { name: "🔮 Mago", value: "mago" },
              { name: "🗡️ Ladino", value: "ladino" },
              { name: "💚 Curandeiro", value: "curandeiro" },
              { name: "🏹 Arqueiro", value: "arqueiro" },
              { name: "🛡️ Paladino", value: "paladino" }
            ))
        .addStringOption(opt =>
          opt.setName("cenario")
            .setDescription("Mundo da aventura")
            .setRequired(true)
            .addChoices(
              { name: "🏰 Reino de Eldoria (Medieval)", value: "medieval" },
              { name: "🚀 Galáxia Nexus (Espacial)", value: "espacial" },
              { name: "☢️ Terra Devastada (Apocalipse)", value: "apocalipse" },
              { name: "🌃 Neo Tokyo 2099 (Cyberpunk)", value: "cyberpunk" },
              { name: "🏴‍☠️ Mar das Almas (Pirata)", value: "pirata" }
            )))
    .addSubcommand(sub =>
      sub.setName("acao")
        .setDescription("Fazer uma ação na aventura")
        .addStringOption(opt =>
          opt.setName("escolha")
            .setDescription("O que você quer fazer?")
            .setRequired(true)))
    .addSubcommand(sub =>
      sub.setName("status")
        .setDescription("Ver status do seu personagem"))
    .addSubcommand(sub =>
      sub.setName("encerrar")
        .setDescription("Encerrar sua aventura atual")),

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();
    const userId = interaction.user.id;

    if (subcommand === "iniciar") {
      const existingSession = getSession(userId);
      if (existingSession) {
        return interaction.reply({
          content: "⚠️ Você já tem uma aventura em andamento! Use `/rpg encerrar` primeiro ou `/rpg acao` para continuar.",
          ephemeral: true
        });
      }

      const nome = interaction.options.getString("nome");
      const classe = interaction.options.getString("classe");
      const cenario = interaction.options.getString("cenario");

      await interaction.deferReply();

      const result = await startAdventure(userId, nome, classe, cenario);

      if (!result.success) {
        return interaction.editReply({
          content: `❌ ${result.error}`,
          ephemeral: true
        });
      }

      const charClass = CLASSES[classe];
      const scenario = SCENARIOS[cenario];

      const statsEmbed = new EmbedBuilder()
        .setTitle(`${scenario.emoji} Nova Aventura: ${scenario.name}`)
        .setDescription(`**${charClass.emoji} ${nome}** - ${charClass.name}`)
        .addFields(
          { name: "❤️ HP", value: `${result.character.hp}/${result.character.maxHp}`, inline: true },
          { name: "⭐ Nível", value: `${result.character.level}`, inline: true },
          { name: "💰 Ouro", value: `${result.character.gold}`, inline: true }
        )
        .setColor(0xf1c40f);

      const sceneEmbed = new EmbedBuilder()
        .setTitle("📜 Início da Aventura")
        .setDescription(result.scene)
        .setColor(0x3498db);

      if (result.choices && result.choices.length > 0) {
        sceneEmbed.addFields({
          name: "🎯 O que você faz?",
          value: result.choices.map((c, i) => `**${i + 1}.** ${c}`).join("\n")
        });
        sceneEmbed.setFooter({ text: "Use /rpg acao escolha:sua ação" });
      }

      return interaction.editReply({ embeds: [statsEmbed, sceneEmbed] });
    }

    if (subcommand === "acao") {
      const session = getSession(userId);
      if (!session) {
        return interaction.reply({
          content: "❌ Você não tem uma aventura ativa! Use `/rpg iniciar` para começar.",
          ephemeral: true
        });
      }

      const escolha = interaction.options.getString("escolha");
      await interaction.deferReply();

      const result = await continueAdventure(userId, escolha);

      if (!result.success) {
        return interaction.editReply({
          content: `❌ ${result.error}`
        });
      }

      if (result.gameOver) {
        const gameOverEmbed = new EmbedBuilder()
          .setTitle("💀 Fim da Aventura")
          .setDescription(`${result.scene}\n\n**Seu personagem foi derrotado...**`)
          .setColor(0xe74c3c)
          .setFooter({ text: "Use /rpg iniciar para uma nova aventura" });

        endSession(userId);
        return interaction.editReply({ embeds: [gameOverEmbed] });
      }

      const char = result.character;
      const statsEmbed = new EmbedBuilder()
        .setTitle(`${session.scenario.emoji} ${session.scenario.name}`)
        .setDescription(`**${char.class.emoji} ${char.name}** - ${char.class.name}`)
        .addFields(
          { name: "❤️ HP", value: `${char.hp}/${char.maxHp}`, inline: true },
          { name: "⭐ Nível", value: `${char.level} (${char.xp} XP)`, inline: true },
          { name: "💰 Ouro", value: `${char.gold}`, inline: true }
        )
        .setColor(char.hp < 30 ? 0xe74c3c : 0x2ecc71);

      const sceneEmbed = new EmbedBuilder()
        .setDescription(result.scene)
        .setColor(0x3498db);

      if (result.choices && result.choices.length > 0) {
        sceneEmbed.addFields({
          name: "🎯 O que você faz?",
          value: result.choices.map((c, i) => `**${i + 1}.** ${c}`).join("\n")
        });
      }
      sceneEmbed.setFooter({ text: "Use /rpg acao escolha:sua ação" });

      return interaction.editReply({ embeds: [statsEmbed, sceneEmbed] });
    }

    if (subcommand === "status") {
      const session = getSession(userId);
      if (!session) {
        return interaction.reply({
          content: "❌ Você não tem uma aventura ativa!",
          ephemeral: true
        });
      }

      const char = session.character;
      const embed = new EmbedBuilder()
        .setTitle(`${session.scenario.emoji} ${char.name}`)
        .setDescription(`**${char.class.emoji} ${char.class.name}** em ${session.scenario.name}`)
        .addFields(
          { name: "❤️ HP", value: `${char.hp}/${char.maxHp}`, inline: true },
          { name: "⭐ Nível", value: `${char.level}`, inline: true },
          { name: "✨ XP", value: `${char.xp}/${char.level * 100}`, inline: true },
          { name: "💰 Ouro", value: `${char.gold}`, inline: true },
          { name: "🎒 Inventário", value: char.inventory.join(", ") || "Vazio", inline: false }
        )
        .setColor(0x9b59b6)
        .setFooter({ text: "Use /rpg acao para continuar" });

      return interaction.reply({ embeds: [embed] });
    }

    if (subcommand === "encerrar") {
      const session = getSession(userId);
      if (!session) {
        return interaction.reply({
          content: "❌ Você não tem uma aventura ativa!",
          ephemeral: true
        });
      }

      endSession(userId);

      return interaction.reply({
        content: `✅ Aventura de **${session.character.name}** em **${session.scenario.name}** foi encerrada.`,
        ephemeral: true
      });
    }
  }
};
