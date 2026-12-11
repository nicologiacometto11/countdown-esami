// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { StudyToday } from '../components/StudyToday'
import { toDay } from '../lib/dates'
import { MAX_MINUTES, capMinutes } from '../lib/study'

afterEach(cleanup)

const me = { id: 'm1', name: 'Anna', emoji: '🦊', color: '#fff' }
const enter = (from: string, to: string) => {
  const onLog = vi.fn(async () => {})
  render(<StudyToday me={me} logs={[]} streak={0} onLog={onLog} onUnlog={async () => {}} />)
  fireEvent.change(screen.getByLabelText('Dalle'), { target: { value: from } })
  fireEvent.change(screen.getByLabelText('Alle'), { target: { value: to } })
  fireEvent.click(screen.getByRole('button', { name: 'Aggiungi' }))
  return onLog
}

describe('massimo 18 ore al giorno', () => {
  it('accetta esattamente 18 ore', () => {
    expect(enter('05:00', '23:00')).toHaveBeenCalledWith(toDay(), 1080)
  })
  it('oltre non salva e lo spiega', () => {
    expect(enter('05:00', '23:01')).not.toHaveBeenCalled()
    expect(screen.getByText('Massimo 18 ore al giorno')).toBeTruthy()
  })
  it('i valori esagerati già salvati contano 18 ore', () => {
    expect(MAX_MINUTES).toBe(1080)
    expect(capMinutes(9999)).toBe(1080)
    expect(capMinutes(60)).toBe(60)
  })
  it('supabase/limite.sql corregge i vecchi valori e rifiuta i nuovi', async () => {
    const db = new PGlite()
    const sql = readFileSync('supabase/limite.sql', 'utf8')
    await db.exec('create table study_logs (minutes int not null); insert into study_logs values (9999), (60)')
    await db.exec(sql)
    await db.exec(sql)
    const rows = await db.query<{ minutes: number }>('select minutes from study_logs order by minutes')
    expect(rows.rows.map((r) => r.minutes)).toEqual([60, 1080])
    await expect(db.exec('insert into study_logs values (1081)')).rejects.toThrow()
  })
})
