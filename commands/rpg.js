const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, AttachmentBuilder, StringSelectMenuBuilder } = require("discord.js");
const { startAdventure, continueAdventure, getSession, endSession, pauseSession, resumeSession, SCENARIOS, CLASSES } = require("../utils/rpgMaster");
const { generateBattleImage } = require("../utils/battleCanvas");
const { generateExplorationImage, cleanupOldExplorations } = require("../utils/explorationCanvas");
const fs = require("fs");

const CONFIG_FILE = "./config.json";

const BATTLE_EMOJIS = ["⚔️", "🗡️", "💥", "🔥"];
const EXPLORE_EMOJIS = ["🚶", "👁️", "🔍", "💬", "🏃"];

const pendingCharacters = new Map();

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
  
  const cleanChoices = choices.slice(0, 3).map(c => 
    c.replace(/^\d+[\.\)\-\s]+/, '').trim()
  );
  
  const choiceButtons = cleanChoices.map((choice, i) => {
    const emoji = getActionEmoji(choice, i, inBattle);
    const label = choice.length > 25 ? choice.substring(0, 22) + "..." : choice;
    
    return new ButtonBuilder()
      .setCustomId(`rpg_choice_${userId}_${i}`)
      .setLabel(label)
      .setEmoji(emoji)
      .setStyle(inBattle ? ButtonStyle.Danger : ButtonStyle.Success);
  });
  
  if (choiceButtons.length > 0) {
    rows.push(new ActionRowBuilder().addComponents(choiceButtons));
  }
  
  const utilityRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`rpg_status_${userId}`)
      .setLabel("Status")
      .setEmoji("📊")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`rpg_inventory_${userId}`)
      .setLabel("Inventário")
      .setEmoji("🎒")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`rpg_end_${userId}`)
      .setLabel("Pausar")
      .setEmoji("💾")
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

function createCharacterCreationMenus(userId) {
  const genderMenu = new StringSelectMenuBuilder()
    .setCustomId(`rpg_gender_${userId}`)
    .setPlaceholder("👤 Escolha o gênero")
    .addOptions([
      { label: "Masculino", value: "masculino", emoji: "👨" },
      { label: "Feminino", value: "feminino", emoji: "👩" },
      { label: "Outro", value: "outro", emoji: "🧑" }
    ]);

  const skinMenu = new StringSelectMenuBuilder()
    .setCustomId(`rpg_skin_${userId}`)
    .setPlaceholder("🎨 Escolha o tom de pele")
    .addOptions([
      { label: "Pálido", value: "palido", emoji: "🤍" },
      { label: "Claro", value: "claro", emoji: "🌸" },
      { label: "Médio", value: "medio", emoji: "🟤" },
      { label: "Moreno", value: "moreno", emoji: "🟫" },
      { label: "Escuro", value: "escuro", emoji: "🖤" }
    ]);

  const hairColorMenu = new StringSelectMenuBuilder()
    .setCustomId(`rpg_haircolor_${userId}`)
    .setPlaceholder("💇 Escolha a cor do cabelo")
    .addOptions([
      { label: "Preto", value: "preto", emoji: "⬛" },
      { label: "Castanho", value: "castanho", emoji: "🟫" },
      { label: "Loiro", value: "loiro", emoji: "🟨" },
      { label: "Ruivo", value: "ruivo", emoji: "🟧" },
      { label: "Branco", value: "branco", emoji: "⬜" },
      { label: "Azul", value: "azul", emoji: "🟦" },
      { label: "Rosa", value: "rosa", emoji: "💗" },
      { label: "Roxo", value: "roxo", emoji: "🟪" },
      { label: "Verde", value: "verde", emoji: "🟩" }
    ]);

  const hairStyleMenu = new StringSelectMenuBuilder()
    .setCustomId(`rpg_hairstyle_${userId}`)
    .setPlaceholder("✂️ Escolha o estilo do cabelo")
    .addOptions([
      { label: "Curto", value: "curto", emoji: "💈" },
      { label: "Longo", value: "longo", emoji: "💇" },
      { label: "Cacheado", value: "cacheado", emoji: "🌀" },
      { label: "Rabo de Cavalo", value: "rabo", emoji: "🎀" },
      { label: "Moicano", value: "moicano", emoji: "🦔" },
      { label: "Careca", value: "careca", emoji: "🧑‍🦲" }
    ]);

  const eyeColorMenu = new StringSelectMenuBuilder()
    .setCustomId(`rpg_eyecolor_${userId}`)
    .setPlaceholder("👁️ Escolha a cor dos olhos")
    .addOptions([
      { label: "Castanho", value: "castanho", emoji: "🟤" },
      { label: "Azul", value: "azul", emoji: "🔵" },
      { label: "Verde", value: "verde", emoji: "🟢" },
      { label: "Preto", value: "preto", emoji: "⚫" },
      { label: "Vermelho", value: "vermelho", emoji: "🔴" },
      { label: "Dourado", value: "dourado", emoji: "🟡" },
      { label: "Roxo", value: "roxo", emoji: "🟣" }
    ]);

  return [
    new ActionRowBuilder().addComponents(genderMenu),
    new ActionRowBuilder().addComponents(skinMenu),
    new ActionRowBuilder().addComponents(hairColorMenu),
    new ActionRowBuilder().addComponents(hairStyleMenu),
    new ActionRowBuilder().addComponents(eyeColorMenu)
  ];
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
              { name: "⚔️ Guerreiro - Mestre do combate", value: "guerreiro" },
              { name: "🔮 Mago - Artes arcanas", value: "mago" },
              { name: "🗡️ Ladino - Furtividade", value: "ladino" },
              { name: "💚 Curandeiro - Guardião da vida", value: "curandeiro" },
              { name: "🏹 Arqueiro - Atirador de elite", value: "arqueiro" },
              { name: "🛡️ Paladino - Cavaleiro sagrado", value: "paladino" }
            ))
        .addStringOption(opt =>
          opt.setName("cenario")
            .setDescription("Escolha o mundo da aventura")
            .setRequired(true)
            .addChoices(
              { name: "🏰 Reino de Eldoria - Medieval", value: "medieval" },
              { name: "🚀 Galáxia Nexus - Espacial", value: "espacial" },
              { name: "☢️ Terra Devastada - Apocalipse", value: "apocalipse" },
              { name: "🌃 Neo Tokyo 2099 - Cyberpunk", value: "cyberpunk" },
              { name: "🏴‍☠️ Mar das Almas - Piratas", value: "pirata" }
            )))
    .addSubcommand(sub =>
      sub.setName("continuar")
        .setDescription("▶️ Retomar aventura pausada"))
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
        const isPaused = existingSession.paused;
        return interaction.reply({
          embeds: [
            new EmbedBuilder()
              .setTitle(isPaused ? "💾 Aventura Pausada" : "⚠️ Aventura em Andamento")
              .setDescription(`Você já tem **${char.name}** em **${existingSession.scenario.name}**!\n\n${isPaused ? "Use `/rpg continuar` para retomar." : "Use os botões para continuar."}\nOu use \`/rpg encerrar\` para deletar.`)
              .setColor(isPaused ? 0x10b981 : 0xf59e0b)
          ],
          ephemeral: true
        });
      }

      const nome = interaction.options.getString("nome");
      const classe = interaction.options.getString("classe");
      const cenario = interaction.options.getString("cenario");

      pendingCharacters.set(userId, {
        nome,
        classe,
        cenario,
        appearance: {
          gender: null,
          skinColor: null,
          hairColor: null,
          hairStyle: null,
          eyeColor: null
        }
      });

      const charClass = CLASSES[classe];
      const scenario = SCENARIOS[cenario];

      const embed = new EmbedBuilder()
        .setTitle("🎨 Personalize seu Herói!")
        .setDescription(`**${charClass.emoji} ${nome}** - ${charClass.name}\n**Cenário:** ${scenario.emoji} ${scenario.name}\n\n*Escolha a aparência do seu personagem nos menus abaixo.*\n*Depois de escolher tudo, clique em **Criar Personagem**!*`)
        .addFields(
          { name: "👤 Gênero", value: "*Não selecionado*", inline: true },
          { name: "🎨 Pele", value: "*Não selecionado*", inline: true },
          { name: "💇 Cabelo", value: "*Não selecionado*", inline: true },
          { name: "✂️ Estilo", value: "*Não selecionado*", inline: true },
          { name: "👁️ Olhos", value: "*Não selecionado*", inline: true }
        )
        .setColor(0x8b5cf6)
        .setThumbnail(interaction.user.displayAvatarURL())
        .setFooter({ text: "Dica: Suas escolhas aparecerão nas batalhas!" });

      const menus = createCharacterCreationMenus(userId);
      
      const confirmRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`rpg_confirm_create_${userId}`)
          .setLabel("Criar Personagem")
          .setEmoji("✨")
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId(`rpg_cancel_create_${userId}`)
          .setLabel("Cancelar")
          .setEmoji("❌")
          .setStyle(ButtonStyle.Secondary)
      );

      return interaction.reply({ 
        embeds: [embed], 
        components: [...menus.slice(0, 4), confirmRow],
        ephemeral: false 
      });
    }

    if (subcommand === "continuar") {
      const session = getSession(userId);
      
      if (!session) {
        return interaction.reply({
          embeds: [
            new EmbedBuilder()
              .setTitle("❌ Sem Aventura Salva")
              .setDescription("Você não tem nenhuma aventura para continuar.\n\nUse `/rpg iniciar` para começar!")
              .setColor(0xef4444)
          ],
          ephemeral: true
        });
      }
      
      if (session.paused) {
        resumeSession(userId);
      }
      
      const char = session.character;
      
      try {
        const explorationImagePath = await generateExplorationImage(session);
        cleanupOldExplorations(userId);
        const attachment = new AttachmentBuilder(explorationImagePath, { name: "exploration.png" });
        
        const embed = new EmbedBuilder()
          .setTitle(`${session.scenario.emoji} ${session.scenario.name}`)
          .setDescription(`${char.class.emoji} **${char.name}** retoma sua jornada!`)
          .addFields(
            { name: "❤️ HP", value: `\`${char.hp}/${char.maxHp}\``, inline: true },
            { name: "⭐ Nível", value: `\`${char.level}\``, inline: true },
            { name: "💰 Ouro", value: `\`${char.gold}\``, inline: true }
          )
          .setImage("attachment://exploration.png")
          .setColor(0x10b981);
        
        const sceneEmbed = new EmbedBuilder()
          .setDescription(session.currentScene || "Sua aventura continua...")
          .setColor(0x3b82f6);
        
        const choices = session.lastChoices || ["Explorar", "Descansar", "Investigar"];
        const components = createChoiceButtons(choices, userId);
        
        return interaction.reply({ embeds: [embed, sceneEmbed], components, files: [attachment] });
      } catch (err) {
        console.error("Erro ao gerar exploração:", err);
        const embed = new EmbedBuilder()
          .setTitle("🎮 Aventura Retomada!")
          .setDescription(`**${char.name}** está pronto para continuar!`)
          .addFields({ name: "Status", value: `❤️ ${char.hp}/${char.maxHp} | ⭐ Nv.${char.level} | 💰 ${char.gold}` })
          .setColor(0x10b981);
        
        const choices = session.lastChoices || ["Explorar", "Descansar", "Investigar"];
        const components = createChoiceButtons(choices, userId);
        
        return interaction.reply({ embeds: [embed], components });
      }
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
      const appearance = char.appearance || {};
      
      const appearanceText = [
        `👤 ${appearance.gender || "?"} | 🎨 ${appearance.skinColor || "?"}`,
        `💇 ${appearance.hairColor || "?"} ${appearance.hairStyle || "?"}`,
        `👁️ ${appearance.eyeColor || "?"}`
      ].join("\n");
      
      const embed = new EmbedBuilder()
        .setTitle(`📊 Ficha de ${char.name}`)
        .setDescription(`${char.class.emoji} **${char.class.name}** em ${session.scenario.name}`)
        .addFields(
          { name: "📈 Atributos", value: formatStats(char), inline: false },
          { name: "⭐ Nível", value: `\`${char.level}\``, inline: true },
          { name: "💰 Ouro", value: `\`${char.gold}\``, inline: true },
          { name: "🎯 Bônus", value: char.class.bonus || "Nenhum", inline: true },
          { name: "🎭 Aparência", value: appearanceText, inline: false },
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
            .setDescription("Esses controles pertencem a outro jogador!")
            .setColor(0xef4444)
        ],
        ephemeral: true
      });
    }

    if (customId.startsWith("rpg_confirm_create_")) {
      const pending = pendingCharacters.get(userId);
      if (!pending) {
        return interaction.reply({
          content: "❌ Sessão expirada. Use `/rpg iniciar` novamente.",
          ephemeral: true
        });
      }

      const appearance = {
        gender: pending.appearance.gender || "masculino",
        skinColor: pending.appearance.skinColor || "medio",
        hairColor: pending.appearance.hairColor || "castanho",
        hairStyle: pending.appearance.hairStyle || "curto",
        eyeColor: pending.appearance.eyeColor || "castanho"
      };

      await interaction.deferUpdate();

      const result = await startAdventure(userId, pending.nome, pending.classe, pending.cenario, appearance);
      pendingCharacters.delete(userId);

      if (!result.success) {
        return interaction.editReply({
          content: `❌ ${result.error}`,
          embeds: [],
          components: []
        });
      }

      const charClass = CLASSES[pending.classe];
      const scenario = SCENARIOS[pending.cenario];

      const updatedSession = getSession(userId);
      if (updatedSession) {
        updatedSession.lastChoices = result.choices;
        const sessions = JSON.parse(fs.readFileSync("./data/rpg_sessions.json", "utf8"));
        sessions[userId] = updatedSession;
        fs.writeFileSync("./data/rpg_sessions.json", JSON.stringify(sessions, null, 2));
      }

      try {
        const explorationImagePath = await generateExplorationImage(updatedSession || { scenario, userId, character: result.character });
        cleanupOldExplorations(userId);
        const attachment = new AttachmentBuilder(explorationImagePath, { name: "exploration.png" });

        const mainEmbed = new EmbedBuilder()
          .setTitle(`${scenario.emoji} ${scenario.name}`)
          .setDescription(`${charClass.emoji} **${pending.nome}** inicia sua jornada!`)
          .addFields(
            { name: "❤️ Vida", value: `\`${result.character.hp}/${result.character.maxHp}\``, inline: true },
            { name: "⭐ Nível", value: `\`${result.character.level}\``, inline: true },
            { name: "💰 Ouro", value: `\`${result.character.gold}\``, inline: true }
          )
          .setImage("attachment://exploration.png")
          .setColor(0x8b5cf6);

        const sceneEmbed = new EmbedBuilder()
          .setTitle("📜 Capítulo 1: O Início")
          .setDescription(result.scene)
          .setColor(0x3b82f6);

        const components = result.choices && result.choices.length > 0 
          ? createChoiceButtons(result.choices, userId)
          : [];

        return interaction.editReply({ embeds: [mainEmbed, sceneEmbed], components, files: [attachment] });
      } catch (err) {
        console.error("Erro ao gerar exploração inicial:", err);
        
        const charEmbed = new EmbedBuilder()
          .setTitle(`${charClass.emoji} ${pending.nome}`)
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
          .setColor(0x3b82f6);

        const components = result.choices && result.choices.length > 0 
          ? createChoiceButtons(result.choices, userId)
          : [];

        return interaction.editReply({ embeds: [charEmbed, sceneEmbed], components });
      }
    }

    if (customId.startsWith("rpg_cancel_create_")) {
      pendingCharacters.delete(userId);
      return interaction.update({
        content: "❌ Criação de personagem cancelada.",
        embeds: [],
        components: []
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
      pauseSession(userId);
      
      const embed = new EmbedBuilder()
        .setTitle("💾 Aventura Pausada")
        .setDescription(`**${char.name}** salvou o progresso e descansou.\n\nUse \`/rpg iniciar\` para continuar sua jornada!`)
        .addFields(
          { name: "Progresso Salvo", value: `⭐ Nível: ${char.level} | 💰 Ouro: ${char.gold} | 🎒 Itens: ${char.inventory.length}` }
        )
        .setColor(0x10b981);
      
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
            playerAppearance: char.appearance || {},
            enemyName: result.enemy.name,
            enemyHp: result.enemy.hp,
            enemyMaxHp: result.enemy.maxHp,
            enemyLevel: result.enemy.level || 1,
            battleText: result.scene.substring(0, 150)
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

      const updatedSession = getSession(userId);
      if (updatedSession) {
        updatedSession.lastChoices = result.choices;
        const sessions = JSON.parse(fs.readFileSync("./data/rpg_sessions.json", "utf8"));
        sessions[userId] = updatedSession;
        fs.writeFileSync("./data/rpg_sessions.json", JSON.stringify(sessions, null, 2));
      }

      try {
        const explorationImagePath = await generateExplorationImage(updatedSession || session);
        cleanupOldExplorations(userId);
        const attachment = new AttachmentBuilder(explorationImagePath, { name: "exploration.png" });

        const statsEmbed = new EmbedBuilder()
          .setTitle(`${session.scenario.emoji} ${session.scenario.name}`)
          .setDescription(`${char.class.emoji} **${char.name}** - ${char.class.name}`)
          .addFields(
            { name: "❤️ HP", value: createHpBar(char.hp, char.maxHp, 6) + ` \`${char.hp}/${char.maxHp}\``, inline: true },
            { name: `⭐ Nv.${char.level}`, value: `✨ ${char.xp}/${char.level * 100} XP`, inline: true },
            { name: "💰 Ouro", value: `\`${char.gold}\``, inline: true }
          )
          .setImage("attachment://exploration.png")
          .setColor(char.hp < char.maxHp * 0.3 ? 0xef4444 : 0x10b981);

        const sceneEmbed = new EmbedBuilder()
          .setDescription(result.scene)
          .setColor(0x3b82f6);

        const components = result.choices && result.choices.length > 0 
          ? createChoiceButtons(result.choices, userId)
          : [];

        return interaction.editReply({ embeds: [statsEmbed, sceneEmbed], components, files: [attachment] });
      } catch (err) {
        console.error("Erro ao gerar exploração:", err);

        const statsEmbed = new EmbedBuilder()
          .setTitle(`${session.scenario.emoji} ${session.scenario.name}`)
          .setDescription(`${char.class.emoji} **${char.name}** - ${char.class.name}`)
          .addFields(
            { name: "❤️ HP", value: createHpBar(char.hp, char.maxHp, 6) + ` \`${char.hp}/${char.maxHp}\``, inline: true },
            { name: `⭐ Nv.${char.level}`, value: `✨ ${char.xp}/${char.level * 100} XP`, inline: true },
            { name: "💰 Ouro", value: `\`${char.gold}\``, inline: true }
          )
          .setColor(char.hp < char.maxHp * 0.3 ? 0xef4444 : 0x10b981);

        const sceneEmbed = new EmbedBuilder()
          .setDescription(result.scene)
          .setColor(0x3b82f6);

        const components = result.choices && result.choices.length > 0 
          ? createChoiceButtons(result.choices, userId)
          : [];

        return interaction.editReply({ embeds: [statsEmbed, sceneEmbed], components, files: [] });
      }
    }
  },

  async handleSelectMenu(interaction) {
    const customId = interaction.customId;
    const userId = interaction.user.id;
    const value = interaction.values[0];

    if (!customId.includes(userId)) {
      return interaction.reply({
        content: "❌ Esse menu não é seu!",
        ephemeral: true
      });
    }

    const pending = pendingCharacters.get(userId);
    if (!pending) {
      return interaction.reply({
        content: "❌ Sessão expirada. Use `/rpg iniciar` novamente.",
        ephemeral: true
      });
    }

    const labelMap = {
      masculino: "Masculino", feminino: "Feminino", outro: "Outro",
      palido: "Pálido", claro: "Claro", medio: "Médio", moreno: "Moreno", escuro: "Escuro",
      preto: "Preto", castanho: "Castanho", loiro: "Loiro", ruivo: "Ruivo", branco: "Branco",
      azul: "Azul", rosa: "Rosa", roxo: "Roxo", verde: "Verde",
      curto: "Curto", longo: "Longo", cacheado: "Cacheado", rabo: "Rabo de Cavalo", moicano: "Moicano", careca: "Careca",
      vermelho: "Vermelho", dourado: "Dourado"
    };

    if (customId.startsWith("rpg_gender_")) {
      pending.appearance.gender = value;
    } else if (customId.startsWith("rpg_skin_")) {
      pending.appearance.skinColor = value;
    } else if (customId.startsWith("rpg_haircolor_")) {
      pending.appearance.hairColor = value;
    } else if (customId.startsWith("rpg_hairstyle_")) {
      pending.appearance.hairStyle = value;
    } else if (customId.startsWith("rpg_eyecolor_")) {
      pending.appearance.eyeColor = value;
    }

    pendingCharacters.set(userId, pending);

    const charClass = CLASSES[pending.classe];
    const scenario = SCENARIOS[pending.cenario];

    const embed = new EmbedBuilder()
      .setTitle("🎨 Personalize seu Herói!")
      .setDescription(`**${charClass.emoji} ${pending.nome}** - ${charClass.name}\n**Cenário:** ${scenario.emoji} ${scenario.name}\n\n*Escolha a aparência do seu personagem nos menus abaixo.*`)
      .addFields(
        { name: "👤 Gênero", value: pending.appearance.gender ? `✅ ${labelMap[pending.appearance.gender] || pending.appearance.gender}` : "*Não selecionado*", inline: true },
        { name: "🎨 Pele", value: pending.appearance.skinColor ? `✅ ${labelMap[pending.appearance.skinColor] || pending.appearance.skinColor}` : "*Não selecionado*", inline: true },
        { name: "💇 Cabelo", value: pending.appearance.hairColor ? `✅ ${labelMap[pending.appearance.hairColor] || pending.appearance.hairColor}` : "*Não selecionado*", inline: true },
        { name: "✂️ Estilo", value: pending.appearance.hairStyle ? `✅ ${labelMap[pending.appearance.hairStyle] || pending.appearance.hairStyle}` : "*Não selecionado*", inline: true },
        { name: "👁️ Olhos", value: pending.appearance.eyeColor ? `✅ ${labelMap[pending.appearance.eyeColor] || pending.appearance.eyeColor}` : "*Não selecionado*", inline: true }
      )
      .setColor(0x8b5cf6)
      .setThumbnail(interaction.user.displayAvatarURL())
      .setFooter({ text: "Dica: Suas escolhas aparecerão nas batalhas!" });

    const menus = createCharacterCreationMenus(userId);
    
    const confirmRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`rpg_confirm_create_${userId}`)
        .setLabel("Criar Personagem")
        .setEmoji("✨")
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`rpg_cancel_create_${userId}`)
        .setLabel("Cancelar")
        .setEmoji("❌")
        .setStyle(ButtonStyle.Secondary)
    );

    await interaction.update({ 
      embeds: [embed], 
      components: [...menus.slice(0, 4), confirmRow] 
    });
  }
};
