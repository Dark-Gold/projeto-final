const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function getUserPremiumItems(userId) {
  try {
    const result = await pool.query(
      'SELECT product_id, category, expires_at FROM premium_inventory WHERE user_id = $1',
      [userId]
    );
    
    const items = { badges: [], frames: [], banners: [], boosts: [], titles: [] };
    const now = new Date();
    
    for (const row of result.rows) {
      if (row.category === 'boosts') {
        if (row.expires_at && new Date(row.expires_at) > now) {
          items.boosts.push({ productId: row.product_id, expiresAt: row.expires_at });
        }
      } else {
        if (!items[row.category]) items[row.category] = [];
        items[row.category].push(row.product_id);
      }
    }
    
    return items;
  } catch (e) {
    console.error('Erro ao buscar inventário premium:', e);
    return { badges: [], frames: [], banners: [], boosts: [], titles: [] };
  }
}

async function addPremiumItem(userId, productId, category, expiresAt = null, stripeSessionId = null, amountPaid = null) {
  try {
    console.log(`[PremiumInventory] Adding item ${productId} to ${userId} (Category: ${category})`);
    await pool.query(
      `INSERT INTO premium_purchases (user_id, product_id, category, stripe_session_id, amount_paid)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, productId, category, stripeSessionId, amountPaid]
    );
    
    if (category !== 'noxis') {
      const result = await pool.query(
        `INSERT INTO premium_inventory (user_id, product_id, category, expires_at)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, product_id, category) DO UPDATE SET expires_at = $4
         RETURNING id`,
        [userId, productId, category, expiresAt]
      );
      console.log(`[PremiumInventory] Inventory updated: ${result.rowCount} row(s) affected`);
    }
    
    return true;
  } catch (e) {
    console.error('Erro ao adicionar item premium:', e);
    return false;
  }
}

async function hasPremiumItem(userId, productId) {
  try {
    const result = await pool.query(
      `SELECT 1 FROM premium_inventory 
       WHERE user_id = $1 AND product_id = $2 
       AND (expires_at IS NULL OR expires_at > NOW())`,
      [userId, productId]
    );
    return result.rows.length > 0;
  } catch (e) {
    console.error('Erro ao verificar item premium:', e);
    return false;
  }
}

function getBoostExpiration(productId) {
  const now = new Date();
  if (productId === 'boost_xp_1h') {
    return new Date(now.getTime() + 60 * 60 * 1000);
  } else if (productId === 'boost_xp_24h' || productId === 'boost_noxis_2x') {
    return new Date(now.getTime() + 24 * 60 * 60 * 1000);
  } else if (productId === 'boost_xp_7d' || productId === 'boost_daily_2x') {
    return new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  }
  return null;
}

async function getActiveBoosts(userId) {
  try {
    const result = await pool.query(
      `SELECT product_id, expires_at FROM premium_inventory 
       WHERE user_id = $1 AND category = 'boosts' AND expires_at > NOW()`,
      [userId]
    );
    return result.rows.map(r => ({ productId: r.product_id, expiresAt: r.expires_at }));
  } catch (e) {
    return [];
  }
}

async function getPurchaseHistory(userId) {
  try {
    const result = await pool.query(
      `SELECT product_id, category, purchased_at, amount_paid 
       FROM premium_purchases WHERE user_id = $1 ORDER BY purchased_at DESC LIMIT 50`,
      [userId]
    );
    return result.rows;
  } catch (e) {
    return [];
  }
}

async function checkPurchaseByPaymentId(paymentId) {
  try {
    const result = await pool.query(
      `SELECT 1 FROM premium_purchases WHERE stripe_session_id = $1 LIMIT 1`,
      [paymentId]
    );
    return result.rows.length > 0;
  } catch (e) {
    console.error('Erro ao verificar pagamento:', e);
    return false;
  }
}

module.exports = {
  getUserPremiumItems,
  addPremiumItem,
  hasPremiumItem,
  getBoostExpiration,
  getActiveBoosts,
  getPurchaseHistory,
  checkPurchaseByPaymentId,
  pool
};
