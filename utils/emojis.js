const emojiCache = new Map();

const emojiNames = {
  success: ['denoxis_success', 'denoxis_mascot_success', 'emoji_success', 'success', 'emoji_37'],
  error: ['denoxis_error', 'denoxis_mascot_error', 'emoji_error', 'error'],
  coins: ['denoxis_coins', 'denoxis_mascot_coins', 'emoji_coins', 'coins', 'noxis'],
  noxis: ['emoji_90', 'denoxis_noxis', 'noxis', 'coins'],
  vip: ['denoxis_vip', 'emoji_vip', 'vip', 'premium', 'emoji_44'],
  info: ['denoxis_info', 'emoji_info', 'info', 'emoji_50'],
  denoxis: ['emoji_36', 'denoxis', 'denoxis_mascot'],
  acolhimento: ['emoji_60', 'denoxis_acolhimento', 'acolhimento'],
  economia: ['emoji_90', 'denoxis_economia', 'economia'],
  progressao: ['emoji_70', 'denoxis_progressao', 'progressao'],
  social: ['emoji_58', 'denoxis_social', 'social'],
  moderacao: ['emoji_80', 'denoxis_moderacao', 'moderacao'],
  diversao: ['denoxis_diversao', 'diversao', 'emoji_diversao', 'emoji_58'],
  stats: ['emoji_70', 'denoxis_stats', 'emoji_stats', 'stats'],
  dev: ['emoji_36', 'denoxis_dev', 'emoji_dev', 'dev'],
  loteria: ['emoji_lottery', 'denoxis_lottery', 'lottery', 'loteria'],
  enquete: ['emoji_enquete', 'denoxis_enquete', 'enquete', 'poll'],
  presente: ['emoji_gift', 'denoxis_gift', 'gift', 'presente'],
  tapa: ['emoji_slap', 'denoxis_slap', 'slap', 'tapa'],
  unmute: ['emoji_unmute', 'denoxis_unmute', 'unmute'],
  slowmode: ['emoji_slowmode', 'denoxis_slowmode', 'slowmode'],
  balance: ['denoxis_balance', 'denoxis_mascot_balance', 'emoji_balance', 'balance'],
  work: ['denoxis_work', 'denoxis_mascot_work', 'emoji_work', 'work'],
  pay: ['denoxis_pay', 'denoxis_mascot_pay', 'emoji_pay', 'pay'],
  dice: ['denoxis_dice', 'denoxis_mascot_dice', 'emoji_dice', 'dice'],
  lottery: ['denoxis_lottery', 'denoxis_mascot_lottery', 'emoji_lottery', 'lottery'],
  gift: ['denoxis_gift', 'denoxis_mascot_gift', 'emoji_gift', 'gift'],
  ban: ['denoxis_ban', 'denoxis_mascot_ban', 'emoji_ban', 'ban'],
  kick: ['denoxis_kick', 'denoxis_mascot_kick', 'emoji_kick', 'kick'],
  mute: ['denoxis_mute', 'denoxis_mascot_mute', 'emoji_mute', 'mute'],
  warn: ['denoxis_warn', 'denoxis_mascot_warn', 'emoji_warn', 'warn'],
  clear: ['denoxis_clear', 'denoxis_mascot_clear', 'emoji_clear', 'clear'],
  lock: ['denoxis_lock', 'denoxis_mascot_lock', 'emoji_lock', 'lock'],
  unlock: ['denoxis_unlock', 'denoxis_mascot_unlock', 'emoji_unlock', 'unlock'],
  hug: ['denoxis_hug', 'denoxis_mascot_hug', 'emoji_hug', 'hug'],
  kiss: ['denoxis_kiss', 'denoxis_mascot_kiss', 'emoji_kiss', 'kiss'],
  slap: ['denoxis_slap', 'denoxis_mascot_slap', 'emoji_slap', 'slap'],
  marry: ['denoxis_marry', 'denoxis_mascot_marry', 'emoji_marry', 'marry'],
  ship: ['denoxis_ship', 'denoxis_mascot_ship', 'emoji_ship', 'ship'],
  afk: ['denoxis_afk', 'denoxis_mascot_afk', 'emoji_afk', 'afk'],
  '8ball': ['denoxis_8ball', 'denoxis_mascot_8ball', 'emoji_8ball', '8ball'],
  meme: ['denoxis_meme', 'denoxis_mascot_meme', 'emoji_meme', 'meme'],
  story: ['denoxis_story', 'denoxis_mascot_story', 'emoji_story', 'story'],
  rank: ['denoxis_rank', 'denoxis_mascot_rank', 'emoji_rank', 'rank'],
  levelup: ['denoxis_levelup', 'denoxis_mascot_levelup', 'emoji_levelup', 'levelup'],
  leaderboard: ['denoxis_leaderboard', 'denoxis_mascot_leaderboard', 'emoji_leaderboard', 'leaderboard'],
  xp: ['denoxis_xp', 'denoxis_mascot_xp', 'emoji_xp', 'xp'],
  profile: ['denoxis_profile', 'denoxis_mascot_profile', 'emoji_profile', 'profile'],
  hello: ['denoxis_hello', 'denoxis_mascot_hello', 'emoji_hello', 'hello'],
  help: ['denoxis_help', 'denoxis_mascot_help', 'emoji_help', 'help'],
  settings: ['denoxis_settings', 'denoxis_mascot_settings', 'emoji_settings', 'settings'],
  giveaway: ['denoxis_giveaway', 'denoxis_mascot_giveaway', 'emoji_giveaway', 'giveaway'],
  love: ['denoxis_love', 'denoxis_mascot_love', 'emoji_love', 'love'],
  sparkle: ['denoxis_sparkle', 'denoxis_mascot_sparkle', 'emoji_sparkle', 'sparkle'],
  ticket: ['denoxis_ticket', 'denoxis_mascot_ticket', 'emoji_ticket', 'ticket'],
  thinking: ['denoxis_thinking', 'denoxis_mascot_thinking', 'emoji_thinking', 'thinking'],
  sad: ['denoxis_sad', 'denoxis_mascot_sad', 'emoji_sad', 'sad'],
  angry: ['denoxis_angry', 'denoxis_mascot_angry', 'emoji_angry', 'angry'],
  premium: ['denoxis_premium', 'denoxis_mascot_premium', 'emoji_premium', 'premium'],
  cooldown: ['denoxis_cooldown', 'denoxis_mascot_cooldown', 'emoji_cooldown', 'cooldown'],
  music: ['denoxis_music', 'denoxis_mascot_music', 'emoji_music', 'music'],
  cool: ['denoxis_cool', 'denoxis_mascot_cool', 'emoji_cool', 'cool'],
  shocked: ['denoxis_shocked', 'denoxis_mascot_shocked', 'emoji_shocked', 'shocked'],
  thumbsup: ['denoxis_thumbsup', 'denoxis_mascot_thumbsup', 'emoji_thumbsup', 'thumbsup'],
  thumbsdown: ['denoxis_thumbsdown', 'denoxis_mascot_thumbsdown', 'emoji_thumbsdown', 'thumbsdown'],
  eating: ['denoxis_eating', 'denoxis_mascot_eating', 'emoji_eating', 'eating'],
  coffee: ['denoxis_coffee', 'denoxis_mascot_coffee', 'emoji_coffee', 'coffee'],
  gaming: ['denoxis_gaming', 'denoxis_mascot_gaming', 'emoji_gaming', 'gaming'],
  badge_verificado: ['badge_verificado'],
  badge_vip: ['badge_vip'],
  badge_premium: ['badge_premium'],
  badge_legend: ['badge_legend'],
  badge_og: ['badge_og'],
  badge_gamer: ['badge_gamer'],
  badge_music: ['badge_music'],
  badge_artist: ['badge_artist'],
  badge_coder: ['badge_coder'],
  badge_star: ['badge_star'],
  badge_fire: ['badge_fire'],
  badge_heart: ['badge_heart'],
  badge_diamond: ['badge_diamond'],
  badge_subscriber: ['badge_subscriber'],
  badge_luck: ['badge_luck']
};

const fallbackEmojis = {
  success: '✅',
  error: '❌',
  coins: '🪙',
  noxis: '🪙',
  vip: '👑',
  info: 'ℹ️',
  denoxis: '🤖',
  acolhimento: '💜',
  economia: '💰',
  progressao: '⭐',
  social: '💕',
  moderacao: '🛡️',
  diversao: '🎮',
  stats: '📊',
  dev: '👨‍💻',
  loteria: '🎰',
  enquete: '📊',
  presente: '🎁',
  tapa: '👋',
  unmute: '🔊',
  slowmode: '⏱️',
  balance: '💰',
  work: '⚒️',
  pay: '💸',
  dice: '🎲',
  lottery: '🎰',
  gift: '🎁',
  ban: '🔨',
  kick: '👢',
  mute: '🔇',
  warn: '⚠️',
  clear: '🧹',
  lock: '🔒',
  unlock: '🔓',
  hug: '🤗',
  kiss: '💋',
  slap: '👋',
  marry: '💍',
  ship: '💕',
  afk: '💤',
  '8ball': '🎱',
  meme: '😂',
  story: '📖',
  rank: '🏆',
  levelup: '⬆️',
  leaderboard: '📊',
  xp: '✨',
  profile: '👤',
  hello: '👋',
  help: '❓',
  settings: '⚙️',
  giveaway: '🎉',
  love: '❤️',
  sparkle: '✨',
  ticket: '🎫',
  thinking: '🤔',
  sad: '😢',
  angry: '😠',
  premium: '👑',
  cooldown: '⏳',
  music: '🎵',
  cool: '😎',
  shocked: '😱',
  thumbsup: '👍',
  thumbsdown: '👎',
  eating: '🍔',
  coffee: '☕',
  gaming: '🎮'
};

async function loadEmojis(client) {
  const emojiGuildIds = ['1023357445063581776', '722831862623633488'];
  let totalLoaded = 0;

  for (const guildId of emojiGuildIds) {
    try {
      const guild = await client.guilds.fetch(guildId);
      if (!guild) continue;

      const emojis = await guild.emojis.fetch();
      emojis.forEach(emoji => {
        const emojiName = emoji.name.toLowerCase();
        emojiCache.set(emojiName, emoji.toString());
      });
      totalLoaded += emojis.size;
    } catch (error) {
      console.log(`⚠️ Não foi possível carregar emojis do servidor ${guildId}:`, error.message);
    }
  }

  console.log(`✅ Carregados ${totalLoaded} emojis dos servidores`);

  // Salva URLs dos emojis em arquivo para o dashboard usar
  const fs = require('fs');
  const urlMap = {};
  for (const [name] of emojiCache.entries()) {
    for (const [type, aliases] of Object.entries(emojiNames)) {
      if (aliases.map(a => a.toLowerCase()).includes(name)) {
        const url = getEmojiImageUrl(type);
        if (url) urlMap[type] = url;
      }
    }
  }
  // Também salva o avatar do bot
  if (client.user) urlMap['_botAvatar'] = client.user.displayAvatarURL({ size: 64, format: 'png' });
  fs.writeFileSync('./emoji_urls.json', JSON.stringify(urlMap, null, 2));
}

function getEmoji(type) {
  const possibleNames = emojiNames[type] || [type];
  
  for (const name of possibleNames) {
    const cached = emojiCache.get(name.toLowerCase());
    if (cached) return cached;
  }
  
  for (const [cachedName, emoji] of emojiCache.entries()) {
    if (cachedName.includes(type.toLowerCase())) {
      return emoji;
    }
  }
  
  return fallbackEmojis[type] || '•';
}

function getEmojiByName(name) {
  const cached = emojiCache.get(name.toLowerCase());
  if (cached) return cached;
  
  for (const [cachedName, emoji] of emojiCache.entries()) {
    if (cachedName.includes(name.toLowerCase())) {
      return emoji;
    }
  }
  
  return null;
}

function getAllEmojis() {
  return Object.fromEntries(emojiCache);
}

function getEmojiImageUrl(type) {
  const possibleNames = emojiNames[type] || [type];
  
  for (const name of possibleNames) {
    const cached = emojiCache.get(name.toLowerCase());
    if (cached) {
      const match = cached.match(/<a?:\w+:(\d+)>/);
      if (match) {
        const isAnimated = cached.startsWith('<a:');
        return `https://cdn.discordapp.com/emojis/${match[1]}.${isAnimated ? 'gif' : 'png'}?size=64`;
      }
    }
  }
  
  for (const [cachedName, emoji] of emojiCache.entries()) {
    if (cachedName.includes(type.toLowerCase())) {
      const match = emoji.match(/<a?:\w+:(\d+)>/);
      if (match) {
        const isAnimated = emoji.startsWith('<a:');
        return `https://cdn.discordapp.com/emojis/${match[1]}.${isAnimated ? 'gif' : 'png'}?size=64`;
      }
    }
  }
  
  return null;
}

module.exports = {
  loadEmojis,
  getEmoji,
  getEmojiByName,
  getAllEmojis,
  getEmojiImageUrl,
  fallbackEmojis
};
