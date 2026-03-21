const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle
} = require("discord.js");
const { getEmoji } = require("../utils/emojis");

const DASHBOARD_URL = process.env.REPLIT_DEV_DOMAIN
  ? `https://${process.env.REPLIT_DEV_DOMAIN}`
  : (process.env.REPLIT_DEPLOYMENT_URL || "https://denoxisbot.replit.app");

function formatUptime(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  return parts.join(" ") || "< 1m";
}

function formatNum(n) {
  return n.toLocaleString("pt-BR");
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("botinfo")
    .setDescription("🤖 Conheça o Denoxis"),

  async execute(interaction) {
    const { client } = interaction;

    const totalServers = client.guilds.cache.size;
    const totalUsers = client.guilds.cache.reduce((sum, g) => sum + g.memberCount, 0);
    const totalCommands = client.commands?.size || 0;
    const uptime = formatUptime(client.uptime);

    const created = client.user.createdAt;
    const createdStr = created.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });

    const infoE   = getEmoji("info")       || "✨";
    const heartE  = getEmoji("acolhimento")|| "💙";
    const coinsE  = getEmoji("coins")      || "💰";
    const xpE     = getEmoji("progressao") || "📈";
    const modE    = getEmoji("moderacao")  || "🛡️";
    const socialE = getEmoji("social")     || "👥";
    const funE    = getEmoji("diversao")   || "🎉";

    const description =
      `${infoE} **Olá! Eu sou o Denoxis.**\n` +
      `Nasci para transformar servidores do Discord em comunidades mais vivas, divertidas e acolhedoras. ` +
      `Fui criado com carinho para a comunidade brasileira e carrego comigo muito mais do que comandos — ` +
      `carrego propósito.\n\n` +

      `${heartE} **Acolhimento & Suporte**\n` +
      `Tenho IA integrada para oferecer suporte emocional, um sistema de tickets privados para conversas confidenciais ` +
      `e respostas pensadas para quem precisa de alguém para ouvir.\n\n` +

      `${coinsE} **Economia & Jogos**\n` +
      `Accumule **Noxis** — a moeda virtual do Denoxis. Receba recompensas diárias, transfira para outros usuários ` +
      `e gaste na loja em itens, badges e frames exclusivos. ` +
      `Quer arriscar? Tente a sorte nos **jogos de azar**: Blackjack, Caça-níqueis, Apostas, Roleta, Loteria, Dado e muito mais — ` +
      `tudo com Noxis em jogo.\n\n` +

      `${xpE} **Progressão & Perfis**\n` +
      `Suba de nível, conquiste badges, personalize seu perfil e apareça no ranking. Cada servidor tem seu próprio progresso.\n\n` +

      `${modE} **Moderação Inteligente**\n` +
      `Warns, bans, kicks, anti-spam, anti-link, logs detalhados e moderação assistida por IA.\n\n` +

      `${socialE} **Social & Diversão**\n` +
      `Ship de casais, perfis personalizados, avatares e banners ampliados, bola mágica, ` +
      `sorteios, enquetes, moeda, dado, clima e lembretes — diversão que nunca acaba.\n\n` +

      `${funE} **Atualmente estou em ${formatNum(totalServers)} servidores**, ao lado de **${formatNum(totalUsers)} usuários** ` +
      `que podem contar comigo. São **${totalCommands} comandos** disponíveis para deixar seu servidor único.\n` +
      `*Desde ${createdStr}, construindo comunidades melhores.* ✨`;

    const embed = new EmbedBuilder()
      .setColor(0x00e5ff)
      .setAuthor({
        name: "Denoxis",
        iconURL: client.user.displayAvatarURL()
      })
      .setThumbnail(client.user.displayAvatarURL({ size: 512 }))
      .setDescription(description)
      .setFooter({
        text: `Pedido por ${interaction.user.username}`,
        iconURL: interaction.user.displayAvatarURL()
      })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setLabel("Adicionar ao servidor")
        .setStyle(ButtonStyle.Link)
        .setEmoji("➕")
        .setURL(
          `https://discord.com/oauth2/authorize?client_id=${client.user.id}&permissions=8&scope=bot%20applications.commands`
        ),
      new ButtonBuilder()
        .setLabel("Dashboard")
        .setStyle(ButtonStyle.Link)
        .setEmoji("🌐")
        .setURL(DASHBOARD_URL),
      new ButtonBuilder()
        .setLabel("Seja Premium")
        .setStyle(ButtonStyle.Link)
        .setEmoji(getEmoji("vip") || "⭐")
        .setURL(`${DASHBOARD_URL}/premium`)
    );

    await interaction.reply({ embeds: [embed], components: [row] });
  }
};
