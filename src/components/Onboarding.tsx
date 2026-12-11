import { useState } from 'react'
import type { Member } from '../lib/types'

export const EMOJIS = ['🦊', '🐼', '🐸', '🦁', '🐙', '🦄', '🐧', '🐯', '🐨', '🦉', '🐻', '🐝', '🐶', '🐱', '🐵', '🐰', '🐢', '🦖', '🐳', '🦋']
export const COLORS = [
  '#7c9cff', '#ff7c9c', '#5fd3a5', '#ffb86b', '#c58bff', '#4fd1e8', '#f6e05e', '#ff8f6b',
  '#a3e635', '#f472d0', '#2dd4bf', '#ef6461', '#93c5fd', '#d4a373', '#b4b8c5', '#8b7cf6',
]

/** La scelta dell'utente se è libera, altrimenti la prima libera. Finite tutte, si può ripetere. */
function available(options: string[], taken: string[], wanted: string) {
  const used = new Set(options.every((o) => taken.includes(o)) ? [] : taken)
  return { used, value: wanted && !used.has(wanted) ? wanted : options.find((o) => !used.has(o))! }
}

interface Props {
  members: Member[]
  onPick: (id: string) => void
  onCreate: (m: Omit<Member, 'id'>) => Promise<void>
}

export function Onboarding({ members, onPick, onCreate }: Props) {
  const [name, setName] = useState('')
  const [wantedEmoji, setEmoji] = useState('')
  const [wantedColor, setColor] = useState('')
  const { used: usedEmojis, value: emoji } = available(EMOJIS, members.map((m) => m.emoji), wantedEmoji)
  const { used: usedColors, value: color } = available(COLORS, members.map((m) => m.color), wantedColor)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    const same = (n: string) => n.trim().toLowerCase() === name.trim().toLowerCase()
    if (members.some((m) => same(m.name))) return setError('Esiste già qualcuno con questo nome')
    setBusy(true)
    setError(null)
    try {
      await onCreate({ name: name.trim(), emoji, color })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="onboarding">
      <div className="onboarding-card">
        <div className="big-emoji">📚</div>
        <h1>Countdown Esami</h1>
        <p className="muted">Chi sei?</p>

        {members.length > 0 && (
          <div className="pick-grid">
            {members.map((m) => (
              <button
                key={m.id}
                className="pick"
                style={{ '--c': m.color } as React.CSSProperties}
                onClick={() => onPick(m.id)}
              >
                <span className="pick-emoji">{m.emoji}</span>
                {m.name}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={submit} className="new-member">
          <p className="muted small">{members.length > 0 ? 'Oppure aggiungiti:' : 'Aggiungiti:'}</p>
          <input
            placeholder="Il tuo nome"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={24}
          />
          <div className="swatches">
            {EMOJIS.map((em) => (
              <button
                type="button"
                key={em}
                className={`swatch-emoji ${em === emoji ? 'active' : ''}`}
                disabled={usedEmojis.has(em)}
                onClick={() => setEmoji(em)}
              >
                {em}
              </button>
            ))}
          </div>
          <div className="swatches">
            {COLORS.map((c) => (
              <button
                type="button"
                key={c}
                aria-label={`Colore ${c}`}
                className={`swatch-color ${c === color ? 'active' : ''}`}
                style={{ background: c }}
                disabled={usedColors.has(c)}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
          {error && <p className="error">{error}</p>}
          <button className="primary" disabled={busy || !name.trim()}>
            Entra
          </button>
        </form>
      </div>
    </div>
  )
}
