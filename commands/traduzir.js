const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");

const languages = {
  "pt": "Português",
  "en": "Inglês",
  "es": "Espanhol",
  "fr": "Francês",
  "de": "Alemão",
  "it": "Italiano",
  "ja": "Japonês",
  "ko": "Coreano",
  "zh": "Chinês",
  "ru": "Russo",
  "ar": "Árabe"
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName("traduzir")
    .setDescription("Traduzir texto para outro idioma")
    .addStringOption(opt =>
      opt.setName("texto")
        .setDescription("Texto para traduzir")
        .setRequired(true)
    )
    .addStringOption(opt =>
      opt.setName("para")
        .setDescription("Idioma de destino")
        .setRequired(true)
        .addChoices(
          { name: "Português", value: "pt" },
          { name: "Inglês", value: "en" },
          { name: "Espanhol", value: "es" },
          { name: "Francês", value: "fr" },
          { name: "Alemão", value: "de" },
          { name: "Italiano", value: "it" },
          { name: "Japonês", value: "ja" },
          { name: "Coreano", value: "ko" },
          { name: "Chinês", value: "zh" },
          { name: "Russo", value: "ru" }
        )
    )
    .addStringOption(opt =>
      opt.setName("de")
        .setDescription("Idioma de origem (opcional, padrão: Inglês)")
        .setRequired(false)
        .addChoices(
          { name: "Português", value: "pt" },
          { name: "Inglês", value: "en" },
          { name: "Espanhol", value: "es" },
          { name: "Francês", value: "fr" },
          { name: "Alemão", value: "de" },
          { name: "Italiano", value: "it" },
          { name: "Japonês", value: "ja" },
          { name: "Coreano", value: "ko" },
          { name: "Chinês", value: "zh" },
          { name: "Russo", value: "ru" }
        )
    ),

  async execute(interaction) {
    try {
      await interaction.deferReply();
    } catch (e) {
      console.error("Erro ao defer:", e);
      return;
    }

    const texto = interaction.options.getString("texto");
    const para = interaction.options.getString("para");
    const de = interaction.options.getString("de") || "en";

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);

      const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(texto)}&langpair=${de}|${para}`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);
      
      if (res.status === 429) {
        return interaction.editReply({ content: "⏳ Muitas traduções recentes. Aguarde alguns segundos e tente novamente." });
      }
      
      if (!res.ok) {
        return interaction.editReply({ content: "❌ Erro ao traduzir. Tente novamente mais tarde." });
      }

      let data;
      try {
        data = await res.json();
      } catch (e) {
        return interaction.editReply({ content: "❌ Erro ao processar a tradução. Tente novamente." });
      }

      if (!data.responseData || !data.responseData.translatedText) {
        return interaction.editReply({ content: "❌ Não foi possível traduzir este texto." });
      }

      const translated = data.responseData.translatedText;

      const embed = new EmbedBuilder()
        .setColor(0x5865F2)
        .setTitle("🌐 Tradução")
        .addFields(
          { name: `📝 Original (${languages[de] || de})`, value: texto.substring(0, 1000), inline: false },
          { name: `🔄 ${languages[para] || para}`, value: translated.substring(0, 1000), inline: false }
        )
        .setFooter({ text: `${languages[de] || de} → ${languages[para] || para}` })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      console.error("Erro tradução:", error);
      try {
        await interaction.editReply({ content: "❌ Erro ao traduzir. A API pode estar lenta." });
      } catch (e) {}
    }
  }
};
