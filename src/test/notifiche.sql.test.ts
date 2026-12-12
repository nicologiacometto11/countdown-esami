import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { describe, expect, it } from 'vitest'

const ME = '00000000-0000-0000-0000-000000000001'

async function database() {
  const db = new PGlite()
  await db.exec(`
    create role anon; create role authenticated;
    create table members (id uuid primary key default gen_random_uuid());
    create table exams (id serial primary key, done boolean not null default false, title text);
    grant select, insert, update on exams to anon;
    grant usage on sequence exams_id_seq to anon;
  `)
  // pg_cron e pg_net esistono solo su Supabase
  const sql = readFileSync('supabase/notifiche.sql', 'utf8').split('-- CRON')[0]
  await db.exec(sql)
  await db.exec(sql)
  await db.exec(`insert into members (id) values ('${ME}'); set role anon;`)
  return db
}

describe('supabase/notifiche.sql', () => {
  it('l’app iscrive e toglie il telefono, ma non può leggere le iscrizioni', async () => {
    const db = await database()
    expect((await db.query<{ push_ready: boolean }>('select push_ready()')).rows[0].push_ready).toBe(true)
    await db.exec(`select save_push('${ME}', 'https://push/1', 'k', 'a'); select save_push('${ME}', 'https://push/1', 'k2', 'a2')`)
    await expect(db.exec('select * from push_subscriptions')).rejects.toThrow()
    await expect(db.exec('select * from notifications_sent')).rejects.toThrow()
    await db.exec('reset role')
    expect((await db.query('select p256dh from push_subscriptions')).rows).toEqual([{ p256dh: 'k2' }])
    await db.exec(`set role anon; select delete_push('https://push/1'); reset role`)
    expect((await db.query('select * from push_subscriptions')).rows).toHaveLength(0)
  })

  it('segna quando un esame diventa superato; non per quelli inseriti già dati', async () => {
    const db = await database()
    await db.exec(`insert into exams (title, done) values ('vecchio', true), ('nuovo', false)`)
    const passed = async (title: string) =>
      (await db.query<{ passed_at: Date | null }>(`select passed_at from exams where title = '${title}'`)).rows[0].passed_at
    expect(await passed('vecchio')).toBeNull()
    await db.exec(`update exams set done = true where title = 'nuovo'`)
    const first = await passed('nuovo')
    expect(first).not.toBeNull()
    await db.exec(`update exams set title = 'nuovo' where title = 'nuovo'`)
    expect(await passed('nuovo')).toEqual(first)
    await db.exec(`update exams set done = false where title = 'nuovo'`) // "Annulla"
    expect(await passed('nuovo')).toBeNull()
  })
})
