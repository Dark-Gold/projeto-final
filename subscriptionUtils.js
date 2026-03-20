const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const DAILY_ROTATION = [
  { badge: 'badge_vip',       badgeEmoji: '👑', badgeName: 'Badge VIP',         frame: 'frame_diamond', frameEmoji: '💎', frameName: 'Moldura Diamante' },
  { badge: 'badge_legend',    badgeEmoji: '🏆', badgeName: 'Badge Lendário',    frame: 'frame_rainbow', frameEmoji: '🌈', frameName: 'Moldura Arco-íris' },
  { badge: 'badge_premium',   badgeEmoji: '💎', badgeName: 'Badge Premium',     frame: 'frame_neon',    frameEmoji: '💜', frameName: 'Moldura Neon' },
  { badge: 'badge_og',        badgeEmoji: '🎖️', badgeName: 'Badge OG',         frame: 'frame_galaxy',  frameEmoji: '🌌', frameName: 'Moldura Galáxia' },
  { badge: 'badge_verificado',badgeEmoji: '✅', badgeName: 'Badge Verificado',  frame: 'frame_sakura',  frameEmoji: '🌸', frameName: 'Moldura Sakura' },
  { badge: 'badge_gamer',     badgeEmoji: '🎮', badgeName: 'Badge Gamer',       frame: 'frame_cyber',   frameEmoji: '🤖', frameName: 'Moldura Cyber' },
  { badge: 'badge_music',     badgeEmoji: '🎵', badgeName: 'Badge Músico',      frame: 'frame_royal',   frameEmoji: '👑', frameName: 'Moldura Real' },
  { badge: 'badge_artist',    badgeEmoji: '🎨', badgeName: 'Badge Artista',     frame: 'frame_nature',  frameEmoji: '🌿', frameName: 'Moldura Natureza' },
  { badge: 'badge_coder',     badgeEmoji: '💻', badgeName: 'Badge Programador', frame: 'frame_diamond', frameEmoji: '💎', frameName: 'Moldura Diamante' },
  { badge: 'badge_star',      badgeEmoji: '⭐', badgeName: 'Badge Estrela',     frame: 'frame_rainbow', frameEmoji: '🌈', frameName: 'Moldura Arco-íris' },
  { badge: 'badge_fire',      badgeEmoji: '🔥', badgeName: 'Badge Fogo',        frame: 'frame_neon',    frameEmoji: '💜', frameName: 'Moldura Neon' },
  { badge: 'badge_heart',     badgeEmoji: '❤️', badgeName: 'Badge Coração',    frame: 'frame_galaxy',  frameEmoji: '🌌', frameName: 'Moldura Galáxia' },
  { badge: 'badge_vip',       badgeEmoji: '👑', badgeName: 'Badge VIP',         frame: 'frame_sakura',  frameEmoji: '🌸', frameName: 'Moldura Sakura' },
  { badge: 'badge_legend',    badgeEmoji: '🏆', badgeName: 'Badge Lendário',    frame: 'frame_cyber',   frameEmoji: '🤖', frameName: 'Moldura Cyber' },
  { badge: 'badge_premium',   badgeEmoji: '💎', badgeName: 'Badge Premium',     frame: 'frame_royal',   frameEmoji: '👑', frameName: 'Moldura Real' },
  { badge: 'badge_og',        badgeEmoji: '🎖️', badgeName: 'Badge OG',         frame: 'frame_nature',  frameEmoji: '🌿', frameName: 'Moldura Natureza' },
  { badge: 'badge_verificado',badgeEmoji: '✅', badgeName: 'Badge Verificado',  frame: 'frame_diamond', frameEmoji: '💎', frameName: 'Moldura Diamante' },
  { badge: 'badge_gamer',     badgeEmoji: '🎮', badgeName: 'Badge Gamer',       frame: 'frame_rainbow', frameEmoji: '🌈', frameName: 'Moldura Arco-íris' },
  { badge: 'badge_music',     badgeEmoji: '🎵', badgeName: 'Badge Músico',      frame: 'frame_neon',    frameEmoji: '💜', frameName: 'Moldura Neon' },
  { badge: 'badge_artist',    badgeEmoji: '🎨', badgeName: 'Badge Artista',     frame: 'frame_galaxy',  frameEmoji: '🌌', frameName: 'Moldura Galáxia' },
  { badge: 'badge_coder',     badgeEmoji: '💻', badgeName: 'Badge Programador', frame: 'frame_sakura',  frameEmoji: '🌸', frameName: 'Moldura Sakura' },
  { badge: 'badge_star',      badgeEmoji: '⭐', badgeName: 'Badge Estrela',     frame: 'frame_cyber',   frameEmoji: '🤖', frameName: 'Moldura Cyber' },
  { badge: 'badge_fire',      badgeEmoji: '🔥', badgeName: 'Badge Fogo',        frame: 'frame_royal',   frameEmoji: '👑', frameName: 'Moldura Real' },
  { badge: 'badge_heart',     badgeEmoji: '❤️', badgeName: 'Badge Coração',    frame: 'frame_nature',  frameEmoji: '🌿', frameName: 'Moldura Natureza' },
  { badge: 'badge_vip',       badgeEmoji: '👑', badgeName: 'Badge VIP',         frame: 'frame_galaxy',  frameEmoji: '🌌', frameName: 'Moldura Galáxia' },
  { badge: 'badge_premium',   badgeEmoji: '💎', badgeName: 'Badge Premium',     frame: 'frame_neon',    frameEmoji: '💜', frameName: 'Moldura Neon' },
  { badge: 'badge_og',        badgeEmoji: '🎖️', badgeName: 'Badge OG',         frame: 'frame_diamond', frameEmoji: '💎', frameName: 'Moldura Diamante' },
  { badge: 'badge_gamer',     badgeEmoji: '🎮', badgeName: 'Badge Gamer',       frame: 'frame_sakura',  frameEmoji: '🌸', frameName: 'Moldura Sakura' },
  { badge: 'badge_music',     badgeEmoji: '🎵', badgeName: 'Badge Músico',      frame: 'frame_cyber',   frameEmoji: '🤖', frameName: 'Moldura Cyber' },
  { badge: 'badge_star',      badgeEmoji: '⭐', badgeName: 'Badge Estrela',     frame: 'frame_rainbow', frameEmoji: '🌈', frameName: 'Moldura Arco-íris' },
];

function getTodayRotation() {
  const dayIndex = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
  return DAILY_ROTATION[dayIndex % DAILY_ROTATION.length];
}

async function getActiveSubscription(userId) {
  try {
    const result = await pool.query(
      `SELECT * FROM premium_subscriptions WHERE user_id = $1 AND expires_at > NOW()`,
      [userId]
    );
    return result.rows[0] || null;
  } catch (e) {
    return null;
  }
}

module.exports = { DAILY_ROTATION, getTodayRotation, getActiveSubscription };
