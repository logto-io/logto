const oidc_configs = {
  sessions_card_title: 'Sessioni Logto',
  sessions_card_description:
    "Personalizza la policy di sessione archiviata dal server di autorizzazione Logto. Registra lo stato di autenticazione globale dell'utente per abilitare l'SSO e consentire la riautenticazione silenziosa tra le app.",
  session_max_ttl_in_days: 'Durata massima della sessione (TTL) in giorni',
  session_max_ttl_in_days_tip:
    "Un limite assoluto di durata dalla creazione della sessione. Indipendentemente dall'attività, la sessione termina allo scadere di questa durata fissa.",
  cloud_private_key_rotation_notice:
    'In Logto Cloud, la rotazione delle chiavi private ha effetto dopo un periodo di grazia di 4 ore.',
  conformance_card_title: 'Conformità a OIDC',
  conformance_card_description:
    'Scegli se i token ID e le risposte userinfo devono rispettare rigorosamente lo standard OIDC.',
  updated_at_in_seconds: 'Restituisci `updated_at` in secondi',
  updated_at_in_seconds_description:
    'Restituisci `updated_at` in secondi trascorsi dall’epoca Unix, come richiesto da OIDC. Se questa impostazione è disattivata, Logto usa il formato precedente in millisecondi. La modifica di questa impostazione influisce anche sulle app SAML che mappano `updated_at`.',
  demo_apps_card_title: 'App demo integrate',
  enable_demo_apps: 'Abilita le app demo',
  demo_apps_description:
    'Consenti agli utenti di provare l’accesso nell’anteprima dal vivo e di testare il flusso di autorizzazione del dispositivo. Disattivando questa opzione si disabilitano entrambe le pagine demo e i relativi client OIDC.',
  demo_apps_disabled_tip: 'Le app demo sono disabilitate per questo tenant.',
  demo_apps_settings: 'Vai alle impostazioni',
  demo_apps_disabled:
    'L’anteprima dal vivo non è disponibile perché le app demo sono disabilitate per questo tenant.',
};

export default Object.freeze(oidc_configs);
