# 📚 Countdown Esami

Web app per il gruppo: ognuno inserisce i propri esami e si vede **chi ha cosa e quando**, con i **giorni mancanti** e una **streak di studio** (giorni di fila in cui hai studiato), più una classifica.

React + Vite + TypeScript, dati condivisi su **Supabase** (Postgres + realtime). Aspetto “liquid glass” su sfondo grafite, chiaro o scuro come il telefono.

## Funzionalità

- 🏠 Menu in basso: **Oggi** (prossimo esame, studio, vincitore della settimana, giorni di studio, CFU, esami in arrivo, podio), **Esami** (lista completa) e **Classifica**
- ⏱️ Timer di studio, che va avanti anche ad app chiusa
- 📅 I tuoi giorni di studio: un quadratino per giorno, più acceso dove hai studiato di più, per mese o per anno, con giorni, ore e serie migliore
- 🟢 Chi sta studiando adesso, in cima a “Oggi” (`supabase/studiando.sql`)
- 👤 Scegli il tuo nome (o aggiungiti) con un PIN di 4 cifre; il dispositivo se lo ricorda. Emoji e colore sono unici per persona
- 🗓️ Esami di tutti, raggruppati per mese, colorati per urgenza (verde da 14 giorni in su, giallo sotto i 14, arancione sotto i 7, rosso pulsante negli ultimi 3), con il colore e la faccina di chi lo dà
- ➕ "Esame già dato" per inserire subito quelli passati, con CFU e voto
- ❓ "Com'è andata?" per gli esami con la data passata: ho il voto, non passato o spostato
- ✏️ Modifica i tuoi esami (materia, data, CFU, scritto/orale, voto): “Modifica” ed “Elimina” stanno dietro il “⋯” sulla carta
- 📊 Linea dei CFU verso la laurea: toccandola si apre il libretto (percentuale e CFU mancanti, media, esami per anno accademico da ottobre a settembre, totale del corso). Si chiude anche trascinandolo giù
- 🎓 Voto di partenza alla laurea: media ponderata × 115 / 30, più 0,02 per ogni CFU con lode; con la discussione fino a 5 punti in più (massimo 110)
- 📱 Si aggiunge alla schermata Home e si apre come un'app (su iPhone un avviso spiega come)
- 📅 I tuoi esami nel calendario del telefono, scegliendo con la spunta quali aggiungere, con un promemoria il giorno prima alle 18
- 🎉 In cima le notizie del gruppo, in una pillola sola che scorre da sé ogni 3 secondi: chi ha superato un esame (5 giorni, senza voto), chi vuole essere consolato (3 giorni), come sono finite le tue scommesse (30 giorni)
- 🔁 Voto rifiutato o non passato: resta lo storico dei tentativi. Dopo un "non passato" scegli il nuovo appello o lo lasci con data da decidere. Un tentativo segnato per sbaglio si può annullare. Nessun annuncio al gruppo, a meno di toccare "Fammi consolare"
- 🔮 Scommesse sul voto degli amici (si punta fino a due giorni prima; segrete fino al giorno dell'esame): 1 punto al più vicino, 3 se indovini. In cima all'app ti avvisa se hai vinto
- ↩️ Niente finestre di conferma: dopo aver eliminato o segnato qualcosa hai 5 secondi per toccare "Annulla"
- 📝 Per ogni esame puoi scegliere scritto, orale, entrambi oppure idoneità (conta nei CFU, non nella media, niente scommesse)
- 🧩 Parziale / esonero: countdown, voto e scommesse, ma niente CFU e fuori dalla media e dal libretto
- 🧹 Nomi in ordine: niente emoji né tutto maiuscolo (restano sigle, livelli come B1 e numeri romani)
- 🔎 Filtro per persona. "Passati" è una vista a parte, dal più recente, con il voto in grande e mese e anno
- ✅ Segna un tuo esame come passato, con CFU e voto
- 🎓 Media dei voti pesata sui CFU in classifica (30L vale 30; le idoneità non contano). I CFU di ognuno si vedono solo nella sua barra
- 🔥 Studio a mano: 30 min / 1h / 2h / 3h oppure orario di inizio e fine: la durata la calcola l'app e più sessioni si sommano (massimo 18 ore al giorno)
- ⚠️ Se ieri hai studiato e oggi non ancora, un avviso ricorda che la serie è a rischio
- ❓ A fine timer chiede “Hai studiato davvero…?”: se era rimasto acceso, si corregge il tempo
- ⏪ Dimenticato di segnarlo? Puoi recuperare (o correggere) il giorno prima
- 🥇 In "Oggi", chi ha vinto la settimana scorsa
- 🏆 Classifica: streak, record, giorni e ore della settimana (da lunedì a domenica), prossimo esame di ognuno
- ❔ Guida a tutte le funzioni: si apre la prima volta e poi dal "?" in alto (`src/components/Help.tsx`, da aggiornare insieme alle funzioni)
- 🧠 Studia con l'AI, gratis e fai da te: l'app prepara il prompt, tu lo usi nel tuo Claude/ChatGPT col PDF degli appunti e incolli la risposta. Diventa un quiz, delle flashcard (ripasso a scatole di Leitner) o una mappa, visibili a tutti e condivisi tra esami con lo stesso nome; li crea solo chi ha l'esame. L'app non chiama nessuna AI
- ⚡ Aggiornamenti in tempo reale tra i telefoni di tutti
- 🔔 Notifiche sul telefono, dalla campanella in alto (chi non le ha attive riceve un promemoria all’apertura): una settimana prima e la sera prima del tuo esame, la sera prima di quello degli amici, “com’è andata?”, serie a rischio, amici che superano un esame e il riassunto della domenica
- 💾 Copia di sicurezza ogni notte dentro Supabase, ultime 30 (`supabase/backup.sql`, lì è scritto anche come ripristinare)
- 📴 Si apre anche senza rete, con gli ultimi dati scaricati (le modifiche richiedono la connessione: se un salvataggio fallisce, il timer di studio e il modulo restano lì per riprovare)
- 🔄 Quando esce una versione nuova l'app lo dice, con una riga sulle novità (`public/novita.txt`, da aggiornare a ogni rilascio)

La streak non si azzera a mezzanotte: se ieri hai studiato e oggi non ancora, vale fino a fine giornata.

## Avvio in locale

```bash
npm install
npm run dev
npm test        # test automatici
```

Senza configurazione parte in **modalità demo** (dati salvati solo nel browser), utile per provarla.

## Collegare Supabase (per condividere i dati col gruppo)

1. Crea un progetto gratuito su [supabase.com](https://supabase.com)
2. **SQL Editor** → incolla il contenuto di [`supabase/schema.sql`](supabase/schema.sql) → **Run**
   Poi fai lo stesso, in quest'ordine, con [`pin.sql`](supabase/pin.sql) (PIN), [`voti.sql`](supabase/voti.sql) (CFU e voti), [`tentativi-scommesse.sql`](supabase/tentativi-scommesse.sql), [`studio-ai.sql`](supabase/studio-ai.sql) (Studia con l'AI), [`studiando.sql`](supabase/studiando.sql) (chi sta studiando) e [`backup.sql`](supabase/backup.sql) (copia di sicurezza). Per le notifiche vedi sotto
3. **Project Settings → API**: copia *Project URL* e *anon public key*
4. Copia `.env.example` in `.env` e incollali:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
5. `npm run dev` → il badge "demo" sparisce

> PIN dimenticato? Nell'SQL Editor: `delete from member_pins where member_id = (select id from members where name = 'Nome');`

## Notifiche

Serve una coppia di chiavi VAPID (`npx web-push generate-vapid-keys`).

1. La chiave pubblica va in `src/lib/push.ts`
2. **Edge Functions** → crea la funzione `notifiche` con [`index.ts`](supabase/functions/notifiche/index.ts) e [`logic.ts`](supabase/functions/notifiche/logic.ts), disattiva *Verify JWT* e pubblicala
3. **Edge Functions → Secrets**: `VAPID_PUBLIC` e `VAPID_PRIVATE` (la privata non va mai nel repo)
4. In [`supabase/notifiche.sql`](supabase/notifiche.sql) metti l'indirizzo del tuo progetto, poi eseguilo nell'SQL Editor

Quando cambiano `index.ts` o `logic.ts` vanno ripubblicati a mano su Supabase: GitHub non lo fa.

## Pubblicarla online (GitHub Pages)

È tutto automatico con le GitHub Actions in `.github/workflows/`:

- **deploy.yml**: a ogni push su `main` esegue i test, compila l'app e (solo se passano) la pubblica su
  `https://<utente>.github.io/countdown-esami/`
- **keep-alive.yml**: ogni 3 giorni fa una lettura su Supabase, così il progetto gratuito non va in pausa

Configurazione (una volta sola):

1. Repo → **Settings → Pages** → Source: **GitHub Actions**
2. Repo → **Settings → Secrets and variables → Actions** → **New repository secret**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. **Actions → Pubblica su GitHub Pages → Run workflow** (o fai un push)

> GitHub disattiva le Action programmate dopo 60 giorni senza commit nel repo e manda una mail: in quel caso basta riattivare "Tieni sveglio Supabase" dalla tab Actions.

## Struttura

```
src/
  App.tsx               schermata principale e logica
  glass.css             il look “liquid glass” (sopra styles.css)
  components/
    Onboarding.tsx      "chi sei?"
    Home.tsx            la schermata "Oggi"
    StudyCard.tsx       serie, settimana e timer
    StudyToday.tsx      check-in di studio a mano
    StudyHistory.tsx    calendario dei giorni di studio
    StudyingNow.tsx     chi sta studiando adesso
    GroupNews.tsx       la pillola delle notizie
    Notifications.tsx   campanella e promemoria delle notifiche
    ExamForm.tsx        nuovo esame
    ExamList.tsx        lista esami con countdown
    Libretto.tsx        CFU, media e voto di laurea
    Leaderboard.tsx     classifica
    StudyPanel.tsx      "Studia con l'AI"
  lib/
    store.ts            dati: Supabase oppure demo (localStorage)
    offline.ts          ultima copia dei dati per quando manca la rete
    push.ts             iscrizione del telefono alle notifiche
    dates.ts            countdown e calcolo streak
    grades.ts           media, CFU e voto di laurea
    ranking.ts          ordine della classifica
    types.ts
public/sw.js            service worker: apre l'app anche offline e mostra le notifiche
supabase/
  schema.sql            tabelle e permessi
  pin.sql               PIN a 4 cifre
  voti.sql              CFU e voti
  tentativi-scommesse.sql  voti rifiutati e scommesse
  studio-ai.sql         materiali di studio e progressi
  studiando.sql         chi sta studiando adesso
  notifiche.sql         iscrizioni e invio ogni 5 minuti
  backup.sql            copia di sicurezza notturna
  limite.sql            (facoltativo) massimo 18 ore anche nel database
  functions/notifiche/  la funzione che spedisce le notifiche
```

In [`archivio/home-prima.html`](archivio/home-prima.html) c'è la versione precedente alla home "Oggi", con dati di prova: si apre con un doppio clic.
