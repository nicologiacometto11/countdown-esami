import { addDays } from './dates'
import { isExamType } from './examType'
import type { Exam } from './types'

const compact = (day: string) => day.replace(/-/g, '')

const escape = (s: string) => s.replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n')

/** Il formato vuole righe di massimo 75 byte: le successive iniziano con uno spazio. */
function fold(line: string): string {
  const bytes = new TextEncoder()
  let out = ''
  let size = 0
  for (const char of line) {
    const n = bytes.encode(char).length
    if (size + n > 75) {
      out += '\r\n '
      size = 1
    }
    out += char
    size += n
  }
  return out
}

const alarm = (trigger: string, text: string) => [
  'BEGIN:VALARM',
  'ACTION:DISPLAY',
  `DESCRIPTION:${text}`,
  `TRIGGER:${trigger}`,
  'END:VALARM',
]

/** File .ics con un evento di tutto il giorno per esame. */
export function buildCalendar(exams: Exam[], now = new Date()): string {
  const stamp = compact(now.toISOString().slice(0, 19)).replace(/:/g, '') + 'Z'
  const events = exams.flatMap((e) => {
    const type = isExamType(e.notes) ? ` (${e.notes.toLowerCase()})` : ''
    const title = escape(`Esame: ${e.title}${type}`)
    return [
      'BEGIN:VEVENT',
      // Stesso UID a ogni esportazione: il calendario può aggiornare invece di duplicare
      `UID:${e.id}@countdown-esami`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(e.date)}`,
      `DTEND;VALUE=DATE:${compact(addDays(e.date, 1))}`,
      `SUMMARY:${title}`,
      // Contati dalla mezzanotte del giorno d'esame
      ...alarm('-P2DT15H', title), // 3 giorni prima alle 9
      ...alarm('-PT6H', title), // la sera prima alle 18
      'END:VEVENT',
    ]
  })
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Countdown Esami//IT', ...events, 'END:VCALENDAR']
  return lines.map(fold).join('\r\n') + '\r\n'
}
