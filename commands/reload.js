const { SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const fs = require("fs");
const path = require("path");
const { getEmoji } = require("../utils/emojis");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("reload")
    .setDescription("🔄 Recarrega os slash commands")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    interaction.client.commands.clear();

    function load(dir) {
      for (const file of fs.readdirSync(dir)) {
        const full = path.join(dir, file);
        if (fs.lstatSync(full).isDirectory()) load(full);
        else if (file.endsWith(".js")) {
          delete require.cache[require.resolve(full)];
          const cmd = require(full);
          if (cmd?.data?.name) {
            interaction.client.commands.set(cmd.data.name, cmd);
          }
        }
      }
    }

    load(path.join(__dirname, ".."));

    await interaction.reply({
      content: `${getEmoji("success")} | Slash commands recarregados em memória.`,
      ephemeral: true
    });
  }
};