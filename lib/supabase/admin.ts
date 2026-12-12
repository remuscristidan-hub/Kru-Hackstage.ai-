import 'server-only'

import { createClient } from '@supabase/supabase-js'

import type { Database } from './types'

// Clientul de server cu SUPABASE_SECRET_KEY: ocolește RLS.
// Doar în rutele API (app/api/**) și în worker-ul AI, niciodată în browser.
// `server-only` oprește build-ul dacă cineva îl importă într-un Client Component.
// Scrie în drops, drop_clips, drop_edits, face broadcast și semnează upload-urile.
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const secretKey = process.env.SUPABASE_SECRET_KEY

  if (!url || !secretKey) {
    throw new Error(
      'Lipsesc NEXT_PUBLIC_SUPABASE_URL sau SUPABASE_SECRET_KEY (în .env.local sau pe Vercel).',
    )
  }

  return createClient<Database>(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}
