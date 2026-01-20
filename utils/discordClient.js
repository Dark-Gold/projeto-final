let discordClient = null;

function setClient(client) {
  discordClient = client;
}

function getClient() {
  return discordClient;
}

module.exports = { setClient, getClient };
