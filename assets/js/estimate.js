/* Clevora : formulaire d'estimation en 6 étapes */
(function () {
  var form = document.getElementById('est'); if (!form) return;
  var C = window.CLV_FORM || {}, M = C.msg || {};
  var steps = [].slice.call(form.querySelectorAll('.fstep'));
  var bar = form.querySelector('.progress .bar i'), count = form.querySelector('.pcount');
  var btnNext = form.querySelector('.next'), btnBack = form.querySelector('.back');
  var nextLabel = btnNext.innerHTML, cur = 0, started = Date.now();
  var KEY = 'clv_form_' + (C.lang || 'fr');

  function $(n) { return form.elements[n]; }
  function val(n) { var e = $(n); if (!e) return ''; if (e.length !== undefined && e.tagName !== 'SELECT') { for (var i = 0; i < e.length; i++) if (e[i].checked) return e[i].value; return ''; } return (e.value || '').trim(); }
  function err(n, show, txt) { var p = form.querySelector('.err[data-for="' + n + '"]'); if (!p) return; if (txt) p.textContent = txt; p.classList.toggle('on', !!show); }

  // pré-remplissage depuis l'accueil (?type=&commune=)
  var q = new URLSearchParams(location.search);
  if (q.get('type')) {
    form.querySelectorAll('input[name="type"]').forEach(function (r) {
      if (r.value === q.get('type')) r.checked = true;
    });
  }
  if (q.get('commune')) { var s = $('commune'); for (var i = 0; i < s.options.length; i++) if (s.options[i].text === q.get('commune')) s.selectedIndex = i; }
  // brouillon de session
  try { var d = JSON.parse(sessionStorage.getItem(KEY) || '{}'); Object.keys(d).forEach(function (k) { var e = $(k); if (!e || q.get(k)) return; if (e.length !== undefined && e.tagName !== 'SELECT') { [].forEach.call(e, function (x) { x.checked = [].concat(d[k]).indexOf(x.value) > -1; }); } else if (e.type !== 'checkbox') e.value = d[k]; }); } catch (e) {}
  function save() { try { var o = {}; ['type','commune','locality','street','surface','land_area','bedrooms','built','condition','timing','owner_status','has_mandate','agencies_wanted','contact_pref','contact_lang','message','first_name','last_name','email','phone'].forEach(function (k) { o[k] = val(k); }); o.extras = [].map.call(form.querySelectorAll('input[name="extras"]:checked'), function (x) { return x.value; }); sessionStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  form.addEventListener('change', save);

  function applyType() {
    var t = val('type');
    form.querySelectorAll('[data-hide]').forEach(function (el) { el.hidden = el.getAttribute('data-hide').split(' ').indexOf(t) > -1; });
    form.querySelectorAll('[data-show]').forEach(function (el) { el.hidden = el.getAttribute('data-show').split(' ').indexOf(t) < 0; });
  }
  function consentText() {
    var n = val('agencies_wanted') || '3', s = form.querySelector('.c1');
    s.innerHTML = n === '1' ? s.getAttribute('data-tpl1') : s.getAttribute('data-tpl').replace('{n}', n);
  }
  function show(i) {
    steps.forEach(function (s, k) { s.classList.toggle('on', k === i); });
    cur = i; applyType(); consentText();
    bar.style.width = ((i + 1) / steps.length * 100) + '%';
    count.textContent = (M.step || 'Étape') + ' ' + (i + 1) + ' ' + (M.of || 'sur') + ' ' + steps.length;
    btnBack.hidden = i === 0;
    btnNext.innerHTML = i === steps.length - 1 ? (M.send || 'Envoyer') : nextLabel;
    var h = steps[i].querySelector('h1,h2'); if (h && i > 0) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  function check(i) {
    var ok = true;
    function need(n) { var v = val(n); err(n, !v, M.req); if (!v) ok = false; }
    if (i === 0) need('type');
    if (i === 1) need('commune');
    if (i === 2) { var sv = val('surface'); if (val('type') !== 'land' && sv && (+sv < 10 || +sv > 5000)) { err('surface', true, M.req); ok = false; } else err('surface', false); }
    if (i === 3) need('timing');
    if (i === 5) {
      need('first_name'); need('last_name');
      var em = val('email'); var eok = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(em); err('email', !eok, em ? M.bad_email : M.req); if (!eok) ok = false;
      var ph = val('phone').replace(/[\s.\-()\/]/g, ''); var pok = /^\+?\d{8,15}$/.test(ph); err('phone', !pok, ph ? M.bad_phone : M.req); if (!pok) ok = false;
      var c = $('consent_share').checked; err('consent_share', !c); if (!c) ok = false;
    }
    if (!ok) { var f = steps[i].querySelector('.err.on'); if (f) f.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); }
    return ok;
  }
  // un clic sur une option avance automatiquement aux étapes 1 et 4
  form.querySelectorAll('input[name="type"]').forEach(function (r) { r.addEventListener('change', function () { err('type', false); setTimeout(function () { if (cur === 0) show(1); }, 260); }); });
  form.querySelectorAll('input[name="agencies_wanted"]').forEach(function (r) { r.addEventListener('change', function () {
    $('consent_share').checked = false;
    consentText();
  }); });

  btnBack.addEventListener('click', function () { if (cur > 0) show(cur - 1); });
  btnNext.addEventListener('click', function () {
    if (!check(cur)) return;
    if (cur < steps.length - 1) return show(cur + 1);
    submit();
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); btnNext.click(); });

  function payload() {
    return {
      portal: (window.CLEVORA_CONFIG || {}).portal || 'clevora-lu', category: 'sale-valuation', lang: C.lang,
      property_type: val('type'), commune: val('commune'), locality: val('locality'), street: val('street'),
      surface: +val('surface') || null, land_area: +val('land_area') || null, bedrooms: val('bedrooms') === '' ? null : +val('bedrooms'),
      built: val('built'), condition: val('condition'), extras: [].map.call(form.querySelectorAll('input[name="extras"]:checked'), function (x) { return x.value; }),
      timing: val('timing'), owner_status: val('owner_status'), has_mandate: val('has_mandate') === 'yes',
      agencies_wanted: +(val('agencies_wanted') || 3), contact_pref: val('contact_pref'), contact_lang: val('contact_lang'), message: val('message'),
      first_name: val('first_name'), last_name: val('last_name'), email: val('email').toLowerCase(), phone: val('phone'),
      consent_share: $('consent_share').checked, consent_marketing: $('consent_marketing').checked,
      consent_text: form.querySelector('.c1').textContent.trim(),
      source_url: location.href.split('#')[0], referrer: document.referrer || null,
      utm: Object.fromEntries(['utm_source','utm_medium','utm_campaign','utm_term','utm_content','gclid'].map(function (k) { return [k, q.get(k)]; }).filter(function (x) { return x[1]; })),
      hp: val('website'), elapsed_ms: Date.now() - started
    };
  }
  // Copia nel CRM soltanto dopo l’accettazione del servizio attivo.
  function toCrm(p) {
    var c = window.CLEVORA_CONFIG || {}; if (!c.crmUrl || !c.crmKey || !p.email) return Promise.resolve(false);
    var msg = ['Stima ' + p.property_type + ' · ' + p.commune + (p.locality ? ' (' + p.locality + ')' : ''), p.surface ? p.surface + ' m²' : '',
      'Tempi: ' + p.timing, 'Agenzie: ' + p.agencies_wanted, 'Contatto: ' + p.contact_pref + ' · ' + p.contact_lang, p.message || ''].filter(Boolean).join('\n');
    return fetch(c.crmUrl + '/rest/v1/rpc/richiesta_sito', { method: 'POST', keepalive: true,
      headers: { apikey: c.crmKey, Authorization: 'Bearer ' + c.crmKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_sito: 'clevora', p_tipo: 'stima', p_nome: (p.first_name + ' ' + p.last_name).trim(), p_email: p.email, p_telefono: p.phone || null,
        p_indirizzo: [p.street, p.locality, p.commune].filter(Boolean).join(', ') || null, p_messaggio: msg.slice(0, 2900), p_lingua: C.lang }) })
      .then(function (r) { return r.ok ? r.json() : false; }).catch(function () { return false; });
  }
  var sending = false;
  var sendWarning = form.querySelector('.err[data-for="send"]');
  var defaultWarning = sendWarning && sendWarning.textContent;
  function submit() {
    if(sending) return;
    if (sendWarning) sendWarning.textContent = defaultWarning;
    var p = payload();
    if (p.hp) return;
    sending = true; btnBack.disabled = true;
    btnNext.disabled = true; btnNext.textContent = (M.sending || '…') + '…'; err('send', false);
    if (window.CLEVORA_DEMO) {
      try { sessionStorage.removeItem(KEY); } catch (e) {}
      location.href = C.thanks + '?demo=1';
      return;
    }
    if (!window.supabase) {
      sending = false; btnBack.disabled = false; err('send', true); btnNext.disabled = false; btnNext.innerHTML = M.send || 'Envoyer';
      return;
    }
    save();
    var locked = Array.from(form.querySelectorAll('input:enabled, select:enabled, textarea:enabled'));
    locked.forEach(function (field) { field.disabled = true; });
    form.setAttribute('aria-busy', 'true');
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 18000);
    Promise.resolve().then(function () {
    var cfg = window.CLEVORA_CONFIG, sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: false } });
    var request = sb.rpc('submit_lead', { p: p });
    return request.abortSignal(controller.signal);
    }).then(function (res) {
      if (res.error || !res.data || res.data.ok !== true ||
          typeof res.data.ref !== 'string' || !/^CL[0-9]+$/.test(res.data.ref) ||
          !Number.isInteger(res.data.available) || res.data.available < 0) throw res.error || new Error('rejected');
      try { sessionStorage.removeItem(KEY); } catch (e) {}
      // La richiesta è stata accettata. Solo ora invia la copia al CRM.
      toCrm(p);
      location.href = C.thanks + (res.data.available === 0 ? '?wait=1' : '');
    }).catch(function () {
      sending = false; btnBack.disabled = false; err('send', true); btnNext.disabled = false; btnNext.innerHTML = M.send || 'Envoyer';
      var warning = form.querySelector('.err[data-for="send"]');
      if (warning) {
        warning.setAttribute('role','alert');
        if (controller.signal.aborted) warning.textContent = ({
          it:'Nessuna conferma ricevuta. I dati sono rimasti nel modulo. Controlla la posta prima di riprovare.',
          fr:'Aucune confirmation reçue. Vos données sont restées dans le formulaire. Vérifiez vos e-mails avant de réessayer.',
          en:'No confirmation received. Your entries are still in the form. Check your email before trying again.',
          de:'Keine Bestätigung erhalten. Ihre Eingaben sind noch im Formular. Prüfen Sie vor einem erneuten Versuch Ihre E-Mails.'
        })[C.lang] || M.send_error || warning.textContent;
      }
    }).finally(function () {
      clearTimeout(timer);
      locked.forEach(function (field) { field.disabled = false; });
      form.removeAttribute('aria-busy');
    });
  }
  show(0);
  if (window.CLEVORA_DEMO) { var b = document.createElement('div'); b.className = 'note'; b.setAttribute('role','note'); b.textContent = ({it:'Demo · Nessun invio alle agenzie o al CRM',en:'Demo · Nothing is sent to agencies or the CRM',de:'Demo · Keine Übermittlung an Agenturen oder das CRM',fr:'Démo · Aucun envoi aux agences ni au CRM'})[C.lang] || 'Demo'; form.querySelector('.progress').before(b); }
})();
