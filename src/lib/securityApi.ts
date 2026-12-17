const ATTEMPTS_STORAGE_KEY = 'islom_ota_sec_attempts_v1';
const INITIAL_ADMIN_PASSCODE = '5555';
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 60_000;

interface AttemptRecord {
  failures: number;
  lockedUntil: number;
}

function readAttemptStore(): Record<string, AttemptRecord> {
  try {
    const raw = localStorage.getItem(ATTEMPTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, AttemptRecord>) : {};
  } catch {
    return {};
  }
}

function writeAttemptStore(store: Record<string, AttemptRecord>): void {
  try {
    localStorage.setItem(ATTEMPTS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota issues for attempt tracking
  }
}

function checkRateLimit(key: string): number {
  const store = readAttemptStore();
  const record = store[key];
  if (!record) return 0;
  const now = Date.now();
  if (record.lockedUntil > now) {
    return Math.ceil((record.lockedUntil - now) / 1000);
  }
  if (record.lockedUntil > 0 && record.lockedUntil <= now) {
    delete store[key];
    writeAttemptStore(store);
  }
  return 0;
}

function recordFailure(key: string): { remainingAttempts: number; lockedOutSeconds: number } {
  const store = readAttemptStore();
  const current = store[key] || { failures: 0, lockedUntil: 0 };
  const failures = current.failures + 1;
  if (failures >= MAX_ATTEMPTS) {
    const lockedUntil = Date.now() + LOCKOUT_MS;
    store[key] = { failures, lockedUntil };
    writeAttemptStore(store);
    return { remainingAttempts: 0, lockedOutSeconds: Math.ceil(LOCKOUT_MS / 1000) };
  }
  store[key] = { failures, lockedUntil: 0 };
  writeAttemptStore(store);
  return { remainingAttempts: MAX_ATTEMPTS - failures, lockedOutSeconds: 0 };
}

function clearFailures(key: string): void {
  const store = readAttemptStore();
  if (key in store) {
    delete store[key];
    writeAttemptStore(store);
  }
}

function constantTimeEqual(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

function generateSaltHex(bytesLen = 16): string {
  const arr = new Uint8Array(bytesLen);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytesLen; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

// Pure-TS SHA-256 fallback in case subtle crypto is unavailable on insecure origins
const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256HexFallback(input: string): string {
  const utf8 = new TextEncoder().encode(input);
  const bitLen = utf8.length * 8;
  const paddedLen = Math.ceil((utf8.length + 9) / 64) * 64;
  const buf = new Uint8Array(paddedLen);
  buf.set(utf8);
  buf[utf8.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000) >>> 0, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);
  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
}

async function derivePbkdf2Hex(password: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const bits = await window.crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(salt),
      iterations: 60000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return `pbkdf2$${bytesToHex(new Uint8Array(bits))}`;
}

function deriveFallbackHex(password: string, salt: string): string {
  let acc = `${salt}:${password}`;
  for (let i = 0; i < 64; i++) {
    acc = sha256HexFallback(`${acc}:${salt}:${i}`);
  }
  return `sha256$${acc}`;
}

async function computeSaltedHash(
  password: string,
  salt: string,
  mode?: 'pbkdf2' | 'sha256'
): Promise<string> {
  const canUseWebCrypto =
    typeof window !== 'undefined' &&
    Boolean(window.crypto?.subtle) &&
    mode !== 'sha256';

  if (canUseWebCrypto) {
    try {
      return await derivePbkdf2Hex(password, salt);
    } catch {
      return deriveFallbackHex(password, salt);
    }
  }
  return deriveFallbackHex(password, salt);
}

export async function verifyInitialAdminPasscode(passcode: string): Promise<{
  valid: boolean;
  remainingAttempts?: number;
  lockedOutSeconds?: number;
  error?: string;
}> {
  if (typeof passcode !== 'string' || passcode.length === 0 || passcode.length > 64) {
    return { valid: false, error: 'Parol formati noto‘g‘ri.' };
  }

  const rateKey = 'init_admin';
  const lockedOutSeconds = checkRateLimit(rateKey);
  if (lockedOutSeconds > 0) {
    return {
      valid: false,
      lockedOutSeconds,
      error: `Ko‘p noto‘g‘ri urinish. ${lockedOutSeconds} soniyadan keyin qayta urining.`,
    };
  }

  const valid = constantTimeEqual(passcode.trim(), INITIAL_ADMIN_PASSCODE);
  if (!valid) {
    const res = recordFailure(rateKey);
    return {
      valid: false,
      remainingAttempts: res.remainingAttempts,
      lockedOutSeconds: res.lockedOutSeconds,
    };
  }

  clearFailures(rateKey);
  return { valid: true };
}

export async function hashPasswordLocally(password: string): Promise<{
  hash: string;
  salt: string;
}> {
  if (typeof password !== 'string' || password.length < 4 || password.length > 128) {
    throw new Error('Parol kamida 4 ta belgidan iborat bo‘lishi kerak.');
  }
  const salt = generateSaltHex(16);
  const hash = await computeSaltedHash(password, salt);
  return { hash, salt };
}

export async function verifyPasswordLocally(
  password: string,
  hash: string,
  salt: string,
  accountKey: string
): Promise<{
  valid: boolean;
  remainingAttempts?: number;
  lockedOutSeconds?: number;
  error?: string;
}> {
  if (
    typeof password !== 'string' ||
    typeof hash !== 'string' ||
    typeof salt !== 'string' ||
    !password ||
    !hash ||
    !salt
  ) {
    return { valid: false, error: 'Parol ma’lumotlari noto‘g‘ri.' };
  }

  const rateKey = `pwd:${accountKey}`;
  const lockedOutSeconds = checkRateLimit(rateKey);
  if (lockedOutSeconds > 0) {
    return {
      valid: false,
      lockedOutSeconds,
      error: `Ko‘p noto‘g‘ri urinish. ${lockedOutSeconds} soniyadan keyin qayta urining.`,
    };
  }

  const mode = hash.startsWith('sha256$') ? 'sha256' : 'pbkdf2';
  const computed = await computeSaltedHash(password, salt, mode);
  const valid = constantTimeEqual(computed, hash);

  if (!valid) {
    const res = recordFailure(rateKey);
    return {
      valid: false,
      remainingAttempts: res.remainingAttempts,
      lockedOutSeconds: res.lockedOutSeconds,
    };
  }

  clearFailures(rateKey);
  return { valid: true };
}
