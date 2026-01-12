const fs = require("fs");

const STATS_FILE = "./userstats.json";

function loadStats() {
  try {
    if (fs.existsSync(STATS_FILE)) {
      return JSON.parse(fs.readFileSync(STATS_FILE, "utf8"));
    }
  } catch (e) {}
  return {};
}

function saveStats(data) {
  fs.writeFileSync(STATS_FILE, JSON.stringify(data, null, 2));
}

function cleanOldData(daily) {
  const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
  return daily.filter(d => d.time > cutoff);
}

function trackMessage(guildId, userId, channelName) {
  const stats = loadStats();
  
  if (!stats[guildId]) stats[guildId] = {};
  if (!stats[guildId][userId]) {
    stats[guildId][userId] = {
      messages: { total: 0, daily: [] },
      voice: { total: 0, daily: [] },
      channels: {},
      voiceChannels: {}
    };
  }

  const user = stats[guildId][userId];
  
  user.messages.total++;
  user.messages.daily.push({ time: Date.now(), count: 1 });
  user.messages.daily = cleanOldData(user.messages.daily);

  if (!user.channels[channelName]) user.channels[channelName] = 0;
  user.channels[channelName]++;

  saveStats(stats);
}

const voiceSessions = new Map();

function startVoiceSession(guildId, userId, channelName) {
  const key = `${guildId}-${userId}`;
  voiceSessions.set(key, {
    channelName,
    startTime: Date.now()
  });
}

function endVoiceSession(guildId, userId) {
  const key = `${guildId}-${userId}`;
  const session = voiceSessions.get(key);
  
  if (!session) return;
  
  const minutes = Math.floor((Date.now() - session.startTime) / 60000);
  if (minutes < 1) {
    voiceSessions.delete(key);
    return;
  }

  const stats = loadStats();
  
  if (!stats[guildId]) stats[guildId] = {};
  if (!stats[guildId][userId]) {
    stats[guildId][userId] = {
      messages: { total: 0, daily: [] },
      voice: { total: 0, daily: [] },
      channels: {},
      voiceChannels: {}
    };
  }

  const user = stats[guildId][userId];
  
  user.voice.total += minutes;
  user.voice.daily.push({ time: Date.now(), minutes });
  user.voice.daily = cleanOldData(user.voice.daily);

  if (!user.voiceChannels[session.channelName]) user.voiceChannels[session.channelName] = 0;
  user.voiceChannels[session.channelName] += minutes;

  saveStats(stats);
  voiceSessions.delete(key);
}

function handleVoiceStateUpdate(oldState, newState) {
  const userId = newState.id;
  const guildId = newState.guild.id;

  if (!oldState.channel && newState.channel) {
    startVoiceSession(guildId, userId, newState.channel.name);
  }
  else if (oldState.channel && !newState.channel) {
    endVoiceSession(guildId, userId);
  }
  else if (oldState.channel && newState.channel && oldState.channel.id !== newState.channel.id) {
    endVoiceSession(guildId, userId);
    startVoiceSession(guildId, userId, newState.channel.name);
  }
}

module.exports = {
  trackMessage,
  handleVoiceStateUpdate,
  startVoiceSession,
  endVoiceSession
};
