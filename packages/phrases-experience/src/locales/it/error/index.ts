import password_rejected from './password-rejected.js';

const error = {
  general_required: `{{types, list(type: disjunction;)}} è richiesto`,
  general_invalid: `Il {{types, list(type: disjunction;)}} non è valido`,
  invalid_min_max_input: 'Il valore inserito deve essere compreso tra {{minValue}} e {{maxValue}}',
  invalid_min_max_length:
    'La lunghezza del valore inserito deve essere compresa tra {{minLength}} e {{maxLength}}',
  username_required: 'Username è richiesto',
  password_required: 'La password è richiesta',
  username_exists: 'Username esiste già',
  username_should_not_start_with_number: "L'username non dovrebbe iniziare con un numero",
  username_invalid_charset: "L'username dovrebbe contenere solo lettere, numeri o underscore.",
  username_too_short: "L'username deve essere lungo almeno {{min}} caratteri.",
  username_too_long: "L'username deve essere lungo al massimo {{max}} caratteri.",
  username_uppercase_not_allowed: 'Le lettere maiuscole non sono consentite negli username.',
  username_lowercase_not_allowed: 'Le lettere minuscole non sono consentite negli username.',
  username_numbers_not_allowed: 'I numeri non sono consentiti negli username.',
  username_underscore_not_allowed: 'Gli underscore non sono consentiti negli username.',
  invalid_email: "L'email non è valida",
  invalid_phone: 'Il numero di telefono non è valido',
  phone_number_not_allowed:
    'Questo numero di telefono non è autorizzato a ricevere codici di verifica.',
  passwords_do_not_match: 'Le password non corrispondono. Per favore prova di nuovo.',
  invalid_passcode: 'Il codice di verifica non è valido.',
  device_code_required: 'Il codice è richiesto.',
  invalid_device_code: 'Il codice del dispositivo non è valido.',
  device_flow_aborted: 'La richiesta di accesso è stata interrotta.',
  invalid_connector_auth: "L'autorizzazione è invalida",
  invalid_connector_request: 'I dati del connettore non sono validi',
  unknown: 'Errore sconosciuto.',
  invalid_session: 'Sessione non trovata. Si prega di tornare indietro e accedere di nuovo.',
  timeout: 'Timeout della richiesta.',
  password_rejected,
  sso_not_enabled: 'Single sign-on non abilitato per questo account email.',
  invalid_link: 'Link invalido',
  invalid_link_description: 'Il tuo token monouso potrebbe essere scaduto o non è più valido.',
  captcha_verification_failed: 'Errore durante la verifica del captcha.',
  send_verification_code_failed: 'Invio del codice di verifica non riuscito. Riprova più tardi.',
  send_verification_code_failed_use_password:
    'Invio del codice di verifica non riuscito. Accedi invece con la tua password.',
  terms_acceptance_required: 'Accettazione dei termini richiesta',
  terms_acceptance_required_description: 'Devi accettare i termini per continuare.',
  something_went_wrong: 'Qualcosa è andato storto',
  account_suspended: 'Account sospeso',
  account_suspended_description:
    "Questo account è stato sospeso. Contatta l'amministratore per assistenza.",
  access_denied: 'Accesso negato',
  application_access_denied:
    'Non hai il permesso di accedere a questa applicazione.\nPer assistenza, contatta il tuo amministratore.',
  feature_not_enabled:
    'Non hai il permesso di accedere a questa funzionalità. Per assistenza, contatta il tuo amministratore.',
  wallet_not_found:
    "Nessun portafoglio Ethereum rilevato. Installa un'estensione del portafoglio nel browser e riprova.",
  wallet_not_supported:
    "L'accesso con portafoglio è supportato solo in un browser con un'estensione del portafoglio installata.",
  wallet_request_rejected: 'La richiesta del portafoglio è stata rifiutata. Riprova.',
  wallet_unsupported_chain:
    'Il tuo portafoglio è connesso a una rete non supportata. Cambia rete e riprova.',
  wallet_signature_invalid: 'La firma del portafoglio non è valida o è scaduta. Riprova.',
  organization_access_denied: "Accesso all'organizzazione negato",
  organization_membership_required:
    'Non sei un membro di questa organizzazione.\nContatta il tuo amministratore o passa a un altro account.',
};

export default Object.freeze(error);
