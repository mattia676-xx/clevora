-- Rimuove solo la vecchia pianificazione, anche se già disattivata.
select cron.unschedule(jobid)
from cron.job where jobname = 'clv-gdpr';
