import 'server-only'

import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

import type { Database } from './types'

// Clientul de server cu sesiunea fanului, citită din cookie-uri:
// Server Components, Server Actions și Route Handlers.
// Respectă RLS ca fanul. Pentru cine e fanul: `(await supabase.auth.getClaims()).data?.claims.sub`.
// Nu te baza pe getSession() pe server: nu revalidează token-ul.
// Se creează din nou la fiecare request; nu-l ține într-o variabilă globală.
export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            )
          } catch {
            // Apelat dintr-un Server Component, unde cookie-urile nu se pot scrie.
            // În Route Handlers și Server Actions scrierea merge.
          }
        },
      },
    },
  )
}
