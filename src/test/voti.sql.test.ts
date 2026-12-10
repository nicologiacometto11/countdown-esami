import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { describe, expect, it } from 'vitest'

describe('supabase/voti.sql', () => {
  it('aggiunge CFU e voto, si può rieseguire e rifiuta valori impossibili', async () => {
    const db = new PGlite()
    const sql = readFileSync('supabase/voti.sql', 'utf8')
    await db.exec('create table exams (id serial, done boolean default false)')
    await db.exec(sql)
    await db.exec(sql)
    await db.exec('insert into exams (cfu, grade) values (9, 31), (null, null)')
    await expect(db.exec('insert into exams (grade) values (17)')).rejects.toThrow()
    await expect(db.exec('insert into exams (cfu) values (0)')).rejects.toThrow()
  })
})
