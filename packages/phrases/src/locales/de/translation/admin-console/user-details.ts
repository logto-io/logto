const user_details = {
  page_title: 'Benutzerdetails',
  back_to_users: 'Zurück zur Benutzerverwaltung',
  created_title: 'Der Benutzer wurde erfolgreich erstellt',
  created_guide: 'Hier sind die Informationen, um dem Benutzer bei der Anmeldung zu helfen.',
  created_email: 'E-Mail-Adresse:',
  created_phone: 'Telefonnummer:',
  created_username: 'Benutzername:',
  created_password: 'Passwort:',
  menu_delete: 'Löschen',
  delete_description:
    'Diese Aktion kann nicht rückgängig gemacht werden. Der Benutzer wird permanent gelöscht.',
  deleted: 'Der Benutzer wurde erfolgreich gelöscht',
  reset_password: {
    reset_title: 'Willst du das Passwort wirklich zurücksetzen?',
    generate_title: 'Möchten Sie wirklich ein Passwort generieren?',
    content:
      'Diese Aktion kann nicht rückgängig gemacht werden. Das Anmeldeinformationen werden zurückgesetzt.',
    reset_complete: 'Der Benutzer wurde erfolgreich zurückgesetzt',
    generate_complete: 'Das Passwort wurde generiert',
    new_password: 'Neues Passwort:',
    password: 'Passwort:',
  },
  expire_password: {
    button: 'Ablaufen lassen',
    title: 'Sind Sie sicher, dass dieses Passwort ablaufen soll?',
    content:
      'Der Benutzer wird aufgefordert, sein Passwort beim nächsten Login zurückzusetzen. Diese Aktion kann nicht rückgängig gemacht werden.',
    success: 'Das Passwort des Benutzers wurde als abgelaufen markiert.',
    not_enabled_tooltip: 'Die Passwort-Ablaufrichtlinie ist nicht aktiviert.',
  },
  tab_settings: 'Einstellungen',
  tab_roles: 'Benutzerrollen',
  tab_logs: 'Benutzer-Logs',
  tab_organizations: 'Organisationen',
  authentication: 'Authentifizierung',
  authentication_description:
    'Jeder Benutzer hat ein Profil mit allen Benutzerinformationen. Es besteht aus Basisdaten, sozialen Identitäten und benutzerdefinierten Daten.',
  user_profile: 'Benutzerprofil',
  field_email: 'E-Mail-Adresse',
  field_phone: 'Telefonnummer',
  field_username: 'Benutzername',
  field_password: 'Passwort',
  field_name: 'Name',
  field_avatar: 'Profilbild URL',
  field_avatar_placeholder: 'https://dein.cdn.domain/profilbild.png',
  field_custom_data: 'Benutzerdefinierte Daten',
  field_custom_data_tip:
    'Zusätzliche Benutzerinformationen, die nicht in den vordefinierten Benutzereigenschaften aufgeführt sind, wie z. B. die vom Benutzer bevorzugte Farbe und Sprache.',
  field_profile: 'Profil',
  field_profile_tip:
    'Zusätzliche OpenID Connect-Ansprüche, die nicht in den Benutzereigenschaften enthalten sind. Beachten Sie, dass alle unbekannten Eigenschaften entfernt werden. Weitere Informationen finden Sie in der <a>Profil-Eigenschaftsreferenz</a>.',
  field_connectors: 'Soziale Verbindungen',
  field_sso_connectors: 'Unternehmensverbindungen',
  custom_data_invalid: 'Benutzerdefinierte Daten müssen ein gültiges JSON-Objekt sein.',
  profile_invalid: 'Profil muss ein gültiges JSON-Objekt sein',
  password_already_set: 'Passwort bereits gesetzt',
  no_password_set: 'Kein Passwort gesetzt',
  connectors: {
    connectors: 'Verbindungen',
    user_id: 'Benutzer ID',
    remove: 'Löschen',
    connected: 'Dieser Benutzer ist mit mehreren sozialen Verbindern verbunden.',
    not_connected: 'Der Benutzer ist nicht mit einem sozialen Verbindungsgerät verbunden',
    deletion_confirmation:
      'Sie entfernen die bestehende Identität <name/>. Möchten Sie den Vorgang wirklich fortsetzen?',
  },
  sso_connectors: {
    connectors: 'Verbindungen',
    enterprise_id: 'Unternehmens-ID',
    connected:
      'Dieser Benutzer ist mit mehreren Enterprise-Identitätsanbietern für Single Sign-On verbunden.',
    not_connected:
      'Der Benutzer ist nicht mit einem Unternehmensidentitätsanbieter für Single Sign-On verbunden.',
  },
  mfa: {
    field_name: 'Zwei-Faktor-Authentifizierung',
    require_mfa: 'MFA-Einrichtung erforderlich',
    require_mfa_description:
      'Dieser Benutzer muss mindestens einen MFA-Faktor einrichten, bevor er die Anmeldung abschließen kann. Die Einrichtung kann nicht übersprungen werden.',
    field_description: 'Dieser Benutzer hat 2-Stufen-Authentifizierungsfaktoren aktiviert.',
    name_column: 'Zwei-Faktor',
    implicit_factor_tip:
      'Dieser Benutzer hat eine verifizierte E-Mail-Adresse oder Telefonnummer, daher zählt sie für die 2-Schritt-Verifizierung, ohne eingerichtet zu sein. Um nur Benutzer zu berücksichtigen, die sie eingerichtet haben, ändern Sie "2-Schritt-Verifizierung per E-Mail/SMS" auf der Seite für die Multi-Faktor-Authentifizierung.',
    not_counted_factor_tip:
      'Dieser Faktor zählt nicht für die 2-Schritt-Verifizierung, weil der Benutzer keine passende primäre E-Mail-Adresse oder Telefonnummer hat oder der Faktor auf der Seite für die Multi-Faktor-Authentifizierung deaktiviert ist. Sie können ihn entfernen.',
    field_description_empty:
      'Dieser Benutzer hat keine zweistufigen Authentifizierungsfaktoren aktiviert.',
    deletion_confirmation:
      'Sie entfernen die bestehende <name/> für die Zwei-Faktor-Authentifizierung. Sind Sie sicher, dass Sie fortfahren möchten?',
  },
  passkey: {
    field_name: 'Passkeys',
    field_description_empty: 'Dieser Benutzer hat die Passkey-Anmeldung nicht aktiviert.',
    deletion_confirmation:
      'Sie entfernen den vorhandenen <name/> für die Passkey-Anmeldung. Sind Sie sicher, dass Sie fortfahren möchten?',
  },
  suspended: 'Gesperrt',
  suspend_user: 'Benutzer sperren',
  suspend_user_reminder:
    'Sind Sie sicher, dass Sie diesen Benutzer sperren möchten? Der Benutzer kann sich nicht bei Ihrer App anmelden und kann nach Ablauf des aktuellen Tokens kein neues Zugriffstoken mehr erhalten. Außerdem schlagen alle API-Anforderungen von diesem Benutzer fehl.',
  suspend_action: 'Sperren',
  user_suspended: 'Benutzer wurde gesperrt.',
  reactivate_user: 'Benutzer entsperren',
  reactivate_user_reminder:
    'Sind Sie sicher, dass Sie diesen Benutzer wieder aktivieren möchten? Dadurch werden alle Anmeldeversuche für diesen Benutzer ermöglicht.',
  reactivate_action: 'Aktivieren',
  user_reactivated: 'Benutzer wurde aktiviert.',
  unlock_user: 'Benutzer entsperren',
  unlock_user_reminder:
    'Möchten Sie diesen Benutzer wirklich entsperren? Dadurch werden alle Sperren entfernt, die durch fehlgeschlagene Anmelde- und Sicherheitsüberprüfungsversuche entstanden sind. Entsperren Sie nur manuell, wenn Sie die Identität des Benutzers bestätigt und sichergestellt haben, dass keine unbefugten Zugriffsversuche vorliegen.',
  unlock_action: 'Entsperren',
  user_unlocked: 'Der Benutzer wurde entsperrt.',
  roles: {
    name_column: 'Benutzerrolle',
    description_column: 'Beschreibung',
    assign_button: 'Rollen zuweisen',
    delete_description:
      'Diese Aktion entfernt diese Rolle von diesem Benutzer. Die Rolle selbst bleibt erhalten, aber sie wird nicht mehr mit diesem Benutzer verknüpft sein.',
    deleted: '{{name}} wurde erfolgreich von diesem Benutzer entfernt.',
    assign_title: 'Rollen zuweisen zu {{name}}',
    assign_subtitle:
      'Finden Sie die passenden Benutzerrollen, indem Sie nach Name, Beschreibung oder Rollen-ID suchen.',
    assign_role_field: 'Rollen zuweisen',
    role_search_placeholder: 'Nach Rollennamen suchen',
    added_text: '{{value, number}} hinzugefügt',
    assigned_user_count: '{{value, number}} Benutzer',
    confirm_assign: 'Rollen zuweisen',
    role_assigned: 'Rolle(n) erfolgreich zugewiesen',
    search: 'Nach Rollennamen, Beschreibung oder ID suchen',
    empty: 'Keine Rolle verfügbar',
  },
  warning_no_sign_in_identifier:
    'Der Benutzer muss mindestens einen der Anmelde-Identifikatoren (Benutzername, E-Mail, Telefonnummer oder soziales Konto) haben, um sich anzumelden. Sind Sie sicher, dass Sie fortfahren möchten?',
  personal_access_tokens: {
    title: 'Persönliches Zugriffstoken',
    title_other: 'Persönliche Zugriffstokens',
    title_short: 'Token',
    empty: 'Der Benutzer hat keine persönlichen Zugriffstokens.',
    create: 'Neues Token erstellen',
    tip: 'Persönliche Zugriffstokens (PATs) bieten eine sichere Möglichkeit, Nutzern Zugriffstokens zu gewähren, ohne ihre Anmeldedaten und interaktive Anmeldung zu nutzen. Dies ist nützlich für CI/CD, Skripte oder Anwendungen, die programmatisch auf Ressourcen zugreifen müssen.',
    value: 'Wert',
    created_at: 'Erstellt am',
    expires_at: 'Läuft ab am',
    never: 'Niemals',
    create_new_token: 'Neues Token erstellen',
    delete_confirmation:
      'Diese Aktion kann nicht rückgängig gemacht werden. Sind Sie sicher, dass Sie dieses Token löschen möchten?',
    expired: 'Abgelaufen',
    expired_tooltip: 'Dieses Token ist am {{date}} abgelaufen.',
    create_modal: {
      title: 'Persönliches Zugriffstoken erstellen',
      expiration: 'Ablauf',
      expiration_description: 'Das Token läuft am {{date}} ab.',
      expiration_description_never:
        'Das Token läuft nie ab. Wir empfehlen, ein Ablaufdatum für verbesserte Sicherheit festzulegen.',
      days: '{{count}} Tag',
      days_other: '{{count}} Tage',
      created: 'Das Token {{name}} wurde erfolgreich erstellt.',
    },
    edit_modal: {
      title: 'Persönliches Zugriffstoken bearbeiten',
      edited: 'Das Token {{name}} wurde erfolgreich bearbeitet.',
    },
  },
  sessions: {
    title: 'Sitzungen',
    description:
      'Verwalte Sitzungen, die vom Logto Authorization Server aufrechterhalten werden. Das Widerrufen einer Logto-Sitzung hier verhindert die automatische Zustimmung bei zukünftigen Autorisierungsanfragen.',
    field_name: 'Sitzungen',
    multiple_signed_in: 'Dieser Benutzer hat sich an mehreren Geräten oder Browsern angemeldet.',
    not_found:
      'Keine aktiven Logto-Sitzungen gefunden. Der Benutzer ist derzeit auf keinem Gerät angemeldet.',
    name_column: 'Name',
    session_id_column: 'Sitzungs-ID',
    location_column: 'Standort',
    browser_on_os: '{{browser}} unter {{os}}',
    user: 'Benutzer',
    applications: 'Anwendungen',
    signed_in_at: 'Zuletzt angemeldet',
    ip: 'IP-Adresse',
    browser_name: 'Browsername',
    os_name: 'Betriebssystemname',
    device_model: 'Gerätemodell',
    revoke_session: 'Sitzung widerrufen',
    revoke_session_confirmation:
      'Wenn Sie diese Sitzung entfernen, müssen sich Benutzer erneut authentifizieren.',
  },
  third_party_apps: {
    title: 'Drittanbieter-Apps',
    description:
      'Verwende Logto als Identitätsanbieter, um Drittanbieter-Apps zu autorisieren. Zeige die Apps an und verwalte sie, denen dieser Benutzer Zugriff gewährt hat.',
    field_name: 'Autorisierte Drittanbieter-Apps',
    multiple_authorized: 'Dieser Benutzer hat mehrere Drittanbieter-Apps und -Dienste autorisiert.',
    not_authorized: 'Dieser Benutzer hat noch keine Drittanbieter-Apps oder -Dienste autorisiert.',
    name_column: 'Name',
    app_id_column: 'App-ID',
    access_created_at_column: 'Zugriff erstellt am',
    revoke_access_title: 'Zugriff widerrufen?',
    revoke_access_description:
      'Dadurch wird der Zugriff der App auf das Konto dieses Benutzers auf allen Geräten widerrufen. Der Benutzer muss die App erneut autorisieren, um den Zugriff wiederherzustellen. Bereits ausgestellte Zugriffstokens können bis zu ihrem Ablauf gültig bleiben.',
    organizations: 'Organisationen',
    show_more: '{{count}} weitere anzeigen',
    show_less: 'Weniger anzeigen',
    disconnect: 'Trennen',
    disconnect_title: '{{organization}} von {{app}} trennen?',
    disconnect_description:
      'Damit wird nur die Freigabe von {{user}} für den Zugriff von {{app}} auf {{organization}} widerrufen. Mitgliedschaft und andere Freigaben bleiben unverändert.',
    revoke_all: 'Alle Zugriffe widerrufen',
    revoke_all_title: 'Alle Zugriffe für {{app}} widerrufen?',
    revoke_all_description:
      '{{app}} verliert auf allen Geräten den Zugriff auf das Konto von {{user}}. Alle Organisationsfreigaben für diese App werden gelöscht. {{user}} muss die App erneut autorisieren.',
    revoke_organizations_description:
      'Alle gespeicherten Organisationsfreigaben von {{user}} für {{app}} werden gelöscht: {{organizations}}.',
    token_warning: 'Bereits ausgestellte Zugriffstoken können bis zum Ablauf gültig bleiben.',
    retry_title: 'Verbleibende Gerätezugriffe für {{app}} widerrufen?',
    disconnect_failed: '{{organization}} konnte nicht von {{app}} getrennt werden.',
    clear_failed:
      'Organisationsfreigaben konnten nicht gelöscht werden. Keine Gerätezugriffe wurden widerrufen.',
    grants_failed:
      '{{count}} Gerätefreigabe für {{app}} konnte nicht widerrufen werden. Versuche es erneut.',
    grants_failed_other:
      '{{count}} Gerätefreigaben für {{app}} konnten nicht widerrufen werden. Versuche es erneut.',
    access_changed: 'Die Freigaben haben sich geändert. Prüfe sie vor dem Widerruf.',
    refresh_failed: 'Die Liste der autorisierten Apps konnte nicht aktualisiert werden.',
    refresh_list: 'Liste aktualisieren',
    cleanup_failed:
      'Eine Freigabe für {{app}} wurde widerrufen, aber die Sitzungsdaten wurden nur teilweise bereinigt.',
  },
  connections: {
    title: 'Verbindung',
    description:
      'Der Benutzer verknüpft Drittanbieterkonten für die Anmeldung über soziale Netzwerke, Enterprise SSO oder den Zugriff auf Ressourcen.',
    token_status_column: 'Token-Status',
    token_status: {
      active: 'Aktiv',
      expired: 'Abgelaufen',
      inactive: 'Inaktiv',
      not_applicable: 'Nicht zutreffend',
      available: 'Verfügbar',
      not_available: 'Nicht verfügbar',
    },
  },
};

export default Object.freeze(user_details);
