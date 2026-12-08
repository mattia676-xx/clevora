/* Clevora : espace agence (FR / EN). Fonctionne en mode démo si config.js est vide. */
(function () {
  var CFG = window.CLEVORA_CONFIG || {}, DEMO = !!window.CLEVORA_DEMO, DD = window.CLV_DEMO_DATA;
  var COMMUNES = window.CLV_COMMUNES || [];
  var lang = (localStorage.getItem('clv_lang') || (navigator.language || 'fr')).slice(0, 2) === 'en' ? 'en' : 'fr';
  var app = document.getElementById('app'), sb = null, me = null, agency = null, tab = (location.hash || '#leads').slice(1);

  var I18N = {
    fr: { login: 'Connexion', register: 'Inscrire mon agence', email: 'E-mail', password: 'Mot de passe', pw_hint: '10 caractères minimum.', signin: 'Se connecter', forgot: 'Mot de passe oublié ?', reset_sent: 'Si un compte existe, un lien de réinitialisation vient d\'être envoyé.', logout: 'Déconnexion',
      reg_intro: 'Créez votre accès, puis décrivez votre agence. Nous vérifions la société et l\'autorisation d\'établissement avant d\'activer le compte.', legal_name: 'Raison sociale', trade_name: 'Nom commercial', rcs: 'Numéro RCS', vat: 'Numéro de TVA', permit: 'Autorisation d\'établissement', phone: 'Téléphone', website: 'Site internet', address: 'Adresse', postcode: 'Code postal', city: 'Localité', langs: 'Langues parlées', communes: 'Communes couvertes', communes_h: 'Choisissez les communes où vous travaillez vraiment (40 au maximum).', accept_terms: 'J\'accepte les <a href="../conditions-agences" target="_blank">conditions générales agences</a>.', create: 'Créer mon compte', check_mail: 'Vérifiez votre boîte e-mail pour confirmer votre adresse, puis connectez-vous pour terminer l\'inscription.',
      t_leads: 'Demandes', t_billing: 'Crédits et abonnement', t_zones: 'Zones', t_profile: 'Profil',
      pending: 'Votre agence est en cours de vérification. Vous recevrez un e-mail dès qu\'elle sera activée, en général sous un jour ouvré.', suspended: 'Votre compte est suspendu. Écrivez à agences@clevora.lu.', rejected: 'Votre inscription n\'a pas pu être validée. Écrivez à agences@clevora.lu pour plus d\'informations.', paused: 'Votre agence est en pause : vous ne recevez pas de nouvelles demandes.',
      k_open: 'Demandes ouvertes', k_acc: 'Acceptées (30 j)', k_mand: 'Mandats signés', k_bal: 'Solde', k_incl: 'Incluses restantes',
      f_open: 'À traiter', f_acc: 'Acceptées', f_all: 'Historique', none: 'Aucune demande pour le moment.', none_open: 'Aucune demande à traiter. Vous recevez un e-mail à chaque nouvelle demande dans vos communes.',
      accept: 'Accepter', accept_ex: 'Accepter en exclusivité', decline: 'Refuser', expires: 'Expire', price: 'Prix', ex_price: 'Exclusivité', contact: 'Coordonnées', outcome: 'Suivi', dispute: 'Contester', disputed: 'Contestation', confirm_accept: 'Accepter cette demande pour {p} HT ?', confirm_ex: 'Accepter en exclusivité pour {p} HT ? Les autres agences ne recevront pas cette demande.', decline_reason: 'Motif du refus (facultatif) :',
      no_credit: 'Crédits insuffisants. Ajoutez des crédits dans l\'onglet « Crédits et abonnement ».', accepted_ok: 'Demande acceptée. Les coordonnées sont affichées.', declined_ok: 'Demande refusée.', saved: 'Enregistré.', error: 'Une erreur est survenue. Réessayez.',
      oc: { contacted: 'Contacté', no_answer: 'Sans réponse', visit: 'Visite faite', mandate: 'Mandat signé', lost: 'Perdu' },
      dr: { wrong_contact: 'Téléphone et e-mail faux', never_requested: 'Le propriétaire n\'a jamais fait de demande', duplicate: 'Doublon d\'une demande déjà achetée', out_of_area: 'Bien hors de la commune indiquée', other: 'Autre' },
      dispute_t: 'Contester cette demande', dispute_h: 'Possible dans les 7 jours suivant l\'acceptation. Une demande valable sans mandat n\'est pas remboursée.', details: 'Détails', send: 'Envoyer', cancel: 'Annuler', dispute_ok: 'Contestation envoyée. Nous vous répondons par e-mail.',
      st: { offered: 'À traiter', accepted: 'Acceptée', declined: 'Refusée', expired: 'Expirée', cancelled: 'Annulée', refunded: 'Remboursée', open: 'En cours', rejected: 'Refusée' },
      tm: { lt3: 'Vente dans les 3 mois', '3to6': 'Vente dans 3 à 6 mois', '6to12': 'Vente dans 6 à 12 mois' },
      ty: { apartment: 'Appartement', house: 'Maison', land: 'Terrain', other: 'Autre bien' },
      b_bal: 'Solde de crédits', b_plan: 'Formule', payg: 'À la demande', pro: 'Pro', b_incl: 'demandes incluses restantes ce mois', b_buy: 'Ajouter des crédits', b_pro: 'Passer à Pro : 390 € HT par mois, 5 demandes incluses', b_portal: 'Factures et carte bancaire', b_hist: 'Historique des crédits', reason: { purchase: 'Achat', lead: 'Demande acceptée', refund: 'Remboursement', adjust: 'Ajustement', welcome: 'Bienvenue' }, vat_note: 'Prix hors TVA. Paiement sécurisé par Stripe.', paid_ok: 'Paiement reçu. Le solde se met à jour dans quelques secondes.',
      z_intro: 'Vous recevez uniquement les demandes des communes cochées.', z_search: 'Rechercher une commune', z_save: 'Enregistrer les zones', z_n: '{n} commune(s) sélectionnée(s)',
      p_save: 'Enregistrer', p_pause: 'Mettre l\'agence en pause (vacances, surcharge)', p_cap: 'Plafond de demandes par mois (vide = sans plafond)', p_desc: 'Présentation de l\'agence', demo: 'Mode démonstration : aucune donnée réelle, rien n\'est enregistré.', demo_login: 'Entrer dans la démo' },
    en: { login: 'Sign in', register: 'Register my agency', email: 'Email', password: 'Password', pw_hint: 'At least 10 characters.', signin: 'Sign in', forgot: 'Forgot your password?', reset_sent: 'If an account exists, a reset link has just been sent.', logout: 'Sign out',
      reg_intro: 'Create your login, then describe your agency. We check the company and business permit before activating the account.', legal_name: 'Company name', trade_name: 'Trading name', rcs: 'RCS number', vat: 'VAT number', permit: 'Business permit', phone: 'Phone', website: 'Website', address: 'Address', postcode: 'Postcode', city: 'Town', langs: 'Languages spoken', communes: 'Communes covered', communes_h: 'Choose the communes where you really work (40 at most).', accept_terms: 'I accept the <a href="../en/agency-terms" target="_blank">agency terms and conditions</a>.', create: 'Create my account', check_mail: 'Check your inbox to confirm your address, then sign in to finish registering.',
      t_leads: 'Requests', t_billing: 'Credits and plan', t_zones: 'Areas', t_profile: 'Profile',
      pending: 'Your agency is being checked. You will receive an email as soon as it is activated, usually within one working day.', suspended: 'Your account is suspended. Write to agences@clevora.lu.', rejected: 'Your registration could not be approved. Write to agences@clevora.lu for details.', paused: 'Your agency is paused: you are not receiving new requests.',
      k_open: 'Open requests', k_acc: 'Accepted (30 d)', k_mand: 'Mandates signed', k_bal: 'Balance', k_incl: 'Included left',
      f_open: 'To review', f_acc: 'Accepted', f_all: 'History', none: 'No requests yet.', none_open: 'No requests to review. You receive an email for every new request in your communes.',
      accept: 'Accept', accept_ex: 'Accept exclusively', decline: 'Decline', expires: 'Expires', price: 'Price', ex_price: 'Exclusive', contact: 'Contact details', outcome: 'Follow-up', dispute: 'Dispute', disputed: 'Dispute', confirm_accept: 'Accept this request for {p} excl. VAT?', confirm_ex: 'Accept exclusively for {p} excl. VAT? Other agencies will not receive this request.', decline_reason: 'Reason for declining (optional):',
      no_credit: 'Not enough credits. Add credits in the “Credits and plan” tab.', accepted_ok: 'Request accepted. Contact details are shown.', declined_ok: 'Request declined.', saved: 'Saved.', error: 'Something went wrong. Please try again.',
      oc: { contacted: 'Contacted', no_answer: 'No answer', visit: 'Visit done', mandate: 'Mandate signed', lost: 'Lost' },
      dr: { wrong_contact: 'Wrong phone and email', never_requested: 'Owner never made a request', duplicate: 'Duplicate of a request already bought', out_of_area: 'Property outside the stated commune', other: 'Other' },
      dispute_t: 'Dispute this request', dispute_h: 'Possible within 7 days of acceptance. A valid request without a mandate is not refunded.', details: 'Details', send: 'Send', cancel: 'Cancel', dispute_ok: 'Dispute sent. We will reply by email.',
      st: { offered: 'To review', accepted: 'Accepted', declined: 'Declined', expired: 'Expired', cancelled: 'Cancelled', refunded: 'Refunded', open: 'Open', rejected: 'Declined' },
      tm: { lt3: 'Selling within 3 months', '3to6': 'Selling in 3 to 6 months', '6to12': 'Selling in 6 to 12 months' },
      ty: { apartment: 'Apartment', house: 'House', land: 'Land', other: 'Other property' },
      b_bal: 'Credit balance', b_plan: 'Plan', payg: 'Pay as you go', pro: 'Pro', b_incl: 'included requests left this month', b_buy: 'Add credits', b_pro: 'Upgrade to Pro: €390 excl. VAT per month, 5 requests included', b_portal: 'Invoices and card', b_hist: 'Credit history', reason: { purchase: 'Purchase', lead: 'Accepted request', refund: 'Refund', adjust: 'Adjustment', welcome: 'Welcome' }, vat_note: 'Prices excl. VAT. Secure payment by Stripe.', paid_ok: 'Payment received. Your balance updates within a few seconds.',
      z_intro: 'You only receive requests from the communes ticked.', z_search: 'Search a commune', z_save: 'Save areas', z_n: '{n} commune(s) selected',
      p_save: 'Save', p_pause: 'Pause the agency (holidays, busy period)', p_cap: 'Monthly request limit (empty = no limit)', p_desc: 'Agency description', demo: 'Demo mode: no real data, nothing is saved.', demo_login: 'Enter the demo' },
  };
  var t = function (k) { return I18N[lang][k]; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var eur = function (c) { return (c / 100).toLocaleString(lang === 'en' ? 'en-GB' : 'fr-LU', { style: 'currency', currency: 'EUR', maximumFractionDigits: c % 100 ? 2 : 0 }); };
  var dt = function (s) { return s ? new Date(s).toLocaleString(lang === 'en' ? 'en-GB' : 'fr-LU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''; };
  function toast(m) { var d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = m; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 4200); }

  // ------------------------------------------------------------ couche données (réelle ou démo)
  var demoAg = DD && DD.agencies[0];
  var api = DEMO ? {
    session: function () { return Promise.resolve(sessionStorage.getItem('clv_demo_in') ? { email: demoAg.email } : null); },
    signIn: function () { sessionStorage.setItem('clv_demo_in', '1'); return Promise.resolve(); },
    signUp: function () { return Promise.resolve({ confirm: true }); }, reset: function () { return Promise.resolve(); },
    signOut: function () { sessionStorage.removeItem('clv_demo_in'); return Promise.resolve(); },
    agency: function () { return Promise.resolve(demoAg); },
    offers: function () {
      return Promise.resolve(DD.offers.filter(function (o) { return o.agency_id === demoAg.id; }).map(function (o) {
        var l = DD.leads.filter(function (x) { return x.id === o.lead_id; })[0], rev = o.status === 'accepted' || o.status === 'refunded';
        var d = DD.disputes.filter(function (x) { return x.offer_id === o.id; })[0];
        return { offer_id: o.id, status: o.status, exclusive: o.exclusive, price_cents: o.price_cents, offered_at: o.offered_at, expires_at: o.expires_at, responded_at: o.responded_at, outcome: o.outcome,
          dispute_status: d && d.status, can_dispute: o.status === 'accepted' && !d, can_exclusive: o.status === 'offered' && !DD.offers.some(function (x) { return x.lead_id === l.id && x.status === 'accepted'; }),
          lead_ref: l.ref, property_type: l.property_type, commune: l.commune_name, locality: l.locality, surface: l.surface, land_area: l.land_area, bedrooms: l.bedrooms, condition: l.condition, extras: l.extras, timing: l.timing, owner_status: l.owner_status, has_mandate: l.has_mandate, contact_pref: l.contact_pref, contact_lang: l.contact_lang,
          message: rev ? l.message : null, first_name: rev ? l.first_name : l.first_name[0] + '.', last_name: rev ? l.last_name : null, email: rev ? l.email : null, phone: rev ? l.phone : null, street: rev ? l.street : null, exclusive_cents: o.price_cents * 2 };
      }));
    },
    accept: function (id, ex) {
      var o = DD.offers.filter(function (x) { return x.id === id; })[0], p = ex ? o.price_cents * 2 : o.price_cents;
      if (!ex && demoAg.included_left > 0) { demoAg.included_left--; o.paid_with = 'included'; }
      else { if (demoAg.credits_cents < p) return Promise.reject({ message: 'INSUFFICIENT_CREDITS' }); demoAg.credits_cents -= p; o.paid_with = 'credits'; DD.ledger.unshift({ id: Date.now(), agency_id: demoAg.id, delta_cents: -p, reason: 'lead', created_at: new Date().toISOString() }); }
      o.status = 'accepted'; o.exclusive = ex; o.price_cents = p; o.responded_at = new Date().toISOString(); return Promise.resolve();
    },
    decline: function (id) { DD.offers.filter(function (x) { return x.id === id; })[0].status = 'declined'; return Promise.resolve(); },
    outcome: function (id, v) { DD.offers.filter(function (x) { return x.id === id; })[0].outcome = v; return Promise.resolve(); },
    dispute: function (id, r, d) { DD.disputes.push({ id: 'd' + Date.now(), offer_id: id, agency_id: demoAg.id, reason: r, details: d, status: 'open' }); return Promise.resolve(); },
    stats: function () {
      var mine = DD.offers.filter(function (o) { return o.agency_id === demoAg.id; });
      return Promise.resolve({ open: mine.filter(function (o) { return o.status === 'offered'; }).length, accepted_30: mine.filter(function (o) { return o.status === 'accepted'; }).length, mandates: mine.filter(function (o) { return o.outcome === 'mandate'; }).length });
    },
    zones: function () { return Promise.resolve(demoAg.zones.slice()); },
    setZones: function (z) { demoAg.zones = z; return Promise.resolve(); },
    update: function (p) { Object.assign(demoAg, p); return Promise.resolve(); },
    register: function () { return Promise.resolve(); },
    ledger: function () { return Promise.resolve(DD.ledger.filter(function (x) { return x.agency_id === demoAg.id; })); },
    packs: function () { return Promise.resolve(DD.packs); },
    pay: function () { toast(t('demo')); return Promise.resolve(); },
  } : {
    session: function () { return sb.auth.getSession().then(function (r) { return r.data.session && r.data.session.user; }); },
    signIn: function (e, p) { return sb.auth.signInWithPassword({ email: e, password: p }).then(function (r) { if (r.error) throw r.error; }); },
    signUp: function (e, p, meta) { return sb.auth.signUp({ email: e, password: p, options: { data: meta, emailRedirectTo: location.origin + '/espace/' } }).then(function (r) { if (r.error) throw r.error; return { confirm: !r.data.session }; }); },
    reset: function (e) { return sb.auth.resetPasswordForEmail(e, { redirectTo: location.origin + '/espace/#password' }); },
    signOut: function () { return sb.auth.signOut(); },
    agency: function () { return sb.from('agencies').select('*').maybeSingle().then(function (r) { if (r.error) throw r.error; return r.data; }); },
    offers: function () { return sb.rpc('agency_offers').then(function (r) { if (r.error) throw r.error; return r.data; }); },
    accept: function (id, ex) { return sb.rpc('accept_offer', { p_offer: id, p_exclusive: !!ex }).then(function (r) { if (r.error) throw r.error; }); },
    decline: function (id, why) { return sb.rpc('decline_offer', { p_offer: id, p_reason: why || null }).then(function (r) { if (r.error) throw r.error; }); },
    outcome: function (id, v) { return sb.rpc('set_offer_outcome', { p_offer: id, p_outcome: v }).then(function (r) { if (r.error) throw r.error; }); },
    dispute: function (id, r_, d) { return sb.rpc('report_dispute', { p_offer: id, p_reason: r_, p_details: d }).then(function (r) { if (r.error) throw r.error; }); },
    stats: function () { return sb.rpc('agency_stats').then(function (r) { return r.data || {}; }); },
    zones: function () { return sb.from('agency_zones').select('communes(name)').eq('category_id', 'sale-valuation').then(function (r) { return (r.data || []).map(function (x) { return x.communes.name; }); }); },
    setZones: function (names) { return sb.from('communes').select('id,name').in('name', names).then(function (r) { return sb.rpc('set_my_zones', { p_communes: (r.data || []).map(function (x) { return x.id; }) }); }).then(function (r) { if (r.error) throw r.error; }); },
    update: function (p) { return sb.rpc('update_my_agency', { p: p }).then(function (r) { if (r.error) throw r.error; }); },
    register: function (p) { return sb.rpc('register_agency', { p: p }).then(function (r) { if (r.error) throw r.error; }); },
    ledger: function () { return sb.from('credit_ledger').select('*').order('created_at', { ascending: false }).limit(100).then(function (r) { return r.data || []; }); },
    packs: function () { return sb.from('credit_packs').select('*').eq('is_active', true).order('amount_cents').then(function (r) { return r.data || []; }); },
    pay: function (fn, body) { return sb.functions.invoke(fn, { body: body || {} }).then(function (r) { if (r.error || !r.data || !r.data.url) throw r.error || new Error((r.data && r.data.error) || 'PAY'); location.href = r.data.url; }); },
  };
  function fail(e) { var m = (e && e.message) || ''; toast(m.indexOf('INSUFFICIENT_CREDITS') > -1 ? t('no_credit') : t('error')); console.error(e); }

  // ------------------------------------------------------------ écrans
  function frame(inner) {
    var langBtn = '<button class="lnk" data-act="lang">' + (lang === 'fr' ? 'EN' : 'FR') + '</button>';
    return '<div class="app"><header class="app-top"><div class="wrap"><a class="app-brand" href="../">' + window.CLV_LOGO + 'Clevora</a>' +
      (agency ? '<nav class="app-nav" role="tablist">' + ['leads', 'billing', 'zones', 'profile'].map(function (k) { return '<button role="tab" data-tab="' + k + '" aria-selected="' + (tab === k) + '">' + t('t_' + k) + '</button>'; }).join('') + '</nav>' : '') +
      '<div class="app-user">' + langBtn + (me ? '<span>' + esc(me.email) + '</span><button data-act="logout">' + t('logout') + '</button>' : '') + '</div></div></header>' +
      (DEMO ? '<div class="wrap" style="padding-top:16px"><div class="alert info">' + t('demo') + '</div></div>' : '') +
      '<main class="app-body"><div class="wrap">' + inner + '</div></main></div>';
  }
  function authView(mode) {
    mode = mode || (location.hash === '#register' ? 'register' : 'login');
    var reg = mode === 'register';
    var langs = ['fr', 'en', 'de', 'lb', 'it', 'pt'].map(function (l) { return '<label class="cbox"><input type="checkbox" name="lg" value="' + l + '"' + (l === 'fr' ? ' checked' : '') + '>' + l.toUpperCase() + '</label>'; }).join('');
    var comm = COMMUNES.map(function (c) { return '<label class="cbox"><input type="checkbox" name="cm" value="' + esc(c) + '">' + esc(c) + '</label>'; }).join('');
    var regFields = reg ? '<p class="muted-sm" style="margin-bottom:20px">' + t('reg_intro') + '</p>' +
      '<div class="row2"><div class="field"><label>' + t('legal_name') + '</label><input class="input" name="legal_name" required></div><div class="field"><label>' + t('trade_name') + '</label><input class="input" name="trade_name"></div></div>' +
      '<div class="row3"><div class="field"><label>' + t('rcs') + '</label><input class="input" name="rcs_number" required placeholder="B123456"></div><div class="field"><label>' + t('vat') + '</label><input class="input" name="vat_number" placeholder="LU12345678"></div><div class="field"><label>' + t('permit') + '</label><input class="input" name="permit_number" required></div></div>' +
      '<div class="row2"><div class="field"><label>' + t('phone') + '</label><input class="input" name="phone" type="tel" required></div><div class="field"><label>' + t('website') + '</label><input class="input" name="website" type="url" placeholder="https://"></div></div>' +
      '<div class="row3"><div class="field"><label>' + t('address') + '</label><input class="input" name="address"></div><div class="field"><label>' + t('postcode') + '</label><input class="input" name="postcode"></div><div class="field"><label>' + t('city') + '</label><input class="input" name="city"></div></div>' +
      '<span class="flabel">' + t('langs') + '</span><div class="grid-communes" style="grid-template-columns:repeat(auto-fill,minmax(76px,1fr));max-height:none;margin-bottom:18px">' + langs + '</div>' +
      '<span class="flabel">' + t('communes') + '</span><p class="muted-sm">' + t('communes_h') + '</p><input class="input" data-filter placeholder="' + t('z_search') + '" style="margin:8px 0"><div class="grid-communes">' + comm + '</div>' +
      '<label class="check" style="margin-top:18px"><input type="checkbox" name="terms" required><span>' + t('accept_terms') + '</span></label>' : '';
    return frame('<div class="auth" style="max-width:' + (reg ? '820px' : '440px') + ';padding-top:30px"><div class="panel"><div class="tabs" role="tablist"><button data-mode="login" aria-selected="' + !reg + '">' + t('login') + '</button><button data-mode="register" aria-selected="' + reg + '">' + t('register') + '</button></div>' +
      '<form id="auth" novalidate data-mode="' + mode + '">' + (DEMO && !reg ? '' : '<div class="' + (reg ? 'row2' : '') + '"><div class="field"><label>' + t('email') + '</label><input class="input" name="email" type="email" autocomplete="email" required></div>' +
      '<div class="field"><label>' + t('password') + '</label><input class="input" name="password" type="password" autocomplete="' + (reg ? 'new-password' : 'current-password') + '" minlength="10" required>' + (reg ? '<span class="hint">' + t('pw_hint') + '</span>' : '') + '</div></div>') +
      regFields + '<p class="err" data-err></p><button class="btn btn-primary" style="width:100%;margin-top:10px">' + (DEMO && !reg ? t('demo_login') : reg ? t('create') : t('signin')) + '</button>' +
      (!reg && !DEMO ? '<p style="margin-top:16px;text-align:center"><button type="button" class="lnk" data-act="forgot">' + t('forgot') + '</button></p>' : '') + '</form></div></div>');
  }
  function statusAlert() {
    if (agency.status === 'pending') return '<div class="alert">' + t('pending') + '</div>';
    if (agency.status === 'suspended') return '<div class="alert">' + t('suspended') + '</div>';
    if (agency.status === 'rejected') return '<div class="alert">' + t('rejected') + '</div>';
    if (agency.paused) return '<div class="alert info">' + t('paused') + '</div>';
    return '';
  }
  var offersCache = [], filter = 'offered';
  function leadsView() {
    return Promise.all([api.offers(), api.stats()]).then(function (r) {
      offersCache = r[0] || []; var s = r[1] || {};
      var list = offersCache.filter(function (o) { return filter === 'all' ? true : o.status === filter; });
      var kp = '<div class="kpis"><div class="kpi"><span>' + t('k_open') + '</span><b>' + (s.open || 0) + '</b></div><div class="kpi"><span>' + t('k_acc') + '</span><b>' + (s.accepted_30 || 0) + '</b></div><div class="kpi"><span>' + t('k_bal') + '</span><b>' + eur(agency.credits_cents || 0) + '</b></div><div class="kpi"><span>' + t('k_incl') + '</span><b>' + (agency.included_left || 0) + '</b></div></div>';
      var fl = '<div class="tabs" style="max-width:480px">' + [['offered', t('f_open')], ['accepted', t('f_acc')], ['all', t('f_all')]].map(function (f) { return '<button data-filter="' + f[0] + '" aria-selected="' + (filter === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div>';
      var cards = list.length ? list.map(card).join('') : '<div class="empty">' + (filter === 'offered' ? t('none_open') : t('none')) + '</div>';
      return statusAlert() + '<div class="app-sub"><h1>' + t('t_leads') + '</h1></div>' + kp + fl + '<div class="panel">' + cards + '</div>';
    });
  }
  function card(o) {
    var ty = t('ty')[o.property_type] || '', tm = t('tm')[o.timing] || '';
    var feats = [o.surface ? o.surface + ' m²' : '', o.land_area ? o.land_area + ' m² ' + (lang === 'en' ? 'plot' : 'terrain') : '', o.bedrooms != null ? o.bedrooms + (lang === 'en' ? ' bed.' : ' ch.') : '', o.locality || ''].filter(Boolean);
    var badge = { offered: 'warn', accepted: 'ok', refunded: '', declined: '', expired: '', cancelled: '' }[o.status];
    var right = '';
    if (o.status === 'offered') {
      right = '<div class="row-actions"><span class="muted-sm">' + t('expires') + ' ' + dt(o.expires_at) + '</span><button class="btn btn-primary btn-xs" data-accept="' + o.offer_id + '">' + t('accept') + ' · ' + eur(o.price_cents) + '</button>' +
        (o.can_exclusive && o.exclusive_cents ? '<button class="btn btn-ghost btn-xs" data-ex="' + o.offer_id + '">' + t('accept_ex') + ' · ' + eur(o.exclusive_cents) + '</button>' : '') +
        '<button class="lnk" data-decline="' + o.offer_id + '">' + t('decline') + '</button></div>';
    } else if (o.status === 'accepted' || o.status === 'refunded') {
      right = '<div class="row-actions"><select class="input" style="min-height:38px;padding:4px 10px;width:auto" data-outcome="' + o.offer_id + '"><option value="">' + t('outcome') + '</option>' + Object.keys(t('oc')).map(function (k) { return '<option value="' + k + '"' + (o.outcome === k ? ' selected' : '') + '>' + t('oc')[k] + '</option>'; }).join('') + '</select>' +
        (o.can_dispute ? '<button class="lnk" data-dispute="' + o.offer_id + '">' + t('dispute') + '</button>' : o.dispute_status ? '<span class="badge">' + t('disputed') + ' : ' + (t('st')[o.dispute_status] || o.dispute_status) + '</span>' : '') + '</div>';
    }
    var contact = (o.status === 'accepted' || o.status === 'refunded') ? '<div class="alert ok" style="margin:12px 0 0"><b>' + esc(o.first_name) + ' ' + esc(o.last_name) + '</b> · <a href="tel:' + esc(o.phone) + '">' + esc(o.phone) + '</a> · <a href="mailto:' + esc(o.email) + '">' + esc(o.email) + '</a>' + (o.street ? ' · ' + esc(o.street) : '') + (o.message ? '<br><span class="muted-sm">« ' + esc(o.message) + ' »</span>' : '') + '</div>' : '';
    return '<div class="lead-card"><div><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b style="font-size:1.06rem">' + ty + ' · ' + esc(o.commune) + '</b><span class="badge ' + badge + '">' + (t('st')[o.status] || o.status) + (o.exclusive ? ' · ' + t('ex_price') : '') + '</span></div>' +
      '<div class="meta"><span>' + feats.join(' · ') + '</span><span>' + tm + '</span><span>' + (o.has_mandate ? (lang === 'en' ? 'Already listed' : 'Déjà en agence') : (lang === 'en' ? 'Not listed yet' : 'Pas encore en agence')) + '</span><span>' + (lang === 'en' ? 'Contact: ' : 'Contact : ') + (o.contact_pref || '') + ' · ' + (o.contact_lang || '').toUpperCase() + '</span><span>Réf. ' + esc(o.lead_ref) + ' · ' + dt(o.offered_at) + '</span></div>' + contact + '</div>' + right + '</div>';
  }
  function billingView() {
    return Promise.all([api.ledger(), api.packs()]).then(function (r) {
      var led = r[0], packs = r[1];
      var hist = led.length ? '<div class="scroll-x"><table class="dt"><thead><tr><th>Date</th><th></th><th style="text-align:right">€</th></tr></thead><tbody>' + led.map(function (x) { return '<tr><td>' + dt(x.created_at) + '</td><td>' + (t('reason')[x.reason] || x.reason) + (x.note ? ' <span class="muted-sm">' + esc(x.note) + '</span>' : '') + '</td><td style="text-align:right;color:' + (x.delta_cents < 0 ? 'var(--red)' : 'var(--green)') + '">' + (x.delta_cents > 0 ? '+' : '') + eur(x.delta_cents) + '</td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="empty">—</div>';
      var isPro = agency.plan_id === 'pro' && agency.subscription_status === 'active';
      return statusAlert() + (new URLSearchParams(location.search).get('paid') === '1' ? '<div class="alert ok">' + t('paid_ok') + '</div>' : '') +
        '<div class="app-sub"><h1>' + t('t_billing') + '</h1></div><div class="grid-2" style="gap:20px;align-items:start"><div>' +
        '<div class="panel"><span class="muted-sm">' + t('b_bal') + '</span><div class="price-tag" style="font-size:2.6rem">' + eur(agency.credits_cents || 0) + '</div><p class="muted-sm">' + t('b_plan') + (lang === 'en' ? ': ' : '\u00a0: ') + '<b>' + (isPro ? t('pro') : t('payg')) + '</b>' + (isPro ? ' · ' + (agency.included_left || 0) + ' ' + t('b_incl') : '') + '</p></div>' +
        '<div class="panel"><h3>' + t('b_buy') + '</h3><div class="row-actions" style="justify-content:flex-start;margin-top:14px">' + packs.map(function (p) { return '<button class="btn btn-ghost btn-sm" data-pack="' + p.id + '"' + (agency.status !== 'approved' ? ' disabled' : '') + '>' + eur(p.credit_cents) + '</button>'; }).join('') + '</div><p class="muted-sm" style="margin-top:12px">' + t('vat_note') + '</p></div>' +
        '<div class="panel">' + (isPro ? '' : '<button class="btn btn-brass" data-pro' + (agency.status !== 'approved' ? ' disabled' : '') + ' style="white-space:normal;text-align:left;height:auto;padding:14px 22px">' + t('b_pro') + '</button>') + (agency.stripe_customer_id || DEMO ? '<p style="margin-top:12px"><button class="lnk" data-portal>' + t('b_portal') + ' →</button></p>' : '') + '</div>' +
        '</div><div class="panel"><h3>' + t('b_hist') + '</h3>' + hist + '</div></div>';
    });
  }
  function zonesView() {
    return api.zones().then(function (z) {
      var set = {}; z.forEach(function (n) { set[n] = 1; });
      return statusAlert() + '<div class="app-sub"><h1>' + t('t_zones') + '</h1><button class="btn btn-primary btn-sm" data-savezones>' + t('z_save') + '</button></div><div class="panel"><p class="muted-sm">' + t('z_intro') + ' <b data-zn>' + t('z_n').replace('{n}', z.length) + '</b></p><input class="input" data-filter placeholder="' + t('z_search') + '" style="margin:12px 0"><div class="grid-communes" style="max-height:none">' +
        COMMUNES.map(function (c) { return '<label class="cbox"><input type="checkbox" name="cm" value="' + esc(c) + '"' + (set[c] ? ' checked' : '') + '>' + esc(c) + '</label>'; }).join('') + '</div></div>';
    });
  }
  function profileView() {
    var a = agency, f = function (k, lab, type) { return '<div class="field"><label>' + lab + '</label><input class="input" name="' + k + '" type="' + (type || 'text') + '" value="' + esc(a[k] || '') + '"></div>'; };
    return Promise.resolve(statusAlert() + '<div class="app-sub"><h1>' + t('t_profile') + '</h1></div><form id="profile" class="panel"><p class="muted-sm">' + esc(a.legal_name) + ' · RCS ' + esc(a.rcs_number || '—') + ' · ' + esc(a.permit_number || '') + '</p>' +
      '<div class="row2">' + f('trade_name', t('trade_name')) + f('email', t('email'), 'email') + '</div><div class="row2">' + f('phone', t('phone'), 'tel') + f('website', t('website'), 'url') + '</div>' +
      '<div class="row3">' + f('address', t('address')) + f('postcode', t('postcode')) + f('city', t('city')) + '</div>' +
      '<div class="field"><label>' + t('p_desc') + '</label><textarea class="input" name="description" maxlength="1500">' + esc(a.description || '') + '</textarea></div>' +
      '<div class="row2"><div class="field"><label>' + t('p_cap') + '</label><input class="input" name="monthly_cap" type="number" min="1" max="500" value="' + (a.monthly_cap || '') + '"></div></div>' +
      '<label class="check"><input type="checkbox" name="paused"' + (a.paused ? ' checked' : '') + '><span>' + t('p_pause') + '</span></label><button class="btn btn-primary" style="margin-top:12px">' + t('p_save') + '</button></form>');
  }

  // ------------------------------------------------------------ rendu & événements
  function render() {
    if (!me) { app.innerHTML = authView(); return; }
    if (!agency) { location.hash = '#register'; app.innerHTML = authView('register'); var em = app.querySelector('[name=email]'); if (em) { em.value = me.email; em.closest('.row2').hidden = true; } return; }
    var v = { leads: leadsView, billing: billingView, zones: zonesView, profile: profileView }[tab] || leadsView;
    app.innerHTML = frame('<div class="empty">…</div>');
    v().then(function (html) { app.innerHTML = frame(html); }).catch(function (e) { fail(e); app.innerHTML = frame('<div class="empty">' + t('error') + '</div>'); });
  }
  function reload() { return api.agency().then(function (a) { agency = a; render(); }); }

  app.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mode) { e.preventDefault(); location.hash = b.dataset.mode === 'register' ? '#register' : ''; app.innerHTML = authView(b.dataset.mode); return; }
    if (b.dataset.tab) { tab = b.dataset.tab; history.replaceState(null, '', '#' + tab); render(); return; }
    if (b.dataset.filter) { filter = b.dataset.filter; render(); return; }
    var act = b.dataset.act;
    if (act === 'lang') { lang = lang === 'fr' ? 'en' : 'fr'; localStorage.setItem('clv_lang', lang); render(); return; }
    if (act === 'logout') { api.signOut().then(function () { me = agency = null; render(); }); return; }
    if (act === 'forgot') { var em = app.querySelector('[name=email]').value; if (!em) return app.querySelector('[name=email]').focus(); api.reset(em).then(function () { toast(t('reset_sent')); }); return; }
    var o = function (id) { return offersCache.filter(function (x) { return x.offer_id === id; })[0]; };
    if (b.dataset.accept) { var x = o(b.dataset.accept); if (!confirm(t('confirm_accept').replace('{p}', eur(x.price_cents)))) return; b.disabled = true; api.accept(x.offer_id, false).then(function () { toast(t('accepted_ok')); filter = 'accepted'; reload(); }).catch(function (er) { b.disabled = false; fail(er); }); return; }
    if (b.dataset.ex) { var y = o(b.dataset.ex); if (!confirm(t('confirm_ex').replace('{p}', eur(y.exclusive_cents)))) return; api.accept(y.offer_id, true).then(function () { toast(t('accepted_ok')); filter = 'accepted'; reload(); }).catch(fail); return; }
    if (b.dataset.decline) { var why = prompt(t('decline_reason')); if (why === null) return; api.decline(b.dataset.decline, why).then(function () { toast(t('declined_ok')); render(); }).catch(fail); return; }
    if (b.dataset.dispute) { disputeDialog(b.dataset.dispute); return; }
    if (b.dataset.pack) { b.disabled = true; api.pay('stripe-checkout', { kind: 'pack', pack: b.dataset.pack }).catch(function (er) { b.disabled = false; fail(er); }); return; }
    if (b.hasAttribute('data-pro')) { b.disabled = true; api.pay('stripe-checkout', { kind: 'pro' }).catch(function (er) { b.disabled = false; fail(er); }); return; }
    if (b.hasAttribute('data-portal')) { api.pay('stripe-portal').catch(fail); return; }
    if (b.hasAttribute('data-savezones')) {
      var names = [].map.call(app.querySelectorAll('input[name=cm]:checked'), function (i) { return i.value; });
      if (names.length > 40) return toast('40 max.');
      api.setZones(names).then(function () { toast(t('saved')); }).catch(fail); return;
    }
  });
  app.addEventListener('change', function (e) {
    if (e.target.dataset.outcome && e.target.value) api.outcome(e.target.dataset.outcome, e.target.value).then(function () { toast(t('saved')); }).catch(fail);
    if (e.target.name === 'cm') { var zn = app.querySelector('[data-zn]'); if (zn) zn.textContent = t('z_n').replace('{n}', app.querySelectorAll('input[name=cm]:checked').length); }
  });
  app.addEventListener('input', function (e) {
    if (e.target.hasAttribute('data-filter')) { var q = e.target.value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); app.querySelectorAll('.grid-communes .cbox').forEach(function (l) { if (!l.querySelector('[name=cm]')) return; l.hidden = q && l.textContent.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').indexOf(q) < 0; }); }
  });
  app.addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target, btn = f.querySelector('button.btn'), errp = f.querySelector('[data-err]');
    var v = function (n) { var el = f.elements[n]; return el ? (el.value || '').trim() : ''; };
    if (f.id === 'profile') {
      api.update({ trade_name: v('trade_name'), email: v('email'), phone: v('phone'), website: v('website'), address: v('address'), postcode: v('postcode'), city: v('city'), description: v('description'), monthly_cap: v('monthly_cap'), paused: f.elements.paused.checked })
        .then(function () { toast(t('saved')); return api.agency(); }).then(function (a) { agency = a; }).catch(fail); return;
    }
    if (f.id !== 'auth') return;
    errp.classList.remove('on');
    var showErr = function (m) { errp.textContent = m; errp.classList.add('on'); btn.disabled = false; };
    btn.disabled = true;
    if (f.dataset.mode === 'login') {
      api.signIn(v('email'), v('password')).then(boot).catch(function (er) { showErr(er.message || t('error')); });
      return;
    }
    // inscription
    var p = { legal_name: v('legal_name'), trade_name: v('trade_name'), rcs_number: v('rcs_number'), vat_number: v('vat_number'), permit_number: v('permit_number'), phone: v('phone'), website: v('website'), address: v('address'), postcode: v('postcode'), city: v('city'), email: v('email') || (me && me.email),
      languages: [].map.call(f.querySelectorAll('[name=lg]:checked'), function (i) { return i.value; }), communes: [].map.call(f.querySelectorAll('[name=cm]:checked'), function (i) { return i.value; }) };
    if (!p.legal_name || !p.rcs_number || !p.permit_number || !p.phone) return showErr(lang === 'en' ? 'Please complete the required fields.' : 'Merci de compléter les champs obligatoires.');
    if (!p.communes.length || p.communes.length > 40) return showErr(t('communes_h'));
    if (!f.elements.terms.checked) return showErr(lang === 'en' ? 'Please accept the terms.' : 'Merci d\'accepter les conditions.');
    if (me) { api.register(p).then(reload).catch(function (er) { showErr(er.message); }); return; }
    if (v('password').length < 10) return showErr(t('pw_hint'));
    try { localStorage.setItem('clv_pending_reg', JSON.stringify(p)); } catch (x) {}
    api.signUp(v('email'), v('password'), { agency: p.legal_name }).then(function (r) {
      if (DEMO) { toast(t('demo')); btn.disabled = false; return; }
      if (r.confirm) { f.innerHTML = '<div class="alert ok">' + t('check_mail') + '</div>'; return; }
      boot();
    }).catch(function (er) { showErr(er.message); });
  });
  function disputeDialog(id) {
    var bg = document.createElement('div'); bg.className = 'drawer-bg on';
    var d = document.createElement('div'); d.className = 'drawer on';
    d.innerHTML = '<h3>' + t('dispute_t') + '</h3><p class="muted-sm">' + t('dispute_h') + '</p><form><div class="opts" style="grid-template-columns:1fr">' + Object.keys(t('dr')).map(function (k, i) { return '<label class="opt"><input type="radio" name="r" value="' + k + '"' + (i === 0 ? ' checked' : '') + '><span>' + t('dr')[k] + '</span></label>'; }).join('') + '</div><div class="field"><label>' + t('details') + '</label><textarea class="input" name="d" maxlength="1000"></textarea></div><div class="row-actions" style="justify-content:flex-start"><button class="btn btn-primary">' + t('send') + '</button><button type="button" class="lnk" data-x>' + t('cancel') + '</button></div></form>';
    document.body.appendChild(bg); document.body.appendChild(d);
    var close = function () { bg.remove(); d.remove(); };
    bg.onclick = close; d.querySelector('[data-x]').onclick = close;
    d.querySelector('form').onsubmit = function (e) { e.preventDefault(); api.dispute(id, this.elements.r.value, this.elements.d.value).then(function () { close(); toast(t('dispute_ok')); render(); }).catch(fail); };
  }
  function boot() {
    return api.session().then(function (u) {
      me = u; if (!me) { render(); return; }
      return api.agency().then(function (a) {
        agency = a;
        // inscription commencée avant la confirmation de l'e-mail : on la termine automatiquement
        var pend = null; try { pend = JSON.parse(localStorage.getItem('clv_pending_reg') || 'null'); } catch (x) {}
        if (!agency && pend && !DEMO) { localStorage.removeItem('clv_pending_reg'); return api.register(pend).then(function () { return api.agency(); }).then(function (a2) { agency = a2; render(); }); }
        render();
      });
    }).catch(function (e) { fail(e); render(); });
  }
  if (!DEMO) { sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey); sb.auth.onAuthStateChange(function (ev) { if (ev === 'PASSWORD_RECOVERY') { var np = prompt(lang === 'en' ? 'New password (10 characters min.)' : 'Nouveau mot de passe (10 caractères min.)'); if (np && np.length >= 10) sb.auth.updateUser({ password: np }).then(function () { toast(t('saved')); }); } }); }
  document.documentElement.lang = lang;
  boot();
})();
