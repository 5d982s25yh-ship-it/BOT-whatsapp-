const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const pino = require('pino');

async function start() {
    console.log('AVVIO BOT...');
    const { state, saveCreds } = await useMultiFileAuthState('auth');
    
    const sock = makeWASocket({
        auth: state,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: false,
        browser: ['Bot', 'Chrome', '1.0']
    });

    sock.ev.on('creds.update', saveCreds);

    // CODICE DI COLLEGAMENTO
    if (!sock.authState.creds.registered) {
        setTimeout(async () => {
            try {
                const code = await sock.requestPairingCode("393716263185");
                console.log("CODICE COLLEGAMENTO:", code);
            } catch (e) {
                console.log("Errore codice:", e.message);
            }
        }, 2000);
    }

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('Connessione chiusa...', shouldReconnect);
            if (shouldReconnect) {
                console.log('Aspetto 15 sec e riprovo...');
                setTimeout(() => start(), 15000);
            }
        } else if (connection === 'open') {
            console.log('BOT CONNESSO!');
        }
    });

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const msg = messages[0];
        if (!msg.message || msg.key.fromMe) return;
        const testo = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
        const da = msg.key.remoteJid;
        if (testo.toLowerCase() === 'ciao') {
            await sock.sendMessage(da, { text: 'Ciao! Sono online ✅' });
        }
    });
}

start();
