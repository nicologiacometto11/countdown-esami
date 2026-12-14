// Funzione "notifiche" di Supabase. La chiama pg_cron ogni 5 minuti (supabase/notifiche.sql)
// e l'app per la notifica di prova. In Edge Functions → Secrets: VAPID_PUBLIC e VAPID_PRIVATE.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'
import { italy, plan } from './logic.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

interface Subscription {
  endpoint: string
  member_id: string
  p256dh: string
  auth: string
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    webpush.setVapidDetails(
      'https://nicologiacometto11.github.io/countdown-esami/',
      Deno.env.get('VAPID_PUBLIC')!,
      Deno.env.get('VAPID_PRIVATE')!,
    )

    const rows = async <T>(query: PromiseLike<{ data: unknown; error: unknown }>) => {
      const { data, error } = await query
      if (error) throw error
      return data as T[]
    }

    const send = async (s: Subscription, body: string, tag: string) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify({ title: 'Countdown Esami', body, tag }),
          { TTL: 4 * 3600 },
        )
        return true
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode
        // 404 / 410: il telefono non è più iscritto
        if (status === 404 || status === 410) await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint)
        else console.error('invio fallito', status, e)
        return false
      }
    }

    const { test } = await req.json().catch(() => ({}))
    if (test) {
      const [s] = await rows<Subscription>(db.from('push_subscriptions').select('*').eq('endpoint', test))
      const sent = !!s && (await send(s, 'Le notifiche funzionano 🎉', 'prova'))
      return reply({ sent }, sent ? 200 : 400)
    }

    const now = new Date()
    const { day, hour } = italy(now)
    const since = new Date(Date.parse(day) - 2 * 864e5).toISOString().slice(0, 10)

    // La domenica sera il riassunto conta la serie, che può essere lunga: servono tutti i giorni,
    // a pagine perché il database ne dà al massimo 1000 alla volta
    const loadLogs = async () => {
      const columns = 'member_id,day,minutes'
      if (hour < 19 || new Date(Date.parse(day)).getUTCDay() !== 0) {
        return rows(db.from('study_logs').select(columns).gte('day', since))
      }
      const all: unknown[] = []
      for (;;) {
        const page = await rows(db.from('study_logs').select(columns).order('day').order('member_id').range(all.length, all.length + 999))
        all.push(...page)
        if (page.length < 1000) return all
      }
    }
    const [members, recent, passed, logs] = await Promise.all([
      rows<{ id: string; name: string }>(db.from('members').select('id,name')),
      rows<{ id: string }>(db.from('exams').select('id,member_id,title,date,done,attempts,passed_at').gte('date', since)),
      rows<{ id: string }>(
        db.from('exams').select('id,member_id,title,date,done,attempts,passed_at')
          .gte('passed_at', new Date(now.getTime() - 864e5).toISOString()),
      ),
      loadLogs(),
    ])
    const exams = [...new Map([...recent, ...passed].map((e) => [e.id, e])).values()]
    const notices = plan(now, { members, exams, logs } as Parameters<typeof plan>[1])

    let delivered = 0
    for (const n of notices) {
      // chiave già presente = già mandata
      const { error } = await db.from('notifications_sent').insert({ key: n.key })
      if (error) {
        if (error.code === '23505') continue
        throw error
      }
      const subs = await rows<Subscription>(db.from('push_subscriptions').select('*').in('member_id', n.to))
      for (const s of subs) if (await send(s, n.body, n.key)) delivered++
    }
    return reply({ delivered })
  } catch (e) {
    console.error(e)
    return reply({ error: 'notifiche non mandate' }, 500)
  }
})
