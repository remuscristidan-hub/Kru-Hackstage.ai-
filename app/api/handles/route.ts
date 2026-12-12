import { connection } from 'next/server'

import { fail, NO_STORE } from '@/lib/db/access'
import { handleProblem, slugifyName, suggestHandles } from '@/lib/db/handles'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

// GET /api/handles (contracte.md, Ghid §13): verifici un @username și primești
// variante libere. Merge și fără sesiune (ecranul de cont, înainte de cont).
//
// ?u=<username>: 200 { handle, available, reason, suggestions }.
//   handle = cum l-ar salva serverul (litere mici, fără spații la capete);
//   reason = null | 'handle_invalid' | 'handle_reserved' | 'handle_taken';
//   suggestions = până la 3 variante libere, doar când nu e disponibil.
// ?name=<numele tău>: 200 { suggestions }, până la 3 username-uri libere
//   făcute din nume („Ana Popescu” → ana.popescu, ana_popescu, ana.popescu.ro).
// 400 fără u și fără name.

export async function GET(request: Request) {
  await connection()

  const params = new URL(request.url).searchParams
  const u = params.get('u')
  const name = params.get('name')
  if (u === null && name === null) return fail(400, 'Send u or name.', 'invalid_query')

  // Propriul username e „liber” pentru tine (când îl schimbi).
  let ownId: string | undefined
  try {
    const { data } = await (await createClient()).auth.getClaims()
    ownId = data?.claims?.sub
  } catch {
    ownId = undefined
  }

  const admin = createAdminClient()

  if (u !== null) {
    const handle = u.trim().toLowerCase()
    const reason = await handleProblem(admin, handle, ownId)
    const suggestions =
      reason === null ? [] : await suggestHandles(admin, slugifyName(handle) || slugifyName(name ?? ''), ownId)
    return Response.json(
      { handle, available: reason === null, reason, suggestions },
      { status: 200, headers: NO_STORE },
    )
  }

  const suggestions = await suggestHandles(admin, slugifyName(name ?? ''), ownId)
  return Response.json({ suggestions }, { status: 200, headers: NO_STORE })
}
