# 📚 Countdown Esami

Web app per il gruppo: ognuno inserisce i propri esami e si vede **chi ha cosa e quando**, con i **giorni mancanti** e una **streak di studio** (giorni di fila in cui hai studiato), più una classifica.

React + Vite + TypeScript, dati condivisi su **Supabase** (Postgres + realtime).

## Funzionalità

- 🏠 Menu in basso: **Oggi** (prossimo esame, studio, CFU, esami in arrivo, podio), **Esami** (lista completa) e **Classifica**
- ⏱️ Timer di studio, che va avanti anche ad app chiusa
- 👤 Scegli il tuo nome (o aggiungiti) con un PIN di 4 cifre; il dispositivo se lo ricorda. Emoji e colore sono unici per persona
- 🗓️ Esami di tutti, raggruppati per mese, colorati per urgenza (verde da 14 giorni in su, giallo sotto i 14, arancione sotto i 7, rosso pulsante negli ultimi 3), con il colore e la faccina di chi lo dà
- ➕ "Esame già dato" per inserire subito quelli passati, con CFU e voto
- ❓ "Com'è andata?" per gli esami con la data passata: ho il voto, non passato o spostato
- ✏️ Modifica i tuoi esami (materia, data, CFU, scritto/orale, voto)
- 📊 Linea dei CFU verso la laurea sopra il prossimo esame: toccandola si apre il libretto (CFU fatti e mancanti, media, esami per anno accademico da ottobre a settembre, totale del corso)
- 📱 Si aggiunge alla schermata Home e si apre come un'app (su iPhone un avviso spiega come)
- 📅 I tuoi esami nel calendario del telefono, con un promemoria il giorno prima alle 18
- 🎉 In cima le notizie del gruppo: chi ha superato un esame negli ultimi 7 giorni (senza voto)
- 🔁 Voto rifiutato o non passato: resta lo storico dei tentativi. Dopo un "non passato" scegli il nuovo appello o lo lasci con data da decidere. Un tentativo segnato per sbaglio si può annullare. Nessun annuncio al gruppo, a meno di toccare "Fammi consolare"
- 🔮 Scommesse sul voto degli amici (si punta fino a due giorni prima; segrete fino al giorno dell'esame): 1 punto al più vicino, 3 se indovini. In cima all'app ti avvisa se hai vinto
- ↩️ Niente finestre di conferma: dopo aver eliminato o segnato qualcosa hai 5 secondi per toccare "Annulla"
- 📝 Per ogni esame puoi scegliere scritto, orale, entrambi oppure idoneità (conta nei CFU, non nella media, niente scommesse)
- 🧩 Parziale / esonero: countdown, voto e scommesse, ma niente CFU e fuori dalla media e dal libretto
- 🧹 Nomi in ordine: niente emoji né tutto maiuscolo (restano sigle, livelli come B1 e numeri romani)
- 🔎 Filtro per persona. "Passati" è una vista a parte, dal più recente, con il voto in grande e mese e anno
- ✅ Segna un esame come passato (con CFU e voto), oppure eliminalo (solo i tuoi)
- 🎓 Media dei voti pesata sui CFU in classifica (30L vale 30; le idoneità non contano). I CFU di ognuno si vedono solo nella sua barra
- 🔥 "Hai studiato oggi?" → 30 min / 1h / 2h / 3h oppure orario di inizio e fine: la durata la calcola l'app e più sessioni si sommano (massimo 18 ore al giorno)
- ⏪ Dimenticato di segnarlo? Puoi recuperare (o correggere) il giorno prima
- 🥇 In "Oggi", chi ha vinto la settimana scorsa
- 🏆 Classifica: streak, record, giorni e ore della settimana (da lunedì a domenica), prossimo esame di ognuno
- ❔ Guida a tutte le funzioni: si apre la prima volta e poi dal "?" in alto (`src/components/Help.tsx`, da aggiornare insieme alle funzioni)
- 🧠 Studia con l'AI, gratis e fai da te: l'app prepara il prompt, tu lo usi nel tuo Claude/ChatGPT col PDF degli appunti e incolli la risposta. Diventa un quiz, delle flashcard (ripasso a scatole di Leitner) o una mappa, visibili a tutti e condivisi tra esami con lo stesso nome; li crea solo chi ha l'esame. L'app non chiama nessuna AI
- ⚡ Aggiornamenti in tempo reale tra i telefoni di tutti
- 🔔 Notifiche sul telefono: vigilia dell’esame, com’è andata, serie a rischio, amici che superano un esame (configurazione: `supabase/notifiche.sql` e la funzione in `supabase/functions/notifiche/`)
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
   Poi fai lo stesso con [`supabase/pin.sql`](supabase/pin.sql) (attiva il PIN) e con [`supabase/voti.sql`](supabase/voti.sql) (CFU e voti), poi [`supabase/tentativi-scommesse.sql`](supabase/tentativi-scommesse.sql) e [`supabase/studio-ai.sql`](supabase/studio-ai.sql) (Studia con l'AI)
3. **Project Settings → API**: copia *Project URL* e *anon public key*
4. Copia `.env.example` in `.env` e incollali:
   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```
5. `npm run dev` → il badge "demo" sparisce

> ⚠️ Il PIN protegge solo l'ingresso nell'app: il database resta leggibile e scrivibile da chiunque abbia il link e sappia usare le API. Va bene tra amici, non metterci dati sensibili.
>
> PIN dimenticato? Nell'SQL Editor: `delete from member_pins where member_id = (select id from members where name = 'Nome');`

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
  components/
    Onboarding.tsx      "chi sei?"
    Home.tsx            la schermata "Oggi"
    StudyCard.tsx       serie, settimana e timer
    StudyToday.tsx      check-in di studio a mano
    ExamForm.tsx        nuovo esame
    ExamList.tsx        lista esami con countdown
    Leaderboard.tsx     classifica
  lib/
    store.ts            dati: Supabase oppure demo (localStorage)
    offline.ts          ultima copia dei dati per quando manca la rete
    dates.ts            countdown e calcolo streak
    types.ts
public/sw.js            service worker: apre l'app anche offline
supabase/schema.sql     tabelle e permessi
supabase/pin.sql        PIN a 4 cifre
supabase/voti.sql       CFU e voti
supabase/tentativi-scommesse.sql  voti rifiutati e scommesse
supabase/studio-ai.sql  materiali di studio e progressi
supabase/limite.sql     (facoltativo) massimo 18 ore anche nel database
```

In [`archivio/home-prima.html`](archivio/home-prima.html) c'è la versione precedente alla home "Oggi", con dati di prova: si apre con un doppio clic.
