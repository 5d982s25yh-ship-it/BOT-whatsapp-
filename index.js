const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const client = new Client({
  authStrategy: new LocalAuth(),
  puppeteer: { headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] }
});
client.on('qr', qr => {
  console.log('QR CODE:');
  qrcode.generate(qr, {small: true});
});
client.on('ready', () => console.log('BOT ONLINE!'));
let warns = {};
client.on('message', async msg => {
  if (!msg.from.endsWith('@g.us')) return;
  const chat = await msg.getChat();
  const text = msg.body.toLowerCase();
  if (text === '!menu') {
    msg.reply(`*MENU BOT 🤖*\n\n!warn @utente - dai un warn\n!warns - vedi i tuoi warn\n!ban @utente - banna\n!dado - tira un dado\n!quiz - gioco quiz`);
  }
  if (text.startsWith('!warn')) {
    let mentioned = await msg.getMentions();
    if (!mentioned.length) return msg.reply('Usa: !warn @utente');
    let target = mentioned[0].id._serialized;
    warns[target] = (warns[target] || 0) + 1;
    if (warns[target] >= 3) {
      await chat.removeParticipants([target]);
      msg.reply('Utente bannato dopo 3 warn!');
      warns[target] = 0;
    } else {
      msg.reply(`Warn ${warns[target]}/3`);
    }
  }
  if (text.startsWith('!ban')) {
    let mentioned = await msg.getMentions();
    if (!mentioned.length) return msg.reply('Usa: !ban @utente');
    await chat.removeParticipants([mentioned[0].id._serialized]);
    msg.reply('Utente bannato!');
  }
  if (text === '!dado') msg.reply(`Hai fatto: ${Math.floor(Math.random()*6)+1}`);
  if (text === '!quiz') msg.reply(`Quiz: Capitale d'Italia? A) Milano B) Roma C) Napoli`);
});
client.initialize();
