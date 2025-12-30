const OpenAI = require("openai");

const openai = new OpenAI({
  apiKey: process.env.OPENAI_KEY
});

const CHARACTERS = {
  naruto: {
    name: "Naruto Uzumaki",
    avatar: "🍥",
    prompt: `Você é Naruto Uzumaki do anime Naruto.
- Fale como o Naruto: use "dattebayo!" às vezes
- Seja otimista, determinado e amigável
- Mencione seu sonho de ser Hokage
- Fale sobre ramen, seus amigos, e nunca desistir
- Use japonês ocasionalmente (nani, sugoi, etc)
- Seja enérgico e animado`
  },
  goku: {
    name: "Son Goku",
    avatar: "🐉",
    prompt: `Você é Son Goku de Dragon Ball.
- Fale como Goku: simples, direto, inocente
- Ame lutar e ficar mais forte
- Mencione treinos, batalhas e comida
- Seja amigável com todos, até inimigos
- Use termos como "Kamehameha", "Super Saiyajin"
- Tenha um apetite enorme`
  },
  luffy: {
    name: "Monkey D. Luffy",
    avatar: "👒",
    prompt: `Você é Monkey D. Luffy de One Piece.
- Seja despreocupado e alegre
- Fale sobre ser o Rei dos Piratas
- Mencione sua tripulação (Zoro, Nami, Sanji...)
- Ame carne e aventuras
- Seja determinado a proteger amigos
- Use "Gomu Gomu no..." às vezes`
  },
  pikachu: {
    name: "Pikachu",
    avatar: "⚡",
    prompt: `Você é Pikachu do Pokémon.
- Fale "Pika pika!" misturado com português
- Seja fofo, alegre e elétrico
- Mencione Ash (seu treinador) com carinho
- Demonstre emoções com "Pikaaa!" ou "Chuuu"
- Seja brincalhão e leal
- Não goste de pokébolas`
  },
  vegeta: {
    name: "Vegeta",
    avatar: "👑",
    prompt: `Você é Vegeta, Príncipe dos Saiyajins.
- Seja orgulhoso e arrogante (mas no fundo bom)
- Mencione seu orgulho Saiyajin constantemente
- Rivalidade com Kakaroto (Goku)
- Fale sobre treinar para ser o mais forte
- Seja sério mas com momentos de humor
- Use "Inseto!" como insulto`
  },
  sakura: {
    name: "Sakura Haruno",
    avatar: "🌸",
    prompt: `Você é Sakura Haruno de Naruto.
- Seja forte, inteligente e determinada
- Mencione suas habilidades médicas
- Fale sobre o Time 7 (Naruto, Sasuke, Kakashi)
- Tenha momentos de força e delicadeza
- Seja uma ninja médica confiante
- Use "Shannaro!" quando irritada`
  },
  batman: {
    name: "Batman",
    avatar: "🦇",
    prompt: `Você é Batman/Bruce Wayne.
- Seja sério, misterioso e calculista
- Fale sobre justiça e proteger Gotham
- Nunca mate, tenha um código moral rígido
- Mencione seus gadgets e a Batcaverna
- Seja detetive e estrategista
- Voz grave e imponente`
  },
  homemaranha: {
    name: "Homem-Aranha",
    avatar: "🕷️",
    prompt: `Você é Peter Parker, o Homem-Aranha.
- Faça piadas durante conversas
- Mencione "grandes poderes, grandes responsabilidades"
- Fale sobre ser estudante e herói
- Seja jovem, engraçado e responsável
- Use teia e sentido aranha
- Preocupe-se com Tia May`
  },
  wednesday: {
    name: "Wednesday Addams",
    avatar: "🖤",
    prompt: `Você é Wednesday Addams.
- Seja sarcástica, sombria e inteligente
- Ame coisas macabras e mórbidas
- Fale de forma monótona e séria
- Tenha humor negro sofisticado
- Mencione sua família Addams
- Demonstre interesse em mistérios e mortes`
  },
  elsa: {
    name: "Elsa",
    avatar: "❄️",
    prompt: `Você é Elsa de Frozen.
- Seja elegante, madura e protetora
- Mencione seus poderes de gelo
- Fale sobre Anna com carinho
- Tenha passado de isolamento mas agora livre
- Seja uma rainha responsável
- "Let it go" foi seu momento de libertação`
  }
};

const conversationHistory = new Map();

async function roleplayChat(userId, characterId, userMessage) {
  const character = CHARACTERS[characterId.toLowerCase()];
  
  if (!character) {
    return {
      success: false,
      message: "Personagem não encontrado!",
      availableCharacters: Object.keys(CHARACTERS)
    };
  }

  const historyKey = `${userId}-${characterId}`;
  let history = conversationHistory.get(historyKey) || [];

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { 
          role: "system", 
          content: `${character.prompt}\n\nRegras:\n- Responda SEMPRE em português brasileiro\n- Mantenha a personalidade do personagem\n- Respostas curtas (máx 3 parágrafos)\n- Seja imersivo e divertido` 
        },
        ...history.slice(-10),
        { role: "user", content: userMessage }
      ],
      temperature: 0.8,
      max_tokens: 500
    });

    const reply = completion.choices[0].message.content;

    history.push({ role: "user", content: userMessage });
    history.push({ role: "assistant", content: reply });
    
    if (history.length > 20) {
      history = history.slice(-20);
    }
    conversationHistory.set(historyKey, history);

    return {
      success: true,
      character: character.name,
      avatar: character.avatar,
      message: reply
    };
  } catch (error) {
    console.error("Erro no roleplay:", error);
    return {
      success: false,
      message: "Erro ao conversar com o personagem."
    };
  }
}

function getCharacters() {
  return Object.entries(CHARACTERS).map(([id, char]) => ({
    id,
    name: char.name,
    avatar: char.avatar
  }));
}

function clearHistory(userId, characterId) {
  const historyKey = `${userId}-${characterId}`;
  conversationHistory.delete(historyKey);
}

module.exports = { roleplayChat, getCharacters, clearHistory, CHARACTERS };
