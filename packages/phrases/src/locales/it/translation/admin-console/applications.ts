const applications = {
  page_title: 'Applicazioni',
  title: 'Applicazioni',
  subtitle:
    "Configura l'autenticazione Logto per la tua applicazione nativa, a singola pagina, macchina-to-macchina o tradizionale",
  subtitle_with_app_type: "Configura l'autenticazione Logto per la tua applicazione {{name}}",
  create_device_flow_description:
    "Crea un'applicazione nativa che utilizza la concessione di autorizzazione del dispositivo OAuth 2.0 per dispositivi con input limitato o applicazioni headless.",
  create: 'Crea Applicazione',
  create_third_party: 'Crea applicazione di terze parti',
  create_thrid_party_modal_title: "Crea un'app di terze parti ({{type}})",
  application_name: 'Nome applicazione',
  application_name_placeholder: 'La mia App',
  application_description: 'Descrizione applicazione',
  application_description_placeholder: 'Inserisci la descrizione della tua applicazione',
  select_application_type: 'Seleziona un tipo di applicazione',
  no_application_type_selected: 'Non hai ancora selezionato alcun tipo di applicazione',
  application_created: "L'applicazione è stata creata con successo.",
  tab: {
    my_applications: 'Le mie app',
    third_party_applications: 'App di terze parti',
  },
  app_id: 'App ID',
  type: {
    native: {
      title: 'App Nativa',
      subtitle: "Un'applicazione che viene eseguita in un ambiente nativo",
      description: 'Es., applicazione iOS, applicazione Android, applicazione desktop, TV, CLI',
    },
    spa: {
      title: 'Applicazione a Singola Pagina',
      subtitle:
        "Un'applicazione che viene eseguita in un browser web e aggiorna dinamicamente i dati in maniera localizzata",
      description: 'E.g., applicazione React DOM, applicazione Vue',
    },
    traditional: {
      title: 'Web Tradizionale',
      subtitle: "Un'applicazione che renderizza e aggiorna le pagine solo attraverso il server web",
      description: 'E.g., Next.js, PHP',
    },
    machine_to_machine: {
      title: 'Macchina-to-Macchina',
      subtitle: "Un'app (solitamente un servizio) che comunica direttamente con le risorse",
      description: 'E.g., servizio backend',
    },
    protected: {
      title: 'App Protetta',
      subtitle: 'Un app protetta da Logto',
      description: 'N/A',
    },
    saml: {
      title: 'App SAML',
      subtitle: "Un'app utilizzata come connettore IdP di SAML",
      description: 'E.g., SAML',
    },
    third_party: {
      title: 'App di Terze Parti',
      subtitle: 'Un app utilizzata come connettore IdP di terze parti',
      description: 'E.g., OIDC, SAML',
    },
  },
  authorization_flow: {
    title: 'Flusso di autorizzazione',
    tooltip:
      'Seleziona il flusso di autorizzazione per la tua applicazione. Una volta impostato, non può essere modificato.',
    authorization_code: {
      title: 'Authorization code',
      description:
        "Il tipo di autorizzazione predefinito e più comune. Gli utenti vengono reindirizzati a una pagina di accesso per autorizzare l'accesso direttamente.",
    },
    device_flow: {
      title: 'Device flow',
      description:
        "Per dispositivi con input limitato o app headless (ad es., TV, CLI). Gli utenti completano l'accesso su un dispositivo separato inserendo un codice dispositivo o scansionando un QR code.",
    },
  },
  placeholder_title: 'Seleziona un tipo di applicazione per continuare',
  placeholder_description:
    "Logto utilizza un'entità applicazione per OIDC per aiutarti in compiti come l'identificazione delle tue app, la gestione dell'accesso e la creazione di registri di audit.",
  third_party_application_placeholder_description:
    "Usa Logto come fornitore di identità per fornire l'autorizzazione OAuth ai servizi di terze parti. \n Include uno schermo preconfigurato di consenso utente per l'accesso alle risorse. <a>Scopri di più</a>",
  dynamic_app: {
    title: 'App dinamica',
    subtitle: 'CIMD',
    description:
      "L'app dinamica consente ai client OAuth di connettersi senza registrazione preventiva.",
    settings_description:
      "L'app dinamica consente ai client OAuth di connettersi senza registrazione preventiva. Utilizza la specifica OAuth Client ID Metadata Document (CIMD).",
    beta_notice:
      'App dinamica è attualmente in versione beta. Benvenuto a esplorarlo e <ContactLink>condividi il tuo feedback</ContactLink>.',
    app_id_placeholder: 'Fornito dinamicamente da ogni client',
    enable_confirm_modal: {
      title: "Abilitare l'accesso dinamico dei client?",
      content:
        "Qualsiasi client OAuth con un URL di ID client HTTPS pubblico e valido può avviare l'autorizzazione per questo tenant senza registrazione preventiva. L'accesso resta limitato dalle tue autorizzazioni massime e dal consenso dell'utente.",
      beta_pricing_notice:
        "L'app dinamica è gratuita durante la beta. Dopo la beta potrebbero essere applicati costi aggiuntivi. Ti avviseremo in anticipo e potrai disattivarla in qualsiasi momento.",
    },
    enabled: 'App dinamica abilitata con successo.',
    disable_confirm_modal: {
      title: "Disabilitare l'app dinamica?",
      content:
        'I client CIMD non potranno più avviare nuove richieste di autorizzazione. Le concessioni esistenti verranno mantenute e i token di accesso già emessi potrebbero restare validi fino alla scadenza.',
    },
    disabled: 'App dinamica disabilitata con successo.',
    permissions: {
      user_title: 'Utente',
      user_description:
        'Seleziona le autorizzazioni richieste dai client OAuth per accedere a tipi specifici di dati utente.',
      grant_user_level_permissions: 'Concedi autorizzazioni utente',
      organization_title: 'Organizzazione',
      organization_description:
        'Seleziona le autorizzazioni richieste dai client OAuth per accedere a tipi specifici di dati organizzazione.',
      grant_organization_level_permissions: 'Concedi autorizzazioni organizzazione',
      permission_delete_confirm:
        "Questa azione rimuoverà l'autorizzazione dall'app dinamica, impedendo ai client OAuth di richiedere l'autorizzazione dell'utente per essa. Sei sicuro di voler continuare?",
    },
    refresh_token_settings_description:
      "Gestisci le regole del token di aggiornamento per i client OAuth che si connettono tramite l'app dinamica.",
    client_compatibility: {
      title: 'Compatibilità dei client',
      description:
        'Regola il modo in cui Logto gestisce le richieste di autorizzazione dei client OAuth che non supportano ancora completamente OpenID Connect. Queste impostazioni sono sperimentali e potrebbero cambiare o essere rimosse.',
      add_consent_prompt_for_offline_access:
        "Aggiungi la richiesta di consenso per l'accesso offline",
      add_consent_prompt_for_offline_access_description:
        'Quando un client OAuth richiede `offline_access` senza `prompt=consent`, Logto aggiunge la richiesta di consenso affinché il client possa ricevere un token di aggiornamento. Consigliato per client come ChatGPT e Codex.',
      ignore_unavailable_user_scopes: 'Ignora gli scope utente non disponibili',
      ignore_unavailable_user_scopes_description:
        "Quando un client OAuth richiede scope utente non abilitati nelle autorizzazioni dell'app dinamica, Logto li ignora invece di far fallire l'autorizzazione. Consigliato per client come ChatGPT e Codex.",
    },
  },
  guide: {
    third_party: {
      title: 'Integra un’applicazione di terze parti',
      description:
        "Usa Logto come fornitore di identità per fornire l'autorizzazione OAuth ai servizi di terze parti. Include una schermata di consenso utente preconfigurata per un accesso sicuro alle risorse. <a>Scopri di più</a>",
    },
  },
};

export default Object.freeze(applications);
