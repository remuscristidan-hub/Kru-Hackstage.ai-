import { connection } from 'next/server'

import { fail, NO_STORE, PHOTO_EXPIRES_IN, signPaths } from '@/lib/db/access'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

// GET /api/me/export (contracte.md, tabelul API): fanul își descarcă tot ce
// păstrăm despre el, ca fișier JSON (dreptul de acces, GDPR art. 15 și 20).
// Merge pentru orice sesiune, anonimă sau cont; getUser() întreabă Auth, deci
// o sesiune închisă dă 401.
//   200 fișier kru-my-data-YYYY-MM-DD.json: contul (inclusiv emailul, e al lui),
//   profilul, squad-urile, solo, mesajele, clipurile, memories (și cele încă
//   blocate), punctele de întâlnire puse de el, pozele din squad și pentru
//   prieteni, prieteniile, artiștii pe care îi urmărește, recompensele revendicate. Fișierele (poza, clipurile, pozele) au linkuri
//   semnate de 10 minute; un fișier care lipsește are link null.
//   401 fără sesiune, 404 { reason: 'no_profile' }, 500 dacă o citire pică:
//   exportul e complet sau nu e deloc, niciodată pe jumătate.
// Data nașterii nu există nicăieri, deci nu apare nici aici.

type Row = Record<string, unknown>

export async function GET() {
  await connection()

  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError || !user) {
    return fail(401, 'No session. Sign in first.')
  }
  const uid = user.id
  const admin = createAdminClient()

  const [profileRes, squadsRes, soloRes, messagesRes, clipsRes, memoriesRes, meetupsRes, squadSnapsRes, friendSnapsRes, friendshipsRes, followsRes, redemptionsRes] =
    await Promise.all([
      admin
        .from('profiles')
        .select('id, handle, display_name, full_name, city, avatar_color, created_at, consent_at, age_confirmed_at, parental_consent_at, avatar_path')
        .eq('id', uid)
        .maybeSingle(),
      admin.from('squad_members').select('squad_id, joined_at, squads(name, events(id, name, city))').eq('profile_id', uid),
      admin.from('event_fans').select('event_id, joined_at, events(name, city)').eq('profile_id', uid),
      admin.from('messages').select('id, squad_id, body, created_at').eq('profile_id', uid).order('created_at'),
      admin
        .from('drop_clips')
        .select('id, drop_id, squad_id, storage_path, duration_ms, used_in_edit, created_at, drops(starts_at, events(name))')
        .eq('profile_id', uid)
        .order('created_at'),
      admin.from('memories').select('id, drop_id, clip_id, unlock_at, seen_at, created_at').eq('profile_id', uid).order('created_at'),
      admin.from('squad_meetups').select('squad_id, zone, label, meet_at, updated_at').eq('set_by', uid),
      admin.from('squad_snaps').select('id, squad_id, caption, created_at, back_path, front_path').eq('profile_id', uid).order('created_at'),
      admin.from('friend_snaps').select('id, caption, created_at, back_path, front_path').eq('profile_id', uid).order('created_at'),
      admin
        .from('friendships')
        .select('requester_id, addressee_id, status, created_at, accepted_at')
        .or(`requester_id.eq.${uid},addressee_id.eq.${uid}`),
      admin.from('artist_follows').select('created_at, artists(name, handle)').eq('profile_id', uid).order('created_at'),
      admin.from('point_redemptions').select('code, status, cost, created_at, used_at, point_rewards(title)').eq('profile_id', uid).order('created_at'),
    ])

  const failed = [profileRes, squadsRes, soloRes, messagesRes, clipsRes, memoriesRes, meetupsRes, squadSnapsRes, friendSnapsRes, friendshipsRes, followsRes, redemptionsRes].find(
    (res) => res.error,
  )
  if (failed) {
    console.error('GET /api/me/export: read failed', failed.error?.code)
    return fail(500, 'Could not export your data. Try again.')
  }
  const profile = profileRes.data
  if (!profile) {
    return fail(404, 'Create your profile first.', 'no_profile')
  }

  // Handle-urile celorlalți din prietenii (doar handle-ul, nu datele lor).
  const friendships = friendshipsRes.data ?? []
  const otherIds = [...new Set(friendships.map((f) => (f.requester_id === uid ? f.addressee_id : f.requester_id)))]
  const handles = new Map<string, string>()
  if (otherIds.length > 0) {
    const { data, error } = await admin.from('profiles').select('id, handle').in('id', otherIds)
    if (error) {
      console.error('GET /api/me/export: friend handles failed', error.code)
      return fail(500, 'Could not export your data. Try again.')
    }
    for (const p of data) handles.set(p.id, p.handle)
  }

  // Linkuri semnate de 10 minute pentru fișierele fanului.
  const clips = clipsRes.data ?? []
  const squadSnaps = squadSnapsRes.data ?? []
  const friendSnaps = friendSnapsRes.data ?? []
  const snapPaths = (rows: { back_path: string; front_path: string | null }[]) =>
    rows.flatMap((r) => (r.front_path ? [r.back_path, r.front_path] : [r.back_path]))
  const [avatarUrls, clipUrls, squadSnapUrls, friendSnapUrls] = await Promise.all([
    signPaths(admin, 'avatars', profile.avatar_path ? [profile.avatar_path] : []),
    signPaths(admin, 'drop-clips', clips.map((c) => c.storage_path)),
    signPaths(admin, 'squad-snaps', snapPaths(squadSnaps)),
    signPaths(admin, 'friend-snaps', snapPaths(friendSnaps)),
  ])
  const url = (urls: Map<string, string>, path: string | null) => (path ? (urls.get(path) ?? null) : null)
  const now = Date.now()

  const body: Row = {
    exported_at: new Date(now).toISOString(),
    links_expire_in: PHOTO_EXPIRES_IN,
    profile_id: uid,
    account: {
      is_anonymous: user.is_anonymous === true,
      // o sesiune anonimă are emailul gol (""), nu null
      email: user.email || null,
      created_at: user.created_at,
    },
    profile: {
      handle: profile.handle,
      display_name: profile.display_name,
      full_name: profile.full_name,
      city: profile.city,
      avatar_color: profile.avatar_color,
      created_at: profile.created_at,
      consent_at: profile.consent_at,
      age_confirmed_at: profile.age_confirmed_at,
      parental_consent_at: profile.parental_consent_at,
      photo_url: url(avatarUrls, profile.avatar_path),
      birth_date: 'not stored',
    },
    squads: (squadsRes.data ?? []).map((m) => ({
      squad_id: m.squad_id,
      squad_name: m.squads?.name ?? null,
      event: m.squads?.events ? { id: m.squads.events.id, name: m.squads.events.name, city: m.squads.events.city } : null,
      joined_at: m.joined_at,
    })),
    solo_events: (soloRes.data ?? []).map((f) => ({
      event_id: f.event_id,
      event_name: f.events?.name ?? null,
      city: f.events?.city ?? null,
      joined_at: f.joined_at,
    })),
    messages: messagesRes.data ?? [],
    drop_clips: clips.map((c) => ({
      clip_id: c.id,
      drop_id: c.drop_id,
      squad_id: c.squad_id,
      event_name: c.drops?.events?.name ?? null,
      dropped_at: c.drops?.starts_at ?? null,
      duration_ms: c.duration_ms,
      used_in_public_montage: c.used_in_edit,
      created_at: c.created_at,
      clip_url: url(clipUrls, c.storage_path),
    })),
    memories: (memoriesRes.data ?? []).map((m) => ({ ...m, locked: Date.parse(m.unlock_at) > now })),
    meeting_points_you_set: meetupsRes.data ?? [],
    squad_snaps: squadSnaps.map((s) => ({
      id: s.id,
      squad_id: s.squad_id,
      caption: s.caption,
      created_at: s.created_at,
      back_url: url(squadSnapUrls, s.back_path),
      front_url: url(squadSnapUrls, s.front_path),
    })),
    friend_snaps: friendSnaps.map((s) => ({
      id: s.id,
      caption: s.caption,
      created_at: s.created_at,
      back_url: url(friendSnapUrls, s.back_path),
      front_url: url(friendSnapUrls, s.front_path),
    })),
    friendships: friendships.map((f) => {
      const other = f.requester_id === uid ? f.addressee_id : f.requester_id
      return {
        profile_id: other,
        handle: handles.get(other) ?? null,
        status: f.status,
        direction: f.requester_id === uid ? 'sent' : 'received',
        created_at: f.created_at,
        accepted_at: f.accepted_at,
      }
    }),
    artists_you_follow: (followsRes.data ?? []).map((f) => ({
      artist: f.artists?.name ?? null,
      handle: f.artists?.handle ?? null,
      since: f.created_at,
    })),
    rewards_claimed: (redemptionsRes.data ?? []).map((r) => ({
      reward: r.point_rewards?.title ?? null,
      code: r.code,
      status: r.status,
      points: r.cost,
      claimed_at: r.created_at,
      used_at: r.used_at,
    })),
    notes: {
      public_montages:
        'Clips with used_in_public_montage = true are part of a public DROP video made from many fans; deleting your account removes your clip, not that video.',
      delete: 'DELETE /api/me with { "confirm": true } removes your account and all the data above.',
    },
  }

  const day = new Date(now).toISOString().slice(0, 10)
  return new Response(JSON.stringify(body, null, 2), {
    status: 200,
    headers: {
      ...NO_STORE,
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="kru-my-data-${day}.json"`,
    },
  })
}
