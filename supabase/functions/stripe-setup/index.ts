// Clevora · configurazione Stripe una sola volta: crea il webhook verso stripe-webhook e ne salva il segreto nel database.
// Lavora solo se private.app_secrets.stripe_setup_allowed = 'yes' e si richiude da sola.
import Stripe from 'npm:stripe@17';
import { createClient } from 'npm:@supabase/supabase-js@2';

const EVENTS: Stripe.WebhookEndpointCreateParams.EnabledEvent[] = ['checkout.session.completed', 'customer.subscription.updated', 'customer.subscription.deleted', 'invoice.paid'];
Deno.serve(async () => {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  if ((await db.rpc('app_secret_get', { p_name: 'stripe_setup_allowed' })).data !== 'yes') return Response.json({ error: 'SETUP_CLOSED' }, { status: 403 });
  const key = Deno.env.get('STRIPE_SECRET_KEY'); if (!key) return Response.json({ error: 'STRIPE_SECRET_KEY_MISSING' }, { status: 400 });
  const stripe = new Stripe(key, { httpClient: Stripe.createFetchHttpClient() });
  const url = `${Deno.env.get('SUPABASE_URL')}/functions/v1/stripe-webhook`;
  for (const w of (await stripe.webhookEndpoints.list({ limit: 100 })).data.filter((w) => w.url === url)) await stripe.webhookEndpoints.del(w.id);
  const w = await stripe.webhookEndpoints.create({ url, enabled_events: EVENTS, description: 'Clevora (Supabase)' });
  await db.rpc('app_secret_set', { p_name: 'stripe_webhook_secret', p_value: w.secret! });
  await db.rpc('app_secret_set', { p_name: 'stripe_setup_allowed', p_value: 'no' });
  return Response.json({ ok: true });
});
