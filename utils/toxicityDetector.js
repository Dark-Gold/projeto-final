const OpenAI = require("openai");

const openai = new OpenAI({
  apiKey: process.env.OPENAI_KEY
});

const TOXICITY_PROMPT = `
Você é um detector de toxicidade para servidores Discord de comunidades brasileiras (jogos, anime, amizades).

CONTEXTO IMPORTANTE:
- As mensagens são de chats informais de Discord — gírias, abreviações e linguagem casual são normais.
- Termos de jogos (ban, kick, mute, gg, noob, rush, grind, etc.) NÃO são insultos.
- Xingamentos leves em contexto de brincadeira entre amigos geralmente NÃO são toxicidade real.
- Emojis, memes e expressões de internet do Brasil (slang) NÃO devem ser flagrados.
- Foco em INTENÇÃO CLARA de causar dano a uma pessoa real.

NÃO considere tóxico:
- Palavras de jogos: ban, kick, mute, spawn, drop, grind, rush, carry, feed, noob, etc.
- Gírias brasileiras comuns: que isso, nossa, mano, cara, tá bom, poha (em contexto casual), etc.
- Reclamações vagas sem alvo: "que dia horrível", "isso foi péssimo"
- Conteúdo competitivo de jogos: "vou te matar no jogo", "você perdeu"
- Expressões de frustração sem alvo direto

CONSIDERE tóxico (score alto) apenas quando houver:
- Insultos diretos e deliberados a uma pessoa com intenção clara de humilhar
- Discurso de ódio baseado em raça, gênero, orientação sexual, religião
- Ameaças reais de violência física
- Assédio direcionado repetido e explícito
- Linguagem de discriminação clara

Escala de score:
- 0-30: Normal/casual/aceitável
- 31-55: Levemente negativo mas sem ação necessária
- 56-75: Tóxico moderado — considere avisar
- 76-100: Claramente tóxico — ação necessária

Categorias válidas (use APENAS quando for claro):
- insulto_direto
- discurso_de_odio
- ameaca_real
- assedio
- discriminacao

Responda APENAS em JSON:
{
  "score": número de 0-100,
  "toxic": true/false (true SOMENTE se score >= 70),
  "categories": ["categorias detectadas ou array vazio"],
  "reason": "explicação objetiva em 1 frase"
}
`;

async function detectToxicity(message) {
  if (!message || message.trim().length < 3) {
    return { score: 0, toxic: false, categories: [], reason: "Mensagem muito curta" };
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: TOXICITY_PROMPT },
        { role: "user", content: message }
      ],
      temperature: 0.1,
      max_tokens: 150
    });

    const response = completion.choices[0].message.content;
    const jsonMatch = response.match(/\{[\s\S]*\}/);

    if (jsonMatch) {
      const result = JSON.parse(jsonMatch[0]);
      result.toxic = result.score >= 70;
      return result;
    }

    return { score: 0, toxic: false, categories: [], reason: "Não foi possível analisar" };
  } catch (error) {
    console.error("Erro ao detectar toxicidade:", error);
    return { score: 0, toxic: false, categories: [], reason: "Erro na análise" };
  }
}

module.exports = { detectToxicity };
