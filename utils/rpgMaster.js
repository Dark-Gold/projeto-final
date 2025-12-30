const OpenAI = require("openai");
const fs = require("fs");
const path = require("path");

const openai = new OpenAI({
  apiKey: process.env.OPENAI_KEY
});

const RPG_DATA_FILE = path.join(__dirname, "../data/rpg_sessions.json");

function loadSessions() {
  try {
    if (fs.existsSync(RPG_DATA_FILE)) {
      return JSON.parse(fs.readFileSync(RPG_DATA_FILE, "utf8"));
    }
  } catch (e) {}
  return {};
}

function saveSessions(data) {
  const dir = path.dirname(RPG_DATA_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(RPG_DATA_FILE, JSON.stringify(data, null, 2));
}

const SCENARIOS = {
  medieval: {
    name: "Reino de Eldoria",
    emoji: "🏰",
    description: "Um reino medieval com magia, dragões e cavaleiros",
    prompt: "mundo medieval de fantasia chamado Eldoria, com reinos, magia arcana, dragões, elfos, anões e criaturas místicas"
  },
  espacial: {
    name: "Galáxia Nexus",
    emoji: "🚀",
    description: "Aventura espacial com naves e alienígenas",
    prompt: "galáxia futurista chamada Nexus, com viagens espaciais, alienígenas, tecnologia avançada, estações orbitais e planetas misteriosos"
  },
  apocalipse: {
    name: "Terra Devastada",
    emoji: "☢️",
    description: "Sobrevivência em mundo pós-apocalíptico",
    prompt: "mundo pós-apocalíptico onde a civilização caiu, com mutantes, recursos escassos, facções rivais e perigos em cada esquina"
  },
  cyberpunk: {
    name: "Neo Tokyo 2099",
    emoji: "🌃",
    description: "Cidade futurista com hackers e corporações",
    prompt: "cidade cyberpunk chamada Neo Tokyo em 2099, com hackers, implantes cibernéticos, megacorporações corruptas e submundo tecnológico"
  },
  pirata: {
    name: "Mar das Almas",
    emoji: "🏴‍☠️",
    description: "Aventuras em alto mar com piratas e tesouros",
    prompt: "era dos piratas no Mar das Almas, com navios, tesouros escondidos, ilhas misteriosas, monstros marinhos e batalhas navais"
  }
};

const CLASSES = {
  guerreiro: { name: "Guerreiro", emoji: "⚔️", bonus: "combate corpo a corpo" },
  mago: { name: "Mago", emoji: "🔮", bonus: "feitiços e magia" },
  ladino: { name: "Ladino", emoji: "🗡️", bonus: "furtividade e agilidade" },
  curandeiro: { name: "Curandeiro", emoji: "💚", bonus: "cura e suporte" },
  arqueiro: { name: "Arqueiro", emoji: "🏹", bonus: "ataques à distância" },
  paladino: { name: "Paladino", emoji: "🛡️", bonus: "defesa e luz sagrada" }
};

async function startAdventure(userId, characterName, classId, scenarioId, appearance = {}) {
  const sessions = loadSessions();
  const scenario = SCENARIOS[scenarioId] || SCENARIOS.medieval;
  const charClass = CLASSES[classId] || CLASSES.guerreiro;

  const character = {
    name: characterName,
    class: charClass,
    hp: 100,
    maxHp: 100,
    level: 1,
    xp: 0,
    gold: 50,
    inventory: ["Poção de Cura", "Tocha"],
    skills: [],
    appearance: {
      gender: appearance.gender || "masculino",
      skinColor: appearance.skinColor || "medio",
      hairColor: appearance.hairColor || "castanho",
      hairStyle: appearance.hairStyle || "curto",
      eyeColor: appearance.eyeColor || "castanho"
    }
  };

  const session = {
    userId: userId,
    character,
    scenario,
    history: [],
    currentScene: "",
    createdAt: Date.now()
  };

  try {
    const intro = await generateScene(session, "inicio", "Comece a aventura apresentando o cenário e dando ao jogador sua primeira missão ou situação.");
    session.currentScene = intro.scene;
    session.history.push({ role: "assistant", content: intro.scene });

    sessions[userId] = session;
    saveSessions(sessions);

    return {
      success: true,
      character,
      scenario,
      scene: intro.scene,
      choices: intro.choices
    };
  } catch (error) {
    console.error("Erro ao iniciar aventura:", error);
    return { success: false, error: "Erro ao criar aventura" };
  }
}

async function continueAdventure(userId, action) {
  const sessions = loadSessions();
  const session = sessions[userId];

  if (!session) {
    return { success: false, error: "Você não tem uma aventura ativa! Use /rpg iniciar" };
  }

  session.history.push({ role: "user", content: action });

  try {
    const result = await generateScene(session, "continuar", action);
    
    if (result.hpChange) {
      session.character.hp = Math.max(0, Math.min(session.character.maxHp, session.character.hp + result.hpChange));
    }
    if (result.goldChange) {
      session.character.gold = Math.max(0, session.character.gold + result.goldChange);
    }
    if (result.xpGain) {
      session.character.xp += result.xpGain;
      if (session.character.xp >= session.character.level * 100) {
        session.character.level++;
        session.character.maxHp += 10;
        session.character.hp = session.character.maxHp;
      }
    }
    if (result.itemGained) {
      session.character.inventory.push(result.itemGained);
    }

    session.currentScene = result.scene;
    session.history.push({ role: "assistant", content: result.scene });

    if (session.history.length > 20) {
      session.history = session.history.slice(-20);
    }

    if (result.enemy) {
      session.currentEnemy = result.enemy;
    } else if (result.inBattle === false) {
      session.currentEnemy = null;
    }

    sessions[userId] = session;
    saveSessions(sessions);

    return {
      success: true,
      scene: result.scene,
      choices: result.choices,
      character: session.character,
      gameOver: session.character.hp <= 0,
      inBattle: result.inBattle || false,
      enemy: result.enemy || session.currentEnemy || null
    };
  } catch (error) {
    console.error("Erro na aventura:", error);
    return { success: false, error: "Erro ao continuar aventura" };
  }
}

async function generateScene(session, type, action) {
  const { character, scenario, history } = session;

  const systemPrompt = `
Você é um Mestre de RPG experiente narrando uma aventura em um ${scenario.prompt}.

Personagem do jogador:
- Nome: ${character.name}
- Classe: ${character.class.name} (${character.class.bonus})
- HP: ${character.hp}/${character.maxHp}
- Nível: ${character.level}
- Ouro: ${character.gold}
- Inventário: ${character.inventory.join(", ")}

Regras:
1. Narre de forma imersiva e emocionante em português
2. Descreva cenas vividamente (2-3 parágrafos)
3. Sempre termine com 2-3 opções de ação numeradas
4. Inclua combates, puzzles, NPCs interessantes
5. Seja justo mas desafiador
6. Use a classe do personagem nas situações
7. Adicione consequências às escolhas

Formato da resposta (JSON):
{
  "scene": "narrativa da cena",
  "choices": ["opção 1", "opção 2", "opção 3"],
  "hpChange": número (dano negativo, cura positivo, ou 0),
  "goldChange": número (ganho positivo, perda negativo, ou 0),
  "xpGain": número (XP ganho, ou 0),
  "itemGained": "nome do item" ou null,
  "inBattle": true/false (se está em combate),
  "enemy": { "name": "nome do inimigo", "hp": número atual, "maxHp": número máximo, "level": nível } ou null
}
`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: systemPrompt },
      ...history.slice(-10),
      { role: "user", content: type === "inicio" ? action : `O jogador escolhe: ${action}` }
    ],
    temperature: 0.8,
    max_tokens: 800
  });

  const response = completion.choices[0].message.content;
  const jsonMatch = response.match(/\{[\s\S]*\}/);

  if (jsonMatch) {
    return JSON.parse(jsonMatch[0]);
  }

  return {
    scene: response,
    choices: ["Continuar explorando", "Descansar", "Voltar"],
    hpChange: 0,
    goldChange: 0,
    xpGain: 0,
    itemGained: null
  };
}

function getSession(userId) {
  const sessions = loadSessions();
  return sessions[userId];
}

function endSession(userId) {
  const sessions = loadSessions();
  delete sessions[userId];
  saveSessions(sessions);
}

function getScenarios() {
  return Object.entries(SCENARIOS).map(([id, s]) => ({
    id,
    name: s.name,
    emoji: s.emoji,
    description: s.description
  }));
}

function getClasses() {
  return Object.entries(CLASSES).map(([id, c]) => ({
    id,
    name: c.name,
    emoji: c.emoji,
    bonus: c.bonus
  }));
}

module.exports = {
  startAdventure,
  continueAdventure,
  getSession,
  endSession,
  getScenarios,
  getClasses,
  SCENARIOS,
  CLASSES
};
