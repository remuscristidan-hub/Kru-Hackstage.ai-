import { connection } from 'next/server'

import { fail, NO_STORE, requireAccount } from '@/lib/db/access'

// GET /api/me/rewards (contracte.md, „Recompensele pe puncte”): portofelul fanului, catalogul și revendicările lui.
// Doar cu cont complet (requireAccount: 401, 403 account_required / artist_account).
// 200 {
//   wallet: { earned, spent, balance, welcome },  // earned = fan_points.points + welcome (20 la contul complet)
//   rewards: [{ id, title, description, kind, cost, stock, affordable }],  // doar cele active, în ordinea din catalog
//   redemptions: [{ id, code, status, cost, created_at, used_at, reward: { id, title, kind } }]  // cele mai noi primele
// }

export async function GET() {
  await connection()
  const access = await requireAccount()
  if (!access.ok) return access.response
  const { uid, admin } = access

  const [wallet, rewards, redemptions] = await Promise.all([
    admin.rpc('fan_wallet', { p_profile_id: uid }).single(),
    admin.from('point_rewards').select('id, title, description, kind, cost, stock').eq('active', true).order('sort'),
    admin
      .from('point_redemptions')
      .select('id, code, status, cost, created_at, used_at, point_rewards(id, title, kind)')
      .eq('profile_id', uid)
      .order('created_at', { ascending: false })
      .limit(50),
  ])
  if (wallet.error || rewards.error || redemptions.error) {
    console.error('GET /api/me/rewards: read failed', wallet.error?.code, rewards.error?.code, redemptions.error?.code)
    return fail(500, 'Could not load your rewards.')
  }
  const balance = wallet.data.balance ?? 0

  return Response.json(
    {
      wallet: { earned: wallet.data.earned ?? 0, spent: wallet.data.spent ?? 0, balance, welcome: wallet.data.welcome ?? 0 },
      rewards: rewards.data.map((r) => ({ ...r, affordable: balance >= r.cost && (r.stock === null || r.stock > 0) })),
      redemptions: redemptions.data.map(({ point_rewards: reward, ...r }) => ({ ...r, reward })),
    },
    { headers: NO_STORE },
  )
}
