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
Você é um Mestre de RPG narrando uma aventura em um ${scenario.prompt}.

Personagem: ${character.name} (${character.class.name}) | HP: ${character.hp}/${character.maxHp} | Nv: ${character.level} | Ouro: ${character.gold}

REGRAS IMPORTANTES:
1. Seja BREVE: máximo 3-4 frases curtas por cena
2. Vá direto ao ponto, sem enrolação
3. NÃO liste opções no texto da cena - as escolhas vão em "choices"
4. Em combate: descreva apenas a ação e resultado
5. Use a classe do personagem

Formato JSON (retorne APENAS o JSON, nada mais):
{
  "scene": "cena curta (3-4 frases)",
  "choices": ["ação curta 1", "ação curta 2", "ação curta 3"],
  "hpChange": número,
  "goldChange": número,
  "xpGain": número,
  "itemGained": "item" ou null,
  "inBattle": true/false,
  "enemy": { "name": "nome", "hp": num, "maxHp": num, "level": num } ou null
}
`;

  const completion = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [
      { role: "system", content: systemPrompt },
      ...history.slice(-6),
      { role: "user", content: type === "inicio" ? action : `Ação: ${action}` }
    ],
    temperature: 0.7,
    max_tokens: 350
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

function pauseSession(userId) {
  const sessions = loadSessions();
  if (sessions[userId]) {
    sessions[userId].paused = true;
    sessions[userId].pausedAt = Date.now();
    saveSessions(sessions);
    return sessions[userId];
  }
  return null;
}

function resumeSession(userId) {
  const sessions = loadSessions();
  if (sessions[userId] && sessions[userId].paused) {
    sessions[userId].paused = false;
    delete sessions[userId].pausedAt;
    saveSessions(sessions);
    return sessions[userId];
  }
  return sessions[userId] || null;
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
  pauseSession,
  resumeSession,
  getScenarios,
  getClasses,
  SCENARIOS,
  CLASSES
};
