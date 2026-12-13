import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { describe, expect, it } from 'vitest'

describe('supabase/studiando.sql', () => {
  it('si può rieseguire, tiene una riga a testa e la chiave pubblica può scrivere e togliere', async () => {
    const db = new PGlite()
    await db.exec(`
      create role anon; create role authenticated; create publication supabase_realtime;
      create table members (id uuid primary key default gen_random_uuid());
    `)
    const sql = readFileSync('supabase/studiando.sql', 'utf8')
    await db.exec(sql)
    await db.exec(sql)
    const me = '00000000-0000-0000-0000-000000000001'
    await db.exec(`
      insert into members (id) values ('${me}');
      set role anon;
      insert into studying (member_id, started_at) values ('${me}', now() - interval '1 hour');
      insert into studying (member_id, started_at) values ('${me}', now())
        on conflict (member_id) do update set started_at = excluded.started_at;
    `)
    expect((await db.query('select * from studying')).rows).toHaveLength(1)
    await db.exec(`delete from studying where member_id = '${me}'`)
    expect((await db.query('select * from studying')).rows).toHaveLength(0)
  })
})
