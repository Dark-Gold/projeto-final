const fs = require("fs");

function loadDB() {
  try {
    return JSON.parse(fs.readFileSync("./levels.json", "utf8"));
  } catch {
    return {};
  }
}

function saveDB(db) {
  fs.writeFileSync("./levels.json", JSON.stringify(db, null, 2));
}

// Agora recebe o user (interaction.user ou message.author)
function getUserXP(user) {
  const db = loadDB();
  const id = user.id;

  if (!db[id]) {
    db[id] = {
      xp: 0,
      level: 1,
      username: user.username,
      avatarURL: user.displayAvatarURL({ extension: "png", size: 128 })
    };
  }

  // 🔄 atualiza sempre
  db[id].username = user.username;
  db[id].avatarURL = user.displayAvatarURL({ extension: "png", size: 128 });

  saveDB(db);
  return db[id];
}

function addXP(user, amount) {
  const db = loadDB();
  const id = user.id;

  if (!db[id]) {
    db[id] = {
      xp: 0,
      level: 1,
      username: user.username,
      avatarURL: user.displayAvatarURL({ extension: "png", size: 128 })
    };
  }

  // atualiza nome/avatar
  db[id].username = user.username;
  db[id].avatarURL = user.displayAvatarURL({ extension: "png", size: 128 });

  db[id].xp += amount;

  let needed = db[id].level * 100;

  if (db[id].xp >= needed) {
    db[id].xp -= needed;
    db[id].level++;
  }

  saveDB(db);
}

module.exports = { getUserXP, addXP };
