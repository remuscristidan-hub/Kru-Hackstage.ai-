import { fail, NO_STORE, requireAccount, UUID_RE } from '@/lib/db/access'

// POST /api/rewards/[id]/redeem (contracte.md, „Recompensele pe puncte”): fanul își schimbă punctele pe recompensă.
// Doar cu cont complet. Totul se face într-o tranzacție în redeem_reward (lock pe fan, stoc, sold, 5 pe zi).
// 201 { redemption_id, code, balance }: codul KRU-XXXX-XXXX se arată la stand; balance = punctele rămase.
// 400 id greșit, 404 reward_not_found, 409 not_enough_points / out_of_stock / daily_limit, 401/403 ca requireAccount.

const CONFLICTS: Record<string, string> = {
  not_enough_points: 'Not enough points for this one yet.',
  out_of_stock: 'This reward is gone.',
  daily_limit: 'You can claim 5 rewards a day. Come back tomorrow.',
}

export async function POST(_request: Request, ctx: RouteContext<'/api/rewards/[id]/redeem'>) {
  const { id } = await ctx.params
  if (!UUID_RE.test(id)) return fail(400, 'Reward id must be a uuid.')
  const access = await requireAccount()
  if (!access.ok) return access.response
  const { uid, admin } = access

  const { data, error } = await admin.rpc('redeem_reward', { p_profile_id: uid, p_reward_id: id }).single()
  if (error) {
    if (error.code === 'P0002') return fail(404, 'This reward is not available.', 'reward_not_found')
    if (error.code === '23514' && error.message in CONFLICTS) return fail(409, CONFLICTS[error.message], error.message)
    console.error('POST /api/rewards/[id]/redeem: redeem_reward failed', error.code, error.message)
    return fail(500, 'Could not claim the reward.')
  }
  return Response.json(
    { redemption_id: data.redemption_id, code: data.redemption_code, balance: data.points_left },
    { status: 201, headers: NO_STORE },
  )
}
