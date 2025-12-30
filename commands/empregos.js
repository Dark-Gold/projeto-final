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

    const embed = new EmbedBuilder()
      .setColor("#5865F2")
      .setTitle("💼 Central de Empregos")
      .setDescription(`Seu emprego atual: **${currentJobInfo.emoji} ${currentJobInfo.name}**\nSeu nível: **${userLevel}**\n\nEscolha um emprego abaixo:`)
      .setFooter({ text: "Empregos melhores pagam mais no /work!" });

    let jobsList = "";
    JOBS_LIST.forEach(job => {
      const canWork = userLevel >= job.minLevel;
      const status = canWork ? "✅" : "🔒";
      const levelReq = job.minLevel === 0 ? "Sem requisito" : `Nível ${job.minLevel}+`;
      jobsList += `${status} ${job.emoji} **${job.name}** - ${job.description}\n`;
      jobsList += `   💰 Salário: ${job.minSalary}-${job.maxSalary} Noxis | 📊 ${levelReq}\n\n`;
    });

    embed.addFields({ name: "Empregos Disponíveis", value: jobsList });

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
