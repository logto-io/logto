const security = {
  page_title: 'Sicurezza',
  title: 'Sicurezza',
  subtitle: 'Configura una protezione avanzata contro attacchi sofisticati.',
  tabs: {
    captcha: 'CAPTCHA',
    password_policy: 'Politica password',
    blocklist: 'Lista di blocco',
    general: 'Generale',
    test_identifiers: 'Identificatori di test',
  },
  bot_protection: {
    title: 'Protezione dei bot',
    description:
      'Abilita CAPTCHA per registrazioni, accessi e recuperi password per bloccare le minacce automatizzate.',
    captcha: {
      title: 'CAPTCHA',
      placeholder: "Seleziona un fornitore di CAPTCHA e configura l'integrazione.",
      add: 'Aggiungi CAPTCHA',
    },
    settings: 'Impostazioni',
    enable_captcha: 'Abilita CAPTCHA',
    enable_captcha_description:
      'Abilita la verifica CAPTCHA per i flussi di registrazione, accesso e recupero password.',
  },
  create_captcha: {
    setup_captcha: 'Configura CAPTCHA',
  },
  captcha_providers: {
    recaptcha_enterprise: {
      name: 'reCAPTCHA Enterprise',
      description:
        'Soluzione CAPTCHA di livello aziendale di Google che fornisce un rilevamento avanzato delle minacce e analisi di sicurezza dettagliate per proteggere il tuo sito web da attività fraudolente.',
    },
    turnstile: {
      name: 'Cloudflare Turnstile',
      description:
        "Alternativa intelligente di CAPTCHA di Cloudflare che offre protezione dai bot non invasiva assicurando un'esperienza utente senza puzzle visivi.",
    },
    cap: {
      name: 'Cap',
      description:
        'CAPTCHA open source e self-hosted basato su proof-of-work, senza puzzle visivi né servizi di terze parti, ideale per le regioni in cui altri servizi CAPTCHA non sono raggiungibili.',
    },
    geetest: {
      name: 'GeeTest',
      description:
        'CAPTCHA adattivo di GeeTest con sfide localizzate e buone prestazioni nella Cina continentale.',
    },
    friendly_captcha: {
      name: 'Friendly Captcha',
      description:
        'CAPTCHA proof-of-work orientato alla privacy e conforme al GDPR, senza puzzle visivi.',
    },
    fcaptcha: {
      name: 'FCaptcha',
      description:
        'CAPTCHA self-hosted che rileva i bot in background senza interrompere gli utenti.',
    },
  },
  captcha_details: {
    back_to_security: 'Torna alla sicurezza',
    page_title: 'Dettagli CAPTCHA',
    check_readme: 'Controlla README',
    options_change_captcha: 'Cambia fornitore di CAPTCHA',
    connection: 'Connessione',
    description: 'Configura le connessioni captcha.',
    site_key: 'Chiave del sito',
    secret_key: 'Chiave segreta',
    project_id: 'ID del progetto',
    domain: 'Dominio (opzionale)',
    domain_placeholder: 'www.google.com (predefinito) o recaptcha.net',
    recaptcha_key_id: 'ID chiave reCAPTCHA',
    recaptcha_api_key: 'Chiave API del progetto',
    cap_endpoint: 'Endpoint di Cap',
    cap_endpoint_placeholder: 'https://cap.example.com',
    cap_endpoint_http_notice:
      'Questo endpoint usa HTTP, adatto solo allo sviluppo locale. I browser bloccano le richieste HTTP da una pagina di accesso HTTPS e la chiave segreta verrebbe inviata non crittografata. Usa HTTPS in produzione.',
    geetest_captcha_id: 'ID CAPTCHA',
    geetest_captcha_key: 'Chiave CAPTCHA',
    friendly_captcha_api_key: 'Chiave API',
    friendly_captcha_api_endpoint: 'Endpoint API',
    friendly_captcha_api_endpoint_global: 'Globale',
    friendly_captcha_api_endpoint_eu: 'UE',
    fcaptcha_endpoint: 'Endpoint di FCaptcha',
    fcaptcha_endpoint_placeholder: 'https://fcaptcha.example.com',
    fcaptcha_endpoint_error:
      'Inserisci un URL di base HTTP o HTTPS senza credenziali, parametri di query, frammenti o caratteri jolly.',
    deletion_description: 'Sei sicuro di voler eliminare questo fornitore di CAPTCHA?',
    captcha_deleted: 'Fornitore di CAPTCHA eliminato con successo',
    setup_captcha: 'Configura CAPTCHA',
    mode: 'Modalità di verifica',
    mode_invisible: 'Invisibile',
    mode_checkbox: 'Casella di controllo',
    mode_notice:
      'La modalità di verifica è definita nelle impostazioni della chiave reCAPTCHA in Google Cloud Console. Per cambiare la modalità qui è necessario un tipo di chiave corrispondente.',
    score_threshold: 'Soglia del punteggio',
    score_threshold_description:
      'I punteggi inferiori alla soglia vengono rifiutati. 0.0 consente tutti, 1.0 solo punteggi perfetti. Il valore predefinito è 0.5.',
    score_threshold_error: 'La soglia del punteggio deve essere compresa tra 0 e 1.',
  },
  password_policy: {
    password_requirements: 'Requisiti per la password',
    password_requirements_description:
      'Migliora i requisiti della password per difendersi dagli attacchi di credential stuffing e password deboli.',
    minimum_length: 'Lunghezza minima',
    minimum_length_description:
      'NIST consiglia di utilizzare almeno 8 caratteri per i prodotti web.',
    minimum_length_error:
      'La lunghezza minima deve essere compresa tra {{min}} e {{max}} (inclusi).',
    minimum_required_char_types: 'Tipi di caratteri minimi richiesti',
    minimum_required_char_types_description:
      'Tipi di caratteri: maiuscole (A-Z), minuscole (a-z), numeri (0-9) e simboli speciali ({{symbols}}).',
    password_rejection: 'Rifiuto password',
    compromised_passwords: 'Rifiuta password compromesse',
    breached_passwords: 'Password violate',
    breached_passwords_description:
      'Rifiuta password trovate in precedenza nei database delle violazioni.',
    restricted_phrases: 'Limita frasi poco sicure',
    restricted_phrases_tooltip:
      'La tua password dovrebbe evitare queste frasi a meno che non le combiniate con 3 o più caratteri extra.',
    repetitive_or_sequential_characters: 'Caratteri ripetitivi o sequenziali',
    repetitive_or_sequential_characters_description: 'Ad esempio, "AAAA", "1234" e "abcd".',
    user_information: 'Informazioni utente',
    user_information_description:
      'Ad esempio, indirizzo email, numero di telefono, nome utente, ecc.',
    custom_words: 'Parole personalizzate',
    custom_words_description:
      'Personalizza parole specifiche del contesto, non case-sensitive, una per riga.',
    custom_words_placeholder: "Nome del tuo servizio, nome dell'azienda, etc.",
    password_expiration: 'Scadenza della password',
    password_expiration_description:
      'Richiedi agli utenti di reimpostare la password dopo un numero stabilito di giorni. Gli utenti che accedono tramite SSO o passkey non sono interessati.',
    enable_password_expiration: 'Abilita la scadenza della password',
    enable_password_expiration_description:
      'Richiedi agli utenti di reimpostare periodicamente la password. Gli utenti esistenti senza una data di modifica della password registrata verranno valutati a partire dalla data di attivazione di questa politica.',
    enable_password_expiration_tip:
      'Puoi abilitare la scadenza della password solo dopo aver configurato almeno un metodo di recupero password con un connettore valido nell’esperienza di accesso.',
    expiration_period: 'Periodo di validità della password (giorni)',
    expiration_period_description:
      'Numero di giorni in cui una password rimane valida prima di scadere.',
    expiration_period_error:
      'Il periodo di validità della password deve essere compreso tra {{min}} e {{max}} giorni.',
    password_expiration_recovery_reminder:
      'Alcuni utenti potrebbero non avere un indirizzo email o un numero di telefono per ricevere un codice di recupero della password e quindi non potranno reimpostare una password scaduta. Richiedi un indirizzo email o un numero di telefono durante la registrazione per assicurarti che ogni utente possa recuperare la propria password.',
  },
  verification_code_policy: {
    card_title: 'Codice di verifica',
    card_description:
      'Configura la durata di scadenza e il numero massimo di tentativi per i codici di verifica usati nei flussi di accesso, registrazione e reimpostazione della password.',
    managed_sms_notice:
      'I codici SMS seguono i limiti del connettore SMS: validità di {{duration}} e massimo {{attempts}} tentativi. Queste impostazioni si applicano solo ai codici inviati via email.',
    enable: {
      title: 'Personalizza le impostazioni del codice di verifica',
      description:
        'Consenti la personalizzazione della durata di scadenza del codice di verifica e del numero massimo di tentativi.',
    },
    expiration_duration: {
      title: 'Durata di scadenza (secondi)',
      description: "La durata in secondi per cui un codice di verifica rimane valido dopo l'invio.",
      error_message: 'La durata di scadenza deve essere compresa tra 60 e 3600 secondi.',
    },
    max_retry_attempts: {
      title: 'Numero massimo di tentativi',
      description:
        'Numero massimo di tentativi di verifica non riusciti consentiti prima che il codice venga invalidato.',
      error_message: 'Il numero massimo di tentativi deve essere compreso tra 1 e 100.',
    },
  },

  test_identifiers: {
    description:
      'Imposta un codice di verifica fisso per indirizzi email e numeri di telefono specifici, ad esempio per i revisori degli app store e i test automatici. Logto non invia loro alcun messaggio. I codici fissi non sono accettati per la MFA.',
    warning:
      'Chiunque conosca il codice può accedere all’account corrispondente. Aggiungi solo identificatori di account creati per i test e rimuovili quando non servono più.',
    identifier: 'Indirizzo email o numero di telefono con prefisso internazionale',
    code: 'Codice a 6 cifre',
    expires_at: 'Data di scadenza (facoltativa)',
    add: 'Aggiungi identificatore di test',
    identifier_error: 'Inserisci un indirizzo email o un numero di telefono valido.',
    duplicate_error: 'Questo identificatore è già stato aggiunto.',
    code_error: 'Il codice deve essere di 6 cifre.',
  },
  sentinel_policy: {
    card_title: 'Blocco identificatore',
    card_description:
      'Il blocco è disponibile per tutti gli utenti con impostazioni predefinite, ma puoi personalizzarlo per avere un maggiore controllo.\n\nBlocca temporaneamente un identificatore dopo diversi tentativi di autenticazione falliti (ad esempio, password o codice di verifica consecutivi errati) per prevenire accessi forzati.',
    enable_sentinel_policy: {
      title: "Personalizza l'esperienza di blocco",
      description:
        'Consenti personalizzazione del massimo tentativi di accesso falliti prima del blocco, durata del blocco e sblocco manuale immediato.',
    },
    max_attempts: {
      title: 'Massimo tentativi falliti',
      description:
        "Blocca temporaneamente un identificatore dopo aver raggiunto il numero massimo di tentativi di accesso falliti in un'ora.",
      error_message: 'Il massimo dei tentativi falliti deve essere maggiore di 0.',
    },
    lockout_duration: {
      title: 'Durata del blocco (minuti)',
      description:
        'Blocca gli accessi per un periodo dopo aver superato il limite massimo di tentativi falliti.',
      error_message: 'La durata del blocco deve essere almeno 1 minuto.',
    },
    manual_unlock: {
      title: 'Sblocco manuale',
      description:
        'Sblocca gli utenti immediatamente confermando la loro identità e inserendo il loro identificatore o ID utente.',
      unblock_by_identifiers: 'Sblocca tramite identificatore o ID utente',
      modal_description_1:
        "Un identificatore o ID utente è stato temporaneamente bloccato a causa di più tentativi di accesso/registrazione o verifica di sicurezza falliti. Per proteggere la sicurezza, l'accesso verrà automaticamente ripristinato dopo la durata del blocco.",
      modal_description_2:
        "Sblocca manualmente solo se hai confermato l'identità dell'utente e assicurato che non vi siano tentativi di accesso non autorizzati.",
      placeholder:
        'Inserisci identificatori o ID utente (indirizzo email / numero di telefono / nome utente / ID utente)',
      confirm_button_text: 'Sblocca adesso',
      success_toast: 'Sbloccato con successo',
      duplicate_identifier_error: 'Identificatore o ID utente già aggiunto',
      empty_identifier_error: 'Inserisci almeno un identificatore o ID utente',
    },
  },
  blocklist: {
    card_title: 'Lista di blocco email',
    card_description:
      'Prendi il controllo della tua base utenti bloccando indirizzi email ad alto rischio o indesiderati.',
    custom_email_allowlist: {
      title: 'Consenti indirizzi email personalizzati',
      description:
        'Aggiungi regole per consentire solo domini email, indirizzi email o pattern con caratteri jolly specifici per nuove registrazioni e nuove email collegate. Esempi: bar@example.com, @example.com, foo*@example.com, *@example.com. I domini gmail.com e googlemail.com sono considerati equivalenti e i punti nella parte locale vengono ignorati, quindi foo.bar@gmail.com corrisponde a foobar@googlemail.com.',
      placeholder: 'Inserisci un indirizzo email, un dominio o un pattern con caratteri jolly',
      duplicate_error: 'Indirizzo email, dominio o pattern email con caratteri jolly già aggiunto',
      invalid_format_error:
        'Deve essere un indirizzo email valido (bar@example.com), un dominio (@example.com) o un pattern email con caratteri jolly (foo*@example.com, *@example.com)',
      warnings: {
        identical_entries:
          'Alcune voci della lista consentita esistono anche nelle regole di blocco. Le email corrispondenti potrebbero comunque essere bloccate.',
        blocked_exact_email:
          'Alcune email esatte della lista consentita corrispondono a una regola di blocco. Le email corrispondenti potrebbero comunque essere bloccate.',
        blocked_subaddressing:
          'Alcune voci della lista consentita contengono il segno più (+), ma il sottoindirizzamento email è bloccato.',
        effectively_unusable:
          'In base a questi controlli, la lista consentita attuale potrebbe non permettere il passaggio di alcuna nuova email.',
      },
    },
    disposable_email: {
      title: 'Blocca indirizzi email usa e getta',
      description:
        'Abilita per rifiutare qualsiasi tentativo di registrazione utilizzando un indirizzo email usa e getta, il che può prevenire lo spam e migliorare la qualità degli utenti.',
    },
    email_subaddressing: {
      title: 'Blocca sub-addressing email',
      description:
        'Abilita per rifiutare qualsiasi tentativo di registrazione tramite subindirizzi email con un segno di aggiunta (+) e caratteri aggiuntivi (ad es., user+alias@foo.com).',
    },
    custom_email_address: {
      title: 'Blocca indirizzi email personalizzati',
      description:
        "Aggiungi regole per impedire a domini email, indirizzi email o pattern con caratteri jolly specifici di registrarsi o collegarsi tramite l'UI. Esempi: bar@example.com, @example.com, foo*@example.com, *@example.com. I domini gmail.com e googlemail.com sono considerati equivalenti e i punti nella parte locale vengono ignorati, quindi foo.bar@gmail.com corrisponde a foobar@googlemail.com.",
      placeholder: 'Inserisci un indirizzo email, un dominio o un pattern con caratteri jolly',
      duplicate_error:
        'Indirizzo email, dominio o modello di indirizzo email con caratteri jolly già aggiunto',
      invalid_format_error:
        'Deve essere un indirizzo email valido (bar@example.com), un dominio (@example.com) o un modello di indirizzo email con caratteri jolly (foo*@example.com, *@example.com)',
    },
  },
};

export default Object.freeze(security);
