// Armazenamento temporário de confirmações de moderação
const pending = new Map();

function addConfirmation(id, data) {
  pending.set(id, data);
  setTimeout(() => pending.delete(id), 30000);
}

function getConfirmation(id) {
  return pending.get(id);
}

function removeConfirmation(id) {
  pending.delete(id);
}

// Envia confirmação de forma segura:
// - Slash command: ephemeral no canal (privado)
// - Prefix command: DM privada ao moderador (bots não podem ver), canal recebe aviso
async function sendConfirmation(interaction, embed, row) {
  const isPrefix = interaction._isPrefix === true;

  if (isPrefix) {
    // Envia DM privada ao moderador
    try {
      const dm = await interaction.user.createDM();
      await dm.send({ embeds: [embed], components: [row] });
      // Avisa no canal que deve verificar as DMs (sem botões)
      await interaction.reply({ content: "📨 Verifique suas **DMs** para confirmar a punição.", ephemeral: false });
    } catch {
      // Se não conseguir enviar DM (DMs bloqueadas), manda no canal sem botões
      await interaction.reply({
        content: "❌ Não consegui enviar sua DM. Ative as DMs deste servidor para usar confirmações de moderação.",
        ephemeral: false
      });
    }
  } else {
    // Slash command: ephemeral normal
    await interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
  }
}

module.exports = { addConfirmation, getConfirmation, removeConfirmation, sendConfirmation };
