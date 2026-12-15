// Clevora · portale clienti Stripe (fatture, carta, disdetta del Pro) per l'agenzia collegata.
import Stripe from 'npm:stripe@17';
import { createClient } from 'npm:@supabase/supabase-js@2';

const SITE = Deno.env.get('SITE_URL') ?? 'https://clevora.lu';
const cors = { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const key = Deno.env.get('STRIPE_SECRET_KEY'); if (!key) return json({ error: 'PAYMENT_NOT_ACTIVE' }, 503);
    const stripe = new Stripe(key, { httpClient: Stripe.createFetchHttpClient() });
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    const { data: { user } } = await db.auth.getUser((req.headers.get('Authorization') ?? '').replace('Bearer ', ''));
    if (!user) return json({ error: 'AUTH_REQUIRED' }, 401);
    const { data: a } = await db.from('agencies').select('stripe_customer_id').eq('user_id', user.id).maybeSingle();
    if (!a?.stripe_customer_id) return json({ error: 'NO_CUSTOMER' }, 400);
    const s = await stripe.billingPortal.sessions.create({ customer: a.stripe_customer_id, return_url: `${SITE}/espace/#billing` });
    return json({ url: s.url });
  } catch (e) { return json({ error: (e as Error).message }, 400); }
});
