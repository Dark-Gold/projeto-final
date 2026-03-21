const OpenAI = require("openai");

const openai = new OpenAI({
  apiKey: process.env.OPENAI_KEY
});

const FILTER_PROMPT = `
Você é um filtro de conteúdo para servidores Discord de comunidades brasileiras (jogos, anime, amizades).

CONTEXTO IMPORTANTE:
- Mensagens são de chats informais — gírias, memes e expressões casuais são normais e aceitáveis.
- Somente flagre conteúdo EXPLICITAMENTE inapropriado — não suposições ou contexto ambíguo.
- Seja conservador: na dúvida, NÃO flagre.

NÃO flagre como inapropriado:
- Referências a jogos, anime, filmes (mesmo violência ficcional normal)
- Gírias brasileiras, memes, expressões de internet
- Discussões casuais sobre álcool ou cigarro (legais no Brasil)
- Conteúdo romântico leve ou piropo sem conotação sexual explícita
- Reclamações ou desabafos sem conteúdo ilegal

FLAGRE apenas quando EXPLICITAMENTE:
- sexual: conteúdo sexual explícito ou pornográfico (não apenas sugestivo ou piada leve)
- violencia: descrição detalhada de violência gráfica real (não ficção/jogos)
- drogas: promoção ou instruções de uso de drogas ilegais
- spam: publicidade não autorizada, links suspeitos repetidos
- gore: conteúdo perturbador extremo
- ilegal: atividades ilegais sérias (não inclui reclamações vagas)
- pessoal: exposição real de dados pessoais (CPF, endereço, telefone, etc.)

Severidade:
- "baixa": conteúdo duvidoso, mas sem ação necessária
- "media": merece aviso mas não exclusão
- "alta": deve ser deletado imediatamente

Responda APENAS em JSON:
{
  "flagged": true/false,
  "categories": {
    "sexual": false,
    "violencia": false,
    "drogas": false,
    "spam": false,
    "gore": false,
    "ilegal": false,
    "pessoal": false
  },
  "severity": "baixa",
  "action": "nenhuma",
  "reason": "explicação objetiva em 1 frase"
}
`;

async function filterContent(message) {
  if (!message || message.trim().length < 5) {
    return { flagged: false, categories: {}, severity: "baixa", action: "nenhuma", reason: "Mensagem muito curta" };
  }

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
