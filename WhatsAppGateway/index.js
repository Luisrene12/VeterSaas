const express = require('express');
const fs = require('fs');
const path = require('path');
const pino = require('pino');
const QRCode = require('qrcode');
const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
} = require('@whiskeysockets/baileys');

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3001;
const SESSIONS_DIR = process.env.SESSIONS_DIR || path.join(__dirname, 'sessions');
const GATEWAY_SECRET = process.env.GATEWAY_SECRET || '';

if (!fs.existsSync(SESSIONS_DIR)) {
  fs.mkdirSync(SESSIONS_DIR, { recursive: true });
}

// Middlewares de autenticación interna opcional
app.use((req, res, next) => {
  if (req.path === '/health') return next();
  if (GATEWAY_SECRET && req.headers['x-gateway-secret'] !== GATEWAY_SECRET) {
    return res.status(401).json({ message: 'Unauthorized gateway request' });
  }
  next();
});

/** @type {Map<string, { sock: any, status: string, qr: string|null, connected_phone: string|null, push_name: string|null, last_error: string|null, reconnectTimer: any }>} */
const sessions = new Map();

function sanitizeKey(key) {
  return String(key || '').replace(/[^a-zA-Z0-9_-]/g, '');
}

function getSessionDir(key) {
  return path.join(SESSIONS_DIR, sanitizeKey(key));
}

function getOrInitState(key) {
  if (!sessions.has(key)) {
    sessions.set(key, {
      sock: null,
      status: 'disconnected',
      qr: null,
      connected_phone: null,
      push_name: null,
      last_error: null,
      reconnectTimer: null,
    });
  }
  return sessions.get(key);
}

function extractPhoneFromJid(jid) {
  if (!jid) return null;
  return String(jid).split('@')[0].split(':')[0];
}

function formatBoliviaPhone(raw) {
  let digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  // Número móvil/fijo local de Bolivia de 8 dígitos (ej. 63583775 o 71234567)
  if (digits.length === 8) {
    digits = '591' + digits;
  }
  return digits;
}

async function startSession(rawKey) {
  const key = sanitizeKey(rawKey);
  if (!key) throw new Error('Invalid session key');

  const entry = getOrInitState(key);
  if (entry.reconnectTimer) {
    clearTimeout(entry.reconnectTimer);
    entry.reconnectTimer = null;
  }

  // Si ya está conectado y el socket sigue activo, reutilizar
  if (entry.sock && entry.status === 'connected') {
    return entry;
  }

  // Cerrar socket previo si existiera antes de abrir uno nuevo
  if (entry.sock) {
    try {
      entry.sock.ev.removeAllListeners();
      entry.sock.end();
    } catch (_) {}
    entry.sock = null;
  }

  const sessionDir = getSessionDir(key);
  if (!fs.existsSync(sessionDir)) {
    fs.mkdirSync(sessionDir, { recursive: true });
  }

  entry.status = 'connecting';
  entry.last_error = null;

  const { state, saveCreds } = await useMultiFileAuthState(sessionDir);

  let version;
  try {
    const latest = await fetchLatestBaileysVersion();
    version = latest.version;
  } catch (_) {
    version = [2, 3000, 1015901307];
  }

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    browser: ['VetSaaS', 'Chrome', '124.0.0'],
    syncFullHistory: false,
    markOnlineOnConnect: false,
    printQRInTerminal: false,
  });

  entry.sock = sock;

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      try {
        entry.qr = await QRCode.toDataURL(qr, { width: 320, margin: 2 });
        entry.status = 'qr';
        entry.last_error = null;
      } catch (err) {
        entry.last_error = 'No se pudo generar la imagen QR';
      }
    }

    if (connection === 'open') {
      entry.status = 'connected';
      entry.qr = null;
      entry.connected_phone = extractPhoneFromJid(sock.user?.id);
      entry.push_name = sock.user?.name || null;
      entry.last_error = null;
      console.log(`[${key}] Conectado a WhatsApp: +${entry.connected_phone}`);
    }

    if (connection === 'close') {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const reason = lastDisconnect?.error?.message || 'Conexión cerrada';
      const isLoggedOut = statusCode === DisconnectReason.loggedOut || statusCode === 401;

      console.log(`[${key}] Conexión cerrada (code=${statusCode}): ${reason}`);

      entry.sock = null;

      if (isLoggedOut) {
        entry.status = 'disconnected';
        entry.qr = null;
        entry.connected_phone = null;
        entry.push_name = null;
        entry.last_error = 'Sesión cerrada desde el celular';
        try {
          fs.rmSync(sessionDir, { recursive: true, force: true });
        } catch (_) {}
      } else {
        // Reconexión automática (incluye código 515 restartRequired tras escanear QR)
        entry.status = 'connecting';
        entry.reconnectTimer = setTimeout(() => {
          startSession(key).catch((e) => {
            entry.status = 'disconnected';
            entry.last_error = e.message;
          });
        }, 1500);
      }
    }
  });

  return entry;
}

function serializeState(key, entry) {
  return {
    session_key: key,
    status: entry.status,
    qr: entry.qr,
    connected_phone: entry.connected_phone,
    push_name: entry.push_name,
    last_error: entry.last_error,
  };
}

app.get('/health', (_req, res) => {
  res.json({ ok: true, active_sessions: sessions.size });
});

app.get('/sessions/:key/status', (req, res) => {
  const key = sanitizeKey(req.params.key);
  const entry = getOrInitState(key);
  res.json(serializeState(key, entry));
});

app.post('/sessions/:key/connect', async (req, res) => {
  const key = sanitizeKey(req.params.key);
  if (!key) return res.status(400).json({ message: 'Invalid session key' });

  try {
    const entry = await startSession(key);

    // Esperar brevemente hasta que salga el QR o conecte (máx ~3.5s) para devolverlo en la primera llamada
    const deadline = Date.now() + 3500;
    while (entry.status === 'connecting' && !entry.qr && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 250));
    }

    res.json(serializeState(key, entry));
  } catch (err) {
    res.status(500).json({ message: err.message || 'Error iniciando sesión WhatsApp' });
  }
});

app.post('/sessions/:key/disconnect', async (req, res) => {
  const key = sanitizeKey(req.params.key);
  const entry = getOrInitState(key);

  if (entry.reconnectTimer) {
    clearTimeout(entry.reconnectTimer);
    entry.reconnectTimer = null;
  }

  if (entry.sock) {
    try {
      await entry.sock.logout();
    } catch (_) {
      try { entry.sock.end(); } catch (_) {}
    }
    entry.sock = null;
  }

  entry.status = 'disconnected';
  entry.qr = null;
  entry.connected_phone = null;
  entry.push_name = null;
  entry.last_error = null;

  try {
    fs.rmSync(getSessionDir(key), { recursive: true, force: true });
  } catch (_) {}

  res.json(serializeState(key, entry));
});

app.post('/sessions/:key/send', async (req, res) => {
  const key = sanitizeKey(req.params.key);
  const entry = getOrInitState(key);

  if (entry.status !== 'connected' || !entry.sock) {
    return res.status(422).json({
      message: 'WhatsApp no está vinculado. Escanea el código QR primero.',
    });
  }

  const formattedPhone = formatBoliviaPhone(req.body?.phone);
  const message = String(req.body?.message || '').trim();

  if (!formattedPhone || formattedPhone.length < 8) {
    return res.status(422).json({ message: 'Número de teléfono inválido.' });
  }
  if (!message) {
    return res.status(422).json({ message: 'El mensaje no puede estar vacío.' });
  }

  try {
    // Verificar si el número existe en WhatsApp para obtener el JID exacto
    let targetJid = `${formattedPhone}@s.whatsapp.net`;
    try {
      const [check] = await entry.sock.onWhatsApp(formattedPhone);
      if (check && check.exists === false) {
        return res.status(422).json({
          message: `El número +${formattedPhone} no tiene cuenta de WhatsApp activa.`,
        });
      }
      if (check?.jid) {
        targetJid = check.jid;
      }
    } catch (_) {
      // Si onWhatsApp falla transitoriamente, intentamos envío directo con targetJid
    }

    const result = await entry.sock.sendMessage(targetJid, { text: message });
    res.json({
      ok: true,
      phone: formattedPhone,
      jid: targetJid,
      message_id: result?.key?.id || null,
    });
  } catch (err) {
    res.status(500).json({
      message: `Error enviando por WhatsApp: ${err.message || 'desconocido'}`,
    });
  }
});

// Al iniciar el contenedor, restaurar sesiones que ya tengan credenciales guardadas
function restoreSavedSessions() {
  try {
    const dirs = fs.readdirSync(SESSIONS_DIR, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);

    for (const key of dirs) {
      const credsFile = path.join(SESSIONS_DIR, key, 'creds.json');
      if (fs.existsSync(credsFile)) {
        console.log(`[${key}] Restaurando sesión guardada...`);
        startSession(key).catch((e) => console.error(`[${key}] Error al restaurar:`, e.message));
      }
    }
  } catch (e) {
    console.error('Error leyendo directorio de sesiones:', e.message);
  }
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`VetSaaS WhatsApp Gateway escuchando en puerto ${PORT}`);
  restoreSavedSessions();
});
