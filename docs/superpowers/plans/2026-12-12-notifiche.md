# Notifiche push

**Obiettivo:** avvisare sul telefono anche ad app chiusa, con Web Push spedite da Supabase.

**Come:** pg_cron chiama ogni 5 minuti la funzione `notifiche`; la funzione decide cosa mandare
(ora italiana), si segna cosa ha spedito in `notifications_sent` e spedisce alle iscrizioni
in `push_subscriptions`. Su iPhone serve l'app sulla schermata Home (iOS 16.4+).

## Regole approvate

| Notifica | A chi | Quando | Testo |
|---|---|---|---|
| Vigilia | a te | dalle 18:00 | Domani hai {esame} |
| Vigilia | agli altri | dalle 18:00 | {nome} domani ha {esame} |
| Com'è andata | a te | dalle 21:00 del giorno dopo | Com'è andata {esame}? |
| Superato | agli altri | dopo 2 minuti | {nome} ha superato {esame} 🎉 (senza voto) |
| Serie a rischio | a te | dalle 20:00 | Studia oggi per non perdere la serie 🔥 |

- "Com'è andata" non parte se l'esito è segnato o l'esame spostato.
- "Superato" non parte per "Esame già dato" né se si tocca "Annulla".
- "Serie a rischio": ieri ha studiato, oggi niente. Il timer acceso non si vede dal server.
- Un "non passato" non avvisa mai.
- Un solo interruttore per telefono; il telefono segue l'ultimo profilo entrato.

## Passi (ognuno: test che fallisce, codice, test che passa)

1. `supabase/notifiche.sql` + test con PGlite: tabelle chiuse alla chiave pubblica, funzioni
   `push_ready/save_push/delete_push`, `exams.passed_at` col suo trigger. La parte pg_cron
   sta in fondo, dopo il segno `-- CRON`.
2. `supabase/functions/notifiche/logic.ts` (`plan`) + test; `index.ts` spedisce.
3. `public/sw.js`: mostra la notifica e apre l'app al tocco.
4. `src/lib/push.ts`, metodi nello store, `components/Notifications.tsx` in "Oggi" + test.
5. Guida, novità, README.
