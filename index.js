const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const pino = require('pino');
const express = require('express');
const app = express();
app.get('/', (req, res) => res.send('Zeno attivo!'));
app.listen(process.env.PORT || 3000);
const warns = {};
const muted = new Set();
const PHONE = '393716263185';
async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const sock = makeWASocket({ auth: state, logger: pino({ level: 'silent' }), printQRInTerminal: false });
  sock.ev.on('creds.update', saveCreds);
  if (!state.creds.registered) {
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(PHONE);
        console.log('CODICE COLLEGAMENTO: ' + code);
      } catch(e) { console.log('Errore codice: ' + e.message); }
    }, 3000);
  }
  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect } = update;
    if (connection === 'open') console.log('BOT PRONTO!');
    if (connection === 'close') { if (lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut) start(); }
  });
  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;
    const jid = msg.key.remoteJid;
    if (!jid.endsWith('@g.us')) return;
    const sender = msg.key.participant || msg.key.remoteJid;
    const testo = (msg.message.conversation || msg.message.extendedTextMessage?.text || '').trim();
    if (muted.has(sender)) { try { await sock.sendMessage(jid, { delete: msg.key }); } catch(e) {} return; }
    if (!testo.startsWith('.')) return;
    const meta = await sock.groupMetadata(jid);
    const isAdmin = meta.participants.find(p => p.id === sender)?.admin;
    if (!isAdmin) return;
    const ctx = msg.message.extendedTextMessage?.contextInfo;
    const target = ctx?.mentionedJid?.[0] || ctx?.participant;
    const parts = testo.slice(1).split(' ');
    const comando = parts[0].toLowerCase();
    const motivo = parts.slice(1).join(' ') || 'Nessun motivo';
    const nome = (id) => '@' + id.split('@')[0];
    if (comando === 'menu') { await sock.sendMessage(jid, { text: '📋 MENU ZENO 🤖\n\n👮 MODERAZIONE\n.warn @utente\n.unwarn @utente\n.warns @utente\n.ban @utente\n.kick @utente\n.muta @utente\n.smuta @utente\n.promuovi @utente\n.retrocedi @utente\n\n🔧 GRUPPO\n.chiudi\n.apri\n.link\n.tagall [testo]\n.hidetag [testo]\n\n🎮 GIOCHI\n.menugiochi' }); }
    else if (comando === 'menugiochi') { await sock.sendMessage(jid, { text: '🎮 MENU GIOCHI\n\n.dado\n.slot' }); }
    else if (comando === 'warn') {
      if (!target) return sock.sendMessage(jid, { text: 'Usa: .warn @utente motivo' });
      warns[target] = (warns[target] || 0) + 1;
      await sock.sendMessage(jid, { text: `⚠️ ${nome(target)} warn ${warns[target]}/3\nMotivo: ${motivo}`, mentions: [target] });
      if (warns[target] >= 3) { await sock.sendMessage(jid, { text: '3 warn, banno!' }); await sock.groupParticipantsUpdate(jid, [target], 'remove'); warns[target] = 0; }
    }
    else if (comando === 'unwarn') { if (!target) return; warns[target] = 0; await sock.sendMessage(jid, { text: `✅ Warn rimossi a ${nome(target)}`, mentions: [target] }); }
    else if (comando === 'warns') { if (!target) return; await sock.sendMessage(jid, { text: `${nome(target)} ha ${warns[target] || 0}/3 warn`, mentions: [target] }); }
    else if (comando === 'ban' || comando === 'kick') { if (!target) return sock.sendMessage(jid, { text: 'Usa: .ban @utente motivo' }); await sock.sendMessage(jid, { text: `🔨 ${nome(target)} rimosso.\nMotivo: ${motivo}`, mentions: [target] }); await sock.groupParticipantsUpdate(jid, [target], 'remove'); }
    else if (comando === 'muta' || comando === 'mute') { if (!target) return sock.sendMessage(jid, { text: 'Usa: .muta @utente' }); muted.add(target); await sock.sendMessage(jid, { text: `🔇 ${nome(target)} mutato. I suoi messaggi verranno cancellati.`, mentions: [target] }); }
    else if (comando === 'smuta' || comando === 'unmute') { if (!target) return sock.sendMessage(jid, { text: 'Usa: .smuta @utente' }); muted.delete(target); await sock.sendMessage(jid, { text: `🔊 ${nome(target)} smutato, ora può scrivere.`, mentions: [target] }); }
    else if (comando === 'promuovi') { if (!target) return; await sock.groupParticipantsUpdate(jid, [target], 'promote'); await sock.sendMessage(jid, { text: `👑 ${nome(target)} ora è admin!`, mentions: [target] }); }
    else if (comando === 'retrocedi') { if (!target) return; await sock.groupParticipantsUpdate(jid, [target], 'demote'); await sock.sendMessage(jid, { text: `⬇️ ${nome(target)} non è più admin`, mentions: [target] }); }
    else if (comando === 'chiudi') { await sock.groupSettingUpdate(jid, 'announcement'); await sock.sendMessage(jid, { text: '🔒 Gruppo chiuso, scrivono solo gli admin' }); }
    else if (comando === 'apri') { await sock.groupSettingUpdate(jid, 'not_announcement'); await sock.sendMessage(jid, { text: '🔓 Gruppo aperto, possono scrivere tutti' }); }
    else if (comando === 'link') { const code = await sock.groupInviteCode(jid); await sock.sendMessage(jid, { text: `🔗 Link gruppo:\nhttps://chat.whatsapp.com/${code}` }); }
    else if (comando === 'tagall') { const mentions = meta.participants.map(p => p.id); await sock.sendMessage(jid, { text: `📢 ${parts.slice(1).join(' ') || 'Attenzione!'}`, mentions }); }
    else if (comando === 'hidetag') { const mentions = meta.participants.map(p => p.id); await sock.sendMessage(jid, { text: parts.slice(1).join(' ') || '👋', mentions }); }
    else if (comando === 'dado') { await sock.sendMessage(jid, { text: `🎲 Hai tirato: ${Math.floor(Math.random()*6)+1}` }); }
    else if (comando === 'slot') { const e = ['🍒','🍋','🔔','⭐','💎']; const r = [e[Math.floor(Math.random()*5)], e[Math.floor(Math.random()*5)], e[Math.floor(Math.random()*5)]]; await sock.sendMessage(jid, { text: `🎰 ${r.join(' | ')}\n${r[0]===r[1] && r[1]===r[2] ? 'JACKPOT! 🎉' : 'Riprova!'}` }); }
  });
}
start();
