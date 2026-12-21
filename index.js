const http = require('http');
http.createServer((req, res) => {
  res.end('Bot online ✅');
}).listen(process.env.PORT || 3000);

const {
  default: makeWASocket,
  useMultiFileAuthState,
  fetchLatestBaileysVersion
} = require('@whiskeysockets/baileys');
const pino = require('pino');

const PHONE = '393716263185';

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version: version,
    auth: state,
    logger: pino({ level: 'silent' }),
    browser: ['Bot', 'Chrome', '1.0'],
    printQRInTerminal: false,
  });

  sock.ev.on('creds.update', saveCreds);

  // Se non è ancora collegato, chiede il codice UNA VOLTA SOLA
  if (!state.creds.registered) {
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(PHONE);
        console.log('CODICE COLLEGAMENTO: ' + code);
      } catch (e) {
        console.log('Errore codice: ' + e.message);
      }
    }, 4000);
  }

  sock.ev.on('connection.update', (update) => {
    const { connection } = update;
    if (connection === 'open') {
      console.log('✅ COLLEGATO! Bot online!');
    }
    if (connection === 'close') {
      console.log('Connessione chiusa');
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages[0];
    if (!m.message || m.key.fromMe) return;

    const testo = m.message.conversation || m.message.extendedTextMessage?.text || '';

    if (testo.toLowerCase() === 'ciao') {
      await sock.sendMessage(m.key.remoteJid, { text: 'Ciao! Bot online ✅' });
    }
  });
}

start();
