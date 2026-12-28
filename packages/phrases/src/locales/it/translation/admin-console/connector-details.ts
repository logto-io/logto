const connector_details = {
  page_title: 'Dettagli del connettore',
  back_to_connectors: 'Torna ai connettori',
  check_readme: 'Verifica README',
  settings: 'Impostazioni generali',
  settings_description:
    'Integra fornitori terzi per un rapido accesso social e collegamento di account social',
  setting_description_with_token_storage_supported:
    "Integra fornitori terzi per un rapido accesso social, collegamento di account social e accesso all'API.",
  email_connector_settings_description:
    "Integra con il tuo provider di consegna email per abilitare la registrazione e l'accesso senza password tramite email per gli utenti finali.",
  email_sync: {
    label: 'Disattiva la sincronizzazione dell’email',
    description:
      'Attiva questa opzione per interrompere la sincronizzazione dell’indirizzo email del provider con il profilo utente.',
    tips: {
      'amazon-universal':
        'Amazon non indica se il campo “email” è stato verificato. Con la sincronizzazione disattivata, l’indirizzo resta solo in “rawData”.',
      'azuread-universal':
        'Microsoft Graph non indica se l’attributo “mail” è stato verificato. Un amministratore della directory può impostare un indirizzo qualsiasi. Con la sincronizzazione disattivata, l’indirizzo resta solo in “rawData”.',
      'dingtalk-web':
        'DingTalk non indica se il campo “email” è stato verificato. Con la sincronizzazione disattivata, l’indirizzo resta solo in “rawData”.',
      'facebook-universal':
        'Facebook non indica se il campo “email” è stato verificato. Con la sincronizzazione disattivata, l’indirizzo resta solo in “rawData”.',
      'feishu-web':
        'Feishu non indica se il campo “email” è stato verificato. Un amministratore del tenant importa l’indirizzo come informazione di contatto. Con la sincronizzazione disattivata, l’indirizzo resta solo in “rawData”.',
      'naver-universal':
        'Naver non indica se il campo “email” è stato verificato. L’utente può specificare un indirizzo esterno. Con la sincronizzazione disattivata, l’indirizzo resta solo in “rawData”.',
      'wecom-universal':
        'WeCom non indica se il campo “email” è stato verificato. Un amministratore o la sincronizzazione dei contatti può cambiare l’indirizzo. Con la sincronizzazione disattivata, l’indirizzo resta solo in “rawData”.',
      oauth2:
        'OAuth 2.0 non prevede un modo standard per indicare se l’indirizzo associato a “email” dall’endpoint delle informazioni utente è stato verificato. Con la sincronizzazione disattivata, l’indirizzo resta solo in “rawData”.',
      saml: 'SAML non prevede un modo standard per indicare se l’attributo associato a “email” nella mappatura del profilo (Profile Mapping) è stato verificato. Disattivando la sincronizzazione, l’indirizzo viene escluso dal profilo sincronizzato.',
    },
  },
  email_sync_warning:
    'La sincronizzazione degli indirizzi email è attiva. Logto potrebbe collegare gli account in base all’indirizzo email. Assicurati che il provider verifichi che gli indirizzi email appartengano agli utenti.',
  parameter_configuration: 'Configurazione dei parametri',
  test_connection: 'Test',
  save_error_empty_config: 'Inserisci la configurazione',
  send: 'Invia',
  send_error_invalid_format: 'Input non valido',
  edit_config_label: 'Inserisci il tuo JSON qui',
  test_email_sender: 'Prova il tuo connettore per email',
  test_sms_sender: 'Prova il tuo connettore per SMS',
  test_email_placeholder: 'john.doe@example.com',
  test_sms_placeholder: '+1 555-123-4567',
  test_message_sent: 'Messaggio di prova inviato',
  test_sender_description:
    'Logto utilizza il modello "Generico" per i test. Riceverai un messaggio se il tuo connettore è correttamente configurato.',
  options_change_email: 'Cambia connettore per email',
  options_change_sms: 'Cambia connettore per SMS',
  connector_deleted: 'Il connettore è stato eliminato con successo',
  type_email: 'Connettore per email',
  type_sms: 'Connettore per SMS',
  type_social: 'Connettore social',
  in_used_social_deletion_description:
    "Questo connettore è in uso nella tua esperienza di accesso. Eliminandolo, l'esperienza di accesso di <name/> verrà eliminata nelle impostazioni dell'esperienza di accesso. Dovrai riconfigurarlo se decidi di aggiungerlo di nuovo.",
  in_used_passwordless_deletion_description:
    'Questo {{name}} è in uso nella tua esperienza di accesso. Eliminandolo, la tua esperienza di accesso non funzionerà correttamente fino a quando non risolverai il conflitto. Dovrai riconfigurarlo se decidi di aggiungerlo di nuovo.',
  deletion_description:
    'Stai rimuovendo questo connettore. Non può essere annullato e dovrai riconfigurarlo se decidi di aggiungerlo di nuovo.',
  logto_email: {
    total_email_sent: 'Totale email inviate: {{value, number}}',
    total_email_sent_tip:
      "Logto utilizza SendGrid per l'invio sicuro ed affidabile delle email integrate. È completamente gratuito da utilizzare. <a>Scopri di più</a>",
    hosted_email_usage: {
      daily: 'Giornaliero <value>{{usage, number}}</value> / {{limit, number}}',
      daily_unlimited: 'Giornaliero <value>{{usage, number}}</value>',
      monthly: 'Mensile <value>{{usage, number}}</value> / {{limit, number}}',
      monthly_unlimited: 'Mensile <value>{{usage, number}}</value>',
      tip: 'I piani Free e Development includono limiti giornalieri e mensili per il servizio email integrato.',
      email: 'Email integrata',
      count_only: 'Nessun costo per le eccedenze',
      billing_starts:
        'Le eccedenze saranno addebitate dal primo ciclo che inizia il {{date}} o successivamente.',
      rate: '{{rate}} ogni 1.000 email extra',
      overage: 'Eccedenze: {{cost}}',
      banner: {
        low_balance:
          'Le email incluse stanno per esaurirsi. <wallet>Ricarica il saldo</wallet> per continuare a inviare email.',
        insufficient_balance:
          'L’invio di email integrate è sospeso. <wallet>Ricarica il saldo</wallet> per inviare altre email.',
        spend_limit:
          'L’invio di email integrate è sospeso. <wallet>Controlla il limite di spesa giornaliero per le email</wallet>.',
        approaching_both:
          'Le email incluse stanno per esaurirsi. <wallet>Ricarica il saldo e aumenta il limite di spesa giornaliero per le email</wallet> per continuare a inviarle una volta esaurite.',
        blocked_by_both:
          'L’invio di email integrate è sospeso. <wallet>Ricarica il saldo e aumenta il limite di spesa giornaliero per le email</wallet> per riprendere l’invio.',
        approaching:
          'Stai per raggiungere il limite di invio del servizio email integrato di Logto. <provider>Collega il tuo provider email</provider> o <upgrade>aggiorna il tuo piano</upgrade> per continuare a usare il servizio email integrato di Logto.',
        reached:
          'Hai raggiunto il limite di invio del servizio email integrato di Logto, il che può interrompere le email di accesso. <provider>Collega il tuo provider email</provider> o <upgrade>aggiorna il tuo piano</upgrade> per continuare a usare il servizio email integrato di Logto.',
      },
    },
    email_template_title: 'Modello email',
    template_description:
      "L'email integrata utilizza modelli predefiniti per la consegna senza soluzione di continuità delle email di verifica. Non è richiesta alcuna configurazione e puoi personalizzare le informazioni di base del marchio.",
    template_description_link_text: 'Visualizza modelli',
    description_action_text: 'Visualizza i modelli',
    from_email_field: 'Email mittente',
    sender_name_field: 'Nome mittente',
    sender_name_tip:
      'Personalizza il nome del mittente per le email. Se lasciato vuoto, verrà utilizzato "Verification" come nome predefinito.',
    sender_name_placeholder: 'Il tuo nome mittente',
    company_information_field: 'Informazioni aziendali',
    company_information_description:
      "Mostra il nome dell'azienda, l'indirizzo o il codice postale in fondo alle email per migliorare l'autenticità.",
    company_information_placeholder: 'Le informazioni di base della tua azienda',
    email_logo_field: 'Logo email',
    email_logo_tip:
      'Mostra il logo del tuo marchio in cima alle email. Usa la stessa immagine sia per la modalità chiara che per la modalità scura.',
    urls_not_allowed: 'URL non sono ammessi',
    test_notes: 'Logto utilizza il modello "Generico" per i test.',
  },
  google_one_tap: {
    title: 'Google One Tap',
    description: 'Google One Tap è un modo sicuro e facile per gli utenti di accedere al tuo sito.',
    enable_google_one_tap: 'Abilita Google One Tap',
    enable_google_one_tap_description:
      'Abilita Google One Tap nella tua esperienza di accesso: consenti agli utenti di registrarsi o accedere rapidamente con il loro account Google se sono già connessi sul loro dispositivo.',
    configure_google_one_tap: 'Configura Google One Tap',
    auto_select: 'Seleziona automaticamente le credenziali, se possibile',
    close_on_tap_outside: "Annulla il prompt se l'utente clicca/tocca all'esterno",
    itp_support: 'Abilita <a>UX One Tap migliorato sui browser ITP</a>',
  },
  sign_in_experience: {
    in_use: "Abilitato per l'accesso ",
    not_in_use: "Disabilitato per l'accesso ",
  },
  email_logs: {
    title: 'Registri email',
    time: 'Ora',
    recipient: 'Destinatario',
    recipient_placeholder: 'Cerca per indirizzo completo del destinatario',
    template_type: 'Tipo di modello',
    status: 'Stato',
    status_sent: 'Inviata',
    status_failed: 'Non riuscita',
    language_tag: 'Lingua',
    provider_message_id: 'ID messaggio del provider',
    previous_page: 'Precedente',
    next_page: 'Successivo',
  },
};

export default Object.freeze(connector_details);
