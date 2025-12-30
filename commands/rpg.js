const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder } = require("discord.js");
const { startAdventure, continueAdventure, getSession, endSession, SCENARIOS, CLASSES } = require("../utils/rpgMaster");
const { generateBattleImage } = require("../utils/battleCanvas");
const fs = require("fs");

const CONFIG_FILE = "./config.json";

const BATTLE_EMOJIS = ["⚔️", "🗡️", "💥", "🔥"];
const EXPLORE_EMOJIS = ["🚶", "👁️", "🔍", "💬", "🏃"];

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
    }
  } catch (e) {}
  return {};
}

function getActionEmoji(choice, index, inBattle) {
  const lower = choice.toLowerCase();
  
  if (inBattle) {
    if (lower.includes("atacar") || lower.includes("golpe") || lower.includes("ataque")) return "⚔️";
    if (lower.includes("defender") || lower.includes("defesa") || lower.includes("bloquear")) return "🛡️";
    if (lower.includes("magia") || lower.includes("feitiço") || lower.includes("lançar")) return "✨";
    if (lower.includes("curar") || lower.includes("poção") || lower.includes("vida")) return "💚";
    if (lower.includes("fugir") || lower.includes("escapar") || lower.includes("recuar")) return "🏃";
    if (lower.includes("especial") || lower.includes("habilidade")) return "💫";
    return BATTLE_EMOJIS[index % BATTLE_EMOJIS.length];
  }
  
  if (lower.includes("investigar") || lower.includes("examinar") || lower.includes("observar")) return "🔍";
  if (lower.includes("conversar") || lower.includes("falar") || lower.includes("perguntar")) return "💬";
  if (lower.includes("abrir") || lower.includes("porta") || lower.includes("entrar")) return "🚪";
  if (lower.includes("pegar") || lower.includes("coletar") || lower.includes("item")) return "🎒";
  if (lower.includes("descansar") || lower.includes("dormir") || lower.includes("acampar")) return "🏕️";
  if (lower.includes("continuar") || lower.includes("seguir") || lower.includes("avançar")) return "➡️";
  if (lower.includes("voltar") || lower.includes("retornar")) return "↩️";
  if (lower.includes("norte") || lower.includes("sul") || lower.includes("leste") || lower.includes("oeste")) return "🧭";
  
  return EXPLORE_EMOJIS[index % EXPLORE_EMOJIS.length];
}

function createChoiceButtons(choices, userId, inBattle = false) {
  const rows = [];
  
  const choiceButtons = choices.slice(0, 4).map((choice, i) => {
    const emoji = getActionEmoji(choice, i, inBattle);
    const label = choice.length > 45 ? choice.substring(0, 42) + "..." : choice;
    
    return new ButtonBuilder()
      .setCustomId(`rpg_choice_${userId}_${i}`)
      .setLabel(label)
      .setEmoji(emoji)
      .setStyle(inBattle ? ButtonStyle.Danger : ButtonStyle.Success);
  });
  
  if (choiceButtons.length <= 2) {
    rows.push(new ActionRowBuilder().addComponents(choiceButtons));
  } else {
    rows.push(new ActionRowBuilder().addComponents(choiceButtons.slice(0, 2)));
    if (choiceButtons.length > 2) {
      rows.push(new ActionRowBuilder().addComponents(choiceButtons.slice(2)));
    }
  }
  
  const utilityRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`rpg_status_${userId}`)
      .setLabel("Status")
      .setEmoji("📊")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`rpg_inventory_${userId}`)
      .setLabel("Inventário")
      .setEmoji("🎒")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`rpg_end_${userId}`)
      .setLabel("Sair")
      .setEmoji("🚪")
      .setStyle(ButtonStyle.Secondary)
  );
  rows.push(utilityRow);
  
  return rows;
}

function getClassKey(classObj) {
  for (const [key, val] of Object.entries(CLASSES)) {
    if (val.name === classObj.name) return key;
  }
  return "guerreiro";
}

function createHpBar(current, max, size = 10) {
  const percentage = current / max;
  const filled = Math.round(percentage * size);
  const empty = size - filled;
  
  let color = "🟩";
  if (percentage <= 0.25) color = "🟥";
  else if (percentage <= 0.5) color = "🟨";
  
  return color.repeat(filled) + "⬛".repeat(empty);
}

function createXpBar(current, max, size = 10) {
  const percentage = current / max;
  const filled = Math.round(percentage * size);
  const empty = size - filled;
  return "🟪".repeat(filled) + "⬛".repeat(empty);
}

function formatStats(char) {
  const hpBar = createHpBar(char.hp, char.maxHp, 8);
  const xpBar = createXpBar(char.xp, char.level * 100, 8);
  
  return `**❤️ Vida:** ${hpBar} \`${char.hp}/${char.maxHp}\`\n**✨ XP:** ${xpBar} \`${char.xp}/${char.level * 100}\``;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("rpg")
    .setDescription("🎮 Aventuras épicas de RPG narradas por IA!")
    .addSubcommand(sub =>
      sub.setName("iniciar")
        .setDescription("🌟 Começar uma nova aventura épica")
        .addStringOption(opt =>
          opt.setName("nome")
            .setDescription("Nome do seu herói")
            .setRequired(true))
        .addStringOption(opt =>
          opt.setName("classe")
            .setDescription("Escolha sua classe")
            .setRequired(true)
            .addChoices(
              { name: "⚔️ Guerreiro - Mestre do combate corpo a corpo", value: "guerreiro" },
              { name: "🔮 Mago - Controlador das artes arcanas", value: "mago" },
              { name: "🗡️ Ladino - Especialista em furtividade", value: "ladino" },
              { name: "💚 Curandeiro - Guardião da vida", value: "curandeiro" },
              { name: "🏹 Arqueiro - Atirador de elite", value: "arqueiro" },
              { name: "🛡️ Paladino - Cavaleiro sagrado", value: "paladino" }
            ))
        .addStringOption(opt =>
          opt.setName("cenario")
            .setDescription("Escolha o mundo da sua aventura")
            .setRequired(true)
            .addChoices(
              { name: "🏰 Reino de Eldoria - Fantasia Medieval", value: "medieval" },
              { name: "🚀 Galáxia Nexus - Ficção Científica", value: "espacial" },
              { name: "☢️ Terra Devastada - Pós-Apocalíptico", value: "apocalipse" },
              { name: "🌃 Neo Tokyo 2099 - Cyberpunk", value: "cyberpunk" },
              { name: "🏴‍☠️ Mar das Almas - Piratas e Tesouros", value: "pirata" }
            )))
    .addSubcommand(sub =>
      sub.setName("status")
        .setDescription("📊 Ver ficha completa do personagem"))
    .addSubcommand(sub =>
      sub.setName("encerrar")
        .setDescription("🚪 Encerrar a aventura atual")),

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
        const char = existingSession.character;
        return interaction.reply({
          embeds: [
            new EmbedBuilder()
              .setTitle("⚠️ Aventura em Andamento")
              .setDescription(`Você já tem **${char.name}** explorando **${existingSession.scenario.name}**!\n\nUse os botões da última mensagem para continuar ou use \`/rpg encerrar\` para finalizar.`)
              .setColor(0xf59e0b)
          ],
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

      const headerEmbed = new EmbedBuilder()
        .setTitle(`${scenario.emoji} Nova Aventura em ${scenario.name}`)
        .setDescription(`*Uma jornada épica está prestes a começar...*`)
        .setColor(0x8b5cf6)
        .setThumbnail(interaction.user.displayAvatarURL());

      const charEmbed = new EmbedBuilder()
        .setTitle(`${charClass.emoji} ${nome}`)
        .setDescription(`**Classe:** ${charClass.name}\n**Especialidade:** ${charClass.bonus}`)
        .addFields(
          { name: "❤️ Vida", value: `\`${result.character.hp}/${result.character.maxHp}\``, inline: true },
          { name: "⭐ Nível", value: `\`${result.character.level}\``, inline: true },
          { name: "💰 Ouro", value: `\`${result.character.gold}\``, inline: true }
        )
        .setColor(0x10b981);

      const sceneEmbed = new EmbedBuilder()
        .setTitle("📜 Capítulo 1: O Início")
        .setDescription(result.scene)
        .setColor(0x3b82f6)
        .setFooter({ text: "💡 Dica: Escolha suas ações com sabedoria! Cada decisão tem consequências." });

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

      return interaction.editReply({ embeds: [headerEmbed, charEmbed, sceneEmbed], components });
    }

    if (subcommand === "status") {
      const session = getSession(userId);
      if (!session) {
        return interaction.reply({
          embeds: [
            new EmbedBuilder()
              .setTitle("❌ Sem Aventura Ativa")
              .setDescription("Você não está em nenhuma aventura!\n\nUse `/rpg iniciar` para começar uma nova jornada épica.")
              .setColor(0xef4444)
          ],
          ephemeral: true
        });
      }

      const char = session.character;
      const embed = new EmbedBuilder()
        .setTitle(`📊 Ficha de ${char.name}`)
        .setDescription(`${char.class.emoji} **${char.class.name}** em ${session.scenario.name}`)
        .addFields(
          { name: "📈 Atributos", value: formatStats(char), inline: false },
          { name: "⭐ Nível", value: `\`${char.level}\``, inline: true },
          { name: "💰 Ouro", value: `\`${char.gold}\``, inline: true },
          { name: "🎯 Bônus", value: char.class.bonus || "Nenhum", inline: true },
          { name: "🎒 Inventário", value: char.inventory.length > 0 ? char.inventory.map(i => `• ${i}`).join("\n") : "*Vazio*", inline: false }
        )
        .setColor(0x8b5cf6)
        .setThumbnail(interaction.user.displayAvatarURL())
        .setFooter({ text: `Aventura em ${session.scenario.name}` });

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

      const char = session.character;
      endSession(userId);

      const embed = new EmbedBuilder()
        .setTitle("🏁 Aventura Encerrada")
        .setDescription(`A jornada de **${char.name}** em **${session.scenario.name}** chegou ao fim.`)
        .addFields(
          { name: "📊 Estatísticas Finais", value: `⭐ Nível alcançado: **${char.level}**\n💰 Ouro coletado: **${char.gold}**\n🎒 Itens: **${char.inventory.length}**`, inline: false }
        )
        .setColor(0x6366f1)
        .setFooter({ text: "Use /rpg iniciar para uma nova aventura!" });

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }
  },

  async handleButton(interaction) {
    const customId = interaction.customId;
    const userId = interaction.user.id;
    
    if (!customId.includes(userId)) {
      return interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setTitle("❌ Acesso Negado")
            .setDescription("Esses controles pertencem a outro jogador!\n\nUse `/rpg iniciar` para começar sua própria aventura.")
            .setColor(0xef4444)
        ],
        ephemeral: true
      });
    }

    const session = getSession(userId);
    if (!session) {
      return interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setTitle("⏰ Sessão Expirada")
            .setDescription("Sua aventura expirou ou foi encerrada.\n\nUse `/rpg iniciar` para começar uma nova jornada!")
            .setColor(0xf59e0b)
        ],
        ephemeral: true
      });
    }

    if (customId.startsWith("rpg_status_")) {
      const char = session.character;
      const embed = new EmbedBuilder()
        .setTitle(`📊 ${char.name}`)
        .setDescription(`${char.class.emoji} **${char.class.name}**`)
        .addFields(
          { name: "📈 Status", value: formatStats(char), inline: false },
          { name: "⭐ Nível", value: `\`${char.level}\``, inline: true },
          { name: "💰 Ouro", value: `\`${char.gold}\``, inline: true }
        )
        .setColor(0x8b5cf6);

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (customId.startsWith("rpg_inventory_")) {
      const char = session.character;
      const embed = new EmbedBuilder()
        .setTitle(`🎒 Inventário de ${char.name}`)
        .setDescription(char.inventory.length > 0 
          ? char.inventory.map((item, i) => `**${i + 1}.** ${item}`).join("\n")
          : "*Seu inventário está vazio...*\n\n💡 Explore e colete itens durante sua aventura!")
        .setColor(0xf59e0b)
        .setFooter({ text: `${char.inventory.length} item(s) no inventário` });

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (customId.startsWith("rpg_end_")) {
      const char = session.character;
      endSession(userId);
      
      const embed = new EmbedBuilder()
        .setTitle("🏁 Aventura Encerrada")
        .setDescription(`**${char.name}** encerrou sua jornada em **${session.scenario.name}**.`)
        .addFields(
          { name: "Resumo", value: `⭐ Nível: ${char.level} | 💰 Ouro: ${char.gold} | 🎒 Itens: ${char.inventory.length}` }
        )
        .setColor(0x6366f1);
      
      await interaction.update({
        embeds: [embed],
        components: []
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
        const char = result.character;
        const gameOverEmbed = new EmbedBuilder()
          .setTitle("💀 Fim da Jornada")
          .setDescription(result.scene)
          .addFields(
            { name: "📊 Estatísticas Finais", value: `⭐ Nível: **${char.level}**\n💰 Ouro: **${char.gold}**\n🎒 Itens: **${char.inventory.length}**` }
          )
          .setColor(0xef4444)
          .setFooter({ text: "💫 Use /rpg iniciar para tentar novamente!" });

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
            playerXp: char.xp,
            playerMaxXp: char.level * 100,
            enemyName: result.enemy.name,
            enemyHp: result.enemy.hp,
            enemyMaxHp: result.enemy.maxHp,
            enemyLevel: result.enemy.level || 1,
            battleText: result.scene.substring(0, 120)
          });

          const attachment = new AttachmentBuilder(battleImagePath, { name: "battle.png" });

          const battleEmbed = new EmbedBuilder()
            .setTitle(`⚔️ COMBATE: ${char.name} vs ${result.enemy.name}`)
            .setDescription(result.scene)
            .setImage("attachment://battle.png")
            .setColor(0xef4444)
            .setFooter({ text: "🎮 Escolha sua ação de combate!" });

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
        .setDescription(`${char.class.emoji} **${char.name}** - ${char.class.name}`)
        .addFields(
          { name: "❤️ HP", value: createHpBar(char.hp, char.maxHp, 6) + ` \`${char.hp}/${char.maxHp}\``, inline: true },
          { name: "⭐ Nv.${char.level}", value: `✨ ${char.xp}/${char.level * 100} XP`, inline: true },
          { name: "💰 Ouro", value: `\`${char.gold}\``, inline: true }
        )
        .setColor(char.hp < char.maxHp * 0.3 ? 0xef4444 : 0x10b981);

      const sceneEmbed = new EmbedBuilder()
        .setDescription(result.scene)
        .setColor(0x3b82f6)
        .setFooter({ text: "🎮 Escolha sua próxima ação!" });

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
