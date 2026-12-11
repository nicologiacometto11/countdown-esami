import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { describe, expect, it } from 'vitest'

describe('supabase/studio-ai.sql', () => {
  it('crea le tabelle, si può rieseguire, lascia scrivere la chiave pubblica e pulisce in cascata', async () => {
    const db = new PGlite()
    await db.exec(`
      create role anon; create role authenticated; create publication supabase_realtime;
      create table members (id uuid primary key default gen_random_uuid());
      create table exams (id uuid primary key default gen_random_uuid());
    `)
    const sql = readFileSync('supabase/studio-ai.sql', 'utf8')
    await db.exec(sql)
    await db.exec(sql)
    await db.exec(`
      insert into members (id) values ('00000000-0000-0000-0000-000000000001');
      insert into exams (id) values ('00000000-0000-0000-0000-000000000002');
      set role anon;
      insert into study_sets (id, exam_id, member_id, kind, title, content)
        values ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'quiz', 't', '[]');
      insert into study_progress (set_id, member_id, best_score) values ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', 3);
    `)
    await expect(db.exec(`update study_sets set kind = 'altro'`)).rejects.toThrow()
    await db.exec('delete from study_sets; reset role')
    expect((await db.query('select * from study_progress')).rows).toHaveLength(0)
  })
})
