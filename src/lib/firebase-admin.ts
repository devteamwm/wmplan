import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface VerifiedFirebaseToken {
  uid: string;
  sub: string;
  aud: string;
  iss: string;
  iat: number;
  exp: number;
  auth_time?: number;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

let certCache: CertCache | null = null;

function resolveFirebaseProjectId(): string {
  const envId =
    process.env['FIREBASE_PROJECT_ID']?.trim() ||
    process.env['GOOGLE_CLOUD_PROJECT']?.trim();
  if (envId) return envId;

  const candidatePaths = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    new URL('../../firebase-applet-config.json', import.meta.url),
  ];

  for (const candidate of candidatePaths) {
    try {
      const raw = fs.readFileSync(candidate, 'utf8');
      const parsed = JSON.parse(raw) as { projectId?: string };
      if (parsed.projectId) return parsed.projectId;
    } catch {
      // Try next candidate path
    }
  }

  // Public Firebase project identifier from firebase-applet-config.json (non-secret)
  return 'cogent-bridge-8ghtt';
}

const FIREBASE_PROJECT_ID = resolveFirebaseProjectId();

function decodeBase64UrlToBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padding = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + padding, 'base64');
}

function parseJwtSegment<T>(segment: string): T {
  const raw = decodeBase64UrlToBuffer(segment).toString('utf8');
  return JSON.parse(raw) as T;
}

async function fetchGooglePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && certCache && certCache.expiresAt > now) {
    return certCache.certs;
  }

  const response = await fetch(GOOGLE_CERTS_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Gagal memuat sertifikat publik Firebase (HTTP ${response.status}).`);
  }

  const certs = (await response.json()) as Record<string, string>;
  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  certCache = {
    certs,
    expiresAt: now + Math.max(60, maxAgeSec) * 1000,
  };
  return certs;
}

/**
 * Verifies a Firebase Authentication ID token (RS256) strictly according to
 * Google's Firebase ID token verification specification using Node built-in crypto.
 * Avoids firebase-admin -> jwks-rsa -> jose ERR_REQUIRE_ESM crashes on Vercel Node runtimes.
 */
export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseToken> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Format token Firebase tidak valid.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = parseJwtSegment<{ alg?: string; kid?: string }>(headerB64);

  if (header.alg !== 'RS256' || !header.kid || typeof header.kid !== 'string') {
    throw new Error('Header token Firebase tidak valid.');
  }

  let certs = await fetchGooglePublicCerts(false);
  let certPem = certs[header.kid];
  if (!certPem) {
    certs = await fetchGooglePublicCerts(true);
    certPem = certs[header.kid];
  }
  if (!certPem) {
    throw new Error('Kunci penandatanganan token Firebase tidak ditemukan.');
  }

  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
  const signature = decodeBase64UrlToBuffer(signatureB64);
  const isSignatureValid = crypto.verify('RSA-SHA256', signingInput, certPem, signature);
  if (!isSignatureValid) {
    throw new Error('Tanda tangan token Firebase tidak valid.');
  }

  const payload = parseJwtSegment<Partial<VerifiedFirebaseToken>>(payloadB64);
  const nowSec = Math.floor(Date.now() / 1000);
  const clockSkewSec = 300;

  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Token Firebase telah kedaluwarsa.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + clockSkewSec) {
    throw new Error('Waktu penerbitan token Firebase tidak valid.');
  }
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + clockSkewSec) {
    throw new Error('Waktu autentikasi token Firebase tidak valid.');
  }
  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Audience token Firebase tidak sesuai dengan proyek aplikasi.');
  }
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
    throw new Error('Issuer token Firebase tidak valid.');
  }
  if (typeof payload.sub !== 'string' || !payload.sub.trim() || payload.sub.length > 128) {
    throw new Error('Subject token Firebase tidak valid.');
  }

  return {
    uid: payload.sub,
    sub: payload.sub,
    aud: payload.aud,
    iss: payload.iss,
    iat: payload.iat,
    exp: payload.exp,
    auth_time: payload.auth_time,
    email: typeof payload.email === 'string' ? payload.email : undefined,
    email_verified: typeof payload.email_verified === 'boolean' ? payload.email_verified : undefined,
    name: typeof payload.name === 'string' ? payload.name : undefined,
    picture: typeof payload.picture === 'string' ? payload.picture : undefined,
  };
}

export const adminAuth = {
  verifyIdToken: verifyFirebaseIdToken,
};
