const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const { JOBS_LIST, getUserJob, setUserJob, getJobInfo } = require("../jobs");
const fs = require("fs");

function loadXP() {
  try {
    if (fs.existsSync("./xp.json")) {
      return JSON.parse(fs.readFileSync("./xp.json", "utf8"));
    }
  } catch (e) {}
  return {};
}

function getUserLevel(guildId, userId) {
  const xpData = loadXP();
  const guildXP = xpData[guildId] || {};
  const userXP = guildXP[userId] || { xp: 0, level: 1 };
  return userXP.level;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("empregos")
    .setDescription("Veja os empregos disponíveis e escolha o seu!"),

  async execute(interaction) {
    const userId = interaction.user.id;
    const guildId = interaction.guild.id;
    const userLevel = getUserLevel(guildId, userId);
    const currentJob = getUserJob(userId);
    const currentJobInfo = getJobInfo(currentJob);

    const formatJob = (job) => {
      const canWork = userLevel >= job.minLevel;
      const status = canWork ? "✅" : "🔒";
      const levelReq = job.minLevel === 0 ? "Livre" : `Nv.${job.minLevel}+`;
      const isCurrent = currentJob === job.id;
      const prefix = isCurrent ? "▸ " : "• ";
      return `${prefix}${status} **${job.name}** — ${job.minSalary}-${job.maxSalary}₦ *(${levelReq})*`;
    };

    const basicJobs = JOBS_LIST.filter(j => j.minLevel <= 15 && j.id !== "desempregado");
    const advancedJobs = JOBS_LIST.filter(j => j.minLevel > 15 && j.minLevel <= 50);
    const eliteJobs = JOBS_LIST.filter(j => j.minLevel > 50);

    const embed = new EmbedBuilder()
      .setColor("#7289DA")
      .setAuthor({ name: "Central de Empregos", iconURL: interaction.client.user.displayAvatarURL() })
      .setThumbnail(interaction.user.displayAvatarURL({ size: 128 }))
      .addFields(
        {
          name: "📋 Seu Status",
          value: `${currentJobInfo.emoji} **${currentJobInfo.name}**\n💰 Salário: **${currentJobInfo.minSalary}-${currentJobInfo.maxSalary}** Noxis\n⭐ Seu Nível: **${userLevel}**`,
          inline: false
        },
        {
          name: "🟢 Empregos Iniciais",
          value: basicJobs.map(formatJob).join("\n"),
          inline: false
        },
        {
          name: "🟡 Empregos Avançados",
          value: advancedJobs.map(formatJob).join("\n"),
          inline: false
        },
        {
          name: "🔴 Empregos Elite",
          value: eliteJobs.map(formatJob).join("\n"),
          inline: false
        }
      )
      .setFooter({ text: "Clique nos botões para trocar de emprego!" });

    const rows = [];
    let currentRow = new ActionRowBuilder();
    let buttonCount = 0;

    JOBS_LIST.forEach((job, index) => {
      if (job.id === "desempregado") return;
      
      const canWork = userLevel >= job.minLevel;
      const isCurrentJob = currentJob === job.id;
      
      const button = new ButtonBuilder()
        .setCustomId(`job_${job.id}`)
        .setLabel(job.name)
        .setEmoji(job.emoji)
        .setStyle(isCurrentJob ? ButtonStyle.Success : (canWork ? ButtonStyle.Primary : ButtonStyle.Secondary))
        .setDisabled(!canWork || isCurrentJob);

      currentRow.addComponents(button);
      buttonCount++;

      if (buttonCount === 5) {
        rows.push(currentRow);
        currentRow = new ActionRowBuilder();
        buttonCount = 0;
      }
    });

    if (buttonCount > 0) {
      rows.push(currentRow);
    }

    const response = await interaction.reply({ embeds: [embed], components: rows, fetchReply: true });

    const collector = response.createMessageComponentCollector({ time: 60000 });

    collector.on("collect", async (i) => {
      if (i.user.id !== userId) {
        return i.reply({ content: "❌ Apenas quem usou o comando pode escolher!", ephemeral: true });
      }

      const jobId = i.customId.replace("job_", "");
      const jobInfo = getJobInfo(jobId);
      const level = getUserLevel(guildId, userId);

      if (level < jobInfo.minLevel) {
        return i.reply({ content: `❌ Você precisa ser **nível ${jobInfo.minLevel}** para este emprego!`, ephemeral: true });
      }

      setUserJob(userId, jobId);

      const successEmbed = new EmbedBuilder()
        .setColor("#43b581")
        .setTitle("✅ Contratado!")
        .setDescription(`Você agora trabalha como **${jobInfo.emoji} ${jobInfo.name}**!\n\n💰 Salário: **${jobInfo.minSalary}-${jobInfo.maxSalary} Noxis** por trabalho`)
        .setFooter({ text: "Use /work para trabalhar!" });

      await i.update({ embeds: [successEmbed], components: [] });
      collector.stop();
    });

    collector.on("end", async (collected, reason) => {
      if (reason === "time" && collected.size === 0) {
        try {
          await response.edit({ components: [] });
        } catch (e) {}
      }
    });
  }
};
