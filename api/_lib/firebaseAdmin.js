import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const admin = require('firebase-admin');

function buildCredential() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    const parsed = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
    if (parsed.private_key) {
      parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
    }
    return admin.credential.cert(parsed);
  }

  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const rawKey = process.env.FIREBASE_PRIVATE_KEY;

  if (!projectId || !clientEmail || !rawKey) {
    throw new Error('Firebase Admin credentials missing in environment variables.');
  }

  const privateKey = rawKey.replace(/^"|"$/g, '').replace(/\\n/g, '\n');

  return admin.credential.cert({
    projectId,
    clientEmail,
    privateKey,
  });
}

let initError = null;

function initIfNeeded() {
  if (!admin.apps.length) {
    try {
      admin.initializeApp({
        credential: buildCredential(),
      });
      initError = null;
    } catch (err) {
      initError = err;
      throw err;
    }
  }
}

export function ensureAdminReady() {
  initIfNeeded();
  if (initError) {
    throw new Error(`Firebase Admin Init Failed: ${initError.message}`);
  }
}

export const adminAuth = new Proxy({}, {
  get(_, prop) {
    ensureAdminReady();
    const authInstance = admin.auth();
    const value = authInstance[prop];
    return typeof value === 'function' ? value.bind(authInstance) : value;
  },
});

export const adminDb = new Proxy({}, {
  get(_, prop) {
    ensureAdminReady();
    const dbInstance = admin.firestore();
    const value = dbInstance[prop];
    return typeof value === 'function' ? value.bind(dbInstance) : value;
  },
});

export const FieldValue = admin.firestore.FieldValue;
export const Timestamp = admin.firestore.Timestamp;

export async function authenticate(req) {
  ensureAdminReady();
  const header = req.headers.authorization || '';
  const match = header.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    const error = new Error('Authentication required');
    error.status = 401;
    throw error;
  }

  try {
    return await admin.auth().verifyIdToken(match[1]);
  } catch {
    const error = new Error('Invalid or expired login token');
    error.status = 401;
    throw error;
  }
}

export function setCors(req, res) {
  const origin = req.headers.origin || '';
  const allowed = [
    'https://alxbharat.vercel.app',
    'capacitor://localhost',
    'http://localhost',
    'https://localhost',
  ];

  if (allowed.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  } else {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return true;
  }

  return false;
}
