const OpenAI = require("openai");

const openai = new OpenAI({
  apiKey: process.env.OPENAI_KEY
});

const TOXICITY_PROMPT = `
Você é um detector de toxicidade em mensagens de chat.

Analise a mensagem e classifique em uma escala de 0 a 100:
- 0-20: Mensagem normal/positiva
- 21-40: Levemente negativa mas aceitável
- 41-60: Moderadamente tóxica
- 61-80: Muito tóxica
- 81-100: Extremamente tóxica/perigosa

Categorias a detectar:
- insultos
- discurso de ódio
- ameaças
- assédio
- linguagem ofensiva
- discriminação

Responda APENAS em JSON no formato:
{
  "score": número de 0-100,
  "toxic": true/false (true se score > 50),
  "categories": ["lista", "de", "categorias", "detectadas"],
  "reason": "breve explicação"
}
`;

async function detectToxicity(message) {
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: TOXICITY_PROMPT },
        { role: "user", content: message }
      ],
      temperature: 0.1,
      max_tokens: 200
    });

    const response = completion.choices[0].message.content;
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    
    return { score: 0, toxic: false, categories: [], reason: "Não foi possível analisar" };
  } catch (error) {
    console.error("Erro ao detectar toxicidade:", error);
    return { score: 0, toxic: false, categories: [], reason: "Erro na análise" };
  }
}

module.exports = { detectToxicity };
