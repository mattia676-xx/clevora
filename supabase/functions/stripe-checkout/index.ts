// Clevora · pagamento dell'agenzia collegata: { kind: 'pack', pack } = crediti prepagati, { kind: 'pro' } = abbonamento Pro.
// I prezzi li legge il server dal database (tabelle credit_packs e plans), mai dal browser.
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
    const token = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
    const { data: { user } } = await db.auth.getUser(token);
    if (!user) return json({ error: 'AUTH_REQUIRED' }, 401);
    const { data: a } = await db.from('agencies').select('*').eq('user_id', user.id).maybeSingle();
    if (!a) return json({ error: 'NO_AGENCY' }, 400);
    if (a.status !== 'approved') return json({ error: 'AGENCY_NOT_ACTIVE' }, 400);
    const body = await req.json().catch(() => ({}));
    let customer = a.stripe_customer_id as string | null;
    if (!customer) {
      customer = (await stripe.customers.create({ email: a.email, name: a.legal_name, metadata: { agency_id: a.id, rcs: a.rcs_number ?? '' } })).id;
      await db.from('agencies').update({ stripe_customer_id: customer }).eq('id', a.id);
    }
    const common = { customer, client_reference_id: a.id, locale: 'fr' as const, tax_id_collection: { enabled: true },
      customer_update: { address: 'auto' as const, name: 'auto' as const }, billing_address_collection: 'required' as const };
    if (body.kind === 'pack') {
      const { data: k } = await db.from('credit_packs').select('*').eq('id', String(body.pack)).eq('is_active', true).maybeSingle();
      if (!k) return json({ error: 'PACK' }, 400);
      const s = await stripe.checkout.sessions.create({ ...common, mode: 'payment',
        line_items: [{ quantity: 1, price_data: { currency: 'eur', unit_amount: k.amount_cents, tax_behavior: 'exclusive',
          product_data: { name: `Clevora · crédits ${Math.round(k.credit_cents / 100)} €` } } }],
        invoice_creation: { enabled: true }, metadata: { agency_id: a.id, pack: k.id, kind: 'pack' },
        success_url: `${SITE}/espace/?paid=1#billing`, cancel_url: `${SITE}/espace/#billing` });
      return json({ url: s.url });
    }
    if (body.kind === 'pro') {
      if (a.plan_id === 'pro' && ['active', 'trialing', 'past_due'].includes(a.subscription_status)) return json({ error: 'ALREADY_PRO' }, 400);
      const { data: p } = await db.from('plans').select('*').eq('id', 'pro').single();
      const line = p.stripe_price ? { price: p.stripe_price, quantity: 1 }
        : { quantity: 1, price_data: { currency: 'eur', unit_amount: p.monthly_cents, tax_behavior: 'exclusive' as const, recurring: { interval: 'month' as const },
            product_data: { name: 'Clevora Pro' } } };
      const s = await stripe.checkout.sessions.create({ ...common, mode: 'subscription', line_items: [line],
        subscription_data: { metadata: { agency_id: a.id, plan: 'pro' } }, metadata: { agency_id: a.id, kind: 'pro' },
        success_url: `${SITE}/espace/?paid=1#billing`, cancel_url: `${SITE}/espace/#billing` });
      return json({ url: s.url });
    }
    return json({ error: 'KIND' }, 400);
  } catch (e) { return json({ error: (e as Error).message }, 400); }
});
