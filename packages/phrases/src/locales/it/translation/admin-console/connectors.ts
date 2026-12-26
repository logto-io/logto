const connectors = {
  page_title: 'Connettori',
  title: 'Connettori',
  subtitle:
    "Imposta i connettori per abilitare un'esperienza di accesso senza password e tramite social media",
  create: 'Aggiungi connettore sociale',
  config_sie_notice: 'Hai impostato i connettori. Assicurati di configurarli in <a>{{link}}</a>.',
  config_sie_link_text: 'esperienza di accesso',
  tab_email_sms: 'Connettori email e SMS',
  tab_social: 'Connettori social',
  connector_name: 'Nome del connettore',
  demo_tip:
    'Il numero massimo di messaggi consentiti per questo connettore demo è limitato a 100 e non è consigliato per il deployment in un ambiente di produzione.',
  social_demo_tip:
    'Il connettore demo è progettato esclusivamente per scopi di dimostrazione e non è consigliato per il deployment in un ambiente di produzione.',
  connector_type: 'Tipo',
  placeholder_title: 'Connettore sociale',
  placeholder_description:
    'Logto ha fornito molti connettori di accesso condivisi tramite i social media, frattanto puoi creare il tuo usando i protocolli standard.',
  save_and_done: 'Salva e Completa',
  sms: {
    setup:
      'Invia codici di verifica via SMS con il servizio integrato di Logto o un fornitore di terze parti. <a>Scopri di più</a>',
    external_setup:
      'Collega un fornitore di servizi SMS per inviare codici di verifica. <a>Scopri di più</a>',
    charge:
      'Questo test invia un SMS reale. Scaliamo il costo dal credito prepagato non appena il fornitore accetta il messaggio, anche se in seguito la consegna non va a buon fine. La tariffa di Twilio Verify viene rimborsata in seguito, perché i codici di prova non vengono mai verificati.',
    rate: '{{country}} · {{price}} per SMS',
    accepted: 'Accettato dal fornitore',
    test_success: 'Controlla se hai ricevuto l’SMS di prova sul telefono.',
    test_rejected:
      'L’SMS di prova è stato rifiutato. Controlla il numero di telefono o riprova più tardi.',
    paused: 'L’invio di SMS è sospeso perché il limite giornaliero è di $0.',
    limit:
      'Il budget residuo per oggi non copre il costo di questo SMS. La spesa giornaliera si azzera alle 00:00 UTC.',
    balance: 'Il saldo prepagato non copre il costo di questo SMS.',
    disabled: 'L’invio di SMS non è abilitato per questo paese: {{country}}.',
    unsaved:
      'Salva o annulla le modifiche per questo paese prima di inviare un SMS di prova: {{country}}.',
    unsupported: 'L’invio di SMS non è supportato per questo paese: {{country}}.',
    plan: 'Il servizio SMS integrato richiede un piano Pro o Enterprise.',
    admin: 'Chiedi a un amministratore del tenant di modificare questa impostazione.',
    edit_limit: 'Modifica limite',
    enable: 'Abilita paese',
    coverage: 'Visualizza i paesi supportati',
    verification_limits:
      'I codici di verifica hanno una validità di {{duration}}, con un massimo di {{attempts}} tentativi.',
  },
  type: {
    email: 'Connettore email',
    sms: 'Connettore SMS',
    social: 'Connettore sociale',
  },
  setup_title: {
    email: 'Imposta connettore email',
    sms: 'Imposta connettore SMS',
    social: 'Aggiungi connettore sociale',
  },
  guide: {
    subtitle: 'Una guida passo passo per configurare il tuo connettore',
    general_setting: 'Impostazioni generali',
    parameter_configuration: 'Configurazione dei parametri',
    test_connection: 'Prova la connessione',
    name: 'Nome per il pulsante di accesso tramite social media',
    name_placeholder: 'Inserisci il nome per il pulsante di accesso tramite social media',
    name_tip:
      'Il nome del pulsante del connettore verrà visualizzato come "Continua con {{name}}." Presta attenzione alla lunghezza del nome in caso risulti troppo lungo.',
    connector_logo: 'Logo del connettore',
    connector_logo_tip: 'Il logo verrà visualizzato sul pulsante di accesso del connettore.',
    target: 'Nome del provider di identità',
    target_placeholder: 'Inserisci il nome del provider di identità del connettore',
    target_tip:
      'Il valore del "Nome IdP" può essere una stringa di identificatore univoco per distinguere le identità social.',
    target_tip_standard:
      'Il valore del "Nome IdP" può essere una stringa di identificatore univoco per distinguere le identità social. Questa impostazione non può essere cambiata dopo la costruzione del connettore.',
    target_tooltip:
      "'Nome IdP' nei connettori social di Logto si riferisce alla 'fonte' delle tue identità social media. Nel design di Logto, non accettiamo lo stesso 'Nome IdP' di una piattaforma specifica per evitare conflitti. Devi fare molta attenzione prima di aggiungere un connettore, poiché NON PUOI cambiarne il valore una volta creato. <a>Scopri di più</a>",
    target_conflict:
      "Il nome IdP inserito corrisponde al connettore <span>nome</span> esistente. L'utilizzo dello stesso nome IdP potrebbe causare un comportamento di accesso imprevisto in cui gli utenti possono accedere allo stesso account tramite due connettori diversi.",
    target_conflict_line2:
      'Se desideri sostituire il connettore corrente con lo stesso provider di identità e consentire agli utenti precedenti di accedere senza registrarsi nuovamente, elimina il connettore <span>nome</span> e crea un nuovo connettore con lo stesso "Nome IdP".',
    target_conflict_line3:
      'Se desideri connetterti a un provider di identità diverso, modifica il "Nome IdP" e procedi.',
    config: 'Inserisci il tuo JSON di configurazione',
    sync_profile: 'Sincronizza le informazioni del profilo',
    sync_profile_only_at_sign_up: 'Sincronizza solo al momento della registrazione',
    sync_profile_each_sign_in: 'Effettua sempre una sincronizzazione ad ogni accesso',
    sync_profile_tip:
      'Sincronizza il profilo di base dal provider social, ad esempio i nomi degli utenti e le loro immagini del profilo.',
    skip_mfa: {
      title: 'Salta la MFA',
      description:
        'Salta la verifica e la registrazione MFA standard per questo connettore. Restano validi i requisiti espliciti dell’utente o dell’organizzazione, la MFA adattiva e la MFA richiesta dall’app.',
    },
    enable_token_storage: {
      title: 'Memorizza i token per un accesso API persistente',
      description:
        "Memorizza i token di accesso e aggiornamento nel Secret Vault. Consente chiamate API automatizzate senza il consenso ripetuto dell'utente. Esempio: lascia che il tuo agente AI aggiunga eventi a Google Calendar con autorizzazione persistente. <a>Scopri come chiamare le API di terze parti</a>",
    },
    callback_uri: 'URI di reindirizzamento (URI di callback)',
    callback_uri_description:
      "Le URI di reindirizzamento sono le destinazioni a cui gli utenti vengono reindirizzati dopo l'autorizzazione social. Aggiungi tutte le URI visualizzate alla configurazione del tuo IdP.",
    callback_uri_custom_domain_description:
      "Se utilizzi più <a>domini personalizzati</a> in Logto, assicurati di aggiungere tutte le rispettive URI di callback al tuo IdP per far funzionare il social login su ogni dominio.\n\nIl dominio predefinito di Logto (*.logto.app) è sempre valido: includilo solo se desideri supportare l'accesso anche sotto quel dominio.",
    acs_url: 'URL del servizio consumer di assunzione',
  },
  platform: {
    universal: 'Universale',
    web: 'Web',
    native: 'Native',
  },
  add_multi_platform: 'supporta più piattaforme, seleziona una piattaforma per continuare',
  drawer_title: 'Guida per il connettore',
  drawer_subtitle: 'Segui le istruzioni per integrare il tuo connettore',
  unknown: 'Connettore sconosciuto',
  standard_connectors: 'Connettori standard',
  create_form: {
    third_party_connectors:
      'Integra fornitori di terze parti per un rapido accesso sociale, collegamento di account social e accesso API. <a>Scopri di più</a>',
    email_connector_upsell: {
      title: 'Servizio email integrato di Logto',
      description:
        'Consegna email senza configurazione. Invia codici di verifica e magic link immediatamente, senza configurazioni aggiuntive.',
    },
    standard_connectors:
      'Oppure puoi personalizzare il tuo connettore sociale tramite un protocollo standard.',
  },
};

export default Object.freeze(connectors);
