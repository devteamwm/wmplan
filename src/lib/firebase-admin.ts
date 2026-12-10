import fs from 'fs';
import path from 'path';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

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

const adminApp = getApps().length
  ? getApp()
  : initializeApp({
      projectId: resolveFirebaseProjectId(),
    });

export const adminAuth = getAuth(adminApp);
