import express, { type Request, type Response, type NextFunction } from 'express';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as {
  projectId: string;
};

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

interface AuthenticatedRequest extends Request {
  user?: VerifiedUser;
}

// Cache Google's public x509 certificates for Firebase Auth ID token verification
let cachedCerts: Record<string, string> = {};
let certsExpireAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpireAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }

  const response = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!response.ok) {
    throw new Error('Failed to fetch Firebase public certificates');
  }

  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  cachedCerts = (await response.json()) as Record<string, string>;
  certsExpireAt = now + maxAgeSeconds * 1000;
  return cachedCerts;
}

function decodeBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4;
  const padded = pad ? normalized + '='.repeat(4 - pad) : normalized;
  return Buffer.from(padded, 'base64');
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedUser> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid token format');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf-8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf-8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported JWT algorithm');
  }

  const certs = await getFirebasePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Unknown signing key');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signature = decodeBase64Url(signatureB64);
  const isValidSig = verifier.verify(certPem, signature);
  if (!isValidSig) {
    throw new Error('Invalid token signature');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${firebaseConfig.projectId}`;

  if (payload.aud !== firebaseConfig.projectId) {
    throw new Error('Invalid token audience');
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error('Invalid token issuer');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Missing token subject');
  }
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Token expired');
  }
  if (!payload.iat || payload.iat > nowSec + 300) {
    throw new Error('Token issued in the future');
  }
  if (!payload.email || payload.email_verified !== true) {
    throw new Error('Verified email required');
  }

  return {
    uid: payload.sub,
    email: payload.email,
    emailVerified: true,
  };
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autentifikatsiya talab qilinadi.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  try {
    req.user = await verifyFirebaseIdToken(token);
    next();
  } catch {
    res.status(401).json({ error: 'Sessiya yaroqsiz yoki muddati tugagan.' });
  }
}

// In-memory brute-force rate limiter keyed by uid + accountKey
interface AttemptState {
  failures: number;
  lockedUntil: number;
}
const attemptStore = new Map<string, AttemptState>();
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 60_000;

function checkRateLimit(key: string): number {
  const record = attemptStore.get(key);
  if (!record) return 0;
  const now = Date.now();
  if (record.lockedUntil > now) {
    return Math.ceil((record.lockedUntil - now) / 1000);
  }
  if (record.lockedUntil > 0 && record.lockedUntil <= now) {
    attemptStore.delete(key);
  }
  return 0;
}

function recordFailure(key: string): { remainingAttempts: number; lockedOutSeconds: number } {
  const current = attemptStore.get(key) || { failures: 0, lockedUntil: 0 };
  const failures = current.failures + 1;
  if (failures >= MAX_ATTEMPTS) {
    const lockedUntil = Date.now() + LOCKOUT_MS;
    attemptStore.set(key, { failures, lockedUntil });
    return { remainingAttempts: 0, lockedOutSeconds: Math.ceil(LOCKOUT_MS / 1000) };
  }
  attemptStore.set(key, { failures, lockedUntil: 0 });
  return { remainingAttempts: MAX_ATTEMPTS - failures, lockedOutSeconds: 0 };
}

function clearFailures(key: string): void {
  attemptStore.delete(key);
}

function constantTimeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Security API routes
  app.post(
    '/api/security/verify-initial-admin',
    requireFirebaseAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const { passcode } = req.body as { passcode?: unknown };
      if (typeof passcode !== 'string' || passcode.length === 0 || passcode.length > 64) {
        res.status(400).json({ error: 'Parol formati noto‘g‘ri.' });
        return;
      }

      const rateKey = `init_admin:${req.user?.uid ?? 'anon'}`;
      const lockedOutSeconds = checkRateLimit(rateKey);
      if (lockedOutSeconds > 0) {
        res.status(429).json({
          valid: false,
          lockedOutSeconds,
          error: `Ko‘p noto‘g‘ri urinish. ${lockedOutSeconds} soniyadan keyin qayta urining.`,
        });
        return;
      }

      const configuredInit = process.env.ADMIN_INIT_PASSCODE?.trim() || '5555';
      const valid = constantTimeCompareStrings(passcode, configuredInit);

      if (!valid) {
        const result = recordFailure(rateKey);
        res.json({
          valid: false,
          remainingAttempts: result.remainingAttempts,
          lockedOutSeconds: result.lockedOutSeconds,
        });
        return;
      }

      clearFailures(rateKey);
      res.json({ valid: true });
    }
  );

  app.post(
    '/api/security/hash-password',
    requireFirebaseAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const { password } = req.body as { password?: unknown };
      if (typeof password !== 'string' || password.length < 4 || password.length > 128) {
        res.status(400).json({ error: 'Parol kamida 4 ta belgidan iborat bo‘lishi kerak.' });
        return;
      }

      const salt = crypto.randomBytes(16).toString('hex');
      const derivedKey = crypto.scryptSync(password, salt, 64).toString('hex');
      res.json({ hash: derivedKey, salt });
    }
  );

  app.post(
    '/api/security/verify-password',
    requireFirebaseAuth,
    (req: AuthenticatedRequest, res: Response) => {
      const { password, hash, salt, accountKey } = req.body as {
        password?: unknown;
        hash?: unknown;
        salt?: unknown;
        accountKey?: unknown;
      };

      if (
        typeof password !== 'string' ||
        typeof hash !== 'string' ||
        typeof salt !== 'string' ||
        typeof accountKey !== 'string' ||
        password.length === 0 ||
        password.length > 128 ||
        hash.length < 32 ||
        salt.length < 16 ||
        accountKey.length === 0 ||
        accountKey.length > 128
      ) {
        res.status(400).json({ error: 'So‘rov ma’lumotlari noto‘g‘ri.' });
        return;
      }

      const rateKey = `pwd:${req.user?.uid ?? 'anon'}:${accountKey}`;
      const lockedOutSeconds = checkRateLimit(rateKey);
      if (lockedOutSeconds > 0) {
        res.status(429).json({
          valid: false,
          lockedOutSeconds,
          error: `Ko‘p noto‘g‘ri urinish. ${lockedOutSeconds} soniyadan keyin qayta urining.`,
        });
        return;
      }

      try {
        const expectedBuf = Buffer.from(hash, 'hex');
        const derivedBuf = crypto.scryptSync(password, salt, 64);
        const valid =
          expectedBuf.length === derivedBuf.length &&
          crypto.timingSafeEqual(expectedBuf, derivedBuf);

        if (!valid) {
          const result = recordFailure(rateKey);
          res.json({
            valid: false,
            remainingAttempts: result.remainingAttempts,
            lockedOutSeconds: result.lockedOutSeconds,
          });
          return;
        }

        clearFailures(rateKey);
        res.json({ valid: true });
      } catch {
        res.status(400).json({ valid: false, error: 'Parolni tekshirib bo‘lmadi.' });
      }
    }
  );

  const httpServer = http.createServer(app);

  // Vite middleware in development, static assets in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: null,
        ws: { server: httpServer },
        allowedHosts: ['.run.app', 'localhost', '127.0.0.1'],
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`ISLOM OTA POS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
