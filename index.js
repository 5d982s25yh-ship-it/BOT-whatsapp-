const http = require('http');
http.createServer((req, res) => { res.end('Bot online ✅'); }).listen(process.env.PORT || 3000);

const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');

const PHONE = '393716263185';
let codiceGiaChiesto = false;

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    browser: ['Bot', 'Chrome', '1.0'],
    printQRInTerminal: false,
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect } = update;

    if (connection === 'open') {
      console.log('✅ COLLEGATO! Bot online!');
    }

    if (connection === 'close') {
      const motivo = lastDisconnect?.error?.output?.statusCode;
      console.log('Connessione chiusa, motivo:', motivo);
      if (!state.creds.registered) {
        console.log('In attesa collegamento, riprovo tra 60 secondi...');
        setTimeout(() => { codiceGiaChiesto = false; start(); }, 60000);
        return;
      }
      if (motivo === DisconnectReason.loggedOut) {
        console.log('Logout, riavvio...');
        start();
      }
    }

    if (!state.creds.registered && !codiceGiaChiesto) {
      codiceGiaChiesto = true;
      try {
        await new Promise(r => setTimeout(r, 3000));
        const code = await sock.requestPairingCode(PHONE);
        console.log('CODICE COLLEGAMENTO: ' + code);
        console.log('Hai 60 secondi per inserirlo su WhatsApp!');
      } catch (e) {
        console.log('Errore codice:', e.message);
        codiceGiaChiesto = false;
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages[0];
    if (!m.message || m.key.fromMe) return;
    const testo = m.message.conversation || m.message.extendedTextMessage?.text || '';
    console.log('Messaggio:', testo);
    if (testo.toLowerCase() === 'ciao') {
      await sock.sendMessage(m.key.remoteJid, { text: 'Ciao! Bot online ✅' });
    }
  });
}

start();
