# Clevora · parte server (database, pagamenti, e-mail)

Costruita il 15-16 dicembre 2026. Tutto è pronto: manca solo un progetto Supabase su cui installarla.
Provata su PostgreSQL 16 con una copia delle regole di Supabase: 4 agenzie, richieste, distribuzione,
accettazione, crediti, esclusiva, rifiuto con riproposta, contestazione con rimborso, abbonamento Pro,
scadenza delle 48 ore, sicurezza (ogni agenzia vede solo i suoi dati, il proprietario non vede niente).

## Regole già dentro (prese da agences.html e conditions-agences.html)
- Una richiesta va al massimo a 3 agenzie (mai più di quante ne ha scelte il proprietario).
- L'agenzia vede tipo di bene, comune, superficie e tempi; nome, telefono, e-mail e via solo dopo aver accettato.
- 48 ore per accettare; poi la richiesta passa a un'altra agenzia della zona.
- Prezzi: vendita entro 3 mesi 120 €, 3–6 mesi 90 €, 6–12 mesi 60 €; oltre un anno o curiosità: non proposta.
- Esclusiva = doppio del prezzo, solo se nessun'altra agenzia ha già accettato.
- Pro 390 €/mese con 5 richieste incluse ogni mese, priorità a parità di condizioni.
- Contestazione entro 7 giorni: se accettata, il prezzo torna in crediti.
- Doppioni (stessa e-mail e stesso comune in 90 giorni), robot e invii troppo veloci non vanno alle agenzie.
- Chi ha già un mandato con un'agenzia finisce "Da controllare" nel pannello.
- RGPD: nessuna anonimizzazione automatica per anzianità. Verificare manualmente la necessità della conservazione e gestire le richieste di cancellazione dal pannello. Per installazioni precedenti eseguire database/003_conservazione_richieste.sql.

## Accensione (circa 20 minuti, quando c'è il progetto Supabase)
1. SQL Editor: esegui `database/001_clevora.sql`, poi `database/002_cron.sql` (sostituisci `<PROJECT_URL>`).
2. Edge Functions: pubblica le 5 cartelle di `functions/`, tutte con "Verify JWT" SPENTO
   (ogni funzione controlla da sé chi la chiama).
3. Secrets: `SITE_URL` (indirizzo del sito), `STRIPE_SECRET_KEY` (la incolla Mattia),
   `RESEND_API_KEY` e `MAIL_FROM` per le e-mail (finché mancano, le e-mail restano in coda e si vedono nel pannello).
4. SQL Editor: `select app_secret_set('stripe_setup_allowed','yes'); select app_secret_set('site_url','https://…');`
   poi chiama una volta la funzione `stripe-setup` (crea il webhook Stripe e ne salva il segreto).
5. Amministratore: dopo esserti registrato sul sito, `insert into admins select id from auth.users where email = 'TUA-EMAIL';`
6. `assets/js/config.js`: `supabaseUrl` e `supabaseAnonKey` (chiave pubblica). Il sito esce dalla modalità demo.
