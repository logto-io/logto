import concurrent_device_limit from './concurrent-device-limit.js';

const application_details = {
  page_title: "Dettagli dell'applicazione",
  back_to_applications: 'Torna alle applicazioni',
  check_guide: 'Verifica guida',
  settings: 'Impostazioni',
  settings_description:
    "Un'applicazione è un software o un servizio registrato che può accedere alle informazioni dell'utente o agire per suo conto. Le applicazioni aiutano Logto a riconoscere chi sta richiedendo cosa e gestiscono l'accesso e le autorizzazioni. Compila i campi obbligatori per l'autenticazione.",
  integration: 'Integrazione',
  integration_description:
    "Implementa con i lavoratori sicuri di Logto, supportati dalla rete perimetrale di Cloudflare per prestazioni di prim'ordine e avviamenti istantanei in tutto il mondo a 0 ms.",
  service_configuration: 'Configurazione del servizio',
  service_configuration_description: 'Completa le configurazioni necessarie nel tuo servizio.',
  session: 'Sessione',
  endpoints_and_credentials: 'Endpoint e Credenziali',
  endpoints_and_credentials_description:
    'Usa i seguenti endpoint e credenziali per configurare la connessione OIDC nella tua applicazione.',
  refresh_token_settings: 'Token di aggiornamento',
  refresh_token_settings_description:
    'Gestisci le regole dei token di aggiornamento per questa applicazione.',
  provider_token_access: {
    token_storage: 'Memorizzazione dei token',
    storage_unavailable: 'Non disponibile',
    title: 'Accesso ai token del provider',
    description:
      'Scegli i connettori social tramite i quali questa app può recuperare i token di accesso degli utenti. Con i token memorizzati in Secret Vault, l’app può chiamare l’API del provider per conto degli utenti anche dopo che hanno effettuato la disconnessione da Logto.',
    setup_guide: 'Configura l’accesso ai token del provider',
    empty: 'Per iniziare, aggiungi un connettore social che supporti la memorizzazione dei token.',
    confirm_grant:
      'Consentire a {{app}} di recuperare i token di accesso memorizzati per qualsiasi utente collegato tramite il connettore {{connector}}?',
    confirm_revoke:
      'Impedire a {{app}} di recuperare token di accesso tramite il connettore {{connector}}? I token già recuperati possono rimanere validi fino alla scadenza o alla revoca da parte del provider.',
  },
  machine_logs: 'Log delle macchine',
  application_name: "Nome dell'applicazione",
  application_name_placeholder: 'La mia app',
  description: 'Descrizione',
  description_placeholder: 'Inserisci la descrizione della tua applicazione',
  config_endpoint: 'Endpoint di configurazione OpenID Provider',
  issuer_endpoint: 'Endpoint dell’emittente',
  jwks_uri: 'URI JWKS',
  authorization_endpoint: 'Endpoint di autorizzazione',
  authorization_endpoint_tip:
    "L'endpoint per effettuare l'autenticazione e l'autorizzazione. Viene utilizzato per la connessione OpenID <a>autenticazione</a>.",
  show_endpoint_details: 'Mostra dettagli endpoint',
  hide_endpoint_details: 'Nascondi dettagli endpoint',
  logto_endpoint: 'Endpoint Logto',
  application_id: 'ID App',
  application_id_tip:
    'L\'identificatore univoco dell\'applicazione generato normalmente da Logto. Sta anche per "<a>client_id</a>" in OpenID Connect.',
  application_secret: 'Secret App',
  application_secret_other: "Segreti dell'app",
  redirect_uri: 'URI di reindirizzamento',
  redirect_uris: 'URI di reindirizzamento',
  redirect_uri_placeholder: 'https://il-tuo-sito-web.com/la-tua-app',
  redirect_uri_placeholder_native: 'io.logto://callback',
  redirect_uri_tip:
    'Il URI di reindirizzamento dopo il login di un utente (sia riuscito che non). Vedi OpenID Connect autenticazione richiesta per ulteriori informazioni.',
  mixed_redirect_uri_warning:
    'Il tuo tipo di applicazione non è compatibile con almeno uno degli URI di reindirizzamento. Non segue le migliori pratiche e consigliamo vivamente di mantenere gli URI di reindirizzamento coerenti.',
  wildcard_redirect_uri_warning:
    'Gli URI di reindirizzamento con wildcard non sono standard OIDC e possono aumentare la superficie di attacco. Usali con cautela e preferisci URI di reindirizzamento esatti quando possibile.',
  post_sign_out_redirect_uri: 'URI di reindirizzamento post disconnessione',
  post_sign_out_redirect_uris: 'URI di reindirizzamento post disconnessione',
  post_sign_out_redirect_uri_placeholder: 'https://your.website.com/home',
  post_sign_out_redirect_uri_tip:
    "Il URI di reindirizzamento dopo la disconnessione dell'utente (facoltativo). Potrebbe non avere alcun effetto pratico in alcuni tipi di app.",
  cors_allowed_origins: 'Origini consentite CORS',
  cors_allowed_origins_placeholder: 'https://il-tuo-sito-web.com',
  cors_allowed_origins_tip:
    'Per impostazione predefinita, saranno consentite tutte le origini degli URI di reindirizzamento. Di solito non è richiesta alcuna azione per questo campo. Vedi la documentazione MDN per informazioni dettagliate.',
  token_endpoint: 'Endpoint token',
  user_info_endpoint: 'Endpoint informazioni utente',
  enable_admin_access: "Abilita l'accesso amministratore",
  enable_admin_access_label:
    "Abilita o disabilita l'accesso all'API di gestione. Una volta abilitato, puoi utilizzare i token di accesso per chiamare l'API di gestione a nome di questa applicazione.",
  always_issue_refresh_token: 'Rilascia sempre il token di aggiornamento',
  always_issue_refresh_token_label:
    'Abilitando questa configurazione, Logto potrà rilasciare sempre token di aggiornamento, anche se `prompt=consent` non viene presentata nella richiesta di autenticazione. Tuttavia, questa pratica è scoraggiata a meno che non sia necessaria, in quanto non è compatibile con OpenID Connect e potrebbe potenzialmente causare problemi.',
  refresh_token_ttl: 'Tempo di vita del token di aggiornamento in giorni',
  refresh_token_ttl_tip:
    'La durata per cui un token di aggiornamento può essere utilizzato per richiedere nuovi access token prima che scada e diventa non valido, le richieste di token estenderanno il TTL del token di aggiornamento a questo valore.',
  grant_ttl: 'Durata (TTL) della concessione in giorni',
  grant_ttl_tip:
    "La durata massima per cui una concessione di autorizzazione dell'utente rimane valida per questa applicazione, anche quando la rotazione del token di aggiornamento è abilitata. Si applica solo alle nuove concessioni: ridurla non accorcia né revoca le concessioni esistenti. La durata effettiva del token di aggiornamento è limitata dal primo evento che si verifica: TTL della concessione, TTL del token di aggiornamento, vincolo di sessione o revoca esplicita. Il TTL della concessione non impone la riautenticazione interattiva periodica finché esiste una sessione OIDC attiva nel browser.",
  grant_ttl_greater_than_refresh_token_ttl_spa:
    'Per le applicazioni a pagina singola, la rotazione del token di aggiornamento non ne estende la scadenza, quindi i token di aggiornamento scadono comunque dopo il loro TTL.',
  grant_ttl_greater_than_refresh_token_ttl_no_rotation:
    'Con la rotazione del token di aggiornamento disabilitata, i token di aggiornamento non vengono rinnovati e scadono comunque dopo il loro TTL.',
  grant_ttl_less_than_refresh_token_ttl:
    'I token di aggiornamento non possono essere utilizzati dopo la scadenza della concessione, quindi la durata effettiva è limitata dal TTL della concessione.',
  rotate_refresh_token: 'Ruota token di aggiornamento',
  rotate_refresh_token_label:
    'Quando abilitato, Logto emetterà un nuovo token di aggiornamento per le richieste di token quando è passato il 70% del Tempo di vita (TTL) originale o sono soddisfatte determinate condizioni. <a>Ulteriori informazioni</a>',
  rotate_refresh_token_label_for_public_clients:
    'Quando abilitato, Logto emetterà un nuovo token di aggiornamento per ogni richiesta di token. <a>Ulteriori informazioni</a>',
  backchannel_logout: 'Logout backchannel',
  backchannel_logout_description:
    'Configura l’endpoint di logout backchannel OpenID Connect e se la sessione è richiesta per questa applicazione.',
  backchannel_logout_uri: 'URI di logout backchannel',
  backchannel_logout_uri_session_required: 'La sessione è necessaria?',
  backchannel_logout_uri_session_required_description:
    'Quando abilitato, l’RP richiede che un’istanza `sid` (ID sessione) sia inclusa nel token di logout per identificare la sessione RP con l’OP quando viene usato il `backchannel_logout_uri`.',
  token_exchange: 'Scambio di token',
  token_exchange_description:
    'Gestisci le impostazioni di scambio di token per questa applicazione.',
  allow_token_exchange: 'Consenti lo scambio di token',
  allow_token_exchange_description:
    'Consenti a questa applicazione di avviare richieste di scambio di token. È necessario per <impersonationLink>l’impersonificazione dell’utente</impersonationLink> e per i <patLink>token di accesso personali</patLink>.',
  allow_token_exchange_public_client_warning:
    'Non è consigliato abilitare lo scambio di token per client pubblici (app a pagina singola / app native). I client pubblici non possono archiviare le credenziali in modo sicuro, il che può esporre la tua applicazione a rischi di impersonificazione dei token.',
  device_flow_tag: 'Flusso dispositivo',
  device_flow_notification:
    "Questa app abilita il flusso di autorizzazione dispositivo OAuth 2.0 (Device Authorization Flow) per dispositivi con input limitato o app headless (ad es., TV, CLI). Gli utenti completano l'accesso su un dispositivo separato inserendo un codice dispositivo o scansionando un QR code. <a>Scopri di più</a>",
  device_flow_try_demo: 'Prova la demo',
  delete_description:
    "Questa azione non può essere annullata. Eliminerà definitivamente l'applicazione. Inserisci il nome dell'applicazione <span>{{name}}</span> per confermare.",
  enter_your_application_name: 'Inserisci il nome della tua applicazione',
  application_deleted: "L'applicazione {{name}} è stata eliminata con successo",
  redirect_uri_required: 'Devi inserire almeno un URI di reindirizzamento',
  app_domain_description_1:
    'Sentiti libero di utilizzare il tuo dominio con {{domain}} alimentato da Logto, che è permanentemente valido.',
  app_domain_description_2:
    'Sentiti libero di utilizzare il tuo dominio <domain>{{domain}}</domain> che è permanentemente valido.',
  custom_rules: 'Regole di autenticazione personalizzate',
  custom_rules_placeholder: '^/(admin|privacy)/.+$',
  custom_rules_description:
    "Imposta le regole con espressioni regolari per percorsi richiesti per l'autenticazione. Predefinito: protezione completa del sito se lasciato vuoto.",
  authentication_routes: 'Percorsi di autenticazione',
  custom_rules_tip:
    "Ecco due scenari:<ol><li>Per proteggere solo i percorsi '/admin' e '/privacy' con autenticazione: ^/(admin|privacy)/.*</li><li>Per escludere le immagini JPG dall'autenticazione: ^(?!.*\\.jpg$).*$</li></ol>",
  authentication_routes_description:
    "Reindirizza l'autenticazione del tuo pulsante utilizzando i percorsi specificati. Nota: questi percorsi sono irrimovibili.",
  protect_origin_server: 'Proteggi il tuo server di origine',
  protect_origin_server_description:
    "Assicurati di proteggere il tuo server di origine dall'accesso diretto. Fai riferimento alla guida per ulteriori <a>istruzioni dettagliate</a>.",
  third_party_settings_description:
    "Integra applicazioni di terze parti con Logto come tuo Identity Provider (IdP) utilizzando OIDC / OAuth 2.0, con uno schermo di consenso per l'autorizzazione dell'utente.",
  session_duration: 'Durata della sessione (giorni)',
  try_it: 'Provalo',
  no_organization_placeholder: 'Nessuna organizzazione trovata. <a>Vai alle organizzazioni</a>',
  field_custom_data: 'Dati personalizzati',
  field_custom_data_tip:
    "Ulteriori informazioni personalizzate sull'applicazione non elencate nelle proprietà predefinite dell'applicazione, come impostazioni e configurazioni specifiche del business.",
  custom_data_invalid: 'I dati personalizzati devono essere un oggetto JSON valido',
  access_control: {
    name: 'Regole',
    title: 'Controllo accessi',
    description: 'Personalizza le regole per il controllo accessi a livello di app.',
    enable: 'Abilita controllo accessi a livello di app',
    enable_description:
      'Abilita un controllo accessi granulare per limitare quali utenti possono accedere a questa applicazione. Se disabilitato, tutti gli utenti registrati nel sistema possono accedervi.',
    enable_without_rules_notice:
      'Aggiungi almeno una regola di accesso prima di abilitare il controllo accessi.',
    load_error: 'Impossibile caricare le regole di controllo accessi.',
    custom_allow_rules: 'Regole di autorizzazione personalizzate',
    custom_allow_rules_description:
      'Crea regole affinché gli utenti con determinati attributi possano accedere automaticamente. Quando è abilitato, è richiesta almeno una regola.',
    rules: 'Regole di accesso',
    add_rules: 'Aggiungi regole',
    rules_description:
      'Gli utenti possono accedere a questa app quando corrispondono a una qualsiasi delle regole configurate.',
    empty_rules_description: 'Non è stata ancora configurata alcuna regola.',
    delete_rule_confirmation: 'Vuoi davvero rimuovere questa regola?',
    rule_table_rules: 'Regole',
    rule_table_description: 'Descrizione',
    rule_table_users: 'Utenti',
    rule_table_members: 'Membri',
    rule_table_user_id: 'ID utente',
    rule_count: '{{count}} regola',
    rule_count_other: '{{count}} regole',
    rule_users: 'Utenti',
    rule_users_description: 'Utenti specifici possono accedere a questa app.',
    rule_roles: 'Ruoli',
    rule_user_roles: 'Ruoli utente',
    rule_user_roles_description:
      'Gli utenti assegnati ai ruoli utente selezionati possono accedere a questa app.',
    rule_organizations: 'Organizzazioni',
    rule_organizations_description:
      'Tutti i membri attuali e futuri delle organizzazioni selezionate possono accedere a questa app.',
    rule_organization_roles: 'Ruoli organizzazione',
    rule_organization_roles_description:
      'I membri con i ruoli organizzazione selezionati nelle organizzazioni selezionate possono accedere a questa app.',
  },
  branding: {
    name: 'Marchio',
    description:
      'Personalizza il logo dell’app e il colore del marchio per l’esperienza di accesso a livello di app.',
    description_third_party:
      "Personalizza il nome dell'applicazione e il logo sullo schermo del consenso.",
    app_logo: 'Logo dell’app',
    app_level_sie: 'Esperienza di accesso a livello di app',
    app_level_sie_switch:
      'Abilita l’esperienza di accesso a livello di app e configura il branding specifico dell’app. Se disabilitato, verrà utilizzata l’esperienza di accesso omni.',
    app_level_sie_switch_with_terms:
      'Abilita l’esperienza di accesso a livello di app per personalizzare il branding e i termini di questa app. Se disabilitato, verrà utilizzata l’esperienza di accesso omni.',
    app_level_sie_no_overrides:
      'Personalizza almeno un’impostazione qui sotto per salvare. Per usare l’esperienza di accesso omni, disattiva questo interruttore.',
    more_info: 'Maggiori informazioni',
    more_info_description:
      "Offri agli utenti ulteriori dettagli sull'applicazione sullo schermo del consenso.",
    display_name: 'Nome visualizzato',
    application_logo: 'Logo dell’applicazione',
    application_logo_dark: 'Logo dell’applicazione (scuro)',
    brand_color: 'Colore del marchio',
    brand_color_dark: 'Colore del marchio (scuro)',
    terms_of_use_url: "URL termini d'uso dell'applicazione",
    privacy_policy_url: "URL politica sulla privacy dell'applicazione",
    terms_and_privacy: 'Termini e privacy',
    terms_and_privacy_description:
      'Personalizza i link ai termini d’uso e all’informativa sulla privacy per questa app. Se lasciati vuoti, verranno utilizzate le impostazioni dell’esperienza di accesso omni.',
    use_omni_agree_to_terms_policy: 'Usa l’impostazione dell’esperienza di accesso omni',
    agree_to_terms_policy_description:
      'Questo criterio si applica solo quando viene visualizzata la pagina di accesso o di registrazione di questa app. Gli utenti con una sessione esistente possono accedere senza ricevere nuovamente la richiesta di accettazione.',
  },
  permissions: {
    name: 'Autorizzazioni',
    description:
      "Seleziona le autorizzazioni che l'applicazione di terze parti richiede per l'autorizzazione dell'utente all'accesso a tipi di dati specifici.",
    user_permissions: 'Dati utente personali',
    organization_permissions: 'Accesso organizzazione',
    table_name: 'Concedi autorizzazioni',
    field_name: 'Autorizzazione',
    field_description: 'Visualizzato nello schermo del consenso',
    delete_text: 'Rimuovi autorizzazione',
    permission_delete_confirm:
      "Questa azione revocherà le autorizzazioni concesse all'applicazione di terze parti, impedendole di richiedere l'autorizzazione dell'utente per tipi di dati specifici. Sei sicuro di voler continuare?",
    permissions_assignment_description:
      "Seleziona le autorizzazioni richieste dall'applicazione di terze parti per l'autorizzazione dell'utente all'accesso a tipi di dati specifici.",
    user_profile: 'Dati utente',
    api_permissions: 'Autorizzazioni API',
    organization: 'Autorizzazioni organizzazione',
    user_permissions_assignment_form_title: 'Aggiungi le autorizzazioni del profilo utente',
    organization_permissions_assignment_form_title:
      "Aggiungi le autorizzazioni dell'organizzazione",
    api_resource_permissions_assignment_form_title: 'Aggiungi le autorizzazioni delle risorse API',
    user_data_permission_description_tips:
      'Puoi modificare la descrizione delle autorizzazioni dei dati personali degli utenti tramite "Esperienza di accesso > Contenuto > Gestisci lingue".',
    permission_description_tips:
      "Quando Logto viene utilizzato come Provider di Identità (IdP) per l'autenticazione nelle app di terze parti e agli utenti viene chiesta l'autorizzazione, questa descrizione appare sullo schermo del consenso.",
    user_title: 'Utente',
    user_description:
      "Seleziona le autorizzazioni richieste dall'applicazione di terze parti per accedere a tipi specifici di dati utente.",
    grant_user_level_permissions: 'Concedi autorizzazioni dei dati utente',
    organization_title: 'Organizzazione',
    organization_description:
      "Seleziona le autorizzazioni richieste dall'applicazione di terze parti per accedere a tipi specifici di dati organizzazione.",
    grant_organization_level_permissions: 'Concedi autorizzazioni dei dati organizzazione',
    oidc_title: 'OIDC',
    oidc_description:
      "Le autorizzazioni OIDC principali sono configurate automaticamente per la tua app. Questi scope sono essenziali per l'autenticazione e non vengono visualizzati nella schermata di consenso dell'utente.",
    default_oidc_permissions: 'Autorizzazioni OIDC predefinite',
    permission_column: 'Autorizzazione',
    guide_column: 'Guida',
    openid_permission: 'openid',
    openid_permission_guide:
      "Opzionale per l'accesso alle risorse OAuth.\nObbligatorio per l'autenticazione OIDC. Concede accesso a un token ID e consente l'accesso a 'userinfo_endpoint'.",
    offline_access_permission: 'offline_access',
    offline_access_permission_guide:
      'Opzionale. Recupera refresh token per accessi di lunga durata o attività in background.',
  },
  roles: {
    assign_button: 'Assegna ruoli da macchina a macchina',
    delete_description:
      'Questa azione rimuoverà questo ruolo da questa applicazione tra macchine. Il ruolo stesso esisterà ancora, ma non sarà più associato a questa applicazione tra macchine.',
    deleted: '{{name}} è stato rimosso con successo da questa applicazione tra macchine.',
    assign_title: 'Assegna ruoli da macchina a macchina a {{name}}',
    assign_subtitle:
      "Le app da macchina a macchina devono avere ruoli da macchina a macchina per accedere alle risorse API correlate. Quando vengono assegnati più ruoli, l'app riceve le autorizzazioni combinate di tutti i ruoli.",
    assign_role_field: 'Assegna ruoli da macchina a macchina',
    role_search_placeholder: 'Cerca per nome ruolo',
    added_text: '{{value, number}} aggiunti',
    assigned_app_count: '{{value, number}} applicazioni',
    confirm_assign: 'Assegna ruoli da macchina a macchina',
    role_assigned: 'Ruolo(i) assegnato con successo',
    search: 'Cerca per nome ruolo, descrizione o ID',
    empty: 'Nessun ruolo disponibile',
  },
  secrets: {
    value: 'Valore',
    empty: "L'applicazione non ha segreti.",
    created_at: 'Creato il',
    expires_at: 'Scade il',
    never: 'Mai',
    create_new_secret: 'Crea nuovo segreto',
    delete_confirmation:
      'Questa azione non può essere annullata. Sei sicuro di voler eliminare questo segreto?',
    deleted: 'Il segreto è stato eliminato con successo.',
    activated: 'Il segreto è stato attivato con successo.',
    deactivated: 'Il segreto è stato disattivato con successo.',
    legacy_secret: 'Segreto legacy',
    expired: 'Scaduto',
    expired_tooltip: 'Questo segreto è scaduto il {{date}}.',
    create_modal: {
      title: "Crea segreto dell'applicazione",
      expiration: 'Scadenza',
      expiration_description: 'Il segreto scadrà il {{date}}.',
      expiration_description_never:
        'Il segreto non scadrà mai. Si consiglia di impostare una data di scadenza per una maggiore sicurezza.',
      days: '{{count}} giorno',
      days_other: '{{count}} giorni',
      years: '{{count}} anno',
      years_other: '{{count}} anni',
      created: 'Il segreto {{name}} è stato creato con successo.',
    },
    edit_modal: {
      title: "Modifica segreto dell'applicazione",
      edited: 'Il segreto {{name}} è stato modificato con successo.',
    },
  },
  saml_idp_config: {
    title: 'Metadati SAML IdP',
    description:
      'Usa i seguenti metadati e certificato per configurare il SAML IdP nella tua applicazione.',
    metadata_url_label: 'URL metadati IdP',
    single_sign_on_service_url_label: 'URL servizio single sign-on',
    idp_entity_id_label: 'ID entità IdP',
  },
  saml_idp_certificates: {
    title: 'Certificato di firma SAML',
    expires_at: 'Scade il',
    finger_print: 'Impronta digitale',
    status: 'Stato',
    active: 'Attivo',
    inactive: 'Inattivo',
  },
  saml_idp_name_id_format: {
    title: 'Formato Name ID',
    description: 'Seleziona il formato Name ID del SAML IdP.',
    persistent: 'Persistente',
    persistent_description: "Usa l'ID utente Logto come Name ID",
    transient: 'Transitorio',
    transient_description: 'Usa un ID utente una tantum come Name ID',
    unspecified: 'Non specificato',
    unspecified_description: "Usa l'ID utente Logto come Name ID",
    email_address: 'Indirizzo email',
    email_address_description: "Usa l'indirizzo email come Name ID",
  },
  saml_idp_authentication: {
    always_force_authn: "Forza sempre l'autenticazione",
    always_force_authn_description:
      'Richiedi agli utenti di accedere nuovamente ogni volta che accedono a questa applicazione, anche se hanno già una sessione Logto.',
    always_force_authn_tip:
      'Quando abilitato, Logto chiede sempre agli utenti di accedere nuovamente per questa applicazione. Quando disabilitato, una sessione Logto esistente viene riutilizzata a meno che il provider di servizi richieda una nuova autenticazione con ForceAuthn.',
  },
  saml_encryption_config: {
    encrypt_assertion: 'Cifra dichiarazione SAML',
    encrypt_assertion_description:
      'Abilitando questa opzione, la dichiarazione SAML verrà cifrata.',
    encrypt_then_sign: 'Cifra poi firma',
    encrypt_then_sign_description:
      'Abilitando questa opzione, la dichiarazione SAML verrà cifrata e poi firmata; altrimenti, sarà firmata e poi cifrata.',
    certificate: 'Certificato',
    certificate_tooltip:
      'Copia e incolla il certificato x509 ottenuto dal tuo provider di servizi per cifrare la dichiarazione SAML.',
    certificate_placeholder:
      '-----BEGIN CERTIFICATE-----\nMIICYDCCAcmgAwIBA...\n-----END CERTIFICATE-----\n',
    certificate_missing_error: 'Il certificato è necessario.',
    certificate_invalid_format_error:
      'Rilevato formato certificato non valido. Controlla il formato del certificato e riprova.',
  },
  saml_app_attribute_mapping: {
    name: 'Mappatura degli attributi',
    title: 'Mappatura degli attributi di base',
    description:
      'Aggiungi mappature di attributi per sincronizzare il profilo utente da Logto alla tua applicazione.',
    col_logto_claims: 'Valore di Logto',
    col_sp_claims: 'Nome valore della tua applicazione',
    add_button: 'Aggiungi un altro',
    static_attributes_title: 'Attributi statici',
    static_attributes_description:
      'Aggiungi attributi fissi inviati in ogni dichiarazione SAML, come valori costanti richiesti dalla tua applicazione.',
  },
  concurrent_device_limit,
};

export default Object.freeze(application_details);
