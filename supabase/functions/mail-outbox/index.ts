// Clevora · spedisce le e-mail in coda (tabella outbox) con Resend. Chiamata dal cron ogni 5 minuti.
// Senza RESEND_API_KEY le e-mail restano in coda (nulla si perde) e si vedono nel pannello.
import { createClient } from 'npm:@supabase/supabase-js@2';

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const secret = Deno.env.get('CRON_SECRET') || (await db.rpc('app_secret_get', { p_name: 'cron_secret' })).data;
  if (!secret || req.headers.get('x-cron-secret') !== secret) return new Response('forbidden', { status: 403 });
  const key = Deno.env.get('RESEND_API_KEY'); const from = Deno.env.get('MAIL_FROM') ?? 'Clevora <noreply@clevora.lu>';
  if (!key) return Response.json({ sent: 0, note: 'RESEND_API_KEY missing' });
  const { data: rows } = await db.from('outbox').select('*').eq('status', 'queued').lt('attempts', 5).order('id').limit(40);
  let sent = 0;
  for (const m of rows ?? []) {
    const html = `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55;color:#1d1d1b;max-width:560px">${m.html}<hr style="border:0;border-top:1px solid #ddd;margin:24px 0"><p style="font-size:12px;color:#777">Clevora · Luxembourg</p></div>`;
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [m.to_email], subject: m.subject, html }) });
    if (r.ok) { sent++; await db.from('outbox').update({ status: 'sent', sent_at: new Date().toISOString(), attempts: m.attempts + 1 }).eq('id', m.id); }
    else { const t = (await r.text()).slice(0, 300); await db.from('outbox').update({ status: m.attempts + 1 >= 5 ? 'failed' : 'queued', attempts: m.attempts + 1, last_error: t }).eq('id', m.id); }
  }
  return Response.json({ sent });
});
