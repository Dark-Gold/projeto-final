const OpenAI = require("openai");

const openai = new OpenAI({
  apiKey: process.env.OPENAI_KEY
});

const FILTER_PROMPT = `
Você é um filtro de conteúdo para servidores Discord.

Analise a mensagem e detecte conteúdo inapropriado:

Categorias a verificar:
- sexual: conteúdo sexual explícito ou sugestivo
- violencia: descrições de violência gráfica
- drogas: promoção de drogas ilegais
- spam: links suspeitos, spam, publicidade não autorizada
- gore: conteúdo perturbador/gore
- ilegal: atividades ilegais
- pessoal: exposição de dados pessoais (CPF, endereço, etc.)

Responda APENAS em JSON:
{
  "flagged": true/false,
  "categories": {
    "sexual": true/false,
    "violencia": true/false,
    "drogas": true/false,
    "spam": true/false,
    "gore": true/false,
    "ilegal": true/false,
    "pessoal": true/false
  },
  "severity": "baixa/media/alta",
  "action": "nenhuma/avisar/deletar/banir",
  "reason": "explicação breve"
}
`;

async function filterContent(message) {
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: FILTER_PROMPT },
        { role: "user", content: message }
      ],
      temperature: 0.1,
      max_tokens: 300
    });

    const response = completion.choices[0].message.content;
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    
    return {
      flagged: false,
      categories: {},
      severity: "baixa",
      action: "nenhuma",
      reason: "Não foi possível analisar"
    };
  } catch (error) {
    console.error("Erro ao filtrar conteúdo:", error);
    return {
      flagged: false,
      categories: {},
      severity: "baixa",
      action: "nenhuma",
      reason: "Erro na análise"
    };
  }
}

module.exports = { filterContent };
