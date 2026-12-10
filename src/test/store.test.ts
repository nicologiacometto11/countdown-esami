import { createClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { supabaseStore } from '../lib/store'

/** Client Supabase vero, con la rete simulata: come il server, non dà più di `maxRows` righe per richiesta. */
function fakeStore(tables: Record<string, unknown[]>, maxRows = 1000) {
  const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    const table = url.pathname.split('/').pop()!
    if (init?.method === 'POST') {
      return Response.json(
        { code: '23505', message: 'duplicate key value violates unique constraint "members_name_key"' },
        { status: 409 },
      )
    }
    const all = tables[table] ?? []
    const from = Number(url.searchParams.get('offset') ?? 0)
    const limit = Math.min(Number(url.searchParams.get('limit') ?? maxRows), maxRows)
    const rows = all.slice(from, from + limit)
    return Response.json(rows, {
      headers: { 'content-range': `${from}-${from + rows.length - 1}/${all.length}` },
    })
  }
  return supabaseStore(createClient('http://fake.local', 'key', { global: { fetch } }))
}

const rows = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i), date: '2027-01-01' }))

describe('supabaseStore.load', () => {
  it('scarica tutte le righe anche oltre il limite di 1000', async () => {
    const data = await fakeStore({ study_logs: rows(2345), exams: rows(1001) }).load()
    expect(data.logs.map((l) => l.id)).toEqual(rows(2345).map((r) => r.id))
    expect(data.exams).toHaveLength(1001)
  })

  it('scarica tutto anche se il server ha un limite più basso', async () => {
    const data = await fakeStore({ study_logs: rows(250) }, 100).load()
    expect(data.logs).toHaveLength(250)
  })
})

describe('supabaseStore.addMember', () => {
  it('spiega in italiano che il nome è già preso', async () => {
    await expect(fakeStore({}).addMember({ name: 'Anna', emoji: '🦊', color: '#fff' })).rejects.toThrow(
      'Esiste già qualcuno con questo nome',
    )
  })
})

describe('supabaseStore PIN', () => {
  const missing = () =>
    supabaseStore(
      createClient('http://fake.local', 'key', {
        global: { fetch: async () => Response.json({ code: 'PGRST202', message: 'not found' }, { status: 404 }) },
      }),
    )

  it('senza pin.sql sul database il PIN risulta non disponibile', async () => {
    expect(await missing().hasPin('m1')).toBeNull()
  })
})
