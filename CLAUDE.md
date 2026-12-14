# Countdown Esami: contesto del progetto

PWA per un gruppo di amici: esami di tutti con countdown, studio e serie, classifica, scommesse sui voti, "Studia con l'AI", notifiche. In uso su GitHub Pages; repository **pubblico**.
Interfaccia e commenti in italiano. Nicolò preferisce risposte brevi e dirette. L'elenco completo delle funzioni e la struttura sono nel `README.md`.

## Stack e comandi

React 18 + Vite 5 + TypeScript, Supabase (Postgres, Realtime, Edge Functions). Node 24.

```
npm install
npm run dev
npm test          # Vitest (SQL provato con PGlite)
npm run build     # tsc -b + vite build
```

Senza `.env` l'app parte in modalità demo (localStorage).

## Pubblicazione

Ogni push su `main` esegue i test e, solo se passano, pubblica il sito (`.github/workflows/deploy.yml`). `keep-alive.yml` legge da Supabase ogni 3 giorni per non farlo andare in pausa.

Non vanno online da soli:
- gli script SQL in `supabase/`: si eseguono a mano nell'SQL Editor, nell'ordine indicato nel README
- la Edge Function `supabase/functions/notifiche/`: va ripubblicata a mano dopo ogni modifica

## Da aggiornare insieme alle funzioni

- `src/components/Help.tsx` (guida nell'app)
- `public/novita.txt` (riga mostrata quando esce la versione nuova, a ogni rilascio)
- `README.md`

## Attenzione

- Il repository è pubblico: mai committare `.env` o `chiavi-notifiche.txt` (chiave privata delle notifiche).
- `.env` collega al database vero del gruppo: per le prove usare la modalità demo.
- `archivio/home-prima.html` è la vecchia home, tenuta solo come riferimento.
