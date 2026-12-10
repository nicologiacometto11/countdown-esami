import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { beforeAll, describe, expect, it } from 'vitest'

// Esegue il vero supabase/pin.sql in un Postgres in memoria
const db = new PGlite({ extensions: { pgcrypto } })
const sql = () => readFileSync('supabase/pin.sql', 'utf8')
let anna: string
let marco: string

const enter = async (id: string, pin: string) =>
  (await db.query<{ r: string }>('select enter_with_pin($1, $2) as r', [id, pin])).rows[0].r
const hasPin = async (id: string) =>
  (await db.query<{ r: boolean }>('select has_pin($1) as r', [id])).rows[0].r

beforeAll(async () => {
  // Quello che Supabase ha già di suo
  await db.exec(`
    create role anon; create role authenticated; create schema extensions;
    grant usage on schema public, extensions to anon;
    create table members (id uuid primary key default gen_random_uuid(), name text);
  `)
  await db.exec(sql())
  const r = await db.query<{ id: string }>(`insert into members(name) values ('Anna'), ('Marco') returning id`)
  ;[anna, marco] = r.rows.map((x) => x.id)
  await db.exec('set role anon') // da qui in poi, i permessi della chiave pubblica
})

describe('supabase/pin.sql', () => {
  it('il primo PIN inserito diventa quello del profilo', async () => {
    expect(await hasPin(anna)).toBe(false)
    expect(await enter(anna, '1234')).toBe('ok')
    expect(await hasPin(anna)).toBe(true)
    expect(await enter(anna, '0000')).toBe('wrong')
    expect(await enter(anna, '1234')).toBe('ok')
  })

  it('accetta solo 4 cifre', async () => {
    for (const bad of ['12', '12345', 'abcd']) expect(await enter(marco, bad)).toBe('wrong')
    expect(await hasPin(marco)).toBe(false)
  })

  it('la chiave pubblica non può leggere né cancellare i PIN', async () => {
    await expect(db.query('select * from member_pins')).rejects.toThrow('permission denied')
    await expect(db.query('delete from member_pins')).rejects.toThrow('permission denied')
  })

  it('dopo 5 errori di fila blocca anche il PIN giusto', async () => {
    for (let i = 0; i < 4; i++) expect(await enter(anna, '0000')).toBe('wrong')
    expect(await enter(anna, '0000')).toBe('locked')
    expect(await enter(anna, '1234')).toBe('locked')
  })

  it('si può rieseguire senza errori e senza perdere i PIN', async () => {
    await db.exec('reset role')
    await db.exec(sql())
    expect(await hasPin(anna)).toBe(true)
  })
})
