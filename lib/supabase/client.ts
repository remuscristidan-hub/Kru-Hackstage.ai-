import { createBrowserClient } from '@supabase/ssr'

import type { Database } from './types'

// Clientul din browser (Client Components). Folosește cheia publishable.
// Sesiunea fanului (sign-in anonim) stă în cookie-uri, așa că o văd și
// rutele API prin lib/supabase/server.ts.
// createBrowserClient întoarce mereu aceeași instanță.
export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  )
}
