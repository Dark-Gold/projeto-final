const OpenAI = require("openai");

const openai = new OpenAI({
  apiKey: process.env.OPENAI_KEY
});

const GENRES = {
  fantasia: "medieval com magia, dragões, elfos e aventuras épicas",
  terror: "assustador com suspense, mistério e elementos sobrenaturais",
  romance: "romântico com emoções, relacionamentos e momentos doces",
  ficcao: "ficção científica com tecnologia futurista e exploração espacial",
  aventura: "cheio de ação, exploração e desafios emocionantes",
  comedia: "engraçado com situações cômicas e personagens hilários",
  misterio: "investigativo com pistas, suspense e reviravoltas",
  anime: "no estilo anime japonês com poderes, amizades e batalhas épicas"
};

async function generateStory(theme, genre = "fantasia", length = "curta") {
  const genreDescription = GENRES[genre] || GENRES.fantasia;
  
  const lengthConfig = {
    curta: { paragraphs: "2-3", words: 200 },
    media: { paragraphs: "4-6", words: 400 },
    longa: { paragraphs: "7-10", words: 700 }
  };
  
  const config = lengthConfig[length] || lengthConfig.curta;

  const prompt = `
Você é um contador de histórias criativo e envolvente.

Crie uma história original baseada em:
- Tema: ${theme}
- Gênero: ${genreDescription}
- Tamanho: ${config.paragraphs} parágrafos (aproximadamente ${config.words} palavras)

Regras:
- Escreva em português brasileiro
- Tenha começo, meio e fim
- Seja criativo e imersivo
- Use descrições vívidas
- Crie personagens interessantes
- Termine de forma satisfatória
- Use emojis relevantes no início de cada parágrafo
`;

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: prompt },
        { role: "user", content: `Crie uma história sobre: ${theme}` }
      ],
      temperature: 0.9,
      max_tokens: 1000
    });

    return {
      success: true,
      story: completion.choices[0].message.content,
      genre: genre,
      theme: theme
    };
  } catch (error) {
    console.error("Erro ao gerar história:", error);
    return {
      success: false,
      error: "Não foi possível criar a história. Tente novamente!"
    };
  }
}

function getGenres() {
  return Object.entries(GENRES).map(([id, description]) => ({
    id,
    description
  }));
}

module.exports = { generateStory, getGenres, GENRES };
