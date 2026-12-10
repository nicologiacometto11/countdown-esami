import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { PinResult } from '../lib/store'
import type { Member } from '../lib/types'

interface Props {
  member: Member
  /** true se questo dispositivo era già dentro: il PIN si chiede solo se va ancora scelto */
  remembered: boolean
  hasPin: (memberId: string) => Promise<boolean | null>
  enterPin: (memberId: string, pin: string) => Promise<PinResult>
  onEnter: () => void
  onCancel: () => void
  children: ReactNode
}

export function PinGate({ member, remembered, hasPin, enterPin, onEnter, onCancel, children }: Props) {
  // undefined = sto controllando · null = PIN non disponibile sul database
  const [has, setHas] = useState<boolean | null | undefined>(undefined)
  const [pin, setPin] = useState('')
  const [repeat, setRepeat] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const enter = useRef(onEnter)
  enter.current = onEnter

  useEffect(() => {
    hasPin(member.id).then(
      (value) => {
        setHas(value)
        if (value === null) enter.current()
      },
      () => setError('Errore di connessione, ricarica la pagina'),
    )
  }, [member.id, hasPin])

  // Chi è già dentro non viene fermato mentre si controlla (né se la rete manca)
  if (remembered && has !== false) return <>{children}</>

  const choosing = has === false

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (choosing && pin !== repeat) return setError('I due PIN non coincidono')
    setBusy(true)
    setError(null)
    try {
      const result = await enterPin(member.id, pin)
      if (result === 'ok') {
        setHas(true)
        onEnter()
      } else {
        setPin('')
        setError(result === 'locked' ? 'Troppi tentativi: riprova tra 15 minuti' : 'PIN sbagliato')
      }
    } catch {
      setError('Errore di connessione, riprova')
    } finally {
      setBusy(false)
    }
  }

  const field = (label: string, value: string, set: (v: string) => void, autoFocus = false) => (
    <input
      aria-label={label}
      placeholder={label}
      // Non type="password": iOS proporrebbe una "password sicura". I pallini li fa il CSS.
      type="text"
      className="pin"
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="off"
      autoFocus={autoFocus}
      maxLength={4}
      value={value}
      onChange={(e) => set(e.target.value.replace(/\D/g, ''))}
    />
  )

  return (
    <div className="onboarding">
      <div className="onboarding-card">
        <div className="big-emoji">{member.emoji}</div>
        <h1>{member.name}</h1>
        {has === undefined ? (
          <p className={error ? 'error' : 'muted'}>{error ?? 'Un attimo…'}</p>
        ) : (
          <form onSubmit={submit} className="new-member">
            <p className="muted small">{choosing ? 'Scegli un PIN di 4 cifre' : 'Inserisci il tuo PIN'}</p>
            {field('PIN', pin, setPin, true)}
            {choosing && field('Ripeti il PIN', repeat, setRepeat)}
            {error && <p className="error">{error}</p>}
            <button className="primary" disabled={busy || pin.length !== 4 || (choosing && repeat.length !== 4)}>
              Entra
            </button>
            <button type="button" className="ghost" onClick={onCancel}>
              Non sono {member.name}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
