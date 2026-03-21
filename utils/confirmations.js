// Armazenamento temporário de confirmações de moderação
// Cada entrada expira em 30 segundos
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

module.exports = { addConfirmation, getConfirmation, removeConfirmation };
