const emojiCache = new Map();

const emojiNames = {
  success:     ['dnx_success', 'denoxis_success', 'emoji_success', 'success'],
  error:       ['dnx_error', 'denoxis_error', 'emoji_error', 'error'],
  coins:       ['dnx_coins', 'denoxis_coins', 'emoji_coins', 'coins', 'noxis'],
  noxis:       ['dnx_coins', 'emoji_90', 'denoxis_noxis', 'noxis', 'coins'],
  vip:         ['dnx_vip', 'denoxis_vip', 'emoji_vip', 'vip', 'premium'],
  vipconfig:   ['dnx_vipconfig'],
  meuvip:      ['dnx_meuvip'],
  palette:     ['dnx_palette'],
  info:        ['dnx_info', 'denoxis_info', 'emoji_info', 'info'],
  serverinfo:  ['dnx_serverinfo', 'denoxis_serverinfo', 'emoji_serverinfo', 'serverinfo'],
  denoxis:     ['emoji_36', 'denoxis', 'denoxis_mascot'],
  acolhimento: ['emoji_60', 'denoxis_acolhimento', 'acolhimento'],
  economia:    ['dnx_coins', 'emoji_90', 'denoxis_economia', 'economia'],
  progressao:  ['dnx_xp', 'emoji_70', 'denoxis_progressao', 'progressao'],
  social:      ['dnx_social', 'emoji_58', 'denoxis_social', 'social'],
  moderacao:   ['dnx_mod', 'emoji_80', 'denoxis_moderacao', 'moderacao'],
  diversao:    ['dnx_diversao', 'denoxis_diversao', 'diversao', 'emoji_diversao'],
  stats:       ['dnx_leaderboard', 'emoji_70', 'denoxis_stats', 'stats'],
  dev:         ['emoji_36', 'denoxis_dev', 'emoji_dev', 'dev'],
  loteria:     ['dnx_giveaway', 'emoji_lottery', 'denoxis_lottery', 'lottery', 'loteria'],
  enquete:     ['dnx_leaderboard', 'emoji_enquete', 'denoxis_enquete', 'enquete', 'poll'],
  presente:    ['dnx_gift', 'emoji_gift', 'denoxis_gift', 'gift', 'presente'],
  tapa:        ['emoji_slap', 'denoxis_slap', 'slap', 'tapa'],
  unmute:      ['dnx_unlock', 'emoji_unmute', 'denoxis_unmute', 'unmute'],
  slowmode:    ['dnx_slowmode', 'emoji_slowmode', 'denoxis_slowmode', 'slowmode'],
  balance:     ['dnx_coins', 'denoxis_balance', 'emoji_balance', 'balance'],
  work:        ['dnx_work', 'denoxis_work', 'emoji_work', 'work'],
  pay:         ['dnx_pay', 'denoxis_pay', 'emoji_pay', 'pay'],
  dice:        ['denoxis_dice', 'emoji_dice', 'dice'],
  lottery:     ['dnx_giveaway', 'denoxis_lottery', 'emoji_lottery', 'lottery'],
  gift:        ['dnx_gift', 'denoxis_gift', 'emoji_gift', 'gift'],
  ban:         ['dnx_ban', 'denoxis_ban', 'emoji_ban', 'ban'],
  kick:        ['dnx_kick', 'denoxis_kick', 'emoji_kick', 'kick'],
  mute:        ['dnx_mute', 'denoxis_mute', 'emoji_mute', 'mute'],
  warn:        ['dnx_warn', 'denoxis_warn', 'emoji_warn', 'warn'],
  clear:       ['dnx_clear', 'denoxis_clear', 'emoji_clear', 'clear'],
  lock:        ['dnx_lock', 'denoxis_lock', 'emoji_lock', 'lock'],
  unlock:      ['dnx_unlock', 'denoxis_unlock', 'emoji_unlock', 'unlock'],
  hug:         ['denoxis_hug', 'emoji_hug', 'hug'],
  kiss:        ['denoxis_kiss', 'emoji_kiss', 'kiss'],
  slap:        ['denoxis_slap', 'emoji_slap', 'slap'],
  marry:       ['denoxis_marry', 'emoji_marry', 'marry'],
  ship:        ['denoxis_ship', 'emoji_ship', 'ship'],
  afk:         ['denoxis_afk', 'emoji_afk', 'afk'],
  '8ball':     ['denoxis_8ball', 'emoji_8ball', '8ball'],
  meme:        ['denoxis_meme', 'emoji_meme', 'meme'],
  story:       ['dnx_story', 'denoxis_story', 'emoji_story', 'story'],
  rank:        ['dnx_rank', 'denoxis_rank', 'emoji_rank', 'rank'],
  levelup:     ['dnx_levelup', 'denoxis_levelup', 'emoji_levelup', 'levelup'],
  leaderboard: ['dnx_leaderboard', 'denoxis_leaderboard', 'emoji_leaderboard', 'leaderboard'],
  xp:          ['dnx_xp', 'denoxis_xp', 'emoji_xp', 'xp'],
  profile:     ['dnx_profile', 'denoxis_profile', 'emoji_profile', 'profile'],
  hello:       ['denoxis_hello', 'emoji_hello', 'hello'],
  help:        ['dnx_info', 'denoxis_help', 'emoji_help', 'help'],
  settings:    ['dnx_settings', 'denoxis_settings', 'emoji_settings', 'settings'],
  giveaway:    ['dnx_giveaway', 'denoxis_giveaway', 'emoji_giveaway', 'giveaway'],
  love:        ['denoxis_love', 'emoji_love', 'love'],
  sparkle:     ['dnx_xp', 'denoxis_sparkle', 'emoji_sparkle', 'sparkle'],
  ticket:      ['dnx_ticket', 'denoxis_ticket', 'emoji_ticket', 'ticket'],
  thinking:    ['denoxis_thinking', 'emoji_thinking', 'thinking'],
  sad:         ['denoxis_sad', 'emoji_sad', 'sad'],
  angry:       ['denoxis_angry', 'emoji_angry', 'angry'],
  premium:     ['dnx_premium', 'denoxis_premium', 'emoji_premium', 'premium'],
  cooldown:    ['dnx_cooldown', 'denoxis_cooldown', 'emoji_cooldown', 'cooldown'],
  music:       ['denoxis_music', 'emoji_music', 'music'],
  cool:        ['denoxis_cool', 'emoji_cool', 'cool'],
  shocked:     ['denoxis_shocked', 'emoji_shocked', 'shocked'],
  thumbsup:    ['denoxis_thumbsup', 'emoji_thumbsup', 'thumbsup'],
  thumbsdown:  ['denoxis_thumbsdown', 'emoji_thumbsdown', 'thumbsdown'],
  eating:      ['denoxis_eating', 'emoji_eating', 'eating'],
  coffee:      ['denoxis_coffee', 'emoji_coffee', 'coffee'],
  gaming:      ['denoxis_gaming', 'emoji_gaming', 'gaming'],
  mod:         ['dnx_mod', 'denoxis_mod', 'emoji_mod', 'mod'],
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
  const emojiGuildIds = ['1023357445063581776', '722831862623633488', '926482945802403891'];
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
