const user = {
  id_already_in_use: 'Questo ID utente è già in uso.',
  username_already_in_use: 'Questo nome utente è già in uso.',
  username_starts_with_number: 'Il nome utente non può iniziare con un numero.',
  username_invalid_charset_hard: 'Il nome utente può contenere solo lettere, numeri e underscore.',
  username_too_short: 'Il nome utente è troppo corto.',
  username_too_long: 'Il nome utente è troppo lungo.',
  username_uppercase_not_allowed: 'Il nome utente non può contenere lettere maiuscole.',
  username_lowercase_not_allowed: 'Il nome utente non può contenere lettere minuscole.',
  username_numbers_not_allowed: 'Il nome utente non può contenere numeri.',
  username_underscore_not_allowed: 'Il nome utente non può contenere underscore.',
  email_already_in_use: 'Questa email è associata ad un account esistente.',
  phone_already_in_use: 'Questo numero di telefono è associato ad un account esistente.',
  invalid_email: 'Indirizzo email non valido.',
  invalid_phone: 'Numero di telefono non valido.',
  email_not_exist: "L'indirizzo email non è stato ancora registrato.",
  phone_not_exist: 'Il numero di telefono non è stato ancora registrato.',
  identity_not_exist: "L'account social non è stato ancora registrato.",
  sso_identity_not_exist: "L'account SSO aziendale non è stato ancora registrato.",
  identity_already_in_use: "L'account social è stato associato ad un account esistente.",
  social_account_exists_in_profile: 'Hai già associato questo account social.',
  social_provider_already_linked:
    "Un altro account di questo provider è già collegato. Accedi con quell'account o con un altro metodo.",
  cannot_delete_self: 'Non puoi eliminarti da solo.',
  sign_up_method_not_enabled: 'Questo metodo di registrazione non è abilitato.',
  sign_in_method_not_enabled: 'Questo metodo di accesso non è abilitato.',
  same_password: 'La nuova password non può essere uguale alla vecchia password.',
  password_required_in_profile: 'È necessario impostare una password prima di accedere.',
  new_password_required_in_profile: 'È necessario impostare una nuova password.',
  password_exists_in_profile: 'La password esiste già nel tuo profilo.',
  username_required_in_profile: 'È necessario impostare un nome utente prima di accedere.',
  username_exists_in_profile: 'Il nome utente esiste già nel tuo profilo.',
  email_required_in_profile: "È necessario aggiungere un'indirizzo email prima di accedere.",
  email_exists_in_profile: 'Il tuo profilo è già associato ad un indirizzo email.',
  phone_required_in_profile: 'È necessario aggiungere un numero di telefono prima di accedere.',
  phone_exists_in_profile: 'Il tuo profilo è già associato ad un numero di telefono.',
  email_or_phone_required_in_profile:
    'È necessario aggiungere un indirizzo email o un numero di telefono prima di accedere.',
  suspended: 'Questo account è stato sospeso.',
  user_not_exist: "L'utente con {{ identifier }} non esiste.",
  missing_profile: 'È necessario fornire informazioni aggiuntive prima di accedere.',
  role_exists: "L'ID ruolo {{roleId}} è già stato aggiunto a questo utente",
  invalid_role_type:
    'Tipo di ruolo non valido, non è possibile assegnare un ruolo da macchina a utente.',
  suggest_mfa:
    "Per una migliore sicurezza dell'account, ti consigliamo di collegare l'MFA al tuo account.",
  missing_mfa: "Devi legare un'ulteriore MFA prima di accedere.",
  totp_already_in_use: 'TOTP è già in uso.',
  backup_code_already_in_use: 'Il codice di backup è già in uso.',
  email_mfa_already_in_use: "L'MFA con codice di verifica email è già in uso.",
  phone_mfa_already_in_use: "L'MFA con codice di verifica SMS è già in uso.",
  email_mfa_requires_primary_email:
    "L'utente necessita di un indirizzo email principale per usare l'MFA con codice di verifica email.",
  phone_mfa_requires_primary_phone:
    "L'utente necessita di un numero di telefono principale per usare l'MFA con codice di verifica SMS.",
  password_algorithm_required: "L'algoritmo della password è richiesto.",
  password_and_digest: 'Non puoi impostare sia la password in chiaro che il digest della password.',
  personal_access_token_name_exists: 'Il nome del token di accesso personale esiste già.',
  personal_access_token_limit_exceeded:
    'Puoi avere al massimo {{limit}} token di accesso personali attivi.',
  personal_access_token_invalid_expiration:
    'La data di scadenza deve essere futura e non superare {{maxDays}} giorni da adesso.',
  totp_secret_invalid: 'Segreto TOTP fornito non valido.',
  wrong_backup_code_format: 'Il formato del codice di backup è non valido.',
  username_required: 'Il nome utente è un identificatore richiesto, non puoi impostarlo su null.',
  email_or_phone_required:
    "L'indirizzo email o il numero di telefono è un identificatore richiesto, ne è richiesto almeno uno.",
  last_sign_in_method_required:
    'Devi mantenere almeno un metodo di accesso disponibile nel tuo account.',
  email_required: "L'indirizzo email è un identificatore richiesto, non puoi impostarlo su null.",
  phone_required:
    'Il numero di telefono è un identificatore richiesto, non puoi impostarlo su null.',
  enterprise_sso_identity_not_exists:
    "L'utente non ha un'identità aziendale collegata all'ID del connettore SSO specificato: {{ ssoConnectorId }}.",
  identity_not_exists_in_current_user:
    "L'identità specificata non esiste nell'account utente corrente. Si prega di collegare l'identità prima di procedere.",
  passkey_preferred: "Crea una passkey per semplificare l'accesso.",
  retention_requires_dev_tenant: 'Puoi conservare gli utenti solo in un tenant di sviluppo.',
  retention_limit_exceeded: 'Puoi conservare fino a {{limit}} utenti per ogni tenant di sviluppo.',
};

export default Object.freeze(user);
