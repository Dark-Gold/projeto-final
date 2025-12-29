const fs = require("fs");

function loadDB() {
  return JSON.parse(fs.readFileSync("./economy.json", "utf8"));
}

function saveDB(db) {
  fs.writeFileSync("./economy.json", JSON.stringify(db, null, 2));
}

function getUser(id) {
  const db = loadDB();
  if (!db[id]) {
    db[id] = { money: 0, lastDaily: 0 };
    saveDB(db);
  }
  return db[id];
}

function addMoney(id, amount) {
  const db = loadDB();
  getUser(id);
  db[id].money += amount;
  saveDB(db);
}

function removeMoney(id, amount) {
  const db = loadDB();
  getUser(id);
  db[id].money -= amount;
  saveDB(db);
}

module.exports = { getUser, addMoney, removeMoney };
