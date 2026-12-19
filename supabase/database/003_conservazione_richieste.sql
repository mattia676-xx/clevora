-- Le richieste non scadono automaticamente. Disattiva solo il vecchio job.
select cron.alter_job(jobid, active := false)
from cron.job where jobname = 'clv-gdpr' and active;
