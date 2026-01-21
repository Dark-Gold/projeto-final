const PREMIUM_PRODUCTS = {
  badges: [
    { id: 'badge_verificado', name: 'Badge Verificado', emoji: '✅', price: 499, description: 'Mostre que você é verificado!' },
    { id: 'badge_vip', name: 'Badge VIP', emoji: '👑', price: 799, description: 'Status VIP exclusivo' },
    { id: 'badge_premium', name: 'Badge Premium', emoji: '💎', price: 999, description: 'Membro premium do Denoxis' },
    { id: 'badge_legend', name: 'Badge Lendário', emoji: '🏆', price: 1499, description: 'Para os verdadeiros lendários' },
    { id: 'badge_og', name: 'Badge OG', emoji: '🎖️', price: 599, description: 'Original gangster do server' },
    { id: 'badge_gamer', name: 'Badge Gamer', emoji: '🎮', price: 399, description: 'Para gamers de verdade' },
    { id: 'badge_music', name: 'Badge Músico', emoji: '🎵', price: 399, description: 'Para amantes da música' },
    { id: 'badge_artist', name: 'Badge Artista', emoji: '🎨', price: 399, description: 'Para os criativos' },
    { id: 'badge_coder', name: 'Badge Programador', emoji: '💻', price: 499, description: 'Para os devs' },
    { id: 'badge_star', name: 'Badge Estrela', emoji: '⭐', price: 599, description: 'Brilhe como uma estrela' },
    { id: 'badge_fire', name: 'Badge Fogo', emoji: '🔥', price: 499, description: 'Você está em chamas!' },
    { id: 'badge_heart', name: 'Badge Coração', emoji: '❤️', price: 299, description: 'Espalhe amor' },
  ],
  frames: [
    { id: 'frame_diamond', name: 'Moldura Diamante', emoji: '💎', price: 1999, description: 'Moldura premium de diamante' },
    { id: 'frame_rainbow', name: 'Moldura Arco-íris', emoji: '🌈', price: 1499, description: 'Cores vibrantes' },
    { id: 'frame_neon', name: 'Moldura Neon', emoji: '💜', price: 1299, description: 'Brilho neon' },
    { id: 'frame_galaxy', name: 'Moldura Galáxia', emoji: '🌌', price: 1799, description: 'O universo no seu perfil' },
    { id: 'frame_sakura', name: 'Moldura Sakura', emoji: '🌸', price: 999, description: 'Flores de cerejeira' },
    { id: 'frame_cyber', name: 'Moldura Cyber', emoji: '🤖', price: 1199, description: 'Estilo cyberpunk' },
    { id: 'frame_royal', name: 'Moldura Real', emoji: '👑', price: 1599, description: 'Para a realeza' },
    { id: 'frame_nature', name: 'Moldura Natureza', emoji: '🌿', price: 899, description: 'Conexão com a natureza' },
  ],
  banners: [
    { id: 'banner_neon_purple', name: 'Banner Neon Roxo', emoji: '💜', price: 499, description: 'Gradiente neon roxo vibrante', bannerId: 'neon_purple' },
    { id: 'banner_cyber_blue', name: 'Banner Cyber Azul', emoji: '🔵', price: 499, description: 'Estilo cyberpunk azulado', bannerId: 'cyber_blue' },
    { id: 'banner_midnight', name: 'Banner Meia-Noite', emoji: '🌙', price: 599, description: 'Escuro e misterioso', bannerId: 'midnight' },
    { id: 'banner_sunset', name: 'Banner Pôr do Sol', emoji: '🌅', price: 599, description: 'Cores quentes do entardecer', bannerId: 'sunset' },
    { id: 'banner_aurora', name: 'Banner Aurora', emoji: '🌌', price: 699, description: 'Aurora boreal mágica', bannerId: 'aurora' },
    { id: 'banner_ocean', name: 'Banner Oceano', emoji: '🌊', price: 599, description: 'Azul profundo do mar', bannerId: 'ocean' },
    { id: 'banner_fire', name: 'Banner Fogo', emoji: '🔥', price: 699, description: 'Vermelho e laranja ardente', bannerId: 'fire' },
    { id: 'banner_sakura', name: 'Banner Sakura', emoji: '🌸', price: 699, description: 'Rosa suave de cerejeira', bannerId: 'sakura' },
    { id: 'banner_galaxy', name: 'Banner Galáxia', emoji: '🚀', price: 899, description: 'Viaje pelas estrelas', bannerId: 'galaxy' },
    { id: 'banner_rainbow', name: 'Banner Arco-íris', emoji: '🌈', price: 999, description: 'Todas as cores do arco-íris', bannerId: 'rainbow' },
  ],
  boosts: [
    { id: 'boost_xp_1h', name: 'Boost XP 1 Hora', emoji: '⚡', price: 199, description: '2x XP por 1 hora' },
    { id: 'boost_xp_24h', name: 'Boost XP 24 Horas', emoji: '⚡', price: 499, description: '2x XP por 24 horas' },
    { id: 'boost_xp_7d', name: 'Boost XP 7 Dias', emoji: '⚡', price: 1499, description: '2x XP por 7 dias' },
    { id: 'boost_noxis_2x', name: 'Boost Noxis 2x', emoji: '💰', price: 599, description: '2x Noxis no work por 24h' },
    { id: 'boost_daily_2x', name: 'Boost Daily 2x', emoji: '🎁', price: 399, description: 'Daily reward dobrado por 7 dias' },
  ],
  noxis: [
    { id: 'noxis_1000', name: '1.000 Noxis', emoji: '💵', price: 199, description: 'Pacote pequeno', amount: 1000 },
    { id: 'noxis_5000', name: '5.000 Noxis', emoji: '💵', price: 499, description: 'Pacote médio (+25% bônus)', amount: 5000 },
    { id: 'noxis_15000', name: '15.000 Noxis', emoji: '💰', price: 999, description: 'Pacote grande (+50% bônus)', amount: 15000 },
    { id: 'noxis_50000', name: '50.000 Noxis', emoji: '💎', price: 2499, description: 'Pacote mega (+100% bônus)', amount: 50000 },
  ],
  titles: [
    { id: 'title_legend', name: 'Título: Lendário', emoji: '🏆', price: 999, description: 'Título exclusivo "Lendário"' },
    { id: 'title_champion', name: 'Título: Campeão', emoji: '🥇', price: 799, description: 'Título exclusivo "Campeão"' },
    { id: 'title_master', name: 'Título: Mestre', emoji: '🎓', price: 699, description: 'Título exclusivo "Mestre"' },
    { id: 'title_elite', name: 'Título: Elite', emoji: '💫', price: 599, description: 'Título exclusivo "Elite"' },
    { id: 'title_warrior', name: 'Título: Guerreiro', emoji: '⚔️', price: 499, description: 'Título exclusivo "Guerreiro"' },
    { id: 'title_mystic', name: 'Título: Místico', emoji: '🔮', price: 599, description: 'Título exclusivo "Místico"' },
  ]
};

function getAllProducts() {
  const all = [];
  for (const category of Object.keys(PREMIUM_PRODUCTS)) {
    for (const product of PREMIUM_PRODUCTS[category]) {
      all.push({ ...product, category });
    }
  }
  return all;
}

function getProductById(id) {
  for (const category of Object.keys(PREMIUM_PRODUCTS)) {
    const product = PREMIUM_PRODUCTS[category].find(p => p.id === id);
    if (product) return { ...product, category };
  }
  return null;
}

module.exports = {
  PREMIUM_PRODUCTS,
  getAllProducts,
  getProductById
};
