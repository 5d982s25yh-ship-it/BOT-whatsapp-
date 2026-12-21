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

    // CODICE DI COLLEGAMENTO - solo se non è ancora collegato
    if (!sock.authState.creds.registered) {
        setTimeout(async () => {
            try {
                const code = await sock.requestPairingCode("393716263185");
                console.log("CODICE COLLEGAMENTO:", code);
            } catch (e) {
                console.log("Errore codice:", e.message);
            }
        }, 5000);
    }

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('Connessione chiusa...', shouldReconnect);
            // Riavvia SOLO se era già collegato prima, se no aspetta il codice
            if (shouldReconnect && sock.authState.creds.registered) {
                console.log('Riavvio tra 5 secondi...');
                setTimeout(() => start(), 5000);
            } else {
                console.log('Aspetto il codice, NON riavvio!');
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
