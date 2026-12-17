/* eslint-disable max-lines -- Locale catalog mirrors the complete Account Center phrase schema. */
const account_center = {
  home: {
    title: 'Seite nicht gefunden',
    description: 'Diese Seite ist nicht verfügbar.',
  },
  page: {
    title: 'Konto',
    security_title: 'Sicherheit',
    security_description:
      'Ändern Sie hier Ihre Kontoeinstellungen, um die Sicherheit Ihres Kontos zu gewährleisten.',
    profile_title: 'Persönliche Informationen',
    profile_description: 'Ändere hier deine persönlichen Informationen.',
    sidebar_personal_info: 'Persönliche Informationen',
    sidebar_security: 'Sicherheit',
    sidebar_sessions: 'Sitzungen',
    support: 'Hilfe',
    user_menu: 'Benutzermenü',
    sign_out: 'Abmelden',
  },
  verification: {
    error_send_failed:
      'Bestätigungscode konnte nicht gesendet werden. Bitte versuche es später noch einmal.',
    error_invalid_code: 'Der Bestätigungscode ist ungültig oder abgelaufen.',
    error_verify_failed: 'Verifizierung fehlgeschlagen. Bitte gib den Code erneut ein.',
    step_up_not_completed:
      'Die Identitätsverifizierung wurde nicht abgeschlossen. An deinem Konto wurden keine Änderungen vorgenommen.',
  },
  email: {
    title: 'E-Mail verknüpfen',
    description:
      'Verknüpfe deine E-Mail, um dich anzumelden oder die Kontowiederherstellung zu erleichtern.',
    verification_title: 'E-Mail-Bestätigungscode eingeben',
    verification_description:
      'Der Bestätigungscode wurde an deine E-Mail {{email_address}} gesendet.',
    success: 'Primäre E-Mail wurde erfolgreich verknüpft.',
  },
  phone: {
    title: 'Telefonnummer verknüpfen',
    description:
      'Verknüpfe deine Telefonnummer, um dich anzumelden oder die Kontowiederherstellung zu unterstützen.',
    verification_title: 'SMS-Bestätigungscode eingeben',
    verification_description:
      'Der Bestätigungscode wurde an dein Telefon {{phone_number}} gesendet.',
    success: 'Primäre Telefonnummer wurde erfolgreich verknüpft.',
  },
  username: {
    title: 'Benutzernamen festlegen',
    description: 'Benutzername darf nur Buchstaben, Zahlen und Unterstriche enthalten.',
    policy_description: '{{requirements}}',
    success: 'Benutzername erfolgreich aktualisiert.',
  },
  security: {
    add: 'Hinzufügen',
    change: 'Ändern',
    remove: 'Entfernen',
    not_set: 'Nicht festgelegt',
    social_sign_in: 'Social-Login',
    social_not_linked: 'Nicht verknüpft',
    email_phone: 'E-Mail / Telefon',
    email: 'E-Mail',
    phone: 'Telefon',
    password: 'Passwort',
    configured: 'Konfiguriert',
    not_configured: 'Nicht konfiguriert',
    two_step_verification: '2-Faktor-Authentifizierung',
    authenticator_app: 'Authenticator-App',
    passkeys: 'Passkeys',
    backup_codes: 'Backup-Codes',
    email_verification_code: 'E-Mail-Bestätigungscode',
    phone_verification_code: 'Telefon-Bestätigungscode',
    passkeys_count_one: '{{count}} Passkey',
    passkeys_count_other: '{{count}} Passkeys',
    backup_codes_count_one: '{{count}} Code verbleibend',
    backup_codes_count_other: '{{count}} Codes verbleibend',
    manage: 'Verwalten',
    turn_on_2_step_verification_description:
      'Fügen Sie eine zusätzliche Sicherheitsebene hinzu. Sie werden bei der Anmeldung zu einem zweiten Verifizierungsschritt aufgefordert.',
    two_step_verification_incomplete_description:
      'Die 2-Faktor-Verifizierung ist aktiviert, aber noch nicht wirksam.',
    two_step_verification_off_description:
      'Ihre Präferenz für die 2-Faktor-Verifizierung ist deaktiviert. Zusätzliche Verifizierung kann durch Sicherheitsrichtlinien weiterhin erforderlich sein.',
    turn_off_2_step_verification: '2-Faktor-Verifizierung deaktivieren',
    turn_off_2_step_verification_description:
      'Das Deaktivieren der 2-Faktor-Verifizierung entfernt die zusätzliche Schutzebene für Ihr Konto bei der Anmeldung. Möchten Sie wirklich fortfahren?',
    disable_2_step_verification: 'Deaktivieren',
    no_verification_method_warning:
      'Einrichtung unvollständig. Fügen Sie unten eine Verifizierungsmethode hinzu, um die Einrichtung der 2-Faktor-Verifizierung abzuschließen.',
    two_step_verification_load_failed:
      'Die Einstellungen für die 2-Faktor-Verifizierung konnten nicht geladen werden. Bitte versuchen Sie es erneut.',
    two_step_verification_retry: 'Erneut versuchen',
    passkey_sign_in_prompt: 'Zur Einrichtung eines Passkeys auffordern',
    passkey_sign_in_prompt_description:
      'Wenn aktiviert, werden Sie aufgefordert, einen Passkey für eine schnellere und sicherere Anmeldung einzurichten.',
    account_removal: 'Kontolöschung',
    delete_your_account: 'Ihr Konto löschen',
    delete_account: 'Konto löschen',
    remove_username_confirmation_title: 'Benutzernamen entfernen',
    remove_username_confirmation_description:
      'Nach dem Entfernen können Sie sich nicht mehr mit diesem Benutzernamen anmelden. Möchten Sie wirklich fortfahren?',
    remove_email_confirmation_title: 'E-Mail-Adresse entfernen',
    remove_email_confirmation_description:
      'Nach dem Entfernen können Sie sich nicht mehr mit dieser E-Mail-Adresse anmelden. Möchten Sie wirklich fortfahren?',
    remove_phone_confirmation_title: 'Telefonnummer entfernen',
    remove_phone_confirmation_description:
      'Nach dem Entfernen können Sie sich nicht mehr mit dieser Telefonnummer anmelden. Möchten Sie wirklich fortfahren?',
    email_removed: 'E-Mail-Adresse wurde erfolgreich entfernt.',
    phone_removed: 'Telefonnummer wurde erfolgreich entfernt.',
    username_removed: 'Benutzername erfolgreich entfernt.',
    remove_email_verification_code_confirmation_title: 'E-Mail-Bestätigungscode entfernen',
    remove_email_verification_code_confirmation_description:
      'Sie erhalten an diese E-Mail-Adresse keine Codes für die 2-Faktor-Authentifizierung mehr. Die E-Mail-Adresse bleibt in Ihrem Konto.',
    remove_phone_verification_code_confirmation_title: 'Telefon-Bestätigungscode entfernen',
    remove_phone_verification_code_confirmation_description:
      'Sie erhalten an diese Telefonnummer keine Codes für die 2-Faktor-Authentifizierung mehr. Die Telefonnummer bleibt in Ihrem Konto.',
    trusted_devices: {
      title: 'Vertrauenswürdige MFA-Geräte',
      current_device: 'Aktuelles Gerät',
      expires_on: 'Läuft am {{date}} ab',
      unknown_location: 'Unbekannter Standort',
      remove: 'Entfernen',
      removed: 'Vertrauenswürdiges Gerät wurde erfolgreich entfernt.',
      loading: 'Wird geladen...',
      empty: 'Keine vertrauenswürdigen Geräte.',
      load_failed:
        'Vertrauenswürdige Geräte konnten nicht geladen werden. Bitte versuche es erneut.',
      retry: 'Erneut versuchen',
      remove_confirmation_title: 'Vertrauenswürdiges Gerät entfernen?',
      remove_confirmation_description:
        'Bei deiner nächsten Anmeldung auf diesem Gerät musst du MFA erneut abschließen. Deine aktuelle Sitzung bleibt aktiv.',
    },
    personal_access_tokens: {
      title: 'Persönliche Zugriffstoken',
      description:
        'Verwenden Sie persönliche Zugriffstoken, um sich in Ihrem Namen bei APIs zu authentifizieren. Sie bleiben aktiv, bis sie ablaufen oder von Ihnen widerrufen werden, selbst wenn Sie sich abmelden oder Ihr Passwort ändern.',
      create: 'Neues Token erstellen',
      created_at: 'Erstellt am {{date}}',
      expires_on: 'Läuft ab am {{date}}',
      expired_on: 'Abgelaufen am {{date}}',
      expired: 'Abgelaufen',
      never_expires: 'Läuft nie ab',
      never_expires_warning:
        'Dieses Token hat kein Ablaufdatum. Erstellen Sie für mehr Sicherheit ein neues Token mit Ablaufdatum und widerrufen Sie dieses.',
      rename: 'Umbenennen',
      revoke: 'Widerrufen',
      loading: 'Wird geladen...',
      empty: 'Keine persönlichen Zugriffstoken.',
      load_failed:
        'Persönliche Zugriffstoken konnten nicht geladen werden. Bitte versuchen Sie es erneut.',
      retry: 'Erneut versuchen',
      create_modal_title: 'Persönliches Zugriffstoken erstellen',
      create_modal_description:
        'Geben Sie Ihrem Token einen aussagekräftigen Namen und wählen Sie einen Ablaufzeitraum.',
      token_name: 'Token-Name',
      token_name_placeholder: 'Mein Token',
      expiration: 'Ablauf',
      expiration_days: '{{count}} Tage',
      created_modal_title: 'Persönliches Zugriffstoken erstellt',
      show_once_warning:
        'Sie können dieses Token nicht noch einmal einsehen. Kopieren Sie es jetzt und bewahren Sie es sicher auf.',
      copied: 'Persönliches Zugriffstoken kopiert.',
      rename_modal_title: 'Persönliches Zugriffstoken umbenennen',
      rename_modal_description:
        'Geben Sie einen neuen Namen für dieses persönliche Zugriffstoken ein.',
      renamed: 'Persönliches Zugriffstoken erfolgreich umbenannt.',
      revoke_confirmation_title: 'Persönliches Zugriffstoken widerrufen?',
      revoke_confirmation_description:
        'Alle Anwendungen oder Skripte, die „{{name}}“ verwenden, verlieren sofort den Zugriff. Möchten Sie wirklich fortfahren?',
      revoked: 'Persönliches Zugriffstoken erfolgreich widerrufen.',
    },
  },
  social: {
    linked: '{{connector}} wurde erfolgreich verknüpft.',
    not_enabled:
      'Diese Social-Login-Methode ist nicht aktiviert. Bitte kontaktieren Sie Ihren Administrator um Hilfe.',
    removed: '{{connector}} wurde erfolgreich entfernt.',
    remove_confirmation_title: 'Soziales Konto entfernen',
    remove_confirmation_description:
      'Wenn Sie {{connector}} entfernen, können Sie sich möglicherweise nicht mehr damit anmelden, bis Sie es erneut hinzufügen.',
  },
  password: {
    title: 'Passwort festlegen',
    description: 'Erstelle ein neues Passwort, um dein Konto zu schützen.',
    success: 'Passwort erfolgreich aktualisiert.',
  },
  code_verification: {
    send: 'Bestätigungscode senden',
    resend: 'Noch nichts erhalten? <a>Bestätigungscode erneut senden</a>',
    resend_countdown: 'Noch nichts erhalten? Erneut senden nach {{seconds}} s.',
  },
  email_verification: {
    email_label: 'E-Mail-Adresse',
  },
  phone_verification: {
    phone_label: 'Telefonnummer',
  },
  mfa: {
    totp_already_added:
      'Du hast bereits eine Authenticator-App hinzugefügt. Bitte entferne zuerst die vorhandene.',
    totp_not_enabled:
      'Die Authenticator-App OTP ist nicht aktiviert. Bitte kontaktieren Sie Ihren Administrator um Hilfe.',
    backup_code_already_added:
      'Sie haben bereits aktive Backup-Codes. Bitte verwenden oder entfernen Sie diese, bevor Sie neue generieren.',
    backup_code_not_enabled:
      'Backup-Code ist nicht aktiviert. Bitte kontaktieren Sie Ihren Administrator um Hilfe.',
    backup_code_requires_other_mfa:
      'Für Backup-Codes muss zuerst eine andere MFA-Methode eingerichtet werden.',
    passkey_not_enabled:
      'Passkey ist nicht aktiviert. Bitte kontaktieren Sie Ihren Administrator um Hilfe.',
    passkey_already_registered:
      'Dieser Passkey ist bereits in Ihrem Konto registriert. Bitte verwenden Sie einen anderen Authentifikator.',
  },
  update_success: {
    default: {
      title: 'Aktualisiert!',
      description: 'Ihre Informationen wurden aktualisiert.',
    },
    email: {
      title: 'E-Mail aktualisiert!',
      description: 'Ihre E-Mail-Adresse wurde erfolgreich aktualisiert.',
    },
    phone: {
      title: 'Telefonnummer aktualisiert!',
      description: 'Ihre Telefonnummer wurde erfolgreich aktualisiert.',
    },
    username: {
      title: 'Benutzername geändert!',
      description: 'Ihr Benutzername wurde erfolgreich aktualisiert.',
    },
    password: {
      title: 'Passwort geändert!',
      description: 'Ihr Passwort wurde erfolgreich aktualisiert.',
    },
    totp: {
      title: 'Authenticator-App hinzugefügt!',
      description: 'Deine Authenticator-App wurde erfolgreich mit deinem Konto verknüpft.',
    },
    totp_replaced: {
      title: 'Authenticator-App ersetzt!',
      description: 'Ihre Authenticator-App wurde erfolgreich ersetzt.',
    },
    backup_code: {
      title: 'Backup-Codes generiert!',
      description:
        'Ihre Backup-Codes wurden gespeichert. Bewahren Sie sie an einem sicheren Ort auf.',
    },
    passkey: {
      title: 'Passkey hinzugefügt!',
      description: 'Ihr Passkey wurde erfolgreich mit Ihrem Konto verknüpft.',
    },
    social: {
      title: 'Soziales Konto verknüpft!',
      description: 'Ihr soziales Konto wurde erfolgreich verknüpft.',
    },
  },
  backup_code: {
    title: 'Backup-Codes',
    description:
      'Sie können einen dieser Backup-Codes verwenden, um auf Ihr Konto zuzugreifen, wenn Sie bei der 2-Faktor-Authentifizierung Probleme haben. Jeder Code kann nur einmal verwendet werden.',
    copy_hint: 'Kopieren Sie sie und bewahren Sie sie an einem sicheren Ort auf.',
    generate_new_title: 'Neue Backup-Codes generieren',
    generate_new: 'Neue Backup-Codes generieren',
  },
  passkey: {
    title: 'Passkeys',
    added: 'Hinzugefügt: {{date}}',
    last_used: 'Zuletzt verwendet: {{date}}',
    never_used: 'Nie',
    unnamed: 'Unbenannter Passkey',
    renamed: 'Passkey erfolgreich umbenannt.',
    deleted: 'Passkey erfolgreich entfernt.',
    add_another_title: 'Weiteren Passkey hinzufügen',
    add_another_description:
      'Registrieren Sie Ihren Passkey mit Geräte-Biometrie, Sicherheitsschlüsseln (z.B. YubiKey) oder anderen verfügbaren Methoden.',
    add_passkey: 'Passkey hinzufügen',
    delete_confirmation_title: 'Ihren Passkey entfernen',
    delete_confirmation_description:
      'Wenn Sie diesen Passkey entfernen, können Sie ihn nicht mehr zur Verifizierung verwenden.',
    rename_passkey: 'Passkey umbenennen',
    rename_description: 'Geben Sie einen neuen Namen für diesen Passkey ein.',
    name_this_passkey: 'Diesen Geräte-Passkey benennen',
    name_passkey_description:
      'Sie haben dieses Gerät erfolgreich für die 2-Schritt-Authentifizierung verifiziert. Passen Sie den Namen an, um ihn zu erkennen, wenn Sie mehrere Schlüssel haben.',
    name_input_label: 'Name',
  },
  sessions: {
    page_title: 'Sitzungen',
    page_description:
      'Verwalten Sie Ihre aktiven Sitzungen und autorisierte Drittanbieter-Anwendungen.',
    title: 'Sitzungen',
    current_session: 'Aktuelle Sitzung',
    signed_in_at: 'Angemeldet {{date}}',
    revoke_session: 'Abmelden',
    revoke_session_title: 'Sitzung abmelden',
    revoke_session_description:
      'Dadurch wird die Sitzung abgemeldet und alle zugehörigen Zugriffe widerrufen. Möchten Sie wirklich fortfahren?',
    no_other_sessions: 'Keine weiteren aktiven Sitzungen.',
    loading: 'Laden...',
    third_party_apps_title: 'Drittanbieter-Apps',
    no_third_party_apps: 'Keine autorisierten Drittanbieter-Anwendungen.',
    third_party_apps_load_failed:
      'Drittanbieter-Apps konnten nicht geladen werden. Bitte versuche es erneut.',
    granted_at: 'Autorisiert {{date}}',
    no_active_device_authorizations: 'Keine aktiven Geräteautorisierungen',
    organizations: 'Organisationen:',
    show_more: '{{count}} weitere anzeigen',
    show_less: 'Weniger anzeigen',
    revoke_access: 'Zugriff widerrufen',
    revoke_access_title: 'Zugriff widerrufen?',
    revoke_access_label: 'Zugriff von {{app}} auf {{organization}} widerrufen',
    revoke_access_description:
      '{{app}} verliert auf allen Geräten den Zugriff auf {{organization}}. Deine Mitgliedschaft und die Freigaben für dein persönliches Konto und andere Organisationen bleiben unverändert.',
    revoke_all: 'Alle Zugriffe widerrufen',
    revoke_all_title: 'Alle Zugriffe widerrufen?',
    revocation_incomplete:
      'Der Zugriff wurde nicht vollständig widerrufen. Bitte versuche es erneut.',
    revoke_all_description:
      '{{app}} verliert auf allen Geräten den Zugriff auf dein Konto. Alle Organisationsfreigaben für diese App werden gelöscht. Du bleibst angemeldet. Um den Zugriff wiederherzustellen, musst du die App erneut autorisieren.',
    revoke_personal_description:
      '{{app}} verliert auf allen Geräten den Zugriff auf dein Konto. Du bleibst angemeldet. Um den Zugriff wiederherzustellen, musst du die App erneut autorisieren.',
    revoke_organizations_description:
      'Alle Organisationsfreigaben für {{app}} werden gelöscht: {{organizations}}. Um den Zugriff wiederherzustellen, musst du die App erneut autorisieren.',
    token_warning: 'Bereits ausgestellte Zugriffstoken können bis zum Ablauf gültig bleiben.',
    dynamic_app: 'Dynamische App',
    client_id: 'Client-ID: {{clientId}}',
    revoke_grant: 'Entfernen',
    revoke_grant_title: 'Drittanbieter-App-Zugriff entfernen',
    revoke_grant_description:
      'Dadurch wird der dieser Anwendung gewährte Zugriff widerrufen. Bereits ausgestellte Zugriffstokens können bis zu ihrem Ablauf gültig bleiben. Möchten Sie wirklich fortfahren?',
    revoke_grant_failed:
      'Einige Berechtigungen konnten nicht widerrufen werden. Bitte versuchen Sie es erneut.',
  },
};

export default Object.freeze(account_center);
/* eslint-enable max-lines */
