import { formatGrade, LODE } from '../lib/grades'

export function CfuInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <input
      aria-label="CFU"
      placeholder="CFU"
      inputMode="numeric"
      maxLength={2}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
    />
  )
}

export function GradeSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select aria-label="Voto" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Idoneità (senza voto)</option>
      {Array.from({ length: LODE - 17 }, (_, i) => LODE - i).map((g) => (
        <option key={g} value={g}>
          {formatGrade(g)}
        </option>
      ))}
    </select>
  )
}

/** CFU validi: vuoto oppure 1–60; con un voto sono obbligatori (servono per la media). */
export function validCfu(cfu: string, grade: string): boolean {
  if (!cfu) return !grade
  return Number(cfu) >= 1 && Number(cfu) <= 60
}
