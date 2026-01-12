const { SlashCommandBuilder, EmbedBuilder } = require("discord.js");

function formatDuration(ms) {
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.floor((ms % 60000) / 1000);
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("spotify")
    .setDescription("Ver o que alguém está ouvindo no Spotify")
    .addUserOption(opt =>
      opt.setName("usuario")
        .setDescription("Usuário para ver")
        .setRequired(false)
    ),

  async execute(interaction) {
    const targetUser = interaction.options.getUser("usuario") || interaction.user;
    
    let member;
    try {
      member = await interaction.guild.members.fetch({ user: targetUser.id, withPresences: true });
    } catch (e) {
      return interaction.reply({ 
        content: `❌ Não consegui verificar o status de **${targetUser.username}**.`, 
        ephemeral: true 
      });
    }

    if (!member.presence) {
      return interaction.reply({ 
        content: `❌ **${targetUser.username}** está offline ou com status invisível.`, 
        ephemeral: true 
      });
    }
    
    const spotifyActivity = member.presence.activities?.find(
      activity => activity.name === "Spotify" && activity.type === 2
    );

    if (!spotifyActivity) {
      return interaction.reply({ 
        content: `❌ **${targetUser.username}** não está ouvindo Spotify no momento.`, 
        ephemeral: true 
      });
    }

    const songName = spotifyActivity.details || "Desconhecido";
    const artist = spotifyActivity.state || "Desconhecido";
    const album = spotifyActivity.assets?.largeText || "Desconhecido";
    const albumCover = spotifyActivity.assets?.largeImageURL() || null;
    
    const start = spotifyActivity.timestamps?.start;
    const end = spotifyActivity.timestamps?.end;
    
    let progress = "";
    let duration = "";
    
    if (start && end) {
      const now = Date.now();
      const elapsed = now - start;
      const total = end - start;
      
      duration = formatDuration(total);
      const current = formatDuration(elapsed);
      
      const progressPercent = Math.min((elapsed / total) * 100, 100);
      const filledBars = Math.round(progressPercent / 10);
      const progressBar = "▓".repeat(filledBars) + "░".repeat(10 - filledBars);
      
      progress = `${current} ${progressBar} ${duration}`;
    }

    const spotifyUrl = spotifyActivity.syncId 
      ? `https://open.spotify.com/track/${spotifyActivity.syncId}`
      : null;

    const embed = new EmbedBuilder()
      .setColor(0x1DB954)
      .setAuthor({ 
        name: `${targetUser.username} está ouvindo`, 
        iconURL: targetUser.displayAvatarURL() 
      })
      .setTitle(`🎵 ${songName}`)
      .setURL(spotifyUrl)
      .addFields(
        { name: "🎤 Artista", value: artist, inline: true },
        { name: "💿 Álbum", value: album, inline: true }
      )
      .setFooter({ text: "Spotify", iconURL: "https://i.imgur.com/cKSrfct.png" })
      .setTimestamp();

    if (progress) {
      embed.addFields({ name: "⏱️ Progresso", value: progress, inline: false });
    }

    if (albumCover) {
      embed.setThumbnail(albumCover);
    }

    await interaction.reply({ embeds: [embed] });
  }
};
