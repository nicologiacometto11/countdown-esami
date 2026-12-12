import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { describe, expect, it } from 'vitest'

const M = '00000000-0000-0000-0000-000000000001'
const E = '00000000-0000-0000-0000-000000000002'
const read = (name: string) => readFileSync(`supabase/${name}.sql`, 'utf8')

async function database() {
  const db = new PGlite()
  await db.exec(`create role anon; create role authenticated; create publication supabase_realtime;`)
  for (const name of ['schema', 'voti', 'tentativi-scommesse', 'studio-ai']) await db.exec(read(name))
  // pin.sql usa pgcrypto, che qui non c'è: basta la sua tabella
  await db.exec('create table member_pins (member_id uuid primary key references members(id) on delete cascade, pin_hash text not null)')
  // pg_cron esiste solo su Supabase
  const sql = read('backup').split('-- CRON')[0]
  await db.exec(sql)
  await db.exec(sql)
  await db.exec(`
    insert into members (id, name) values ('${M}', 'Anna');
    insert into member_pins values ('${M}', 'hash');
    insert into exams (id, member_id, title, date, done, grade, attempts) values ('${E}', '${M}', 'Fisica', '2026-01-10', true, 27, '[{"date":"2025-12-01","grade":20}]');
    insert into study_logs (member_id, day, minutes) values ('${M}', '2026-01-09', 90);
    insert into study_sets (exam_id, member_id, kind, title, content) values ('${E}', '${M}', 'quiz', 'q', '[{"a":1}]');
  `)
  return db
}
const rows = async (db: PGlite, sql: string) => (await db.query<Record<string, unknown>>(sql)).rows

describe('supabase/backup.sql', () => {
  it('rimette quello che è stato cancellato, senza toccare il resto', async () => {
    const db = await database()
    await db.exec('select make_backup()')
    await db.exec(`
      update members set emoji = '🐼';
      delete from members where id = '${M}';  -- porta via esami, studio, materiali e PIN
    `)
    await db.exec('select restore_backup((select max(id) from backups))')
    expect(await rows(db, 'select title, grade, attempts from exams')).toEqual([
      { title: 'Fisica', grade: 27, attempts: [{ date: '2025-12-01', grade: 20 }] },
    ])
    expect(await rows(db, 'select minutes from study_logs')).toEqual([{ minutes: 90 }])
    expect(await rows(db, 'select title from study_sets')).toEqual([{ title: 'q' }])
    expect(await rows(db, 'select pin_hash from member_pins')).toEqual([{ pin_hash: 'hash' }])

    // quello che c'è già resta com'è adesso
    await db.exec(`update exams set grade = 30`)
    await db.exec('select restore_backup((select max(id) from backups))')
    expect(await rows(db, 'select grade from exams')).toEqual([{ grade: 30 }])
  })
  it('tiene le ultime 30 copie', async () => {
    const db = await database()
    for (let i = 0; i < 33; i++) await db.exec('select make_backup()')
    expect(await rows(db, 'select count(*)::int as n, min(id)::int as first from backups')).toEqual([{ n: 30, first: 4 }])
  })
  it('dall’app non si può né leggere né ripristinare', async () => {
    const db = await database()
    await db.exec('select make_backup(); set role anon')
    for (const sql of ['select * from backups', 'select make_backup()', 'select restore_backup(1)', 'delete from backups']) {
      await expect(db.exec(sql), sql).rejects.toThrow(/permission denied/)
    }
  })
  it('un numero sbagliato lo dice', async () => {
    const db = await database()
    await expect(db.exec('select restore_backup(999)')).rejects.toThrow(/non esiste/)
  })
})
