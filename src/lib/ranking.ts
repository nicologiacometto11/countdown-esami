interface Ranked {
  member: { name: string }
  streak: number
  weekMinutes: number
}

/** L'ordine della classifica, uguale ovunque: serie, poi minuti della settimana, poi nome. */
export const byRank = (a: Ranked, b: Ranked) =>
  b.streak - a.streak || b.weekMinutes - a.weekMinutes || a.member.name.localeCompare(b.member.name)
