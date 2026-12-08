/* Clevora : données de démonstration (uniquement quand config.js est vide).
   Tout est fictif et clairement marqué « Démo ». Rien n'est envoyé ni enregistré. */
(function () {
  var now = Date.now(), H = 3600e3, D = 24 * H;
  var iso = function (t) { return new Date(t).toISOString(); };
  var communes = ['Luxembourg', 'Strassen', 'Bertrange', 'Hesperange', 'Walferdange', 'Mamer', 'Esch-sur-Alzette', 'Differdange', 'Sandweiler', 'Kopstal'];
  var agencies = [
    { id: 'ag1', legal_name: 'Agence Démo Centre SARL', trade_name: 'Démo Centre', email: 'centre@demo.invalid', phone: '+352 20 00 00 01', website: '', status: 'approved', plan_id: 'pro', subscription_status: 'active', included_left: 3, credits_cents: 42000, paused: false, monthly_cap: null, languages: ['fr', 'en'], rcs_number: 'B000001', permit_number: '10000001', created_at: iso(now - 40 * D), zones: ['Luxembourg', 'Strassen', 'Bertrange', 'Hesperange'] },
    { id: 'ag2', legal_name: 'Agence Démo Sud SARL', trade_name: 'Démo Sud', email: 'sud@demo.invalid', phone: '+352 20 00 00 02', status: 'approved', plan_id: 'payg', subscription_status: null, included_left: 0, credits_cents: 18000, paused: false, languages: ['fr', 'de'], rcs_number: 'B000002', permit_number: '10000002', created_at: iso(now - 30 * D), zones: ['Esch-sur-Alzette', 'Differdange', 'Luxembourg'] },
    { id: 'ag3', legal_name: 'Agence Démo Ouest SARL', trade_name: 'Démo Ouest', email: 'ouest@demo.invalid', phone: '+352 20 00 00 03', status: 'pending', plan_id: 'payg', included_left: 0, credits_cents: 0, paused: false, languages: ['fr', 'en', 'it'], rcs_number: 'B000003', permit_number: '', created_at: iso(now - 1 * D), zones: ['Mamer', 'Strassen', 'Kopstal'] },
  ];
  function lead(i, o) {
    return Object.assign({ id: 'ld' + i, ref: 'DEMO' + (1000 + i), category_id: 'sale-valuation', lang: 'fr', property_type: 'apartment', commune_name: 'Luxembourg', locality: 'Belair', street: 'Rue démo', surface: 95, land_area: null, bedrooms: 2, built: '1991_2010', condition: 'good', extras: ['terrace', 'parking'], timing: 'lt3', owner_status: 'owner', has_mandate: false, agencies_wanted: 3, contact_pref: 'phone', contact_lang: 'fr', message: 'Disponible en semaine après 18 h (texte de démonstration).', first_name: 'Client', last_name: 'Démo ' + i, email: 'client' + i + '@demo.invalid', phone: '+352 600 000 0' + (10 + i), score: 80, status: 'distributed', created_at: iso(now - i * 9 * H), consent_marketing: false, utm: {} }, o || {});
  }
  var leads = [
    lead(1, { surface: 112, bedrooms: 3, locality: 'Belair' }),
    lead(2, { property_type: 'house', commune_name: 'Strassen', locality: 'Strassen', surface: 180, land_area: 520, bedrooms: 4, timing: '3to6', score: 75 }),
    lead(3, { commune_name: 'Hesperange', locality: 'Howald', surface: 74, bedrooms: 2, timing: '6to12', score: 55, agencies_wanted: 2 }),
    lead(4, { property_type: 'house', commune_name: 'Esch-sur-Alzette', locality: 'Lallange', surface: 140, timing: 'lt3', status: 'distributed', score: 82 }),
    lead(5, { commune_name: 'Sandweiler', timing: '3to6', status: 'waiting', score: 60 }),
    lead(6, { commune_name: 'Bertrange', timing: 'curious', status: 'not_distributed', score: 20 }),
    lead(7, { commune_name: 'Mamer', status: 'review', score: 70 }),
  ];
  var price = { lt3: 12000, '3to6': 9000, '6to12': 6000 };
  function offer(id, l, ag, st, o) {
    var L = leads.filter(function (x) { return x.id === l; })[0];
    return Object.assign({ id: id, lead_id: l, agency_id: ag, status: st, exclusive: false, price_cents: price[L.timing] || 0, paid_with: st === 'accepted' ? 'credits' : null, outcome: null,
      offered_at: L.created_at, expires_at: iso(Date.parse(L.created_at) + 48 * H), responded_at: st === 'offered' ? null : iso(Date.parse(L.created_at) + 3 * H) }, o || {});
  }
  var offers = [
    offer('of1', 'ld1', 'ag1', 'offered'), offer('of2', 'ld1', 'ag2', 'accepted'),
    offer('of3', 'ld2', 'ag1', 'offered'),
    offer('of4', 'ld3', 'ag1', 'accepted', { outcome: 'visit', paid_with: 'included', price_cents: 6000 }),
    offer('of5', 'ld4', 'ag2', 'offered'),
    offer('of6', 'ld4', 'ag1', 'declined', { responded_at: iso(now - 30 * H) }),
  ];
  var ledger = [
    { id: 1, agency_id: 'ag1', delta_cents: 50000, reason: 'purchase', note: 'pack-500', created_at: iso(now - 20 * D) },
    { id: 2, agency_id: 'ag1', delta_cents: -9000, reason: 'lead', note: null, created_at: iso(now - 6 * D) },
    { id: 3, agency_id: 'ag2', delta_cents: 30000, reason: 'purchase', note: 'pack-500 (partiel)', created_at: iso(now - 12 * D) },
    { id: 4, agency_id: 'ag2', delta_cents: -12000, reason: 'lead', note: null, created_at: iso(now - 8 * H) },
  ];
  var disputes = [{ id: 'dp1', offer_id: 'of2', agency_id: 'ag2', reason: 'wrong_contact', details: 'Le numéro ne répond pas (démo).', status: 'open', created_at: iso(now - 2 * H) }];
  var events = [];
  leads.forEach(function (l) { events.push({ lead_id: l.id, kind: 'created', at: l.created_at }); });
  offers.forEach(function (o) { events.push({ lead_id: o.lead_id, kind: 'offered', note: o.agency_id, at: o.offered_at }); if (o.responded_at) events.push({ lead_id: o.lead_id, kind: o.status, note: o.agency_id, at: o.responded_at }); });
  var pricing = [
    { category_id: 'sale-valuation', timing: 'lt3', shared_cents: 12000, exclusive_cents: 24000, distribute: true },
    { category_id: 'sale-valuation', timing: '3to6', shared_cents: 9000, exclusive_cents: 18000, distribute: true },
    { category_id: 'sale-valuation', timing: '6to12', shared_cents: 6000, exclusive_cents: 12000, distribute: true },
    { category_id: 'sale-valuation', timing: 'gt12', shared_cents: 0, exclusive_cents: 0, distribute: false },
    { category_id: 'sale-valuation', timing: 'curious', shared_cents: 0, exclusive_cents: 0, distribute: false },
  ];
  var plans = [{ id: 'payg', name: 'À la demande', monthly_cents: 0, included_leads: 0, priority: 0, stripe_price: null }, { id: 'pro', name: 'Pro', monthly_cents: 39000, included_leads: 5, priority: 10, stripe_price: null }];
  var packs = [{ id: 'pack-500', amount_cents: 50000, credit_cents: 50000 }, { id: 'pack-1000', amount_cents: 100000, credit_cents: 100000 }, { id: 'pack-2000', amount_cents: 200000, credit_cents: 200000 }];
  var categories = [{ id: 'sale-valuation', name_i18n: { it: 'Valutazione e vendita', fr: 'Estimation et vente' }, max_agencies: 3, offer_ttl_hours: 48, dispute_days: 7, auto_distribute: true, is_active: true },
    { id: 'rental-management', name_i18n: { it: 'Gestione locativa', fr: 'Gestion locative' }, max_agencies: 3, offer_ttl_hours: 48, dispute_days: 7, auto_distribute: true, is_active: false },
    { id: 'moving', name_i18n: { it: 'Trasloco', fr: 'Déménagement' }, max_agencies: 3, offer_ttl_hours: 24, dispute_days: 7, auto_distribute: true, is_active: false }];
  var outbox = [{ id: 1, kind: 'agency_offer', to_email: 'sud@demo.invalid', status: 'sent', attempts: 1, created_at: iso(now - 9 * H), last_error: null },
    { id: 2, kind: 'owner_confirm', to_email: 'client5@demo.invalid', status: 'failed', attempts: 5, created_at: iso(now - 40 * H), last_error: 'Démo : adresse refusée' }];
  var audit = [{ id: 1, action: 'agency_status', entity: 'agency', entity_id: 'ag2', data: { status: 'approved' }, at: iso(now - 29 * D) }];
  window.CLV_DEMO_DATA = { communes: communes, agencies: agencies, leads: leads, offers: offers, ledger: ledger, disputes: disputes, events: events, pricing: pricing, plans: plans, packs: packs, categories: categories, outbox: outbox, audit: audit };
})();
