const fs = require("fs");
const path = require("path");
const { REST, Routes } = require("discord.js");
require("dotenv").config();

const commands = [];
const commandsPath = path.join(__dirname, "commands");

// 🔄 Lê comandos e subpastas com segurança
function loadCommands(dir) {
  const files = fs.readdirSync(dir);

  for (const file of files) {
    const fullPath = path.join(dir, file);

    if (fs.lstatSync(fullPath).isDirectory()) {
      loadCommands(fullPath);
      continue;
    }

    if (!file.endsWith(".js")) continue;

    const command = require(fullPath);

    // 🛑 IGNORA arquivos que NÃO são slash commands
    if (!command.data || !command.data.toJSON) {
      console.log(`⚠️ Ignorado (não é slash): ${fullPath}`);
      continue;
    }

    // 🛑 IGNORA comandos desativados
    if (command.disabled) {
      console.log(`⏸️ Desativado (pulando): ${command.data.name}`);
      continue;
    }

    commands.push(command.data.toJSON());
    console.log(`✅ Slash carregado: ${command.data.name}`);
  }
}

loadCommands(commandsPath);

const rest = new REST({ version: "10" }).setToken(process.env.TOKEN);

(async () => {
  try {
    console.log("📤 Registrando comandos globais...");
    await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: commands }
    );
    console.log("✅ Comandos globais registrados com sucesso!");
  } catch (error) {
    console.error("❌ Erro ao registrar comandos:", error);
  }
})();