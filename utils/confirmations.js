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

// Envia confirmação no canal atual (visível a todos, mas só o moderador pode clicar)
async function sendConfirmation(interaction, embed, row) {
  if (interaction._isPrefix === true) {
    await interaction.reply({ embeds: [embed], components: [row] });
  } else {
    await interaction.reply({ embeds: [embed], components: [row], ephemeral: false });
  }
}

module.exports = { addConfirmation, getConfirmation, removeConfirmation, sendConfirmation };
