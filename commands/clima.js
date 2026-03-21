const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");
const fetch = require("node-fetch");
const { getEmoji } = require("../utils/emojis");

const weatherCodes = {
  0: { desc: "Céu limpo", emoji: "☀️" },
  1: { desc: "Principalmente limpo", emoji: "🌤️" },
  2: { desc: "Parcialmente nublado", emoji: "⛅" },
  3: { desc: "Nublado", emoji: "☁️" },
  45: { desc: "Neblina", emoji: "🌫️" },
  48: { desc: "Neblina com geada", emoji: "🌫️" },
  51: { desc: "Garoa leve", emoji: "🌧️" },
  53: { desc: "Garoa moderada", emoji: "🌧️" },
  55: { desc: "Garoa intensa", emoji: "🌧️" },
  61: { desc: "Chuva leve", emoji: "🌧️" },
  63: { desc: "Chuva moderada", emoji: "🌧️" },
  65: { desc: "Chuva forte", emoji: "🌧️" },
  66: { desc: "Chuva congelante leve", emoji: "🌨️" },
  67: { desc: "Chuva congelante forte", emoji: "🌨️" },
  71: { desc: "Neve leve", emoji: "❄️" },
  73: { desc: "Neve moderada", emoji: "❄️" },
  75: { desc: "Neve forte", emoji: "❄️" },
  77: { desc: "Granizo", emoji: "🌨️" },
  80: { desc: "Pancadas de chuva leve", emoji: "🌦️" },
  81: { desc: "Pancadas de chuva moderada", emoji: "🌦️" },
  82: { desc: "Pancadas de chuva forte", emoji: "⛈️" },
  85: { desc: "Neve leve", emoji: "🌨️" },
  86: { desc: "Neve forte", emoji: "🌨️" },
  95: { desc: "Tempestade", emoji: "⛈️" },
  96: { desc: "Tempestade com granizo leve", emoji: "⛈️" },
  99: { desc: "Tempestade com granizo forte", emoji: "⛈️" }
};

function getWeatherInfo(code) {
  return weatherCodes[code] || { desc: "Desconhecido", emoji: "❓" };
}

async function getCoordinates(city) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=pt&format=json`;
  const res = await fetch(url);
  const data = await res.json();
  
  if (!data.results || data.results.length === 0) {
    return null;
  }
  
  return {
    lat: data.results[0].latitude,
    lon: data.results[0].longitude,
    name: data.results[0].name,
    country: data.results[0].country || "",
    admin: data.results[0].admin1 || ""
  };
}

async function getWeather(lat, lon) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5`;
  const res = await fetch(url);
  return await res.json();
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("clima")
    .setDescription("🌤️ Ver a previsão do tempo de uma cidade")
    .addStringOption(opt =>
      opt.setName("cidade")
        .setDescription("🌍 Nome da cidade para consultar o clima (ex: São Paulo, Rio de Janeiro)")
        .setRequired(true)
    ),

  async execute(interaction) {
    const city = interaction.options.getString("cidade");
    
    if (!city) {
      return interaction.reply({ content: `${getEmoji("error")} | Informe a cidade. Uso: \`d.clima <cidade>\``, ephemeral: true });
    }

    await interaction.deferReply();
    
    try {
      const location = await getCoordinates(city);
      
      if (!location) {
        return interaction.editReply({ content: `${getEmoji("error")} | Cidade não encontrada. Tente novamente com outro nome.` });
      }

      const weather = await getWeather(location.lat, location.lon);
      
      if (!weather.current) {
        return interaction.editReply({ content: `${getEmoji("error")} | Não foi possível obter os dados do clima.` });
      }

      const current = weather.current;
      const daily = weather.daily;
      const currentWeather = getWeatherInfo(current.weather_code);
      
      const locationName = location.admin 
        ? `${location.name}, ${location.admin}, ${location.country}`
        : `${location.name}, ${location.country}`;

      let forecastText = "";
      const days = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
      
      for (let i = 1; i < 5; i++) {
        const date = new Date(daily.time[i]);
        const dayName = days[date.getDay()];
        const dayWeather = getWeatherInfo(daily.weather_code[i]);
        const maxTemp = Math.round(daily.temperature_2m_max[i]);
        const minTemp = Math.round(daily.temperature_2m_min[i]);
        const rain = daily.precipitation_probability_max[i];
        
        forecastText += `${dayWeather.emoji} **${dayName}** ${maxTemp}°/${minTemp}° `;
        if (rain > 30) forecastText += `💧${rain}%`;
        forecastText += "\n";
      }

      const embed = new EmbedBuilder()
        .setColor(0x00b4d8)
        .setTitle(`${currentWeather.emoji} Clima em ${locationName}`)
        .setDescription(`**${currentWeather.desc}**`)
        .addFields(
          { 
            name: "🌡️ Temperatura", 
            value: `**${Math.round(current.temperature_2m)}°C**\nSensação: ${Math.round(current.apparent_temperature)}°C`, 
            inline: true 
          },
          { 
            name: "💨 Vento", 
            value: `${Math.round(current.wind_speed_10m)} km/h`, 
            inline: true 
          },
          { 
            name: "💧 Umidade", 
            value: `${current.relative_humidity_2m}%`, 
            inline: true 
          },
          {
            name: "📅 Próximos Dias",
            value: forecastText || "Sem dados",
            inline: false
          }
        )
        .setFooter({ text: "Dados: Open-Meteo" })
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });

    } catch (err) {
      console.error("Erro ao buscar clima:", err);
      await interaction.editReply({ content: `${getEmoji("error")} | Erro ao buscar dados do clima. Tente novamente.` });
    }
  }
};
