const description = {
  email: 'Email',
  phone_number: 'Telefonnummer',
  username: 'Benutzername',
  reminder: 'Erinnerung',
  not_found: '404 Nicht gefunden',
  agree_with_terms: 'Ich akzeptiere die ',
  agree_with_terms_modal: 'Bitte akzeptiere die <link></link>.',
  terms_of_use: 'Nutzungsbedingungen',
  sign_in: 'Anmelden',
  privacy_policy: 'Datenschutzrichtlinien',
  create_account: 'Konto erstellen',
  switch_account: 'Konto wechseln',
  select_account: 'Konto auswählen',
  or: 'oder',
  and: 'und',
  enter_passcode: 'Der Bestätigungscode wurde an deine {{address}} gesendet',
  passcode_sent: 'Der Bestätigungscode wurde erneut gesendet',
  resend_after_seconds: 'Noch nicht erhalten? Erneut senden nach <span>{{seconds}}</span> Sekunden',
  resend_passcode: 'Noch nicht erhalten? <a>Bestätigungscode erneut senden</a>',
  create_account_id_exists: 'Ein Konto mit {{value}} existiert bereits. Weiter zur Anmeldung.',
  link_account_id_exists:
    'Das Konto mit {{type}} {{value}} existiert bereits, möchtest du es mit deinem Konto verknüpfen?',
  sign_in_id_does_not_exist: 'Kein Konto für {{value}} gefunden. Ein neues erstellen?',
  sign_in_id_does_not_exist_alert: 'Das Konto mit {{type}} {{value}} existiert nicht',
  create_account_id_exists_alert:
    'Das Konto mit {{type}} {{value}} ist mit einem anderen Konto verknüpft. Bitte versuche es mit einem anderen {{type}} erneut',
  social_identity_exist:
    '{{type}} {{value}} ist mit einem anderen Konto verknüpft. Bitte versuche ein(e(n)) andere(n/s) {{type}}',
  bind_account_title: 'Verlinke oder erstelle ein Konto',
  social_create_account: 'Sie können ein neues Konto erstellen.',
  social_link_email: 'Du kannst eine weitere Email verknüpfen',
  social_link_phone: 'Du kannst eine weitere Telefonnummer verknüpfen',
  social_link_email_or_phone: 'Du kannst eine weitere Email oder Telefonnummer verknüpfen',
  social_bind_with_existing:
    'Wir haben ein zugehöriges Konto gefunden, das bereits registriert wurde, und Sie können es direkt verknüpfen.',
  skip_social_linking: 'Verknüpfung mit vorhandenem Konto überspringen?',
  reset_password: 'Passwort vergessen',
  reset_password_description:
    'Gib die {{types, list(type: disjunction;)}} deines Kontos ein und wir senden dir einen Bestätigungscode um dein Passwort zurückzusetzen.',
  reset_password_magic_link_description:
    'Gib die mit deinem Konto verknüpfte E-Mail-Adresse ein, um mit dem Zurücksetzen deines Passworts fortzufahren.',
  new_password: 'Neues Passwort',
  set_password: 'Passwort setzen',
  password_changed: 'Passwort geändert',
  no_account: 'Noch kein Konto? ',
  have_account: 'Hast du schon ein Konto?',
  enter_password: 'Passwort eingeben',
  enter_password_for: 'Passwort für {{method}} {{value}} eingeben',
  enter_username: 'Benutzernamen festlegen',
  enter_username_description:
    'Der Benutzername kann für die Anmeldung verwendet werden. Der Benutzername darf nur Buchstaben, Zahlen und Unterstriche enthalten.',
  enter_username_policy_description:
    'Der Benutzername kann für die Anmeldung verwendet werden. {{requirements}}',
  link_email: 'Email verknüpfen',
  link_phone: 'Telefonnummer verknüpfen',
  link_email_or_phone: 'Email oder Telefonnummer verknüpfen',
  link_email_description: 'Für zusätzliche Sicherheit, verknüpfe bitte deine Email mit dem Konto.',
  link_phone_description:
    'Für zusätzliche Sicherheit, verknüpfe bitte deine Telefonnummer mit dem Konto.',
  link_email_or_phone_description:
    'Für zusätzliche Sicherheit, verknüpfe bitte deine Email oder Telefonnummer mit dem Konto.',
  continue_with_more_information:
    'Für zusätzliche Sicherheit, vervollständige bitte deine Informationen.',
  create_your_account: 'Erstelle dein Konto',
  sign_in_to_your_account: 'Melde dich in deinem Konto an',
  device_activation: 'Geräteaktivierung',
  device_activation_description:
    'Gib den auf deinem Gerät angezeigten Code ein. Stelle sicher, dass er übereinstimmt, und fahre dann fort, um dich auf diesem Gerät anzumelden.',
  device_activation_error_description: 'Gib den auf deinem Gerät angezeigten Code ein.',
  device_activation_success: 'Dein Gerät ist jetzt verbunden!',
  device_activation_success_description: 'Kehre zu deinem Gerät zurück, um fortzufahren.',
  no_region_code_found: 'Kein Regionencode gefunden',
  verify_email: 'Bestätige deine E-Mail-Adresse',
  verify_phone: 'Bestätige deine Telefonnummer',
  password_requirements: 'Passwort {{items, list}}.',
  password_requirement: {
    length_one: 'erfordert mindestens {{count}} Zeichen',
    length_two: 'erfordert mindestens {{count}} Zeichen',
    length_few: 'erfordert mindestens {{count}} Zeichen',
    length_many: 'erfordert mindestens {{count}} Zeichen',
    length_other: 'erfordert mindestens {{count}} Zeichen',
    character_types_one:
      'sollte mindestens {{count}} Kategorie der folgenden Zeichenarten enthalten: Großbuchstaben, Kleinbuchstaben, Zahlen und Symbole',
    character_types_two:
      'sollte mindestens {{count}} Kategorien der folgenden Zeichenarten enthalten: Großbuchstaben, Kleinbuchstaben, Zahlen und Symbole',
    character_types_few:
      'sollte mindestens {{count}} Kategorien der folgenden Zeichenarten enthalten: Großbuchstaben, Kleinbuchstaben, Zahlen und Symbole',
    character_types_many:
      'sollte mindestens {{count}} Kategorien der folgenden Zeichenarten enthalten: Großbuchstaben, Kleinbuchstaben, Zahlen und Symbole',
    character_types_other:
      'sollte mindestens {{count}} Kategorien der folgenden Zeichenarten enthalten: Großbuchstaben, Kleinbuchstaben, Zahlen und Symbole',
  },
  username_requirements: 'Benutzername {{items, list}}.',
  username_requirement: {
    length: 'muss {{min}} bis {{max}} Zeichen lang sein',
    characters: 'darf nur {{characters, list}} enthalten',
  },
  username_character: {
    uppercase: 'Großbuchstaben',
    lowercase: 'Kleinbuchstaben',
    number: 'Zahlen',
    underscore: 'Unterstriche',
  },
  use: 'Verwenden',
  single_sign_on_email_form: 'Gib deine Unternehmens-E-Mail-Adresse ein.',
  single_sign_on_connectors_list:
    'Ihr Unternehmen hat Single Sign-On für das E-Mail-Konto {{email}} aktiviert. Sie können sich weiterhin mit den folgenden SSO-Anbietern anmelden.',
  single_sign_on_enabled: 'Single Sign-On ist für dieses Konto aktiviert',
  authorize_title: 'Autorisieren {{name}}',
  unregistered_client_notice:
    'Diese App wird von <hostname>{{host}}</hostname> selbst deklariert, einschließlich Name und Logo. Bitte überprüfen Sie den Hostnamen, bevor Sie fortfahren.',
  request_permission: '{{name}} fordert Zugang zu:',
  grant_organization_access: 'Gewähren Sie der Organisation Zugriff:',
  authorize_personal_data_usage: 'Erlauben Sie die Nutzung Ihrer persönlichen Daten:',
  authorize_organization_access: 'Erlauben Sie Zugriff auf die spezifische Organisation:',
  user_scopes: 'Persönliche Benutzerdaten',
  organization_scopes: 'Zugriff auf die Organisation',
  authorize_agreement: `Indem Sie den Zugriff autorisieren, stimmen Sie den <link></link> von {{name}} zu.`,
  authorize_agreement_with_redirect: `Indem Sie den Zugriff autorisieren, stimmen Sie den <link></link> von {{name}} zu, und werden zu {{uri}} weitergeleitet.`,
  not_you: 'Nicht Sie?',
  user_id: 'Benutzer-ID: {{id}}',
  redirect_to: 'Sie werden zu {{name}} weitergeleitet.',
  auto_agreement: 'Indem Sie fortfahren, stimmen Sie den <link></link> zu.',
  identifier_sign_in_description:
    'Geben Sie Ihre {{types, list(type: disjunction;)}} ein, um sich anzumelden.',
  all_sign_in_options: 'Alle Anmeldeoptionen',
  identifier_register_description:
    'Geben Sie Ihre {{types, list(type: disjunction;)}} ein, um ein neues Konto zu erstellen.',
  all_account_creation_options: 'Alle Kontoerstellungsoptionen',
  password_expired:
    'Ihr Passwort ist abgelaufen und muss zurückgesetzt werden, bevor Sie sich anmelden können.',
  password_expiration_reset: 'Passwort zurücksetzen',
  back_to_sign_in: 'Zurück zur Anmeldung',
  support_email: 'Support-E-Mail: <link></link>',
  support_website: 'Support-Website: <link></link>',
  switch_account_title: 'Du bist derzeit als {{account}} angemeldet',
  switch_account_description:
    'Um fortzufahren, wirst du vom aktuellen Konto abgemeldet und automatisch zum neuen Konto gewechselt.',
  select_account_description:
    'Sobald du dich mit einem anderen Konto anmeldest, wirst du von diesem Konto abgemeldet.',
  continue_to_app_title: 'Zurück zur App',
  continue_to_app_description: 'Fahre fort, um zur App zurückzukehren.',
  about_yourself: 'Erzähl uns etwas über dich',
  verify_identity: 'Bestätige deine Identität',
  choose_verification_method: 'Wähle, wie du dich anmelden möchtest',
  verification_method: {
    passkey: 'Passkey',
    passkey_description: 'Über dein Gerät oder USB-Hardware verifizieren',
    password: 'Passwort',
    password_description: 'Gib dein Passwort ein',
    email_verification_code: 'E-Mail-Bestätigungscode',
    phone_verification_code: 'Telefon-Bestätigungscode',
    verification_code_description: 'Senden an {{target}}',
  },
  select_wallet: 'Wallet auswählen',
  organization_connected: 'Verbunden',
  new_permissions_requested: 'Neue Berechtigungen angefordert',
  already_approved_permissions: 'Bereits genehmigte Berechtigungen',
  search_organizations: 'Organisationen durchsuchen',
  no_organizations_found: 'Keine Organisationen gefunden',
};

export default Object.freeze(description);
