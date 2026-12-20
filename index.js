const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');

const client = new Client({
  authStrategy: new LocalAuth(),
  puppeteer: {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu']
  }
});

client.on('qr', qr => {
  console.log('SCANNA QUESTO QR:');
  qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
  console.log('BOT PRONTO!');
});

client.on('message', async msg => {
  const testo = msg.body.toLowerCase().trim();
  if (testo === 'ciao') msg.reply('Ciao! Sono il tuo bot 🤖');
  else if (testo === 'menu') msg.reply('Menu:\n1 - ciao\n2 - menu\n3 - info');
  else if (testo === 'info') msg.reply('Bot creato da te!');
});

client.initialize();
