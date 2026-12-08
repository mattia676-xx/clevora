/* Clevora : pannello di amministrazione (italiano). Modalità demo se config.js è vuoto. */
(function () {
  var CFG = window.CLEVORA_CONFIG || {}, DEMO = !!window.CLEVORA_DEMO, DD = window.CLV_DEMO_DATA;
  var app = document.getElementById('app'), sb = null, me = null, tab = (location.hash || '#home').slice(1).split('?')[0];
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var eur = function (c) { return ((c || 0) / 100).toLocaleString('it-IT', { style: 'currency', currency: 'EUR', maximumFractionDigits: (c || 0) % 100 ? 2 : 0 }); };
  var dt = function (s) { return s ? new Date(s).toLocaleString('it-IT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'; };
  function toast(m) { var d = document.createElement('div'); d.className = 'toast'; d.textContent = m; document.body.appendChild(d); setTimeout(function () { d.remove(); }, 4000); }

  var ST = { new: ['Nuova', 'warn'], review: ['Da controllare', 'warn'], distributed: ['Distribuita', 'ok'], waiting: ['Senza agenzia', 'bad'], not_distributed: ['Non distribuita', ''], duplicate: ['Doppione', ''], spam: ['Spam', 'bad'], rejected: ['Respinta', 'bad'], closed: ['Chiusa', ''], erased: ['Cancellata (RGPD)', ''],
    offered: ['Proposta', 'warn'], accepted: ['Accettata', 'ok'], declined: ['Rifiutata', ''], expired: ['Scaduta', ''], cancelled: ['Annullata', ''], refunded: ['Rimborsata', ''],
    pending: ['Da verificare', 'warn'], approved: ['Attiva', 'ok'], suspended: ['Sospesa', 'bad'], open: ['Aperta', 'warn'], sent: ['Inviata', 'ok'], failed: ['Errore', 'bad'], queued: ['In coda', 'warn'] };
  var badge = function (s) { var x = ST[s] || [s, '']; return '<span class="badge ' + x[1] + '">' + x[0] + '</span>'; };
  var TM = { lt3: '< 3 mesi', '3to6': '3–6 mesi', '6to12': '6–12 mesi', gt12: '> 12 mesi', curious: 'Solo curiosità' };
  var TY = { apartment: 'Appartamento', house: 'Casa', land: 'Terreno', other: 'Altro' };
  var DR = { wrong_contact: 'Telefono ed e-mail falsi', never_requested: 'Il proprietario nega la richiesta', duplicate: 'Doppione già acquistato', out_of_area: 'Fuori dal comune', other: 'Altro' };

  // ------------------------------------------------------------ dati
  var q = function (p) { return p.then(function (r) { if (r.error) throw r.error; return r.data; }); };
  var agName = function (id) { var a = DD.agencies.filter(function (x) { return x.id === id; })[0]; return a ? (a.trade_name || a.legal_name) : id; };
  var api = DEMO ? {
    session: function () { return Promise.resolve(sessionStorage.getItem('clv_admin_demo') ? { email: 'admin@demo.invalid' } : null); },
    signIn: function () { sessionStorage.setItem('clv_admin_demo', '1'); return Promise.resolve(); }, signOut: function () { sessionStorage.removeItem('clv_admin_demo'); return Promise.resolve(); },
    isAdmin: function () { return Promise.resolve(true); },
    dash: function () {
      var by = {}; DD.leads.forEach(function (l) { var d = l.created_at.slice(0, 10); by[d] = (by[d] || 0) + 1; });
      return Promise.resolve({ leads_today: DD.leads.filter(function (l) { return Date.now() - Date.parse(l.created_at) < 864e5; }).length, leads_30: DD.leads.length, distributed_30: DD.leads.filter(function (l) { return l.status === 'distributed'; }).length, waiting: DD.leads.filter(function (l) { return l.status === 'waiting' || l.status === 'review'; }).length, accept_rate_30: 50, revenue_30: DD.offers.filter(function (o) { return o.status === 'accepted'; }).reduce(function (s, o) { return s + o.price_cents; }, 0), agencies_active: 2, agencies_pending: 1, disputes_open: DD.disputes.filter(function (d) { return d.status === 'open'; }).length, outbox_failed: 1, by_day: Object.keys(by).sort().map(function (d) { return { d: d, n: by[d] }; }), uncovered: [{ commune_name: 'Sandweiler', n: 1 }] });
    },
    leads: function (f) { return Promise.resolve(DD.leads.filter(function (l) { return (!f.status || l.status === f.status) && (!f.q || (l.ref + l.email + l.commune_name + l.last_name).toLowerCase().indexOf(f.q.toLowerCase()) > -1); })); },
    lead: function (id) { var l = DD.leads.filter(function (x) { return x.id === id; })[0]; return Promise.resolve({ lead: l, offers: DD.offers.filter(function (o) { return o.lead_id === id; }).map(function (o) { return Object.assign({ agencies: { legal_name: agName(o.agency_id) } }, o); }), events: DD.events.filter(function (e) { return e.lead_id === id; }) }); },
    leadAction: function (id, a) { var l = DD.leads.filter(function (x) { return x.id === id; })[0]; l.status = { approve: 'distributed', redistribute: 'distributed', reject: 'rejected', spam: 'spam', close: 'closed', erase: 'erased' }[a]; if (a === 'erase') { l.first_name = l.last_name = l.email = l.phone = l.street = l.message = null; } return Promise.resolve(); },
    agencies: function () { return Promise.resolve(DD.agencies.map(function (a) { return Object.assign({ agency_zones: a.zones.map(function (z) { return { communes: { name: z } }; }) }, a); })); },
    agencyStatus: function (id, s) { DD.agencies.filter(function (a) { return a.id === id; })[0].status = s; return Promise.resolve(); },
    credits: function (id, d) { DD.agencies.filter(function (a) { return a.id === id; })[0].credits_cents += d; return Promise.resolve(); },
    disputes: function () { return Promise.resolve(DD.disputes.map(function (d) { var o = DD.offers.filter(function (x) { return x.id === d.offer_id; })[0]; var l = DD.leads.filter(function (x) { return x.id === o.lead_id; })[0]; return Object.assign({ agencies: { legal_name: agName(d.agency_id) }, lead_offers: { price_cents: o.price_cents, leads: { ref: l.ref, commune_name: l.commune_name, phone: l.phone, email: l.email } } }, d); })); },
    resolve: function (id, ok) { DD.disputes.filter(function (d) { return d.id === id; })[0].status = ok ? 'accepted' : 'rejected'; return Promise.resolve(); },
    config: function () { return Promise.resolve({ pricing: DD.pricing, plans: DD.plans, packs: DD.packs, categories: DD.categories }); },
    savePrice: function (row) { Object.assign(DD.pricing.filter(function (p) { return p.timing === row.timing && p.category_id === row.category_id; })[0], row); return Promise.resolve(); },
    savePlan: function (row) { Object.assign(DD.plans.filter(function (p) { return p.id === row.id; })[0], row); return Promise.resolve(); },
    saveCat: function (row) { Object.assign(DD.categories.filter(function (p) { return p.id === row.id; })[0], row); return Promise.resolve(); },
    outbox: function () { return Promise.resolve(DD.outbox); }, retry: function () { return Promise.resolve(); },
    audit: function () { return Promise.resolve(DD.audit); },
    erase: function () { return Promise.resolve(0); },
  } : {
    session: function () { return sb.auth.getSession().then(function (r) { return r.data.session && r.data.session.user; }); },
    signIn: function (e, p) { return sb.auth.signInWithPassword({ email: e, password: p }).then(function (r) { if (r.error) throw r.error; }); },
    signOut: function () { return sb.auth.signOut(); },
    isAdmin: function () { return q(sb.rpc('is_admin')); },
    dash: function () { return q(sb.rpc('admin_dashboard')); },
    leads: function (f) { var x = sb.from('leads').select('id,ref,status,score,property_type,commune_name,timing,agencies_wanted,first_name,last_name,email,created_at').order('created_at', { ascending: false }).limit(300); if (f.status) x = x.eq('status', f.status); if (f.q) x = x.or('ref.ilike.%' + f.q + '%,email.ilike.%' + f.q + '%,commune_name.ilike.%' + f.q + '%,last_name.ilike.%' + f.q + '%'); return q(x); },
    lead: function (id) { return Promise.all([q(sb.from('leads').select('*').eq('id', id).single()), q(sb.from('lead_offers').select('*, agencies(legal_name)').eq('lead_id', id)), q(sb.from('lead_events').select('*').eq('lead_id', id).order('at'))]).then(function (r) { return { lead: r[0], offers: r[1], events: r[2] }; }); },
    leadAction: function (id, a, note) { return q(sb.rpc('admin_lead_action', { p_lead: id, p_action: a, p_note: note || null })); },
    agencies: function () { return q(sb.from('agencies').select('*, agency_zones(communes(name))').order('created_at', { ascending: false })); },
    agencyStatus: function (id, s, note) { return q(sb.rpc('admin_set_agency_status', { p_agency: id, p_status: s, p_note: note || null })); },
    credits: function (id, d, note) { return q(sb.rpc('admin_adjust_credits', { p_agency: id, p_delta_cents: d, p_note: note })); },
    disputes: function () { return q(sb.from('disputes').select('*, agencies(legal_name), lead_offers(price_cents, leads(ref, commune_name, phone, email))').order('created_at', { ascending: false }).limit(200)); },
    resolve: function (id, ok, note) { return q(sb.rpc('admin_resolve_dispute', { p_dispute: id, p_accept: ok, p_note: note || null })); },
    config: function () { return Promise.all([q(sb.from('pricing').select('*').order('shared_cents', { ascending: false })), q(sb.from('plans').select('*')), q(sb.from('credit_packs').select('*').order('amount_cents')), q(sb.from('categories').select('*'))]).then(function (r) { return { pricing: r[0], plans: r[1], packs: r[2], categories: r[3] }; }); },
    savePrice: function (row) { return q(sb.from('pricing').update(row).eq('category_id', row.category_id).eq('timing', row.timing)); },
    savePlan: function (row) { return q(sb.from('plans').update(row).eq('id', row.id)); },
    saveCat: function (row) { return q(sb.from('categories').update(row).eq('id', row.id)); },
    outbox: function () { return q(sb.from('outbox').select('id,kind,to_email,status,attempts,last_error,created_at').order('created_at', { ascending: false }).limit(200)); },
    retry: function (id) { return q(sb.from('outbox').update({ status: 'queued', attempts: 0 }).eq('id', id)); },
    audit: function () { return q(sb.from('audit_log').select('*').order('at', { ascending: false }).limit(200)); },
    erase: function (email) { return q(sb.rpc('admin_erase_email', { p_email: email })); },
  };
  function fail(e) { console.error(e); toast('Errore: ' + ((e && e.message) || 'riprova')); }

  // ------------------------------------------------------------ viste
  var TABS = [['home', 'Panoramica'], ['leads', 'Richieste'], ['agencies', 'Agenzie'], ['disputes', 'Contestazioni'], ['config', 'Prezzi'], ['emails', 'E-mail'], ['privacy', 'Privacy']];
  function frame(inner) {
    return '<div class="app"><header class="app-top"><div class="wrap"><a class="app-brand" href="../">' + window.CLV_LOGO + 'Clevora <span class="badge" style="margin-left:4px">Admin</span></a>' +
      (me ? '<nav class="app-nav">' + TABS.map(function (x) { return '<button data-tab="' + x[0] + '" aria-selected="' + (tab === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</nav>' : '') +
      '<div class="app-user">' + (me ? '<button data-act="logout">Esci</button>' : '') + '</div></div></header>' +
      (DEMO ? '<div class="wrap" style="padding-top:16px"><div class="alert info">Modalità dimostrativa: dati finti, nessuna modifica viene salvata. Per collegare il sito vero compila assets/js/config.js (vedi README).</div></div>' : '') +
      '<main class="app-body"><div class="wrap">' + inner + '</div></main></div>';
  }
  function loginView() {
    return frame('<div class="auth" style="padding-top:30px"><div class="panel"><h2 style="font-size:1.8rem">Accesso amministratore</h2><form id="login">' + (DEMO ? '' : '<div class="field"><label>E-mail</label><input class="input" name="email" type="email" required autocomplete="username"></div><div class="field"><label>Password</label><input class="input" name="password" type="password" required autocomplete="current-password"></div>') + '<p class="err" data-err></p><button class="btn btn-primary" style="width:100%">' + (DEMO ? 'Entra nella demo' : 'Entra') + '</button></form></div></div>');
  }
  function home() {
    return api.dash().then(function (d) {
      var max = Math.max.apply(null, (d.by_day || []).map(function (x) { return x.n; }).concat([1]));
      var bars = (d.by_day || []).length ? '<div class="bars">' + d.by_day.map(function (x) { return '<i style="height:' + Math.round(x.n / max * 100) + '%" data-t="' + x.d + ': ' + x.n + '"></i>'; }).join('') + '</div>' : '<div class="empty">Nessuna richiesta negli ultimi 30 giorni.</div>';
      var k = function (l, v) { return '<div class="kpi"><span>' + l + '</span><b>' + v + '</b></div>'; };
      var todo = [];
      if (d.agencies_pending) todo.push('<li><button class="lnk" data-tab="agencies">' + d.agencies_pending + ' agenzia/e da verificare →</button></li>');
      if (d.disputes_open) todo.push('<li><button class="lnk" data-tab="disputes">' + d.disputes_open + ' contestazione/i da decidere →</button></li>');
      if (d.waiting) todo.push('<li><button class="lnk" data-tab="leads" data-status="waiting">' + d.waiting + ' richiesta/e senza agenzia o da controllare →</button></li>');
      if (d.outbox_failed) todo.push('<li><button class="lnk" data-tab="emails">' + d.outbox_failed + ' e-mail non inviata/e →</button></li>');
      return '<div class="app-sub"><h1>Panoramica</h1><span class="muted-sm">Ultimi 30 giorni</span></div>' +
        '<div class="kpis">' + k('Richieste oggi', d.leads_today) + k('Richieste (30 g)', d.leads_30) + k('Ricavi accettati (30 g)', eur(d.revenue_30)) + k('Tasso di accettazione', (d.accept_rate_30 == null ? '—' : d.accept_rate_30 + '%')) + '</div>' +
        '<div class="kpis">' + k('Distribuite (30 g)', d.distributed_30) + k('Agenzie attive', d.agencies_active) + k('Agenzie da verificare', d.agencies_pending) + k('Contestazioni aperte', d.disputes_open) + '</div>' +
        '<div class="grid-2" style="gap:20px;align-items:start"><div class="panel"><h3>Richieste per giorno</h3>' + bars + '</div><div class="panel"><h3>Da fare</h3>' + (todo.length ? '<ul style="padding-left:1.1em;margin:10px 0 0">' + todo.join('') + '</ul>' : '<p class="muted-sm">Niente da fare in questo momento.</p>') +
        ((d.uncovered || []).length ? '<h3 style="margin-top:22px">Comuni senza agenzie</h3><p class="muted-sm">Richieste arrivate dove non c\'è ancora nessuna agenzia: è qui che conviene cercare nuove agenzie.</p><ul style="padding-left:1.1em">' + d.uncovered.map(function (u) { return '<li>' + esc(u.commune_name) + ' : ' + u.n + '</li>'; }).join('') + '</ul>' : '') + '</div></div>';
    });
  }
  var lf = { status: '', q: '' };
  function leads() {
    return api.leads(lf).then(function (rows) {
      var opts = Object.keys(ST).slice(0, 10).map(function (s) { return '<option value="' + s + '"' + (lf.status === s ? ' selected' : '') + '>' + ST[s][0] + '</option>'; }).join('');
      return '<div class="app-sub"><h1>Richieste</h1><span class="muted-sm">' + rows.length + ' risultati</span></div><div class="filters"><select class="input" data-lf="status"><option value="">Tutti gli stati</option>' + opts + '</select><input class="input" data-lf="q" placeholder="Cerca rif., e-mail, comune, cognome" value="' + esc(lf.q) + '"></div>' +
        '<div class="panel scroll-x" style="padding:8px">' + (rows.length ? '<table class="dt"><thead><tr><th>Data</th><th>Rif.</th><th>Immobile</th><th>Comune</th><th>Tempi</th><th>Agenzie</th><th>Punteggio</th><th>Stato</th></tr></thead><tbody>' +
        rows.map(function (l) { return '<tr class="click" data-lead="' + l.id + '"><td>' + dt(l.created_at) + '</td><td>' + esc(l.ref) + '</td><td>' + (TY[l.property_type] || '') + '</td><td>' + esc(l.commune_name) + '</td><td>' + (TM[l.timing] || '') + '</td><td>' + l.agencies_wanted + '</td><td>' + l.score + '</td><td>' + badge(l.status) + '</td></tr>'; }).join('') + '</tbody></table>' : '<div class="empty">Nessuna richiesta.</div>') + '</div>';
    });
  }
  function leadDrawer(id) {
    api.lead(id).then(function (r) {
      var l = r.lead, kv = function (k, v) { return v == null || v === '' ? '' : '<dt>' + k + '</dt><dd>' + v + '</dd>'; };
      var html = '<div style="display:flex;justify-content:space-between;align-items:center"><h3 style="margin:0">Richiesta ' + esc(l.ref) + '</h3><button class="lnk" data-close>Chiudi ✕</button></div><p>' + badge(l.status) + ' <span class="muted-sm">punteggio ' + l.score + '/100' + (l.status_note ? ' · ' + esc(l.status_note) : '') + '</span></p>' +
        '<dl class="kv">' + kv('Nome', esc((l.first_name || '') + ' ' + (l.last_name || ''))) + kv('E-mail', l.email ? '<a href="mailto:' + esc(l.email) + '">' + esc(l.email) + '</a>' : '') + kv('Telefono', l.phone ? '<a href="tel:' + esc(l.phone) + '">' + esc(l.phone) + '</a>' : '') +
        kv('Immobile', (TY[l.property_type] || '') + (l.surface ? ' · ' + l.surface + ' m²' : '') + (l.land_area ? ' · terreno ' + l.land_area + ' m²' : '') + (l.bedrooms != null ? ' · ' + l.bedrooms + ' camere' : '')) + kv('Indirizzo', esc([l.street, l.locality, l.commune_name].filter(Boolean).join(', '))) +
        kv('Tempi', TM[l.timing]) + kv('Situazione', esc(l.owner_status) + (l.has_mandate ? ' · già in agenzia' : '')) + kv('Agenzie volute', l.agencies_wanted) + kv('Contatto', esc((l.contact_pref || '') + ' · ' + (l.contact_lang || '').toUpperCase())) +
        kv('Messaggio', esc(l.message)) + kv('Consenso marketing', l.consent_marketing ? 'sì' : 'no') + kv('Origine', esc(l.source_url) + (l.utm && Object.keys(l.utm).length ? '<br><span class="muted-sm">' + esc(JSON.stringify(l.utm)) + '</span>' : '')) + kv('Ricevuta', dt(l.created_at)) + '</dl>' +
        '<h4>Agenzie</h4>' + (r.offers.length ? '<table class="dt"><tbody>' + r.offers.map(function (o) { return '<tr><td>' + esc(o.agencies && o.agencies.legal_name) + '</td><td>' + badge(o.status) + (o.exclusive ? ' <span class="badge">esclusiva</span>' : '') + '</td><td>' + eur(o.price_cents) + '</td><td class="muted-sm">' + (o.outcome || '') + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="muted-sm">Nessuna agenzia per ora.</p>') +
        '<h4 style="margin-top:20px">Azioni</h4><div class="row-actions" style="justify-content:flex-start">' +
        (['review', 'waiting', 'new', 'not_distributed', 'duplicate'].indexOf(l.status) > -1 ? '<button class="btn btn-primary btn-xs" data-la="approve">Distribuisci ora</button>' : '') +
        (l.status === 'distributed' ? '<button class="btn btn-ghost btn-xs" data-la="redistribute">Completa le agenzie</button>' : '') +
        (l.status !== 'erased' ? '<button class="btn btn-ghost btn-xs" data-la="reject">Respingi</button><button class="btn btn-ghost btn-xs" data-la="spam">Spam</button><button class="btn btn-danger btn-xs" data-la="erase">Cancella dati (RGPD)</button>' : '') + '</div>' +
        '<h4 style="margin-top:20px">Cronologia</h4><ul class="timeline">' + r.events.map(function (e) { return '<li><time>' + dt(e.at) + '</time><span>' + esc(e.kind) + (e.note ? ' · ' + esc(e.note) : '') + '</span></li>'; }).join('') + '</ul>';
      openDrawer(html, function (d) {
        d.querySelectorAll('[data-la]').forEach(function (b) {
          b.onclick = function () {
            var a = b.dataset.la, note = null;
            if (a === 'erase' && !confirm('Cancellare definitivamente nome, e-mail, telefono e messaggio di questa richiesta?')) return;
            if (a === 'reject') { note = prompt('Motivo (facoltativo):'); if (note === null) return; }
            api.leadAction(l.id, a, note).then(function () { toast('Fatto.'); closeDrawer(); render(); }).catch(fail);
          };
        });
      });
    }).catch(fail);
  }
  var drawer, bg;
  function openDrawer(html, bind) {
    closeDrawer(); bg = document.createElement('div'); bg.className = 'drawer-bg on'; drawer = document.createElement('div'); drawer.className = 'drawer on'; drawer.setAttribute('role', 'dialog'); drawer.innerHTML = html;
    document.body.appendChild(bg); document.body.appendChild(drawer); bg.onclick = closeDrawer; var c = drawer.querySelector('[data-close]'); if (c) c.onclick = closeDrawer; if (bind) bind(drawer);
  }
  function closeDrawer() { if (drawer) { drawer.remove(); bg.remove(); drawer = bg = null; } }

  function agencies() {
    return api.agencies().then(function (rows) {
      window._ag = rows;
      return '<div class="app-sub"><h1>Agenzie</h1><span class="muted-sm">' + rows.length + ' iscritte</span></div><div class="panel scroll-x" style="padding:8px">' + (rows.length ? '<table class="dt"><thead><tr><th>Agenzia</th><th>Stato</th><th>Formula</th><th>Crediti</th><th>Comuni</th><th>Iscritta</th><th></th></tr></thead><tbody>' +
        rows.map(function (a) { return '<tr class="click" data-ag="' + a.id + '"><td><b>' + esc(a.trade_name || a.legal_name) + '</b><br><span class="muted-sm">' + esc(a.email) + '</span></td><td>' + badge(a.status) + (a.paused ? ' <span class="badge">pausa</span>' : '') + '</td><td>' + (a.plan_id === 'pro' && a.subscription_status === 'active' ? 'Pro (' + a.included_left + ' incl.)' : 'A richiesta') + '</td><td>' + eur(a.credits_cents) + '</td><td>' + ((a.agency_zones || []).length) + '</td><td>' + dt(a.created_at) + '</td><td>›</td></tr>'; }).join('') + '</tbody></table>' : '<div class="empty">Nessuna agenzia iscritta. Usa i modelli di e-mail del README per contattare le prime agenzie.</div>') + '</div>';
    });
  }
  function agencyDrawer(id) {
    var a = (window._ag || []).filter(function (x) { return x.id === id; })[0]; if (!a) return;
    var kv = function (k, v) { return v ? '<dt>' + k + '</dt><dd>' + v + '</dd>' : ''; };
    var zones = (a.agency_zones || []).map(function (z) { return z.communes && z.communes.name; }).filter(Boolean).sort();
    openDrawer('<div style="display:flex;justify-content:space-between"><h3 style="margin:0">' + esc(a.legal_name) + '</h3><button class="lnk" data-close>Chiudi ✕</button></div><p>' + badge(a.status) + '</p>' +
      '<dl class="kv">' + kv('Nome commerciale', esc(a.trade_name)) + kv('RCS', esc(a.rcs_number) + ' <a class="lnk" target="_blank" rel="noopener" href="https://www.lbr.lu/">verifica su LBR</a>') + kv('IVA', esc(a.vat_number)) + kv('Autorizzazione', esc(a.permit_number) + ' <a class="lnk" target="_blank" rel="noopener" href="https://guichet.public.lu/fr/entreprises/creation-developpement/autorisation-etablissement.html">Guichet</a>') +
      kv('E-mail', esc(a.email)) + kv('Telefono', esc(a.phone)) + kv('Sito', a.website ? '<a href="' + esc(a.website) + '" target="_blank" rel="noopener">' + esc(a.website) + '</a>' : '') + kv('Indirizzo', esc([a.address, a.postcode, a.city].filter(Boolean).join(', '))) + kv('Lingue', esc((a.languages || []).join(', ').toUpperCase())) +
      kv('Comuni (' + zones.length + ')', esc(zones.join(', '))) + kv('Crediti', eur(a.credits_cents)) + kv('Nota', esc(a.status_note)) + '</dl>' +
      '<div class="row-actions" style="justify-content:flex-start">' + (a.status !== 'approved' ? '<button class="btn btn-primary btn-xs" data-st="approved">Attiva</button>' : '') + (a.status !== 'suspended' && a.status !== 'pending' ? '<button class="btn btn-ghost btn-xs" data-st="suspended">Sospendi</button>' : '') + (a.status === 'pending' ? '<button class="btn btn-ghost btn-xs" data-st="rejected">Rifiuta</button>' : '') + '</div>' +
      '<h4 style="margin-top:22px">Correggi crediti</h4><form data-cr class="row-actions" style="justify-content:flex-start"><input class="input" name="eur" type="number" step="1" placeholder="+ / − €" style="max-width:120px"><input class="input" name="note" placeholder="Motivo (obbligatorio)" style="flex:1;min-width:160px"><button class="btn btn-ghost btn-xs">Applica</button></form>',
      function (d) {
        d.querySelectorAll('[data-st]').forEach(function (b) { b.onclick = function () { var note = b.dataset.st === 'approved' ? null : prompt('Motivo (visibile all\'agenzia):'); if (note === null && b.dataset.st !== 'approved') return; api.agencyStatus(a.id, b.dataset.st, note).then(function () { toast('Stato aggiornato.'); closeDrawer(); render(); }).catch(fail); }; });
        d.querySelector('[data-cr]').onsubmit = function (e) { e.preventDefault(); var v = Math.round(parseFloat(this.elements.eur.value) * 100), n = this.elements.note.value.trim(); if (!v || !n) return toast('Importo e motivo obbligatori.'); api.credits(a.id, v, n).then(function () { toast('Crediti aggiornati.'); closeDrawer(); render(); }).catch(fail); };
      });
  }
  function disputes() {
    return api.disputes().then(function (rows) {
      return '<div class="app-sub"><h1>Contestazioni</h1></div><div class="alert info">Regola pubblicata: si rimborsa solo se telefono ed e-mail sono falsi, se il proprietario nega la richiesta, se è un doppione o se l\'immobile è fuori dal comune. Prima di decidere, prova a chiamare il proprietario.</div><div class="panel">' +
        (rows.length ? rows.map(function (d) { var lo = d.lead_offers || {}, l = lo.leads || {}; return '<div class="lead-card"><div><b>' + esc(d.agencies && d.agencies.legal_name) + '</b> · ' + badge(d.status) + '<div class="meta"><span>' + DR[d.reason] + '</span><span>Rif. ' + esc(l.ref) + ' · ' + esc(l.commune_name) + '</span><span>' + eur(lo.price_cents) + '</span><span>' + dt(d.created_at) + '</span></div>' + (d.details ? '<p class="muted-sm" style="margin-top:8px">« ' + esc(d.details) + ' »</p>' : '') + '<p class="muted-sm">Proprietario: ' + esc(l.phone) + ' · ' + esc(l.email) + '</p></div>' +
          (d.status === 'open' ? '<div class="row-actions"><button class="btn btn-primary btn-xs" data-dsp="' + d.id + '" data-ok="1">Accetta e rimborsa</button><button class="btn btn-ghost btn-xs" data-dsp="' + d.id + '" data-ok="0">Respingi</button></div>' : '<div class="muted-sm">' + esc(d.resolution_note || '') + '</div>') + '</div>'; }).join('') : '<div class="empty">Nessuna contestazione.</div>') + '</div>';
    });
  }
  function config() {
    return api.config().then(function (c) {
      var pr = c.pricing.map(function (p) { return '<tr data-pr="' + p.category_id + '|' + p.timing + '"><td>' + esc(p.category_id) + '</td><td>' + TM[p.timing] + '</td><td><input class="input" name="shared" type="number" min="0" step="1" value="' + p.shared_cents / 100 + '"></td><td><input class="input" name="excl" type="number" min="0" step="1" value="' + p.exclusive_cents / 100 + '"></td><td><input type="checkbox" name="dist"' + (p.distribute ? ' checked' : '') + '></td><td><button class="btn btn-ghost btn-xs" data-savepr>Salva</button></td></tr>'; }).join('');
      var pl = c.plans.map(function (p) { return '<tr data-pl="' + p.id + '"><td><b>' + esc(p.name) + '</b></td><td><input class="input" name="monthly" type="number" min="0" value="' + p.monthly_cents / 100 + '"></td><td><input class="input" name="incl" type="number" min="0" value="' + p.included_leads + '"></td><td><input class="input" name="sp" value="' + esc(p.stripe_price || '') + '" placeholder="price_…" style="max-width:200px"></td><td><button class="btn btn-ghost btn-xs" data-savepl>Salva</button></td></tr>'; }).join('');
      var ct = c.categories.map(function (k) { return '<tr data-ct="' + k.id + '"><td><b>' + esc((k.name_i18n || {}).it || k.id) + '</b></td><td><input class="input" name="max" type="number" min="1" max="5" value="' + k.max_agencies + '"></td><td><input class="input" name="ttl" type="number" min="1" max="168" value="' + k.offer_ttl_hours + '"></td><td><input type="checkbox" name="auto"' + (k.auto_distribute ? ' checked' : '') + '></td><td><input type="checkbox" name="act"' + (k.is_active ? ' checked' : '') + '></td><td><button class="btn btn-ghost btn-xs" data-savect>Salva</button></td></tr>'; }).join('');
      return '<div class="app-sub"><h1>Prezzi e regole</h1></div><div class="alert">Ogni cambio di prezzo per le agenzie va annunciato 30 giorni prima (lo dicono le condizioni pubblicate). Aggiorna anche la pagina «Per le agenzie» del sito.</div>' +
        '<div class="panel scroll-x"><h3>Prezzo di una richiesta (€ IVA esclusa)</h3><table class="dt"><thead><tr><th>Categoria</th><th>Tempi</th><th>Condivisa</th><th>Esclusiva</th><th>Distribuire</th><th></th></tr></thead><tbody>' + pr + '</tbody></table></div>' +
        '<div class="panel scroll-x"><h3>Abbonamenti</h3><p class="muted-sm">Il codice «price_…» si copia da Stripe (Prodotti) dopo aver creato il prezzo mensile.</p><table class="dt"><thead><tr><th>Formula</th><th>€ / mese</th><th>Richieste incluse</th><th>Prezzo Stripe</th><th></th></tr></thead><tbody>' + pl + '</tbody></table></div>' +
        '<div class="panel scroll-x"><h3>Categorie</h3><p class="muted-sm">Gestione locativa e Traslochi sono pronte ma spente: si accendono quando il sito avrà le pagine dedicate.</p><table class="dt"><thead><tr><th>Categoria</th><th>Agenzie max</th><th>Ore per accettare</th><th>Distribuzione automatica</th><th>Attiva</th><th></th></tr></thead><tbody>' + ct + '</tbody></table></div>';
    });
  }
  function emails() {
    return api.outbox().then(function (rows) {
      return '<div class="app-sub"><h1>E-mail</h1></div><div class="panel scroll-x" style="padding:8px">' + (rows.length ? '<table class="dt"><thead><tr><th>Data</th><th>Tipo</th><th>Destinatario</th><th>Stato</th><th>Errore</th><th></th></tr></thead><tbody>' + rows.map(function (o) { return '<tr><td>' + dt(o.created_at) + '</td><td>' + esc(o.kind) + '</td><td>' + esc(o.to_email) + '</td><td>' + badge(o.status) + '</td><td class="muted-sm">' + esc(o.last_error || '') + '</td><td>' + (o.status === 'failed' ? '<button class="lnk" data-retry="' + o.id + '">Riprova</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table>' : '<div class="empty">Nessuna e-mail.</div>') + '</div>';
    });
  }
  function privacy() {
    return api.audit().then(function (rows) {
      return '<div class="app-sub"><h1>Privacy e registro</h1></div><div class="panel"><h3>Diritto alla cancellazione</h3><p class="muted-sm">Quando una persona chiede di cancellare i suoi dati, inserisci la sua e-mail: nome, telefono, indirizzo e messaggio di tutte le sue richieste vengono cancellati. Rispondi poi entro un mese.</p><form data-erase class="row-actions" style="justify-content:flex-start"><input class="input" name="email" type="email" placeholder="email@esempio.lu" style="flex:1;max-width:360px" required><button class="btn btn-danger btn-xs">Cancella i dati</button></form></div>' +
        '<div class="panel scroll-x" style="padding:8px"><h3 style="padding:14px 10px 0">Registro delle azioni</h3>' + (rows.length ? '<table class="dt"><tbody>' + rows.map(function (a) { return '<tr><td>' + dt(a.at) + '</td><td>' + esc(a.action) + '</td><td>' + esc(a.entity) + '</td><td class="muted-sm">' + esc(JSON.stringify(a.data || {})).slice(0, 160) + '</td></tr>'; }).join('') + '</tbody></table>' : '<div class="empty">Vuoto.</div>') + '</div>';
    });
  }

  // ------------------------------------------------------------ rendu
  function render() {
    if (!me) { app.innerHTML = loginView(); return; }
    var v = { home: home, leads: leads, agencies: agencies, disputes: disputes, config: config, emails: emails, privacy: privacy }[tab] || home;
    if (!app.querySelector('.app-body')) app.innerHTML = frame('<div class="empty">…</div>');
    v().then(function (h) { app.innerHTML = frame(h); }).catch(function (e) { fail(e); app.innerHTML = frame('<div class="empty">Errore di caricamento.</div>'); });
  }
  app.addEventListener('click', function (e) {
    var tr = e.target.closest('tr.click'); if (tr) { if (tr.dataset.lead) leadDrawer(tr.dataset.lead); if (tr.dataset.ag) agencyDrawer(tr.dataset.ag); return; }
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tab) { tab = b.dataset.tab; if (b.dataset.status) lf.status = b.dataset.status; history.replaceState(null, '', '#' + tab); render(); return; }
    if (b.dataset.act === 'logout') { api.signOut().then(function () { me = null; render(); }); return; }
    if (b.dataset.dsp) { var ok = b.dataset.ok === '1', note = prompt(ok ? 'Nota per l\'agenzia (facoltativa):' : 'Motivo del rifiuto (inviato all\'agenzia):'); if (note === null) return; api.resolve(b.dataset.dsp, ok, note).then(function () { toast('Decisione registrata.'); render(); }).catch(fail); return; }
    if (b.dataset.retry) { api.retry(+b.dataset.retry).then(function () { toast('Rimessa in coda.'); render(); }).catch(fail); return; }
    var row = b.closest('tr');
    if (b.hasAttribute('data-savepr')) { var k = row.dataset.pr.split('|'); api.savePrice({ category_id: k[0], timing: k[1], shared_cents: Math.round(row.querySelector('[name=shared]').value * 100), exclusive_cents: Math.round(row.querySelector('[name=excl]').value * 100), distribute: row.querySelector('[name=dist]').checked }).then(function () { toast('Prezzo salvato.'); }).catch(fail); return; }
    if (b.hasAttribute('data-savepl')) { api.savePlan({ id: row.dataset.pl, monthly_cents: Math.round(row.querySelector('[name=monthly]').value * 100), included_leads: +row.querySelector('[name=incl]').value, stripe_price: row.querySelector('[name=sp]').value.trim() || null }).then(function () { toast('Abbonamento salvato.'); }).catch(fail); return; }
    if (b.hasAttribute('data-savect')) { api.saveCat({ id: row.dataset.ct, max_agencies: +row.querySelector('[name=max]').value, offer_ttl_hours: +row.querySelector('[name=ttl]').value, auto_distribute: row.querySelector('[name=auto]').checked, is_active: row.querySelector('[name=act]').checked }).then(function () { toast('Categoria salvata.'); }).catch(fail); return; }
  });
  var tmr;
  app.addEventListener('input', function (e) { if (e.target.dataset.lf === 'q') { lf.q = e.target.value; clearTimeout(tmr); tmr = setTimeout(function () { render(); setTimeout(function () { var i = app.querySelector('[data-lf=q]'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 80); }, 400); } });
  app.addEventListener('change', function (e) { if (e.target.dataset.lf === 'status') { lf.status = e.target.value; render(); } });
  app.addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target;
    if (f.id === 'login') { var er = f.querySelector('[data-err]'); api.signIn(f.elements.email && f.elements.email.value, f.elements.password && f.elements.password.value).then(boot).catch(function (x) { er.textContent = x.message; er.classList.add('on'); }); return; }
    if (f.hasAttribute('data-erase')) { var em = f.elements.email.value; if (!confirm('Cancellare tutti i dati personali legati a ' + em + '?')) return; api.erase(em).then(function (n) { toast(n + ' richiesta/e cancellata/e.'); render(); }).catch(fail); }
  });
  function boot() {
    return api.session().then(function (u) {
      if (!u) { me = null; render(); return; }
      return api.isAdmin().then(function (ok) { if (!ok) { app.innerHTML = frame('<div class="empty">Questo account non è amministratore.</div>'); return; } me = u; render(); });
    }).catch(fail);
  }
  if (!DEMO) sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey);
  boot();
})();
