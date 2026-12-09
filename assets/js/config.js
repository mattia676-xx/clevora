/* Clevora : configuration publique.
   Laisser vide = mode démonstration (rien n'est enregistré).
   À remplir par Mattia avec les valeurs Supabase (clé "anon" publique, jamais la clé service_role). */
window.CLEVORA_CONFIG = {
  supabaseUrl: '',
  supabaseAnonKey: '',
  portal: 'clevora-lu',
  // AURA CRM: ogni richiesta arriva anche nel CRM, sezione Clevora (chiave pubblica, la stessa degli altri siti)
  crmUrl: 'https://upkqwgbawshwzkumwjcp.supabase.co',
  crmKey: 'sb_publishable_Ebc3p_hRTFhJ9eBpiVnDfA_k-_O3o1Y'
};
window.CLEVORA_DEMO = !(window.CLEVORA_CONFIG.supabaseUrl && window.CLEVORA_CONFIG.supabaseAnonKey);
