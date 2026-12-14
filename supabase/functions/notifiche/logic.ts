// Cosa mandare, a chi e quando. Nessun accesso a rete o database: si prova con `npm test`.

export interface Input {
  members: { id: string; name: string }[]
  exams: {
    id: string
    member_id: string
    title: string
    date: string
    done: boolean
    attempts: { date: string }[] | null
    passed_at: string | null
  }[]
  logs: { member_id: string; day: string; minutes: number }[]
}

export interface Notice {
  /** identifica l'avviso: con la stessa chiave non si rimanda */
  key: string
  to: string[]
  body: string
}

/** Giorno (AAAA-MM-GG) e ora in Italia, qualunque sia il fuso del server. */
export function italy(now: Date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const get = (type: string) => parts.find((p) => p.type === type)!.value
  return {
    day: `${get('year')}-${get('month')}-${get('day')}`,
    hour: Number(get('hour')),
    minute: Number(get('minute')),
  }
}

const shift = (day: string, n: number) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10)

const duration = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`)

export function plan(now: Date, { members, exams, logs }: Input): Notice[] {
  const { day: today, hour, minute } = italy(now)
  // I promemoria degli altri mezz'ora dopo il proprio, per non accavallarli
  const othersTurn = hour > 18 || (hour === 18 && minute >= 30)
  const notices: Notice[] = []
  const names = new Map(members.map((m) => [m.id, m.name]))
  const others = (id: string) => members.filter((m) => m.id !== id).map((m) => m.id)
  const add = (key: string, to: string[], body: string) => to.length && notices.push({ key, to, body })

  for (const e of exams) {
    // "non passato" alla data di oggi = data ancora da decidere
    const open = !e.done && !e.attempts?.some((a) => a.date === e.date)

    if (open && hour >= 18 && e.date === shift(today, 1)) {
      add(`vigilia:${e.id}:${e.date}`, [e.member_id], `Domani hai ${e.title}`)
      if (othersTurn) {
        add(`vigilia-altri:${e.id}:${e.date}`, others(e.member_id), `${names.get(e.member_id)} domani ha ${e.title}`)
      }
    }
    if (open && hour >= 18 && e.date === shift(today, 7)) {
      add(`tra7:${e.id}:${e.date}`, [e.member_id], `Tra una settimana hai ${e.title}`)
    }
    if (open && hour >= 21 && e.date === shift(today, -1)) {
      add(`esito:${e.id}:${e.date}`, [e.member_id], `Com’è andata ${e.title}?`)
    }
    if (e.done && e.passed_at) {
      // due minuti per toccare "Annulla"; dopo un giorno non è più una notizia
      const age = now.getTime() - Date.parse(e.passed_at)
      if (age >= 2 * 60_000 && age < 864e5) {
        add(`superato:${e.id}`, others(e.member_id), `${names.get(e.member_id)} ha superato ${e.title} 🎉`)
      }
    }
  }

  if (hour >= 20) {
    const studied = (id: string, day: string) => logs.some((l) => l.member_id === id && l.day === day && l.minutes > 0)
    for (const { id } of members) {
      if (studied(id, shift(today, -1)) && !studied(id, today)) {
        add(`serie:${id}:${today}`, [id], 'Studia oggi per non perdere la serie 🔥')
      }
    }
  }

  // Domenica sera il riassunto della settimana, a chi ha studiato
  if (hour >= 19 && new Date(Date.parse(today)).getUTCDay() === 0) {
    const monday = shift(today, -6)
    const stats = members.map((m) => {
      const days = new Map(logs.filter((l) => l.member_id === m.id && l.minutes > 0).map((l) => [l.day, l.minutes]))
      let streak = 0
      for (let d = days.has(today) ? today : shift(today, -1); days.has(d); d = shift(d, -1)) streak++
      let week = 0
      for (const [day, min] of days) if (day >= monday && day <= today) week += Math.min(min, 18 * 60)
      return { ...m, streak, week }
    })
    // stesso ordine della Classifica nell'app (src/lib/ranking.ts)
    stats.sort((a, b) => b.streak - a.streak || b.week - a.week || a.name.localeCompare(b.name))
    stats.forEach((s, i) => {
      if (!s.week) return
      const parts = [`${duration(s.week)} di studio`]
      if (s.streak) parts.push(`${s.streak} ${s.streak === 1 ? 'giorno' : 'giorni'} di fila`)
      if (members.length > 1) parts.push(`sei ${i + 1}° nel gruppo`)
      add(`settimana:${s.id}:${monday}`, [s.id], `Questa settimana: ${parts.join(', ')}`)
    })
  }

  return notices
}
