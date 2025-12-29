const OpenAI = require("openai");

const openai = new OpenAI({
  apiKey: process.env.OPENAI_KEY
});

async function generateEmotionalSummary(history) {
  if (!history || history.length === 0) return null;

  try {
    // 🔒 limita histórico para evitar excesso
    const limitedHistory = history.slice(-10);

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `
Você é um sistema interno de análise emocional.

Faça um resumo objetivo da conversa.
Regras:
- NÃO diagnostique
- NÃO aconselhe
- NÃO use linguagem emocional
- NÃO cite nomes
- NÃO seja longo

Formato obrigatório:
Estado emocional predominante:
Sinais observados:
Risco aparente:
Observações:
`
        },
        ...limitedHistory
      ],
      temperature: 0.3
    });

    return completion.choices[0].message.content;

  } catch (err) {
    console.error("Erro ao gerar resumo emocional:", err);
    return "Resumo emocional indisponível (erro técnico).";
  }
}

module.exports = { generateEmotionalSummary };