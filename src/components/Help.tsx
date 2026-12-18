import { useEffect, useState } from 'react'
import { useScrollLock } from '../lib/useScrollLock'

const KEY = 'countdown-esami:guide-seen'

const seen = () => {
  try {
    return localStorage.getItem(KEY) !== null
  } catch {
    return true
  }
}

/** Tutto quello che si può fare. Va aggiornata insieme alle funzioni. */
const SECTIONS: [title: string, points: string[]][] = [
  [
    '🏠 Come è fatta l’app',
    [
      'In basso ci sono tre schermate: Oggi, Esami e Classifica.',
      'Oggi: il tuo prossimo esame col tasto per ripassare, lo studio, i CFU, i prossimi esami del gruppo e il podio.',
      'Esami: la lista completa, dove aggiungi, modifichi e scommetti.',
      '🆕 Nuovo look “liquid glass”: superfici di vetro e, in basso, la goccia che scivola sulla schermata scelta. Segue il tema chiaro o scuro del telefono.',
    ],
  ],
  [
    '👤 Il tuo profilo',
    [
      'Scegli il tuo nome (o aggiungiti), con un’emoji e un colore solo tuoi, e un PIN di 4 cifre. Il telefono se lo ricorda.',
      'Per cambiare persona tocca la tua faccina in alto.',
      'PIN dimenticato? Chiedi a chi gestisce l’app. Dopo troppi tentativi sbagliati si aspetta 15 minuti.',
    ],
  ],
  [
    '➕ Mettere gli esami',
    [
      '“+ Aggiungi un esame”: materia, data, CFU e se è Scritto, Orale o tutti e due.',
      '“+ Esame già dato”: per quelli passati, con voto e CFU (servono per la media e il libretto).',
      'Idoneità ✓: per gli esami senza voto (inglese, laboratori…). Contano nei CFU, non nella media.',
      'Parziale / esonero: ha countdown, voto e scommesse ma non dà CFU e non entra in media. I CFU mettili solo sull’esame che chiude la materia.',
      'I nomi si sistemano da soli: niente emoji né tutto maiuscolo.',
      '🆕 Modifica ed Elimina ora stanno dietro “⋯”, in alto a destra sui tuoi esami (quelli degli altri non si toccano).',
    ],
  ],
  [
    '🧠 Studia con l’AI',
    [
      'Sui tuoi esami tocca “Studia con l’AI”: scegli Quiz, Flashcard o Mappa concettuale, copia il prompt, incollalo nel tuo Claude o ChatGPT insieme al PDF degli appunti, poi incolla qui la risposta e tocca Crea. L’app non manda niente a nessuna AI: fai tutto tu, gratis.',
      'Quiz: vedi subito se hai risposto giusto, con la spiegazione; alla fine il punteggio e “Rifai solo gli sbagliati”.',
      'Flashcard: tocca per girare, poi “La sapevo” o “Non la sapevo”. Quelle sbagliate tornano prima e vedi quante ne hai da ripassare oggi.',
      'Mappa: tocca un ramo per aprirlo o chiuderlo.',
      'Crea solo chi ha l’esame. Gli altri vedono sulla scheda quanti materiali ci sono e possono usarli; esami con lo stesso nome li condividono.',
      'Negli esami passati i materiali restano e si possono usare (“Materiali di studio”), ma non se ne creano di nuovi.',
      'Li elimina solo chi li ha creati; se elimini l’esame, spariscono con lui.',
    ],
  ],
  [
    '🗓️ La lista e il countdown',
    [
      'In “Oggi” c’è il tuo prossimo esame. Il colore dice quanto manca: verde da 14 giorni in su, giallo sotto i 14, arancione sotto i 7, rosso che pulsa negli ultimi 3.',
      'In “Esami”, quelli di tutti mese per mese, ognuno col colore e la faccina di chi lo dà: tocca una faccina in alto alla lista per vedere solo i suoi.',
      '“🕘 Passati” mostra solo quelli già fatti, col voto in grande. “In attesa” = data passata ma esito non ancora segnato.',
    ],
  ],
  [
    '✅ Dopo l’esame',
    [
      'Dal giorno dell’esame c’è il tasto Superato: metti CFU e voto. “Rifiuto il voto” ti chiede quando lo ridai.',
      'Dal giorno dopo, in cima a “Oggi” compare “Com’è andata?”: Ho il voto, Non passato o Spostato.',
      'Dopo “Non passato” scegli il nuovo appello oppure salti (resta “data da decidere”). Non avvisa nessuno, a meno che tocchi “Fammi consolare 🍺”.',
      'Resta lo storico dei tentativi. Se hai sbagliato: “Annulla l’ultimo tentativo”. Con Ripristina un esame superato torna da dare.',
    ],
  ],
  [
    '🎓 CFU e Libretto',
    [
      'In “Oggi” la barra dei CFU mostra a che punto sei con la laurea. Toccala per aprire il Libretto: CFU fatti e mancanti, media ed esami per anno accademico.',
      '🆕 Il voto di partenza alla laurea è media ponderata × 115 / 30, più 0,02 per ogni CFU con lode. La discussione vale al massimo 5 punti.',
      '🆕 Per chiuderlo tocca la ✕ oppure trascinalo verso il basso.',
      'In fondo al Libretto puoi cambiare i CFU totali del corso (di partenza 180).',
    ],
  ],
  [
    '🔥 Studio e serie',
    [
      '🆕 Se ieri hai studiato e oggi ancora no, sotto il pulsante compare in arancione “Studia oggi per non perdere la serie”.',
      '🆕 Mentre il timer va, gli amici vedono in cima a “Oggi” che stai studiando. Sparisce quando tocchi “Ho finito” (o dopo 6 ore, se l’hai dimenticato).',
      '“▶ Inizia a studiare” fa partire il timer, “■ Ho finito” lo ferma. Va avanti anche se chiudi l’app.',
      '🆕 Prima di segnarlo ti chiede “Hai studiato davvero…?”: se l’avevi dimenticato acceso, tocca “No, correggo” e scrivi le ore giuste.',
      '🆕 Se non riesce a salvare (per esempio senza rete) il timer si ferma e il tempo resta lì: tocca “Riprova a salvare”.',
      '“Segna a mano”: 30 min, 1h, 2h, 3h (impostano il totale del giorno).',
      '🆕 “📅 I tuoi giorni di studio”: un quadratino per giorno, più acceso dove hai studiato di più. Vista Mese o Anno; tocca un giorno per vedere le ore.',
      'Oppure “Dalle / Alle” e Aggiungi: calcola la durata e la somma a quanto già segnato. Massimo 18 ore al giorno.',
      '“Segna ieri” se te ne sei dimenticato.',
      'La serie conta i giorni di fila: se oggi non hai ancora studiato, hai tempo fino a mezzanotte.',
    ],
  ],
  [
    '🏆 Classifica',
    [
      '🆕 In “Oggi” vedi chi ha vinto la settimana scorsa (più ore da lunedì a domenica).',
      'Ordinata per serie di giorni, poi per ore studiate nella settimana, che va da lunedì a domenica.',
      'Per ognuno: i giorni di studio, il record, il prossimo esame, la media pesata sui CFU (30L vale 30) e i punti delle scommesse.',
    ],
  ],
  [
    '🔮 Scommesse sui voti',
    [
      'Sugli esami degli amici tocca “Scommetti sul voto” e scegli da 18 a 30L. Puoi cambiare idea fino a due giorni prima.',
      'Le puntate restano segrete fino al giorno dell’esame.',
      'Chi va più vicino prende 1 punto, chi indovina 3. Se l’esame non passa, niente punti.',
    ],
  ],
  [
    '🔔 Avvisi e calendario',
    [
      'Notizie del gruppo in cima a “Oggi”: chi ha superato un esame (senza voto), chi vuole essere consolato, come sono finite le tue scommesse.',
      '🆕 Le notizie stanno in una pillola sola: scorrono da sole ogni 3 secondi (o di lato col dito), la ✕ le chiude insieme.',
      '“Ha superato” resta 5 giorni da quando viene segnato (anche se il voto arriva tardi), “cerca consolazione” 3 giorni, le scommesse 30.',
      '“📅 Metti i miei esami nel calendario” (in fondo alla lista): scegli con la spunta quali aggiungere (di partenza sono tutti), poi “Aggiungi”. Promemoria il giorno prima alle 18. Se cambi una data, ripremilo.',
      'Hai sbagliato a eliminare o a segnare qualcosa? Hai 5 secondi per toccare “Annulla”.',
    ],
  ],
  [
    '🔔 Notifiche sul telefono 🆕',
    [
      '🆕 Una settimana prima di un tuo esame, alle 18: “Tra una settimana hai…”. Solo per i tuoi.',
      '🆕 La domenica alle 19 arriva il riassunto: ore studiate, giorni di fila e posto nel gruppo.',
      '🆕 Serve l’app sulla schermata Home. Poi tocca la 🔔 in alto, accanto alla tua faccina: “Attiva” e “Mandami una prova”. Finché non le attivi, te lo ricorda a ogni apertura.',
      'Il giorno prima di un esame: alle 18 per i tuoi, alle 18:30 per quelli degli amici. Poi alle 21 del giorno dopo “Com’è andata?”, alle 20 se la serie è a rischio, e quando un amico supera un esame (senza voto).',
      'Un “non passato” non avvisa nessuno. Con “Spegni” smetti di riceverle.',
    ],
  ],
  [
    '📱 Sul telefono',
    [
      'Mettila sulla schermata Home: in Safari tocca Condividi → “Aggiungi alla schermata Home”.',
      'Si apre anche senza rete con gli ultimi dati scaricati; per fare modifiche serve la connessione.',
      '🆕 Se un esame non si salva, il modulo resta aperto con quello che hai scritto.',
      'I dati si aggiornano da soli su tutti i telefoni. Quando esce una versione nuova compare “Aggiorna”, con una riga su cosa c’è di nuovo.',
    ],
  ],
  [
    '👀 Cosa vedono gli altri',
    [
      'Gli amici vedono i tuoi esami, voti compresi, e quanto studi. Il PIN protegge solo l’ingresso nell’app: non scriverci niente di riservato.',
    ],
  ],
]

/** Il "?" in alto; solo al primo accesso la guida si apre da sola. */
export function Help() {
  const [open, setOpen] = useState(() => !seen())
  useScrollLock(open)

  // Vista appena compare: se si esce dall'app senza chiuderla, non ricompare
  useEffect(() => {
    try {
      localStorage.setItem(KEY, 'si')
    } catch {
      /* ignora */
    }
  }, [])

  const close = () => setOpen(false)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <button className="help-btn" aria-label="Come funziona" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        ?
      </button>
      {open && (
        <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && close()}>
          <div className="sheet guide card" role="dialog" aria-modal="true" aria-label="Come funziona">
            <div className="sheet-head">
              <h3>📚 Come funziona</h3>
              <button className="sheet-close" aria-label="Chiudi" onClick={close}>
                ✕
              </button>
            </div>
            <p className="muted small">
              Ognuno mette i suoi esami: si vede chi ha cosa e quando, quanto manca e chi sta studiando.
            </p>
            {SECTIONS.map(([title, points]) => (
              <section key={title}>
                <h4>{title}</h4>
                <ul>
                  {points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </section>
            ))}
            <p className="muted small">La ritrovi quando vuoi col “?” in alto.</p>
            <button className="primary full" onClick={close}>
              Ho capito
            </button>
          </div>
        </div>
      )}
    </>
  )
}
