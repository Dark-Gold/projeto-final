const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } = require("discord.js");
const { startAdventure, continueAdventure, getSession, endSession, SCENARIOS, CLASSES } = require("../utils/rpgMaster");
const { generateBattleImage } = require("../utils/battleCanvas");
const fs = require("fs");

const CONFIG_FILE = "./config.json";

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
    }
  } catch (e) {}
  return {};
}

function createChoiceButtons(choices, userId, inBattle = false) {
  const rows = [];
  const buttons = choices.slice(0, 4).map((choice, i) => {
    const label = choice.length > 50 ? choice.substring(0, 47) + "..." : choice;
    return new ButtonBuilder()
      .setCustomId(`rpg_choice_${userId}_${i}`)
      .setLabel(`${i + 1}. ${label}`)
      .setStyle(inBattle ? ButtonStyle.Danger : ButtonStyle.Primary);
  });
  
  if (buttons.length > 0) {
    rows.push(new ActionRowBuilder().addComponents(buttons));
  }
  
  const actionRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`rpg_status_${userId}`)
      .setLabel("📊 Status")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`rpg_end_${userId}`)
      .setLabel("🚪 Encerrar")
      .setStyle(ButtonStyle.Secondary)
  );
  rows.push(actionRow);
  
  return rows;
}

function getClassKey(classObj) {
  for (const [key, val] of Object.entries(CLASSES)) {
    if (val.name === classObj.name) return key;
  }
  return "guerreiro";
}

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
      sub.setName("status")
        .setDescription("Ver status do seu personagem"))
    .addSubcommand(sub =>
      sub.setName("encerrar")
        .setDescription("Encerrar sua aventura atual")),

  async execute(interaction) {
    const subcommand = interaction.options.getSubcommand();
    const userId = interaction.user.id;
    const guildId = interaction.guild?.id;
    
    const config = loadConfig();
    const guildConfig = config[guildId] || {};
    
    if (guildConfig.rpgAtivo === false) {
      return interaction.reply({
        content: "❌ O sistema de RPG está desativado neste servidor.",
        ephemeral: true
      });
    }

    if (subcommand === "iniciar") {
      const existingSession = getSession(userId);
      if (existingSession) {
        return interaction.reply({
          content: "⚠️ Você já tem uma aventura em andamento! Use `/rpg encerrar` primeiro ou clique nos botões para continuar.",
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
        .setColor(0x3498db)
        .setFooter({ text: "Clique nos botões abaixo para escolher sua ação!" });

      const components = result.choices && result.choices.length > 0 
        ? createChoiceButtons(result.choices, userId)
        : [];

      const updatedSession = getSession(userId);
      if (updatedSession) {
        updatedSession.lastChoices = result.choices;
        const sessions = JSON.parse(fs.readFileSync("./data/rpg_sessions.json", "utf8"));
        sessions[userId] = updatedSession;
        fs.writeFileSync("./data/rpg_sessions.json", JSON.stringify(sessions, null, 2));
      }

      return interaction.editReply({ embeds: [statsEmbed, sceneEmbed], components });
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
        .setColor(0x9b59b6);

      return interaction.reply({ embeds: [embed], ephemeral: true });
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
  },

  async handleButton(interaction) {
    const customId = interaction.customId;
    const userId = interaction.user.id;
    
    if (!customId.includes(userId)) {
      return interaction.reply({
        content: "❌ Esses botões não são seus! Inicie sua própria aventura com `/rpg iniciar`.",
        ephemeral: true
      });
    }

    const session = getSession(userId);
    if (!session) {
      return interaction.reply({
        content: "❌ Sua aventura expirou ou foi encerrada. Use `/rpg iniciar` para começar uma nova.",
        ephemeral: true
      });
    }

    if (customId.startsWith("rpg_status_")) {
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
        .setColor(0x9b59b6);

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (customId.startsWith("rpg_end_")) {
      endSession(userId);
      
      await interaction.update({
        content: `✅ Aventura de **${session.character.name}** foi encerrada.`,
        embeds: [],
        components: [],
        files: []
      });
      return;
    }

    if (customId.startsWith("rpg_choice_")) {
      const choiceIndex = parseInt(customId.split("_").pop());
      const lastChoices = session.lastChoices || ["Continuar explorando", "Investigar", "Descansar"];
      const escolha = lastChoices[choiceIndex] || `Opção ${choiceIndex + 1}`;

      await interaction.deferUpdate();

      const result = await continueAdventure(userId, escolha);

      if (!result.success) {
        return interaction.followUp({
          content: `❌ ${result.error}`,
          ephemeral: true
        });
      }

      if (result.gameOver) {
        const gameOverEmbed = new EmbedBuilder()
          .setTitle("💀 Fim da Aventura")
          .setDescription(`${result.scene}\n\n**Seu personagem foi derrotado...**`)
          .setColor(0xe74c3c)
          .setFooter({ text: "Use /rpg iniciar para uma nova aventura" });

        endSession(userId);
        return interaction.editReply({ embeds: [gameOverEmbed], components: [], files: [] });
      }

      const char = result.character;
      const inBattle = result.inBattle && result.enemy;

      if (inBattle) {
        try {
          const battleImagePath = await generateBattleImage({
            playerName: char.name,
            playerClass: getClassKey(char.class),
            playerHp: char.hp,
            playerMaxHp: char.maxHp,
            playerLevel: char.level,
            enemyName: result.enemy.name,
            enemyHp: result.enemy.hp,
            enemyMaxHp: result.enemy.maxHp,
            enemyLevel: result.enemy.level || 1,
            battleText: result.scene.substring(0, 100)
          });

          const attachment = new AttachmentBuilder(battleImagePath, { name: "battle.png" });

          const battleEmbed = new EmbedBuilder()
            .setTitle("⚔️ BATALHA!")
            .setDescription(result.scene)
            .setImage("attachment://battle.png")
            .setColor(0xe74c3c)
            .setFooter({ text: "Escolha sua ação de combate!" });

          const components = result.choices && result.choices.length > 0 
            ? createChoiceButtons(result.choices, userId, true)
            : [];

          const updatedSession = getSession(userId);
          if (updatedSession) {
            updatedSession.lastChoices = result.choices;
            const sessions = JSON.parse(fs.readFileSync("./data/rpg_sessions.json", "utf8"));
            sessions[userId] = updatedSession;
            fs.writeFileSync("./data/rpg_sessions.json", JSON.stringify(sessions, null, 2));
          }

          return interaction.editReply({ embeds: [battleEmbed], components, files: [attachment] });
        } catch (err) {
          console.error("Erro ao gerar imagem de batalha:", err);
        }
      }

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
        .setColor(0x3498db)
        .setFooter({ text: "Clique nos botões abaixo para escolher sua ação!" });

      const components = result.choices && result.choices.length > 0 
        ? createChoiceButtons(result.choices, userId)
        : [];

      const updatedSession = getSession(userId);
      if (updatedSession) {
        updatedSession.lastChoices = result.choices;
        const sessions = JSON.parse(fs.readFileSync("./data/rpg_sessions.json", "utf8"));
        sessions[userId] = updatedSession;
        fs.writeFileSync("./data/rpg_sessions.json", JSON.stringify(sessions, null, 2));
      }

      return interaction.editReply({ embeds: [statsEmbed, sceneEmbed], components, files: [] });
    }
  }
};
