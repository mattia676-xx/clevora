// Clevora · webhook Stripe: crediti comprati, abbonamento Pro (attivo, rinnovato, disdetto).
// Il segreto di firma è nel database (lo salva stripe-setup), oppure nella variabile STRIPE_WEBHOOK_SECRET.
import Stripe from 'npm:stripe@17';
import { createClient } from 'npm:@supabase/supabase-js@2';

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, { httpClient: Stripe.createFetchHttpClient() });
  const body = await req.text();
  let ev: Stripe.Event;
  try {
    const whsec = Deno.env.get('STRIPE_WEBHOOK_SECRET') || (await db.rpc('app_secret_get', { p_name: 'stripe_webhook_secret' })).data;
    ev = await stripe.webhooks.constructEventAsync(body, req.headers.get('Stripe-Signature')!, whsec!, undefined, Stripe.createSubtleCryptoProvider());
  } catch (e) { return new Response(`bad signature: ${(e as Error).message}`, { status: 400 }); }
  if ((await db.from('stripe_events').select('id').eq('id', ev.id).maybeSingle()).data) return new Response('already');
  const agencyByCustomer = async (c: string) => (await db.from('agencies').select('id').eq('stripe_customer_id', c).maybeSingle()).data?.id as string | undefined;
  const sync = async (sub: Stripe.Subscription, newPeriod: boolean) => {
    const agency = sub.metadata?.agency_id || await agencyByCustomer(String(sub.customer));
    if (!agency) return;
    const end = (sub.items?.data?.[0] as any)?.current_period_end ?? (sub as any).current_period_end;
    const { error } = await db.rpc('stripe_subscription', { p_agency: agency, p_customer: String(sub.customer), p_sub: sub.id, p_status: sub.status,
      p_period_end: end ? new Date(end * 1000).toISOString() : null, p_new_period: newPeriod });
    if (error) throw error;
  };
  try {
    switch (ev.type) {
      case 'checkout.session.completed': {
        const s = ev.data.object as Stripe.Checkout.Session;
        if (s.mode === 'payment' && s.payment_status === 'paid' && s.metadata?.kind === 'pack') {
          const { error } = await db.rpc('stripe_credit_purchase', { p_agency: s.metadata.agency_id, p_pack: s.metadata.pack, p_ref: s.id });
          if (error) throw error;
        }
        if (s.mode === 'subscription' && s.subscription) await sync(await stripe.subscriptions.retrieve(String(s.subscription)), true);
        break;
      }
      case 'customer.subscription.updated': case 'customer.subscription.deleted':
        await sync(ev.data.object as Stripe.Subscription, false); break;
      case 'invoice.paid': {
        // ogni rinnovo mensile: di nuovo 5 richieste incluse
        const inv = ev.data.object as any;
        const subId = inv.subscription ?? inv.parent?.subscription_details?.subscription;
        if (subId && inv.billing_reason === 'subscription_cycle') await sync(await stripe.subscriptions.retrieve(String(subId)), true);
        break;
      }
    }
    await db.from('stripe_events').insert({ id: ev.id, type: ev.type });
    return new Response('ok');
  } catch (e) { console.error(e); return new Response('error', { status: 500 }); }
});
