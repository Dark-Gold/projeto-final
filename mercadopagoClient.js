const { MercadoPagoConfig, Payment, Preference } = require('mercadopago');

let client = null;

function getMercadoPagoClient() {
  if (!client) {
    const accessToken = process.env.MERCADOPAGO_ACCESS_TOKEN;
    if (!accessToken) {
      throw new Error('MERCADOPAGO_ACCESS_TOKEN not configured');
    }
    client = new MercadoPagoConfig({ 
      accessToken,
      options: { timeout: 5000 }
    });
  }
  return client;
}

function getPaymentClient() {
  return new Payment(getMercadoPagoClient());
}

function getPreferenceClient() {
  return new Preference(getMercadoPagoClient());
}

module.exports = {
  getMercadoPagoClient,
  getPaymentClient,
  getPreferenceClient
};
