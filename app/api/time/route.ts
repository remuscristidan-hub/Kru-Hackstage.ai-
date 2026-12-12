import { connection } from 'next/server'

// GET /api/time (contracte.md, „Ceasul comun”)
// Răspunde { server_ms }: ora serverului în milisecunde (epoch, UTC).
// Nu se cache-uiește nicăieri: connection() forțează răspunsul la fiecare
// request, iar header-ele opresc cache-ul din browser și din CDN-ul Vercel.
// Telefoanele o folosesc prin measureServerOffset() din lib/db/server-clock.ts.

export async function GET() {
  await connection()
  return Response.json(
    { server_ms: Date.now() },
    {
      headers: {
        'Cache-Control': 'no-store, max-age=0',
        'CDN-Cache-Control': 'no-store',
        'Vercel-CDN-Cache-Control': 'no-store',
      },
    },
  )
}
