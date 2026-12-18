import { createClient } from '@supabase/supabase-js';

export const SUPPORT_FILES_BUCKET =
  process.env['SUPPORT_FILES_BUCKET']?.trim() || 'wmplan-support-files';

let client: ReturnType<typeof createClient> | null = null;

export async function getSupportFilesStorage() {
  const url = process.env['SUPABASE_URL']?.trim();
  const serviceRoleKey = process.env['SUPABASE_SERVICE_ROLE_KEY']?.trim();
  if (!url || !serviceRoleKey) {
    throw new Error(
      'Lampiran belum dikonfigurasi. Atur SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di environment server.',
    );
  }

  client ??= createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: bucket, error } = await client.storage.getBucket(SUPPORT_FILES_BUCKET);
  if (error || !bucket) {
    throw new Error(
      `Lampiran belum dikonfigurasi. Buat bucket privat "${SUPPORT_FILES_BUCKET}" di Supabase Storage.`,
    );
  }
  if (bucket.public) {
    throw new Error(
      `Lampiran belum dikonfigurasi. Bucket "${SUPPORT_FILES_BUCKET}" harus disetel privat.`,
    );
  }
  return client.storage.from(SUPPORT_FILES_BUCKET);
}
