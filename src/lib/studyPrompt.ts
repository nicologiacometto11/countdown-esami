import type { StudyKind } from './types'

interface Options {
  kind: StudyKind
  /** quante domande o carte (la mappa non lo usa) */
  count: number
  exam: string
  topic: string
}

const TASK: Record<StudyKind, (count: number) => string[]> = {
  quiz: (count) => [
    `Crea ${count} domande a scelta multipla di livello universitario, varie tra loro (definizioni, comprensione, applicazione, confronti).`,
    'Ogni domanda ha 4 opzioni plausibili e una sola giusta. Cambia spesso la posizione di quella giusta. La spiegazione è di una o due frasi.',
    '',
    'Formato:',
    '[{"domanda": "...", "opzioni": ["...", "...", "...", "..."], "giusta": 0, "spiegazione": "..."}]',
    '"giusta" è la posizione dell’opzione corretta, da 0 a 3.',
  ],
  flashcards: (count) => [
    `Crea ${count} flashcard di livello universitario, varie tra loro (definizioni, concetti, passaggi, confronti).`,
    'Il fronte è una domanda o un concetto; il retro è la risposta, breve ma completa.',
    '',
    'Formato:',
    '[{"fronte": "...", "retro": "..."}]',
  ],
  map: () => [
    'Crea una mappa concettuale di livello universitario: gli argomenti principali, ognuno con i suoi concetti collegati.',
    'Voci brevi, al massimo 50 in tutto e 4 livelli.',
    '',
    'Formato (ogni nodo può avere altri nodi in "figli"):',
    '{"titolo": "...", "nodi": [{"testo": "...", "figli": [{"testo": "...", "figli": []}]}]}',
  ],
}

export function buildPrompt({ kind, count, exam, topic }: Options): string {
  return [
    `Mi preparo per l’esame universitario "${exam}".`,
    topic.trim() ? `Argomento o capitolo: ${topic.trim()}.` : 'Argomento: tutto il materiale.',
    'Usa SOLO il materiale che allego (i miei appunti): niente informazioni prese da altrove.',
    '',
    ...TASK[kind](count),
    '',
    'Rispondi SOLO con il JSON, senza testo prima o dopo, in un unico blocco di codice.',
    'Scrivi in italiano. Dentro i testi non usare virgolette doppie e scrivi le formule in testo semplice.',
  ].join('\n')
}
