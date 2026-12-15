-- =====================================================================
--  CLEVORA · database completo (Supabase / PostgreSQL 15+)
--  Proprietari chiedono una stima → la richiesta va a 1–3 agenzie della zona →
--  l'agenzia vede la richiesta senza coordinate, accetta e paga (crediti o abbonamento Pro).
--  Da eseguire UNA volta in un progetto Supabase nuovo: SQL Editor → incolla → Run.
--  Le regole (prezzi, 48 ore, max 3 agenzie, esclusiva ×2, contestazione 7 giorni)
--  sono quelle pubblicate su agences.html e conditions-agences.html.
-- =====================================================================
create extension if not exists pgcrypto with schema extensions;
set search_path = public, extensions;

-- ---------------------------------------------------------------- impostazioni
create table if not exists categories (
  id text primary key,
  name_i18n jsonb not null default '{}',
  max_agencies int not null default 3 check (max_agencies between 1 and 5),
  offer_ttl_hours int not null default 48 check (offer_ttl_hours between 1 and 240),
  dispute_days int not null default 7 check (dispute_days between 1 and 60),
  auto_distribute boolean not null default true,
  is_active boolean not null default true
);
insert into categories (id, name_i18n, max_agencies, offer_ttl_hours, dispute_days, auto_distribute, is_active) values
 ('sale-valuation',     '{"fr":"Estimation et vente","en":"Valuation and sale","it":"Valutazione e vendita","de":"Bewertung und Verkauf"}', 3, 48, 7, true, true),
 ('rental-management',  '{"fr":"Gestion locative","en":"Rental management","it":"Gestione locativa","de":"Mietverwaltung"}', 3, 48, 7, true, false),
 ('moving',             '{"fr":"Déménagement","en":"Moving","it":"Trasloco","de":"Umzug"}', 3, 24, 7, true, false)
on conflict (id) do nothing;

create table if not exists pricing (
  category_id text not null references categories(id) on delete cascade,
  timing text not null check (timing in ('lt3','3to6','6to12','gt12','curious')),
  shared_cents int not null default 0 check (shared_cents >= 0),
  exclusive_cents int not null default 0 check (exclusive_cents >= 0),
  distribute boolean not null default true,
  primary key (category_id, timing)
);
insert into pricing values
 ('sale-valuation','lt3',12000,24000,true),
 ('sale-valuation','3to6',9000,18000,true),
 ('sale-valuation','6to12',6000,12000,true),
 ('sale-valuation','gt12',0,0,false),
 ('sale-valuation','curious',0,0,false)
on conflict do nothing;

create table if not exists plans (
  id text primary key,
  name text not null,
  monthly_cents int not null default 0,
  included_leads int not null default 0,
  priority int not null default 0,
  stripe_price text
);
insert into plans values ('payg','À la demande',0,0,0,null), ('pro','Pro',39000,5,10,null) on conflict do nothing;

create table if not exists credit_packs (
  id text primary key,
  amount_cents int not null check (amount_cents > 0),
  credit_cents int not null check (credit_cents > 0),
  is_active boolean not null default true
);
insert into credit_packs values ('pack-500',50000,50000,true),('pack-1000',100000,100000,true),('pack-2000',200000,200000,true) on conflict do nothing;

create table if not exists communes (
  id serial primary key,
  name text not null unique
);
insert into communes (name) select unnest(array['Beaufort','Bech','Beckerich','Berdorf','Bertrange','Bettembourg','Bettendorf','Betzdorf','Bissen','Biwer','Boulaide','Bourscheid','Bous-Waldbredimus','Clervaux','Colmar-Berg','Consdorf','Contern','Dalheim','Diekirch','Differdange','Dippach','Dudelange','Echternach','Ell','Erpeldange','Esch-sur-Alzette','Esch-sur-Sûre','Ettelbruck','Feulen','Fischbach','Flaxweiler','Frisange','Garnich','Goesdorf','Grevenmacher','Groussbus-Wal','Habscht','Heffingen','Helperknapp','Hesperange','Junglinster','Käerjeng','Kayl','Kehlen','Kiischpelt','Koerich','Kopstal','Lac de la Haute-Sûre','Larochette','Lenningen','Leudelange','Lintgen','Lorentzweiler','Luxembourg','Mamer','Manternach','Mersch','Mertert','Mertzig','Mondercange','Mondorf-les-Bains','Niederanven','Nommern','Parc Hosingen','Pétange','Préizerdaul','Putscheid','Rambrouch','Reckange-sur-Mess','Redange','Reisdorf','Remich','Roeser','Rosport-Mompach','Rumelange','Saeul','Sandweiler','Sanem','Schengen','Schieren','Schifflange','Schuttrange','Stadtbredimus','Steinfort','Steinsel','Strassen','Tandel','Troisvierges','Useldange','Vallée de l''Ernz','Vianden','Vichten','Waldbillig','Walferdange','Weiler-la-Tour','Weiswampach','Wiltz','Wincrange','Winseler','Wormeldange'])
on conflict (name) do nothing;

-- ---------------------------------------------------------------- agenzie
create table if not exists agencies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  legal_name text not null check (length(legal_name) between 2 and 200),
  trade_name text check (trade_name is null or length(trade_name) <= 200),
  rcs_number text not null check (length(rcs_number) between 2 and 40),
  vat_number text,
  permit_number text not null check (length(permit_number) between 2 and 60),
  email text not null,
  phone text not null,
  website text, address text, postcode text, city text,
  description text check (description is null or length(description) <= 1500),
  languages text[] not null default '{fr}',
  status text not null default 'pending' check (status in ('pending','approved','suspended')),
  plan_id text not null default 'payg' references plans(id),
  subscription_status text,
  stripe_customer_id text unique,
  stripe_subscription_id text,
  current_period_end timestamptz,
  included_left int not null default 0 check (included_left >= 0),
  credits_cents int not null default 0 check (credits_cents >= 0),
  paused boolean not null default false,
  monthly_cap int check (monthly_cap is null or monthly_cap between 1 and 1000),
  last_offered_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists agency_zones (
  agency_id uuid not null references agencies(id) on delete cascade,
  category_id text not null references categories(id),
  commune_id int not null references communes(id),
  primary key (agency_id, category_id, commune_id)
);
create index if not exists agency_zones_commune on agency_zones(category_id, commune_id);

create table if not exists admins ( user_id uuid primary key references auth.users(id) on delete cascade );

-- ---------------------------------------------------------------- richieste
create sequence if not exists lead_ref_seq start 1001;
create table if not exists leads (
  id uuid primary key default gen_random_uuid(),
  ref text not null unique default ('CL' || nextval('lead_ref_seq')),
  portal text not null default 'clevora-lu',
  category_id text not null default 'sale-valuation' references categories(id),
  lang text not null default 'fr',
  property_type text check (property_type in ('apartment','house','land','other')),
  commune_id int references communes(id),
  commune_name text,
  locality text, street text,
  surface numeric, land_area numeric, bedrooms int,
  built text, condition text, extras text[] not null default '{}',
  timing text check (timing in ('lt3','3to6','6to12','gt12','curious')),
  owner_status text, has_mandate boolean not null default false,
  agencies_wanted int not null default 3 check (agencies_wanted between 1 and 3),
  contact_pref text, contact_lang text, message text,
  first_name text, last_name text, email text, phone text,
  consent_share boolean not null default false, consent_marketing boolean not null default false, consent_text text,
  source_url text, referrer text, utm jsonb not null default '{}',
  score int not null default 0,
  status text not null default 'new' check (status in ('new','review','distributed','waiting','not_distributed','duplicate','spam','rejected','closed','erased')),
  created_at timestamptz not null default now()
);
create index if not exists leads_email on leads(lower(email));
create index if not exists leads_status on leads(status, created_at desc);

create table if not exists lead_offers (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references leads(id) on delete cascade,
  agency_id uuid not null references agencies(id) on delete cascade,
  status text not null default 'offered' check (status in ('offered','accepted','declined','expired','cancelled','refunded')),
  exclusive boolean not null default false,
  price_cents int not null default 0,
  paid_with text check (paid_with in ('credits','included')),
  outcome text check (outcome in ('contacted','no_answer','visit','mandate','lost')),
  decline_reason text,
  offered_at timestamptz not null default now(),
  expires_at timestamptz not null,
  responded_at timestamptz,
  unique (lead_id, agency_id)
);
create index if not exists lead_offers_agency on lead_offers(agency_id, offered_at desc);
create index if not exists lead_offers_open on lead_offers(status, expires_at);

create table if not exists lead_events (
  id bigserial primary key,
  lead_id uuid not null references leads(id) on delete cascade,
  kind text not null, note text,
  at timestamptz not null default now()
);
create table if not exists credit_ledger (
  id bigserial primary key,
  agency_id uuid not null references agencies(id) on delete cascade,
  delta_cents int not null,
  reason text not null check (reason in ('purchase','lead','refund','adjust','welcome')),
  note text, offer_id uuid, stripe_ref text unique,
  created_at timestamptz not null default now()
);
create table if not exists disputes (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null unique references lead_offers(id) on delete cascade,
  agency_id uuid not null references agencies(id) on delete cascade,
  reason text not null check (reason in ('wrong_contact','never_requested','duplicate','out_of_area','other')),
  details text check (details is null or length(details) <= 2000),
  status text not null default 'open' check (status in ('open','accepted','rejected')),
  admin_note text,
  created_at timestamptz not null default now(), resolved_at timestamptz
);
create table if not exists outbox (
  id bigserial primary key,
  kind text not null, to_email text not null, subject text not null, html text not null,
  status text not null default 'queued' check (status in ('queued','sent','failed')),
  attempts int not null default 0, last_error text,
  created_at timestamptz not null default now(), sent_at timestamptz
);
create table if not exists audit_log (
  id bigserial primary key, actor uuid, action text not null, entity text, entity_id text, data jsonb,
  at timestamptz not null default now()
);
create table if not exists stripe_events ( id text primary key, type text, processed_at timestamptz default now() );

-- segreti lato server (segreto di firma Stripe, finestra di configurazione): mai leggibili dal sito
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.app_secrets ( name text primary key, value text not null, updated_at timestamptz not null default now() );
alter table private.app_secrets enable row level security;
create or replace function public.app_secret_get(p_name text) returns text language sql security definer set search_path = private, public as
$$ select value from private.app_secrets where name = p_name $$;
create or replace function public.app_secret_set(p_name text, p_value text) returns void language sql security definer set search_path = private, public as
$$ insert into private.app_secrets(name, value) values (p_name, p_value) on conflict (name) do update set value = excluded.value, updated_at = now() $$;
revoke all on function public.app_secret_get(text), public.app_secret_set(text, text) from public, anon, authenticated;

-- =====================================================================
--  FUNZIONI
-- =====================================================================
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from admins where user_id = auth.uid()) $$;

create or replace function public.my_agency_id() returns uuid language sql stable security definer set search_path = public as
$$ select id from agencies where user_id = auth.uid() $$;

create or replace function public.clv_esc(t text) returns text language sql immutable as
$$ select replace(replace(replace(replace(coalesce(t,''),'&','&amp;'),'<','&lt;'),'>','&gt;'),'"','&quot;') $$;

-- e-mail in coda (le spedisce la funzione mail-outbox)
create or replace function public.clv_mail(p_kind text, p_to text, p_subject text, p_html text) returns void
language sql security definer set search_path = public as
$$ insert into outbox(kind, to_email, subject, html) select p_kind, p_to, left(p_subject,200), p_html where coalesce(p_to,'') ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' $$;

create or replace function public.clv_site() returns text language sql stable as
$$ select coalesce(public.app_secret_get('site_url'), 'https://clevora.lu') $$;

-- ---------------------------------------------------------------- distribuzione
-- Sceglie le agenzie: verificate, attive, non in pausa, che coprono il comune, sotto il loro limite mensile.
-- Ordine: priorità del piano (Pro prima a parità), poi chi ha ricevuto meno di recente (alternanza).
create or replace function public.distribute_lead(p_lead uuid) returns int
language plpgsql security definer set search_path = public as $$
declare l leads; c categories; pr pricing; slots int; n int := 0; a record; ttl interval;
begin
  select * into l from leads where id = p_lead for update;
  if not found or l.status in ('spam','rejected','closed','erased','duplicate') then return 0; end if;
  select * into c from categories where id = l.category_id;
  select * into pr from pricing where category_id = l.category_id and timing = l.timing;
  if pr is null or not pr.distribute or pr.shared_cents <= 0 then
    update leads set status = 'not_distributed' where id = l.id; return 0;
  end if;
  -- un'esclusiva accettata chiude la richiesta
  if exists (select 1 from lead_offers where lead_id = l.id and status = 'accepted' and exclusive) then return 0; end if;
  slots := least(l.agencies_wanted, c.max_agencies)
           - (select count(*) from lead_offers where lead_id = l.id and status in ('offered','accepted'));
  if slots <= 0 then return 0; end if;
  ttl := make_interval(hours => c.offer_ttl_hours);
  for a in
    select ag.id, ag.email, ag.trade_name, ag.legal_name, ag.languages
    from agencies ag
    join agency_zones z on z.agency_id = ag.id and z.category_id = l.category_id and z.commune_id = l.commune_id
    join plans p on p.id = ag.plan_id
    where ag.status = 'approved' and not ag.paused
      and not exists (select 1 from lead_offers o where o.lead_id = l.id and o.agency_id = ag.id)
      and (ag.monthly_cap is null or (select count(*) from lead_offers o2 where o2.agency_id = ag.id and o2.offered_at > date_trunc('month', now())) < ag.monthly_cap)
    order by (case when ag.plan_id = 'pro' and ag.subscription_status in ('active','trialing') then p.priority else 0 end) desc,
             ag.last_offered_at asc nulls first, random()
    limit slots
  loop
    insert into lead_offers(lead_id, agency_id, price_cents, expires_at) values (l.id, a.id, pr.shared_cents, now() + ttl);
    update agencies set last_offered_at = now() where id = a.id;
    insert into lead_events(lead_id, kind, note) values (l.id, 'offered', a.id::text);
    perform clv_mail('agency_offer', a.email,
      'Nouvelle demande d''estimation · ' || coalesce(l.commune_name,'') || ' · ' || l.ref,
      '<p>Bonjour,</p><p>Une nouvelle demande correspond à votre zone : <strong>' || clv_esc(l.property_type) || ' · ' || clv_esc(l.commune_name) ||
      coalesce(' · ' || l.surface::int || ' m²','') || '</strong>.</p><p>Prix : ' || to_char(pr.shared_cents/100.0,'FM999990.00') || ' € HT. Vous avez ' || c.offer_ttl_hours ||
      ' heures pour l''accepter ; les coordonnées s''affichent après acceptation.</p><p><a href="' || clv_site() || '/espace/">Ouvrir mon espace agence</a></p>' ||
      '<p style="color:#666">New request in your area. Open your agency space to accept it within ' || c.offer_ttl_hours || ' hours.</p>');
    n := n + 1;
  end loop;
  if n > 0 or exists (select 1 from lead_offers where lead_id = l.id and status in ('offered','accepted')) then
    update leads set status = 'distributed' where id = l.id;
  else
    update leads set status = 'waiting' where id = l.id;
    insert into lead_events(lead_id, kind, note) values (l.id, 'waiting', 'no agency available');
  end if;
  return n;
end $$;

-- ---------------------------------------------------------------- modulo proprietario
create or replace function public.submit_lead(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l leads; cid int; sc int := 0; st text; n int := 0; v_email text; v_phone text; dup boolean;
begin
  v_email := lower(trim(coalesce(p->>'email','')));
  v_phone := regexp_replace(coalesce(p->>'phone',''), '[\s.\-()/]', '', 'g');
  if coalesce(p->>'hp','') <> '' then return jsonb_build_object('ok', true, 'available', 0); end if;  -- robot
  if v_email !~ '^[^@\s]+@[^@\s]+\.[a-z]{2,}$' or v_phone !~ '^\+?\d{8,15}$'
     or coalesce(trim(p->>'first_name'),'') = '' or coalesce(trim(p->>'last_name'),'') = ''
     or not coalesce((p->>'consent_share')::boolean, false) then
    raise exception 'INVALID' using hint = 'Champs obligatoires manquants.';
  end if;
  select id into cid from communes where name = p->>'commune';
  if cid is null then raise exception 'INVALID_COMMUNE'; end if;
  -- limiti anti-abuso: massimo 3 richieste per e-mail in 24 ore
  if (select count(*) from leads where lower(email) = v_email and created_at > now() - interval '24 hours') >= 3 then
    raise exception 'RATE_LIMIT';
  end if;
  -- punteggio (serve all'amministrazione, non al prezzo)
  sc := case p->>'timing' when 'lt3' then 40 when '3to6' then 30 when '6to12' then 20 else 0 end
      + case when p->>'owner_status' in ('owner','co_owner','coowner','heir') then 20 else 5 end
      + case when not coalesce((p->>'has_mandate')::boolean,false) then 15 else 0 end
      + case when nullif(p->>'surface','') is not null then 10 else 0 end
      + case when length(coalesce(p->>'message','')) > 10 then 5 else 0 end
      + case when nullif(p->>'street','') is not null then 10 else 0 end;
  sc := least(sc, 100);
  dup := exists (select 1 from leads where lower(email) = v_email and commune_id = cid and category_id = coalesce(p->>'category','sale-valuation')
                 and created_at > now() - interval '90 days' and status not in ('spam','rejected','erased'));
  st := case
          when dup then 'duplicate'
          when coalesce((p->>'elapsed_ms')::bigint, 99999) < 4000 then 'spam'
          when p->>'timing' in ('gt12','curious') then 'not_distributed'
          when coalesce((p->>'has_mandate')::boolean,false) then 'review'
          else 'new' end;
  insert into leads(portal, category_id, lang, property_type, commune_id, commune_name, locality, street, surface, land_area, bedrooms,
    built, condition, extras, timing, owner_status, has_mandate, agencies_wanted, contact_pref, contact_lang, message,
    first_name, last_name, email, phone, consent_share, consent_marketing, consent_text, source_url, referrer, utm, score, status)
  values (coalesce(p->>'portal','clevora-lu'), coalesce(p->>'category','sale-valuation'), coalesce(nullif(p->>'lang',''),'fr'),
    nullif(p->>'property_type',''), cid, p->>'commune', left(p->>'locality',120), left(p->>'street',200),
    nullif(p->>'surface','')::numeric, nullif(p->>'land_area','')::numeric, nullif(p->>'bedrooms','')::int,
    left(p->>'built',40), left(p->>'condition',40),
    coalesce((select array_agg(left(x,40)) from jsonb_array_elements_text(coalesce(p->'extras','[]'::jsonb)) x), '{}'),
    nullif(p->>'timing',''), left(p->>'owner_status',40), coalesce((p->>'has_mandate')::boolean,false),
    greatest(1, least(3, coalesce(nullif(p->>'agencies_wanted','')::int, 3))), left(p->>'contact_pref',20), left(p->>'contact_lang',10), left(p->>'message',2000),
    left(trim(p->>'first_name'),80), left(trim(p->>'last_name'),80), v_email, left(p->>'phone',40),
    true, coalesce((p->>'consent_marketing')::boolean,false), left(p->>'consent_text',1000), left(p->>'source_url',500), left(p->>'referrer',500),
    coalesce(p->'utm','{}'::jsonb), sc, st)
  returning * into l;
  insert into lead_events(lead_id, kind, note) values (l.id, 'created', st);
  if st = 'new' and (select auto_distribute from categories where id = l.category_id) then
    n := distribute_lead(l.id);
  end if;
  if st in ('new','review') then
    perform clv_mail('owner_confirm', l.email,
      case l.lang when 'en' then 'Your valuation request ' || l.ref when 'it' then 'La tua richiesta di stima ' || l.ref when 'de' then 'Ihre Bewertungsanfrage ' || l.ref else 'Votre demande d''estimation ' || l.ref end,
      case l.lang
        when 'en' then '<p>Hello ' || clv_esc(l.first_name) || ',</p><p>We have received your request (' || l.ref || '). ' ||
          case when n > 0 then 'It has been sent to ' || n || ' verified agenc' || case when n > 1 then 'ies' else 'y' end || ' in ' || clv_esc(l.commune_name) || '. They will contact you directly.'
               else 'We are looking for the right agencies in ' || clv_esc(l.commune_name) || ' and will write to you shortly.' end || '</p><p>Clevora</p>'
        when 'it' then '<p>Buongiorno ' || clv_esc(l.first_name) || ',</p><p>Abbiamo ricevuto la sua richiesta (' || l.ref || '). ' ||
          case when n > 0 then 'È stata inviata a ' || n || ' agenzi' || case when n > 1 then 'e verificate' else 'a verificata' end || ' a ' || clv_esc(l.commune_name) || ', che la contatteranno direttamente.'
               else 'Stiamo cercando le agenzie giuste a ' || clv_esc(l.commune_name) || ' e le scriveremo a breve.' end || '</p><p>Clevora</p>'
        when 'de' then '<p>Guten Tag ' || clv_esc(l.first_name) || ',</p><p>Wir haben Ihre Anfrage (' || l.ref || ') erhalten. ' ||
          case when n > 0 then 'Sie wurde an ' || n || ' geprüfte Agentur(en) in ' || clv_esc(l.commune_name) || ' weitergeleitet, die Sie direkt kontaktieren.'
               else 'Wir suchen die passenden Agenturen in ' || clv_esc(l.commune_name) || ' und melden uns in Kürze.' end || '</p><p>Clevora</p>'
        else '<p>Bonjour ' || clv_esc(l.first_name) || ',</p><p>Nous avons bien reçu votre demande (' || l.ref || '). ' ||
          case when n > 0 then 'Elle a été transmise à ' || n || ' agence' || case when n > 1 then 's vérifiées' else ' vérifiée' end || ' à ' || clv_esc(l.commune_name) || ', qui vous contacteront directement.'
               else 'Nous recherchons les agences adaptées à ' || clv_esc(l.commune_name) || ' et revenons vers vous rapidement.' end || '</p><p>Clevora</p>'
      end);
  end if;
  return jsonb_build_object('ok', true, 'ref', l.ref, 'available', n);
end $$;

-- ---------------------------------------------------------------- scadenze (cron ogni 15 minuti)
create or replace function public.expire_offers() returns int
language plpgsql security definer set search_path = public as $$
declare n int; r record;
begin
  update lead_offers set status = 'expired', responded_at = now() where status = 'offered' and expires_at < now();
  get diagnostics n = row_count;
  -- le richieste rimaste senza abbastanza agenzie vengono riproposte ad altre
  for r in select distinct l.id from leads l join lead_offers o on o.lead_id = l.id
           where l.status in ('distributed','waiting') and o.status in ('expired','declined') and o.responded_at > now() - interval '1 day'
             and l.created_at > now() - interval '14 days'
  loop perform distribute_lead(r.id); end loop;
  for r in select id from leads where status = 'waiting' and created_at > now() - interval '14 days' loop perform distribute_lead(r.id); end loop;
  return n;
end $$;

-- ---------------------------------------------------------------- spazio agenzia
create or replace function public.register_agency(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare aid uuid; em text;
begin
  if auth.uid() is null then raise exception 'AUTH_REQUIRED'; end if;
  select id into aid from agencies where user_id = auth.uid();
  if aid is not null then return aid; end if;
  select email into em from auth.users where id = auth.uid();
  if coalesce(trim(p->>'legal_name'),'') = '' or coalesce(trim(p->>'rcs_number'),'') = '' or coalesce(trim(p->>'permit_number'),'') = '' or coalesce(trim(p->>'phone'),'') = '' then
    raise exception 'Merci de compléter les champs obligatoires.';
  end if;
  insert into agencies(user_id, legal_name, trade_name, rcs_number, vat_number, permit_number, email, phone, website, address, postcode, city, languages)
  values (auth.uid(), trim(p->>'legal_name'), nullif(trim(p->>'trade_name'),''), upper(trim(p->>'rcs_number')), nullif(upper(trim(p->>'vat_number')),''),
          trim(p->>'permit_number'), coalesce(nullif(lower(trim(p->>'email')),''), em), trim(p->>'phone'), nullif(trim(p->>'website'),''),
          nullif(trim(p->>'address'),''), nullif(trim(p->>'postcode'),''), nullif(trim(p->>'city'),''),
          coalesce((select array_agg(x) from jsonb_array_elements_text(coalesce(p->'languages','[]'::jsonb)) x where x in ('fr','en','de','lb','it','pt')), '{fr}'))
  returning id into aid;
  insert into agency_zones(agency_id, category_id, commune_id)
    select aid, 'sale-valuation', c.id from communes c where c.name in (select jsonb_array_elements_text(coalesce(p->'communes','[]'::jsonb))) limit 40
  on conflict do nothing;
  insert into audit_log(actor, action, entity, entity_id) values (auth.uid(), 'agency_register', 'agency', aid::text);
  perform clv_mail('admin_new_agency', coalesce(app_secret_get('admin_email'),'info@barresi-group.com'), 'Clevora · nuova agenzia da verificare: ' || trim(p->>'legal_name'),
    '<p>Nuova agenzia iscritta: <strong>' || clv_esc(p->>'legal_name') || '</strong> (RCS ' || clv_esc(p->>'rcs_number') || ', autorizzazione ' || clv_esc(p->>'permit_number') || ').</p><p><a href="' || clv_site() || '/admin/#agencies">Verificala nel pannello</a></p>');
  return aid;
end $$;

create or replace function public.update_my_agency(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  update agencies set
    trade_name = coalesce(nullif(trim(p->>'trade_name'),''), trade_name),
    email = coalesce(nullif(lower(trim(p->>'email')),''), email),
    phone = coalesce(nullif(trim(p->>'phone'),''), phone),
    website = nullif(trim(coalesce(p->>'website','')),''), address = nullif(trim(coalesce(p->>'address','')),''),
    postcode = nullif(trim(coalesce(p->>'postcode','')),''), city = nullif(trim(coalesce(p->>'city','')),''),
    description = left(nullif(trim(coalesce(p->>'description','')),''),1500),
    monthly_cap = nullif(p->>'monthly_cap','')::int,
    paused = coalesce((p->>'paused')::boolean, paused)
  where user_id = auth.uid();
  if not found then raise exception 'NO_AGENCY'; end if;
end $$;

create or replace function public.set_my_zones(p_communes int[]) returns void
language plpgsql security definer set search_path = public as $$
declare aid uuid := my_agency_id();
begin
  if aid is null then raise exception 'NO_AGENCY'; end if;
  if coalesce(array_length(p_communes,1),0) = 0 or array_length(p_communes,1) > 40 then raise exception 'ZONES_1_40'; end if;
  delete from agency_zones where agency_id = aid and category_id = 'sale-valuation';
  insert into agency_zones(agency_id, category_id, commune_id) select aid, 'sale-valuation', c.id from communes c where c.id = any(p_communes);
end $$;

create or replace function public.agency_offers() returns table (
  offer_id uuid, status text, exclusive boolean, price_cents int, exclusive_cents int, offered_at timestamptz, expires_at timestamptz,
  responded_at timestamptz, outcome text, dispute_status text, can_dispute boolean, can_exclusive boolean,
  lead_ref text, property_type text, commune text, locality text, surface numeric, land_area numeric, bedrooms int, condition text,
  extras text[], timing text, owner_status text, has_mandate boolean, contact_pref text, contact_lang text,
  message text, first_name text, last_name text, email text, phone text, street text)
language plpgsql security definer set search_path = public as $$
declare aid uuid := my_agency_id();
begin
  if aid is null then raise exception 'NO_AGENCY'; end if;
  update lead_offers lo set status = 'expired', responded_at = now() where lo.agency_id = aid and lo.status = 'offered' and lo.expires_at < now();
  return query
  select o.id, o.status, o.exclusive, o.price_cents,
         coalesce((select pr.exclusive_cents from pricing pr where pr.category_id = l.category_id and pr.timing = l.timing), o.price_cents * 2),
         o.offered_at, o.expires_at, o.responded_at, o.outcome, d.status,
         (o.status = 'accepted' and d.id is null and o.responded_at > now() - make_interval(days => c.dispute_days)),
         (o.status = 'offered' and not exists (select 1 from lead_offers x where x.lead_id = l.id and x.status = 'accepted')),
         l.ref, l.property_type, l.commune_name, l.locality, l.surface, l.land_area, l.bedrooms, l.condition, l.extras, l.timing,
         l.owner_status, l.has_mandate, l.contact_pref, l.contact_lang,
         case when o.status in ('accepted','refunded') then l.message end,
         case when o.status in ('accepted','refunded') then l.first_name else left(coalesce(l.first_name,''),1) || '.' end,
         case when o.status in ('accepted','refunded') then l.last_name end,
         case when o.status in ('accepted','refunded') then l.email end,
         case when o.status in ('accepted','refunded') then l.phone end,
         case when o.status in ('accepted','refunded') then l.street end
  from lead_offers o join leads l on l.id = o.lead_id join categories c on c.id = l.category_id
  left join disputes d on d.offer_id = o.id
  where o.agency_id = aid and l.status <> 'erased'
  order by o.offered_at desc limit 300;
end $$;

create or replace function public.accept_offer(p_offer uuid, p_exclusive boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare o lead_offers; a agencies; l leads; pr pricing; price int; how text;
begin
  select * into a from agencies where user_id = auth.uid() for update;
  if not found then raise exception 'NO_AGENCY'; end if;
  if a.status <> 'approved' then raise exception 'AGENCY_NOT_ACTIVE'; end if;
  select * into o from lead_offers where id = p_offer and agency_id = a.id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if o.status <> 'offered' then raise exception 'NOT_AVAILABLE'; end if;
  if o.expires_at < now() then update lead_offers set status = 'expired', responded_at = now() where id = o.id; raise exception 'EXPIRED'; end if;
  select * into l from leads where id = o.lead_id for update;
  if exists (select 1 from lead_offers where lead_id = l.id and status = 'accepted' and exclusive) then raise exception 'NOT_AVAILABLE'; end if;
  if p_exclusive and exists (select 1 from lead_offers where lead_id = l.id and status = 'accepted') then raise exception 'EXCLUSIVE_NOT_AVAILABLE'; end if;
  select * into pr from pricing where category_id = l.category_id and timing = l.timing;
  price := case when p_exclusive then coalesce(pr.exclusive_cents, o.price_cents * 2) else o.price_cents end;
  if not p_exclusive and a.included_left > 0 and a.plan_id = 'pro' and a.subscription_status in ('active','trialing') then
    update agencies set included_left = included_left - 1 where id = a.id; how := 'included';
  else
    if a.credits_cents < price then raise exception 'INSUFFICIENT_CREDITS'; end if;
    update agencies set credits_cents = credits_cents - price where id = a.id;
    insert into credit_ledger(agency_id, delta_cents, reason, offer_id, note) values (a.id, -price, 'lead', o.id, l.ref || case when p_exclusive then ' (exclusive)' else '' end);
    how := 'credits';
  end if;
  update lead_offers set status = 'accepted', exclusive = p_exclusive, price_cents = price, paid_with = how, responded_at = now() where id = o.id;
  insert into lead_events(lead_id, kind, note) values (l.id, case when p_exclusive then 'accepted_exclusive' else 'accepted' end, a.id::text);
  if p_exclusive then
    update lead_offers set status = 'cancelled', responded_at = now() where lead_id = l.id and id <> o.id and status = 'offered';
  end if;
  perform clv_mail('owner_agency', l.email,
    case l.lang when 'en' then 'An agency will contact you · ' || l.ref when 'it' then 'Un''agenzia la contatterà · ' || l.ref when 'de' then 'Eine Agentur meldet sich · ' || l.ref else 'Une agence va vous contacter · ' || l.ref end,
    '<p>' || clv_esc(coalesce(a.trade_name, a.legal_name)) || ' · ' || clv_esc(a.phone) || ' · ' || clv_esc(a.email) || coalesce(' · ' || clv_esc(a.website),'') || '</p>' ||
    case l.lang when 'en' then '<p>This agency has accepted your request and will contact you shortly.</p>' when 'it' then '<p>Questa agenzia ha accettato la sua richiesta e la contatterà a breve.</p>'
      when 'de' then '<p>Diese Agentur hat Ihre Anfrage angenommen und meldet sich in Kürze.</p>' else '<p>Cette agence a accepté votre demande et vous contactera prochainement.</p>' end || '<p>Clevora</p>');
end $$;

create or replace function public.decline_offer(p_offer uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare lid uuid;
begin
  update lead_offers set status = 'declined', decline_reason = left(p_reason, 500), responded_at = now()
  where id = p_offer and agency_id = my_agency_id() and status = 'offered' returning lead_id into lid;
  if lid is null then raise exception 'NOT_AVAILABLE'; end if;
  insert into lead_events(lead_id, kind, note) values (lid, 'declined', left(p_reason,200));
  perform distribute_lead(lid);  -- si propone a un'altra agenzia
end $$;

create or replace function public.set_offer_outcome(p_offer uuid, p_outcome text) returns void
language plpgsql security definer set search_path = public as $$
begin
  update lead_offers set outcome = p_outcome where id = p_offer and agency_id = my_agency_id() and status = 'accepted';
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

create or replace function public.report_dispute(p_offer uuid, p_reason text, p_details text default null) returns void
language plpgsql security definer set search_path = public as $$
declare o lead_offers; days int;
begin
  select * into o from lead_offers where id = p_offer and agency_id = my_agency_id();
  if not found or o.status <> 'accepted' then raise exception 'NOT_FOUND'; end if;
  select c.dispute_days into days from leads l join categories c on c.id = l.category_id where l.id = o.lead_id;
  if o.responded_at < now() - make_interval(days => days) then raise exception 'DISPUTE_TOO_LATE'; end if;
  insert into disputes(offer_id, agency_id, reason, details) values (o.id, o.agency_id, p_reason, left(p_details,2000));
  perform clv_mail('admin_dispute', coalesce(app_secret_get('admin_email'),'info@barresi-group.com'), 'Clevora · nuova contestazione',
    '<p>Nuova contestazione da gestire nel pannello.</p><p><a href="' || clv_site() || '/admin/#disputes">Apri le contestazioni</a></p>');
end $$;

create or replace function public.agency_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'open', count(*) filter (where status = 'offered' and expires_at > now()),
    'accepted_30', count(*) filter (where status = 'accepted' and responded_at > now() - interval '30 days'),
    'mandates', count(*) filter (where outcome = 'mandate'))
  from lead_offers where agency_id = my_agency_id()
$$;

-- ---------------------------------------------------------------- amministrazione
create or replace function public.admin_dashboard() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'FORBIDDEN'; end if;
  return jsonb_build_object(
    'leads_today', (select count(*) from leads where created_at > now() - interval '24 hours' and status not in ('spam')),
    'leads_30', (select count(*) from leads where created_at > now() - interval '30 days' and status not in ('spam')),
    'distributed_30', (select count(*) from leads where created_at > now() - interval '30 days' and status = 'distributed'),
    'waiting', (select count(*) from leads where status in ('waiting','review')),
    'accept_rate_30', (select case when count(*) filter (where status <> 'offered') = 0 then null
                         else round(100.0 * count(*) filter (where status = 'accepted') / count(*) filter (where status <> 'offered')) end
                       from lead_offers where offered_at > now() - interval '30 days'),
    'revenue_30', (select coalesce(sum(price_cents),0) from lead_offers where status = 'accepted' and responded_at > now() - interval '30 days'),
    'agencies_active', (select count(*) from agencies where status = 'approved'),
    'agencies_pending', (select count(*) from agencies where status = 'pending'),
    'disputes_open', (select count(*) from disputes where status = 'open'),
    'outbox_failed', (select count(*) from outbox where status = 'failed'),
    'by_day', (select coalesce(jsonb_agg(jsonb_build_object('d', d, 'n', n) order by d), '[]') from
                 (select to_char(created_at::date,'YYYY-MM-DD') d, count(*) n from leads where created_at > now() - interval '30 days' and status <> 'spam' group by 1) x),
    'uncovered', (select coalesce(jsonb_agg(jsonb_build_object('commune_name', commune_name, 'n', n) order by n desc), '[]') from
                 (select commune_name, count(*) n from leads where status = 'waiting' and created_at > now() - interval '90 days' group by 1 limit 20) y));
end $$;

create or replace function public.admin_lead_action(p_lead uuid, p_action text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'FORBIDDEN'; end if;
  if p_action in ('approve','redistribute') then
    update leads set status = 'new' where id = p_lead and status in ('new','review','waiting','not_distributed','distributed','duplicate');
    perform distribute_lead(p_lead);
  elsif p_action = 'reject' then update leads set status = 'rejected' where id = p_lead;
  elsif p_action = 'spam' then update leads set status = 'spam' where id = p_lead;
  elsif p_action = 'close' then update leads set status = 'closed' where id = p_lead;
  elsif p_action = 'erase' then
    update leads set first_name = null, last_name = null, email = null, phone = null, street = null, message = null, consent_text = null,
      source_url = null, referrer = null, utm = '{}', status = 'erased' where id = p_lead;
  else raise exception 'BAD_ACTION'; end if;
  update lead_offers set status = 'cancelled', responded_at = now() where lead_id = p_lead and status = 'offered' and p_action in ('reject','spam','close','erase');
  insert into lead_events(lead_id, kind, note) values (p_lead, 'admin_' || p_action, left(p_note,500));
  insert into audit_log(actor, action, entity, entity_id, data) values (auth.uid(), 'lead_' || p_action, 'lead', p_lead::text, jsonb_build_object('note', p_note));
end $$;

create or replace function public.admin_set_agency_status(p_agency uuid, p_status text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare a agencies;
begin
  if not is_admin() then raise exception 'FORBIDDEN'; end if;
  update agencies set status = p_status where id = p_agency returning * into a;
  if not found then raise exception 'NOT_FOUND'; end if;
  insert into audit_log(actor, action, entity, entity_id, data) values (auth.uid(), 'agency_status', 'agency', p_agency::text, jsonb_build_object('status', p_status, 'note', p_note));
  if p_status = 'approved' then
    perform clv_mail('agency_approved', a.email, 'Clevora · votre agence est activée',
      '<p>Bonjour,</p><p>Votre agence <strong>' || clv_esc(coalesce(a.trade_name, a.legal_name)) || '</strong> est vérifiée et activée. Vous recevrez les demandes de vos communes par e-mail.</p><p><a href="' || clv_site() || '/espace/">Ouvrir mon espace agence</a></p><p style="color:#666">Your agency is now active.</p>');
    -- le richieste in attesa nei suoi comuni le vengono proposte subito
    perform distribute_lead(l.id) from leads l join agency_zones z on z.commune_id = l.commune_id and z.agency_id = a.id
      where l.status = 'waiting' and l.created_at > now() - interval '14 days';
  elsif p_status = 'suspended' then
    update lead_offers set status = 'cancelled', responded_at = now() where agency_id = a.id and status = 'offered';
  end if;
end $$;

create or replace function public.admin_adjust_credits(p_agency uuid, p_delta_cents int, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'FORBIDDEN'; end if;
  update agencies set credits_cents = credits_cents + p_delta_cents where id = p_agency;
  if not found then raise exception 'NOT_FOUND'; end if;
  insert into credit_ledger(agency_id, delta_cents, reason, note) values (p_agency, p_delta_cents, 'adjust', left(p_note,300));
  insert into audit_log(actor, action, entity, entity_id, data) values (auth.uid(), 'credits_adjust', 'agency', p_agency::text, jsonb_build_object('delta', p_delta_cents, 'note', p_note));
end $$;

create or replace function public.admin_resolve_dispute(p_dispute uuid, p_accept boolean, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare d disputes; o lead_offers;
begin
  if not is_admin() then raise exception 'FORBIDDEN'; end if;
  select * into d from disputes where id = p_dispute and status = 'open' for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  update disputes set status = case when p_accept then 'accepted' else 'rejected' end, admin_note = left(p_note,1000), resolved_at = now() where id = d.id;
  if p_accept then
    select * into o from lead_offers where id = d.offer_id for update;
    if o.paid_with = 'included' then
      update agencies set included_left = included_left + 1 where id = o.agency_id;
    else
      update agencies set credits_cents = credits_cents + o.price_cents where id = o.agency_id;
      insert into credit_ledger(agency_id, delta_cents, reason, offer_id, note) values (o.agency_id, o.price_cents, 'refund', o.id, 'dispute');
    end if;
    update lead_offers set status = 'refunded' where id = o.id;
  end if;
  insert into audit_log(actor, action, entity, entity_id, data) values (auth.uid(), 'dispute_' || case when p_accept then 'accepted' else 'rejected' end, 'dispute', d.id::text, jsonb_build_object('note', p_note));
  perform clv_mail('agency_dispute', (select email from agencies where id = d.agency_id), 'Clevora · contestation ' || case when p_accept then 'acceptée' else 'refusée' end,
    '<p>Votre contestation a été ' || case when p_accept then 'acceptée : le montant est recrédité.' else 'refusée.' end || '</p>' || coalesce('<p>' || clv_esc(p_note) || '</p>',''));
end $$;

create or replace function public.admin_erase_email(p_email text) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_admin() then raise exception 'FORBIDDEN'; end if;
  update leads set first_name = null, last_name = null, email = null, phone = null, street = null, message = null, consent_text = null,
    source_url = null, referrer = null, utm = '{}', status = 'erased' where lower(email) = lower(trim(p_email));
  get diagnostics n = row_count;
  delete from outbox where lower(to_email) = lower(trim(p_email));
  insert into audit_log(actor, action, entity, data) values (auth.uid(), 'gdpr_erase', 'lead', jsonb_build_object('count', n));
  return n;
end $$;

-- ---------------------------------------------------------------- pagamenti (chiamate solo dal server: webhook Stripe)
create or replace function public.stripe_credit_purchase(p_agency uuid, p_pack text, p_ref text) returns void
language plpgsql security definer set search_path = public as $$
declare k credit_packs;
begin
  if exists (select 1 from credit_ledger where stripe_ref = p_ref) then return; end if;   -- già registrato
  select * into k from credit_packs where id = p_pack;
  if not found then raise exception 'PACK'; end if;
  update agencies set credits_cents = credits_cents + k.credit_cents where id = p_agency;
  insert into credit_ledger(agency_id, delta_cents, reason, note, stripe_ref) values (p_agency, k.credit_cents, 'purchase', p_pack, p_ref);
end $$;

create or replace function public.stripe_subscription(p_agency uuid, p_customer text, p_sub text, p_status text, p_period_end timestamptz, p_new_period boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update agencies set stripe_customer_id = coalesce(p_customer, stripe_customer_id), stripe_subscription_id = p_sub, subscription_status = p_status,
    current_period_end = p_period_end,
    plan_id = case when p_status in ('active','trialing','past_due') then 'pro' else 'payg' end,
    included_left = case when p_status not in ('active','trialing','past_due') then 0
                         when p_new_period then (select included_leads from plans where id = 'pro') else included_left end
  where id = p_agency;
end $$;

revoke all on function public.stripe_credit_purchase(uuid, text, text), public.stripe_subscription(uuid, text, text, text, timestamptz, boolean),
  public.distribute_lead(uuid), public.expire_offers(), public.clv_mail(text, text, text, text) from public, anon, authenticated;

-- =====================================================================
--  SICUREZZA (RLS): ogni agenzia vede solo i suoi dati; l'amministratore vede tutto.
--  Il proprietario non ha accesso: scrive solo con submit_lead.
-- =====================================================================
alter table categories enable row level security; alter table pricing enable row level security; alter table plans enable row level security;
alter table credit_packs enable row level security; alter table communes enable row level security; alter table agencies enable row level security;
alter table agency_zones enable row level security; alter table admins enable row level security; alter table leads enable row level security;
alter table lead_offers enable row level security; alter table lead_events enable row level security; alter table credit_ledger enable row level security;
alter table disputes enable row level security; alter table outbox enable row level security; alter table audit_log enable row level security;
alter table stripe_events enable row level security;

drop policy if exists r_public on categories;   create policy r_public on categories for select using (true);
drop policy if exists r_public on pricing;      create policy r_public on pricing for select using (true);
drop policy if exists r_public on plans;        create policy r_public on plans for select using (true);
drop policy if exists r_public on credit_packs; create policy r_public on credit_packs for select using (is_active or is_admin());
drop policy if exists r_public on communes;     create policy r_public on communes for select using (true);
drop policy if exists w_admin on categories;   create policy w_admin on categories for update using (is_admin()) with check (is_admin());
drop policy if exists w_admin on pricing;      create policy w_admin on pricing for update using (is_admin()) with check (is_admin());
drop policy if exists w_admin on plans;        create policy w_admin on plans for update using (is_admin()) with check (is_admin());
drop policy if exists w_admin on credit_packs; create policy w_admin on credit_packs for update using (is_admin()) with check (is_admin());

drop policy if exists own on agencies; create policy own on agencies for select using (user_id = auth.uid() or is_admin());
drop policy if exists own on agency_zones; create policy own on agency_zones for select using (agency_id = my_agency_id() or is_admin());
drop policy if exists own on credit_ledger; create policy own on credit_ledger for select using (agency_id = my_agency_id() or is_admin());
drop policy if exists adm on leads; create policy adm on leads for select using (is_admin());
drop policy if exists adm on lead_offers; create policy adm on lead_offers for select using (is_admin());
drop policy if exists adm on lead_events; create policy adm on lead_events for select using (is_admin());
drop policy if exists adm on disputes; create policy adm on disputes for select using (is_admin());
drop policy if exists adm on outbox; create policy adm on outbox for select using (is_admin());
drop policy if exists adm_u on outbox; create policy adm_u on outbox for update using (is_admin()) with check (is_admin());
drop policy if exists adm on audit_log; create policy adm on audit_log for select using (is_admin());
drop policy if exists own on admins; create policy own on admins for select using (user_id = auth.uid());

grant usage on schema public to anon, authenticated;
grant select on categories, pricing, plans, credit_packs, communes to anon, authenticated;
grant select on agencies, agency_zones, credit_ledger, leads, lead_offers, lead_events, disputes, outbox, audit_log, admins to authenticated;
grant update on categories, pricing, plans, credit_packs, outbox to authenticated;
grant execute on function public.submit_lead(jsonb) to anon, authenticated;
grant execute on function public.is_admin(), public.my_agency_id(), public.register_agency(jsonb), public.update_my_agency(jsonb), public.set_my_zones(int[]),
  public.agency_offers(), public.accept_offer(uuid, boolean), public.decline_offer(uuid, text), public.set_offer_outcome(uuid, text),
  public.report_dispute(uuid, text, text), public.agency_stats(), public.admin_dashboard(), public.admin_lead_action(uuid, text, text),
  public.admin_set_agency_status(uuid, text, text), public.admin_adjust_credits(uuid, int, text), public.admin_resolve_dispute(uuid, boolean, text),
  public.admin_erase_email(text) to authenticated;
revoke execute on function public.submit_lead(jsonb) from public;
grant execute on function public.app_secret_get(text), public.app_secret_set(text, text), public.stripe_credit_purchase(uuid, text, text),
  public.stripe_subscription(uuid, text, text, text, timestamptz, boolean), public.distribute_lead(uuid), public.expire_offers() to service_role;
