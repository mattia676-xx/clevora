-- Clevora · lavori automatici (pg_cron + pg_net). Sostituire solo <PROJECT_URL> (es. https://abcd.supabase.co).
create extension if not exists pg_cron;
create extension if not exists pg_net;
-- segreto per le chiamate pianificate, generato dal database
insert into private.app_secrets(name, value) values ('cron_secret', encode(extensions.gen_random_bytes(32), 'hex')) on conflict (name) do nothing;
-- scadenza delle proposte (48 ore) e riproposta ad altre agenzie
select cron.schedule('clv-expire-offers', '*/15 * * * *', 'select public.expire_offers()');
-- invio delle e-mail in coda
select cron.schedule('clv-mail-outbox', '*/5 * * * *', $c$
  select net.http_post(url := '<PROJECT_URL>/functions/v1/mail-outbox',
    headers := jsonb_build_object('Content-Type','application/json','x-cron-secret',(select value from private.app_secrets where name='cron_secret')),
    body := '{}'::jsonb)
$c$);
-- Le richieste non scadono automaticamente. Disattiva solo il vecchio job.
select cron.alter_job(jobid, active := false)
from cron.job where jobname = 'clv-gdpr' and active;
