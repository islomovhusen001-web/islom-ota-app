import { auth } from './firebase';

async function getAuthHeaders(): Promise<HeadersInit> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Avval bulutli tizimga kiring.');
  }
  const token = await user.getIdToken();
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
}

export async function verifyInitialAdminPasscode(passcode: string): Promise<{
  valid: boolean;
  remainingAttempts?: number;
  lockedOutSeconds?: number;
  error?: string;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/security/verify-initial-admin', {
    method: 'POST',
    headers,
    body: JSON.stringify({ passcode }),
  });
  return res.json();
}

export async function hashPasswordOnServer(password: string): Promise<{
  hash: string;
  salt: string;
}> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/security/hash-password', {
    method: 'POST',
    headers,
    body: JSON.stringify({ password }),
  });
  const data = (await res.json()) as { hash?: string; salt?: string; error?: string };
  if (!res.ok || !data.hash || !data.salt) {
    throw new Error(data.error || 'Parolni shifrlashda xatolik yuz berdi.');
  }
  return { hash: data.hash, salt: data.salt };
}

export async function verifyPasswordOnServer(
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
  const headers = await getAuthHeaders();
  const res = await fetch('/api/security/verify-password', {
    method: 'POST',
    headers,
    body: JSON.stringify({ password, hash, salt, accountKey }),
  });
  return res.json();
}
