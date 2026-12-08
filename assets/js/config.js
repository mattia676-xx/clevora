/* Clevora : configuration publique.
   Laisser vide = mode démonstration (rien n'est enregistré).
   À remplir par Mattia avec les valeurs Supabase (clé "anon" publique, jamais la clé service_role). */
window.CLEVORA_CONFIG = {
  supabaseUrl: '',
  supabaseAnonKey: '',
  portal: 'clevora-lu'
};
window.CLEVORA_DEMO = !(window.CLEVORA_CONFIG.supabaseUrl && window.CLEVORA_CONFIG.supabaseAnonKey);
