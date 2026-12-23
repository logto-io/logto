import concurrent_device_limit from './concurrent-device-limit.js';

const application_details = {
  page_title: 'Anwendungsdaten',
  back_to_applications: 'Zurück zu Anwendungen',
  check_guide: 'Zur Anleitung',
  settings: 'Einstellungen',
  settings_description:
    'Eine Anwendung ist eine registrierte Software oder ein Dienst, der auf Benutzerinformationen zugreifen oder im Namen eines Nutzers agieren kann. Anwendungen helfen Logto dabei, zu erkennen, wer was anfordert, und kümmern sich um Anmeldung und Berechtigungen. Füllen Sie die erforderlichen Felder für die Authentifizierung aus.',
  integration: 'Integration',
  integration_description:
    'Implementieren Sie sichere Worker von Logto, die von Cloudflares Edge-Netzwerk betrieben werden, für eine erstklassige Leistung und weltweite 0ms-Cold-Starts.',
  service_configuration: 'Dienstkonfiguration',
  service_configuration_description:
    'Führen Sie die erforderlichen Konfigurationen in Ihrem Dienst durch.',
  session: 'Sitzung',
  endpoints_and_credentials: 'Endpunkte & Anmeldeinformationen',
  endpoints_and_credentials_description:
    'Verwenden Sie die folgenden Endpunkte und Anmeldeinformationen, um die OIDC-Verbindung in Ihrer Anwendung einzurichten.',
  refresh_token_settings: 'Auffrischungstoken',
  refresh_token_settings_description:
    'Verwalten Sie die Auffrischungstoken-Regeln für diese Anwendung.',
  provider_token_access: {
    token_storage: 'Tokenspeicherung',
    storage_unavailable: 'Nicht verfügbar',
    title: 'Zugriff auf Anbieter-Tokens',
    description:
      'Wählen Sie die Social-Konnektoren aus, über die diese App Zugriffstokens von Benutzern abrufen darf. Mit den in Secret Vault gespeicherten Tokens kann die App die API des Anbieters im Namen der Benutzer aufrufen, auch nachdem sie sich von Logto abgemeldet haben.',
    setup_guide: 'Zugriff auf Anbieter-Tokens einrichten',
    empty: 'Fügen Sie zuerst einen Social-Konnektor hinzu, der die Tokenspeicherung unterstützt.',
    confirm_grant:
      'Darf {{app}} gespeicherte Zugriffstokens für alle über den Konnektor {{connector}} verknüpften Benutzer abrufen?',
    confirm_revoke:
      'Soll {{app}} keine Zugriffstokens mehr über den Konnektor {{connector}} abrufen können? Bereits abgerufene Tokens können gültig bleiben, bis sie ablaufen oder der Anbieter sie widerruft.',
  },
  machine_logs: 'Maschinenprotokolle',
  application_name: 'Anwendungsname',
  application_name_placeholder: 'Meine App',
  description: 'Beschreibung',
  description_placeholder: 'Gib eine Beschreibung ein',
  config_endpoint: 'OpenID Provider Konfigurations-Endpunkt',
  issuer_endpoint: 'Issuer-Endpunkt',
  jwks_uri: 'JWKS-URI',
  authorization_endpoint: 'Autorisierungs-Endpoint',
  authorization_endpoint_tip:
    'Der Endpunkt, der für die Authentifizierung und <a>Authorisierung</a> über OpenID Connect verwendet wird.',
  show_endpoint_details: 'Endpunktdetails anzeigen',
  hide_endpoint_details: 'Endpunktdetails ausblenden',
  logto_endpoint: 'Logto-Endpunkt',
  application_id: 'App-ID',
  application_id_tip:
    'Die eindeutige Anwendungs-ID, die normalerweise von Logto generiert wird. Steht auch für "<a>client_id</a>" in OpenID Connect.',
  application_secret: 'App-Geheimnis',
  application_secret_other: 'App-Geheimnisse',
  redirect_uri: 'Umleitungs-URI',
  redirect_uris: 'Umleitungs-URIs',
  redirect_uri_placeholder: 'https://deine.website.de/app',
  redirect_uri_placeholder_native: 'io.logto://callback',
  redirect_uri_tip:
    'URI, zu dem der Benutzer nach der Anmeldung (egal ob erfolgreich oder nicht) weitergeleitet wird. Siehe OpenID Connect <a>AuthRequest</a> für weitere Informationen.',
  mixed_redirect_uri_warning:
    'Dein Anwendungstyp ist nicht mit mindestens einer der Umleitungs-URIs kompatibel. Es folgt nicht den bewährten Methoden und wir empfehlen dringend, die Umleitungs-URIs konsistent zu halten.',
  wildcard_redirect_uri_warning:
    'Wildcard-Umleitungs-URIs sind kein Standard-OIDC und können die Angriffsfläche vergrößern. Verwende sie mit Vorsicht und bevorzuge exakte Umleitungs-URIs, wann immer möglich.',
  post_sign_out_redirect_uri: 'Umleitungs-URI nach Abmeldung',
  post_sign_out_redirect_uris: 'Umleitungs-URIs nach Abmeldung',
  post_sign_out_redirect_uri_placeholder: 'https://deine.website.de/home',
  post_sign_out_redirect_uri_tip:
    'URI, zu dem der Benutzer nach dem Abmelden weitergeleitet wird (optional). Hat bei einigen Anwendungstypen keine Auswirkungen.',
  cors_allowed_origins: 'CORS-erlaubte Ursprünge',
  cors_allowed_origins_placeholder: 'https://deine.website.de',
  cors_allowed_origins_tip:
    'Standardmäßig sind alle Ursprünge für Umleitungs-URIs zugelassen. In der Regel ist dieses Feld nicht erforderlich. Siehe die <a>MDN-Dokumentation</a> für detaillierte Informationen.',
  token_endpoint: 'Token-Endpunkt',
  user_info_endpoint: 'Benutzerinformations-Endpunkt',
  enable_admin_access: 'Admin-Zugriff aktivieren',
  enable_admin_access_label:
    'Aktivieren oder deaktivieren Sie den Zugriff auf die Management-API. Bei Aktivierung können Zugriffstoken verwendet werden, um die Management-API im Namen der Anwendung aufzurufen.',
  always_issue_refresh_token: 'Immer das Auffrischungstoken ausgeben',
  always_issue_refresh_token_label:
    'Durch Aktivierung dieser Konfiguration kann Logto immer Auffrischungstoken ausgeben, unabhängig davon, ob "prompt=consent" in der Authentifizierungsanforderung angegeben ist. Diese Praxis wird jedoch nur empfohlen, wenn es notwendig ist, da sie nicht mit OpenID Connect kompatibel ist und möglicherweise Probleme verursachen kann.',
  refresh_token_ttl: 'Ablaufzeit des Auffrischungstokens in Tagen',
  refresh_token_ttl_tip:
    'Die Zeitdauer, für die ein Auffrischungstoken verwendet werden kann, um neue Zugriffstoken anzufordern, bevor es abläuft und ungültig wird. Tokenanfragen verlängern die Ablaufzeit des Auffrischungstokens auf diesen Wert.',
  grant_ttl: 'Grant-Gültigkeitsdauer (TTL) in Tagen',
  grant_ttl_tip:
    'Die maximale Dauer, für die eine Benutzerautorisierungs-Grant für diese Anwendung gültig bleibt, selbst wenn die Rotation von Auffrischungstoken aktiviert ist. Gilt nur für neue Grants – eine Verkürzung verkürzt oder widerruft keine bestehenden Grants. Die effektive Lebensdauer eines Auffrischungstokens wird durch das zuerst eintretende Ereignis begrenzt: Grant-TTL, Auffrischungstoken-TTL, Sitzungsbindung oder expliziter Widerruf. Die Grant-TTL erzwingt keine periodische interaktive erneute Authentifizierung, solange eine aktive Browser-OIDC-Sitzung besteht.',
  grant_ttl_greater_than_refresh_token_ttl_spa:
    'Bei Single-Page-Anwendungen verlängert die Rotation von Auffrischungstoken die Ablaufzeit nicht, sodass Auffrischungstoken weiterhin nach der Auffrischungstoken-TTL ablaufen.',
  grant_ttl_greater_than_refresh_token_ttl_no_rotation:
    'Bei deaktivierter Rotation von Auffrischungstoken werden Auffrischungstoken nicht erneuert und laufen weiterhin nach der Auffrischungstoken-TTL ab.',
  grant_ttl_less_than_refresh_token_ttl:
    'Auffrischungstoken können nach Ablauf des Grants nicht mehr verwendet werden, sodass die effektive Lebensdauer durch die Grant-TTL begrenzt wird.',
  rotate_refresh_token: 'Auffrischungstoken drehen',
  rotate_refresh_token_label:
    'Wenn diese Option aktiviert ist, wird Logto ein neues Auffrischungstoken für Tokenanfragen ausgeben, wenn 70% der ursprünglichen Zeit bis zum Ablauf (TTL) verstrichen sind oder bestimmte Bedingungen erfüllt sind. <a>Erfahren Sie mehr</a>',
  rotate_refresh_token_label_for_public_clients:
    'Wenn aktiviert, wird Logto für jede Tokenanfrage ein neues Auffrischungstoken ausstellen. <a>Erfahren Sie mehr</a>',
  backchannel_logout: 'Backchannel-Logout',
  backchannel_logout_description:
    'Konfigurieren Sie den OpenID Connect-Backchannel-Logout-Endpunkt und ob eine Sitzung für diese Anwendung erforderlich ist.',
  backchannel_logout_uri: 'Backchannel-Logout-URI',
  backchannel_logout_uri_session_required: 'Ist eine Sitzung erforderlich?',
  backchannel_logout_uri_session_required_description:
    'Wenn aktiviert, erfordert der RP, dass ein `sid`- (Sitzungs-ID) Anspruch im Logout-Token enthalten ist, um die RP-Sitzung mit dem OP zu identifizieren, wenn die `backchannel_logout_uri` verwendet wird.',
  token_exchange: 'Token-Austausch',
  token_exchange_description:
    'Verwalten Sie die Token-Austausch-Einstellungen für diese Anwendung.',
  allow_token_exchange: 'Token-Austausch zulassen',
  allow_token_exchange_description:
    'Erlauben Sie dieser Anwendung, Token-Austausch-Anfragen zu initiieren. Dies ist erforderlich für <impersonationLink>Benutzer-Impersonation</impersonationLink> und <patLink>persönliche Zugriffstoken</patLink>.',
  allow_token_exchange_public_client_warning:
    'Das Aktivieren des Token-Austauschs für öffentliche Clients (Single-Page-App / native App) wird nicht empfohlen. Öffentliche Clients können Anmeldeinformationen nicht sicher speichern, was Ihre Anwendung Risiken der Token-Impersonation aussetzen kann.',
  device_flow_tag: 'Gerätefluss',
  device_flow_notification:
    'Diese App aktiviert den OAuth 2.0 Device Authorization Flow für eingabebeschränkte Geräte oder kopflose Apps (z. B. Fernseher, CLI). Benutzer schließen die Anmeldung auf einem separaten Gerät ab, indem sie einen Gerätecode eingeben oder einen QR-Code scannen. <a>Mehr erfahren</a>',
  device_flow_try_demo: 'Demo ausprobieren',
  delete_description:
    'Diese Aktion ist nicht umkehrbar. Die Anwendung wird dauerhaft gelöscht. Bitte geben Sie den Anwendungsnamen <span>{{name}}</span> zur Bestätigung ein.',
  enter_your_application_name: 'Geben Sie einen Anwendungsnamen ein',
  application_deleted: 'Anwendung {{name}} wurde erfolgreich gelöscht',
  redirect_uri_required: 'Geben Sie mindestens eine Umleitungs-URI an',
  app_domain_description_1:
    'Nutzen Sie Ihre Domain mit {{domain}} von Logto, die dauerhaft gültig ist.',
  app_domain_description_2:
    'Nutzen Sie Ihre Domain <domain>{{domain}}</domain> die dauerhaft gültig ist.',
  custom_rules: 'Benutzerdefinierte Authentifizierungsregeln',
  custom_rules_placeholder: '^/(admin|privacy)/.+$',
  custom_rules_description:
    'Legen Sie Regeln mit regulären Ausdrücken für authentifizierungsbedürftige Routen fest. Standardmäßig: Vollständiger Schutz der Website, wenn nichts angegeben ist.',
  authentication_routes: 'Authentifizierungsrouten',
  custom_rules_tip:
    "Hier sind zwei Szenarien:<ol><li>Um nur die Routen '/admin' und '/privacy' mit Authentifizierung zu schützen: ^/(admin|privacy)/.*</li><li>Um JPG-Bilder von der Authentifizierung auszuschließen: ^(?!.*\\.jpg$).*$</li></ol>",
  authentication_routes_description:
    'Leiten Sie Ihren Authentifizierungsbutton mit den angegebenen Routen weiter. Hinweis: Diese Routen sind unersetzbar.',
  protect_origin_server: 'Schützen Sie Ihren Herkunftsserver',
  protect_origin_server_description:
    'Stellen Sie sicher, dass Ihr Herkunftsserver vor direktem Zugriff geschützt ist. Beachten Sie die Anleitung für weitere <a>detaillierte Anweisungen</a>.',
  third_party_settings_description:
    'Integrieren Sie Drittanwendungen mit Logto als Ihren Identity Provider (IdP) unter Verwendung von OIDC / OAuth 2.0, mit einem Einwilligungsbildschirm für die Benutzerautorisierung.',
  session_duration: 'Sitzungsdauer (Tage)',
  try_it: 'Probieren Sie es aus',
  no_organization_placeholder: 'Keine Organisation gefunden. <a>Zu den Organisationen</a>',
  field_custom_data: 'Benutzerdefinierte Daten',
  field_custom_data_tip:
    'Zusätzliche benutzerdefinierte Anwendungsinformationen, die nicht in den vordefinierten Anwendungseigenschaften aufgeführt sind, wie z. B. geschäftsspezifische Einstellungen und Konfigurationen.',
  custom_data_invalid: 'Benutzerdefinierte Daten müssen ein gültiges JSON-Objekt sein',
  access_control: {
    name: 'Regeln',
    title: 'Zugriffskontrolle',
    description: 'Passen Sie Ihre Regeln für die App-level-Zugriffskontrolle an.',
    enable: 'App-level-Zugriffskontrolle aktivieren',
    enable_description:
      'Aktivieren Sie granulare Zugriffskontrolle, um einzuschränken, welche Benutzer auf diese Anwendung zugreifen können. Wenn deaktiviert, können alle registrierten Benutzer im System darauf zugreifen.',
    enable_without_rules_notice:
      'Fügen Sie mindestens eine Zugriffsregel hinzu, bevor Sie die Zugriffskontrolle aktivieren.',
    load_error: 'Zugriffsregeln konnten nicht geladen werden.',
    custom_allow_rules: 'Benutzerdefinierte Erlaubnisregeln',
    custom_allow_rules_description:
      'Erstellen Sie Regeln, damit Benutzer mit bestimmten Attributen automatisch zugreifen können. Bei Aktivierung ist mindestens eine Regel erforderlich.',
    rules: 'Zugriffsregeln',
    add_rules: 'Regeln hinzufügen',
    rules_description:
      'Benutzer können auf diese App zugreifen, wenn sie einer der konfigurierten Regeln entsprechen.',
    empty_rules_description: 'Es sind noch keine Regeln konfiguriert.',
    delete_rule_confirmation: 'Möchten Sie diese Regel wirklich entfernen?',
    rule_table_rules: 'Regeln',
    rule_table_description: 'Beschreibung',
    rule_table_users: 'Benutzer',
    rule_table_members: 'Mitglieder',
    rule_table_user_id: 'Benutzer-ID',
    rule_count: '{{count}} Regel',
    rule_count_other: '{{count}} Regeln',
    rule_users: 'Benutzer',
    rule_users_description: 'Bestimmte Benutzer können auf diese App zugreifen.',
    rule_roles: 'Rollen',
    rule_user_roles: 'Benutzerrollen',
    rule_user_roles_description:
      'Benutzer mit ausgewählten Benutzerrollen können auf diese App zugreifen.',
    rule_organizations: 'Organisationen',
    rule_organizations_description:
      'Alle aktuellen und zukünftigen Mitglieder der ausgewählten Organisationen können auf diese App zugreifen.',
    rule_organization_roles: 'Organisationsrollen',
    rule_organization_roles_description:
      'Mitglieder mit ausgewählten Organisationsrollen in ausgewählten Organisationen können auf diese App zugreifen.',
  },
  branding: {
    name: 'Branding',
    description:
      'Passen Sie den Anzeigenamen und das Logo Ihrer Anwendung auf dem Einwilligungsbildschirm an.',
    description_third_party:
      'Passen Sie den Anzeigenamen und das Logo Ihrer Anwendung auf dem Einwilligungsbildschirm an.',
    app_logo: 'App-Logo',
    app_level_sie: 'Anmeldeerfahrung auf App-Ebene',
    app_level_sie_switch:
      'Aktivieren Sie die Anmeldeerfahrung auf App-Ebene und richten Sie app-spezifisches Branding ein. Wenn deaktiviert, wird die Omni-Anmeldeerfahrung verwendet.',
    app_level_sie_switch_with_terms:
      'Aktivieren Sie die Anmeldeerfahrung auf App-Ebene, um Branding und Bedingungen für diese App anzupassen. Wenn deaktiviert, wird die Omni-Anmeldeerfahrung verwendet.',
    app_level_sie_no_overrides:
      'Passen Sie unten mindestens eine Einstellung an, um zu speichern. Um die Omni-Anmeldeerfahrung zu verwenden, deaktivieren Sie diesen Schalter.',
    more_info: 'Mehr Infos',
    more_info_description:
      'Bieten Sie den Benutzern auf dem Einwilligungsbildschirm weitere Informationen über Ihre Anwendung.',
    display_name: 'Anzeigenamen',
    application_logo: 'Anwendungslogo',
    application_logo_dark: 'Anwendungslogo (dunkel)',
    brand_color: 'Markenfarbe',
    brand_color_dark: 'Markenfarbe (dunkel)',
    terms_of_use_url: 'URL der Anwendungsbedingungen',
    privacy_policy_url: 'URL der Anwendungsdatenschutzbestimmungen',
    terms_and_privacy: 'Bedingungen & Datenschutz',
    terms_and_privacy_description:
      'Passen Sie die Links zu den Nutzungsbedingungen und der Datenschutzrichtlinie für diese App an. Wenn Sie die Felder leer lassen, werden die Einstellungen der Omni-Anmeldeerfahrung verwendet.',
    use_omni_agree_to_terms_policy: 'Einstellung der Omni-Anmeldeerfahrung verwenden',
    agree_to_terms_policy_description:
      'Diese Richtlinie gilt nur, wenn die Anmelde- oder Registrierungsseite dieser App angezeigt wird. Benutzer mit einer bestehenden Sitzung werden möglicherweise ohne erneute Aufforderung zur Zustimmung angemeldet.',
  },
  permissions: {
    name: 'Berechtigungen',
    description:
      'Wählen Sie die Berechtigungen aus, die die Drittanbieteranwendung für die Benutzerautorisierung zum Zugriff auf bestimmte Datentypen benötigt.',
    user_permissions: 'Persönliche Benutzerdaten',
    organization_permissions: 'Zugriff auf Organisation',
    table_name: 'Berechtigungen erteilen',
    field_name: 'Berechtigung',
    field_description: 'Erscheint auf dem Einwilligungsbildschirm',
    delete_text: 'Berechtigung entfernen',
    permission_delete_confirm:
      'Diese Aktion hebt die der Drittanbieter-App erteilten Berechtigungen auf, was sie daran hindert, Benutzerberechtigung für bestimmte Datentypen anzufragen. Sind Sie sicher, dass Sie fortfahren möchten?',
    permissions_assignment_description:
      'Wählen Sie die Berechtigungen aus, die die Drittanbieteranwendung für die Benutzerautorisierung zum Zugriff auf bestimmte Datentypen benötigt.',
    user_profile: 'Benutzerdaten',
    api_permissions: 'API-Berechtigungen',
    organization: 'Organisationsberechtigungen',
    user_permissions_assignment_form_title:
      'Fügen Sie die Berechtigungen für das Benutzerprofil hinzu',
    organization_permissions_assignment_form_title:
      'Fügen Sie die Organisationsberechtigungen hinzu',
    api_resource_permissions_assignment_form_title:
      'Fügen Sie die Berechtigungen für die API-Ressource hinzu',
    user_data_permission_description_tips:
      'Sie können die Beschreibung der Berechtigungen für personenbezogene Benutzerdaten über "Anmeldeerfahrung > Inhalt > Sprache verwalten" ändern.',
    permission_description_tips:
      'Wenn Logto als Identitätsanbieter (IdP) für die Authentifizierung in Drittanbieter-Apps verwendet wird und Benutzer um Autorisierung gebeten werden, erscheint diese Beschreibung auf dem Einwilligungsbildschirm.',
    user_title: 'Benutzer',
    user_description:
      'Wählen Sie die Berechtigungen aus, die von der Drittanbieter-App für den Zugriff auf bestimmte Benutzerdaten angefordert werden.',
    grant_user_level_permissions: 'Berechtigungen für Benutzerdaten erteilen',
    organization_title: 'Organisation',
    organization_description:
      'Wählen Sie die Berechtigungen aus, die von der Drittanbieter-App für den Zugriff auf bestimmte Organisationsdaten angefordert werden.',
    grant_organization_level_permissions: 'Berechtigungen für Organisationdaten erteilen',
    oidc_title: 'OIDC',
    oidc_description:
      'Kern-OIDC-Berechtigungen werden automatisch für Ihre App konfiguriert. Diese Scopes sind für die Authentifizierung erforderlich und werden nicht auf dem Einwilligungsbildschirm angezeigt.',
    default_oidc_permissions: 'Standard-OIDC-Berechtigungen',
    permission_column: 'Berechtigung',
    guide_column: 'Anleitung',
    openid_permission: 'openid',
    openid_permission_guide:
      "Optional für den Zugriff auf OAuth-Ressourcen.\nErforderlich für die OIDC-Authentifizierung. Gewährt Zugriff auf ein ID-Token und ermöglicht den Zugriff auf den 'userinfo_endpoint'.",
    offline_access_permission: 'offline_access',
    offline_access_permission_guide:
      'Optional. Ruft Refresh-Tokens für langfristigen Zugriff oder Hintergrundaufgaben ab.',
  },
  roles: {
    assign_button: 'Rollen von Maschine zu Maschine zuweisen',
    delete_description:
      'Diese Aktion entfernt diese Rolle von dieser Maschinen-zu-Maschinen-App. Die Rolle existiert zwar weiterhin, ist jedoch nicht mehr mit dieser Maschinen-zu-Maschinen-App verknüpft.',
    deleted: '{{name}} wurde erfolgreich von dieser Maschinen-zu-Maschinen-App entfernt.',
    assign_title: 'Rollen an {{name}} zuweisen',
    assign_subtitle:
      'Maschine-zu-Maschine-Apps müssen über Maschine-zu-Maschine-Rollen verfügen, um auf zugehörige API-Ressourcen zuzugreifen. Wenn mehrere Rollen zugewiesen sind, erhält die App die kombinierten Berechtigungen aller Rollen.',
    assign_role_field: 'Rollen von Maschine zu Maschine zuweisen',
    role_search_placeholder: 'Nach Rollennamen suchen',
    added_text: '{{value, number}} hinzugefügt',
    assigned_app_count: '{{value, number}} Anwendungen',
    confirm_assign: 'Rollen von Maschine zu Maschine zuweisen',
    role_assigned: 'Rolle(n) erfolgreich zugewiesen',
    search: 'Nach Rollennamen, Beschreibung oder ID suchen',
    empty: 'Keine Rollen verfügbar',
  },
  secrets: {
    value: 'Wert',
    empty: 'Die Anwendung hat keine Geheimnisse.',
    created_at: 'Erstellt am',
    expires_at: 'Läuft ab am',
    never: 'Niemals',
    create_new_secret: 'Neues Geheimnis erstellen',
    delete_confirmation:
      'Diese Aktion kann nicht rückgängig gemacht werden. Sind Sie sicher, dass Sie dieses Geheimnis löschen möchten?',
    deleted: 'Das Geheimnis wurde erfolgreich gelöscht.',
    activated: 'Das Geheimnis wurde erfolgreich aktiviert.',
    deactivated: 'Das Geheimnis wurde erfolgreich deaktiviert.',
    legacy_secret: 'Altes Geheimnis',
    expired: 'Abgelaufen',
    expired_tooltip: 'Dieses Geheimnis lief am {{date}} ab.',
    create_modal: {
      title: 'Anwendungsgeheimnis erstellen',
      expiration: 'Ablauf',
      expiration_description: 'Das Geheimnis läuft am {{date}} ab.',
      expiration_description_never:
        'Das Geheimnis läuft niemals ab. Wir empfehlen, ein Ablaufdatum festzulegen, um die Sicherheit zu verbessern.',
      days: '{{count}} Tag',
      days_other: '{{count}} Tage',
      years: '{{count}} Jahr',
      years_other: '{{count}} Jahre',
      created: 'Das Geheimnis {{name}} wurde erfolgreich erstellt.',
    },
    edit_modal: {
      title: 'Anwendungsgeheimnis bearbeiten',
      edited: 'Das Geheimnis {{name}} wurde erfolgreich bearbeitet.',
    },
  },
  saml_idp_config: {
    title: 'SAML IdP-Metadaten',
    description:
      'Verwenden Sie die folgenden Metadaten und das Zertifikat, um den SAML IdP in Ihrer Anwendung zu konfigurieren.',
    metadata_url_label: 'IdP Metadaten-URL',
    single_sign_on_service_url_label: 'Single Sign-On Dienst-URL',
    idp_entity_id_label: 'IdP Entitäts-ID',
  },
  saml_idp_certificates: {
    title: 'SAML Signaturzertifikat',
    expires_at: 'Läuft ab am',
    finger_print: 'Fingerabdruck',
    status: 'Status',
    active: 'Aktiv',
    inactive: 'Inaktiv',
  },
  saml_idp_name_id_format: {
    title: 'Name-ID-Format',
    description: 'Wählen Sie das Name-ID-Format des SAML IdP.',
    persistent: 'Persistent',
    persistent_description: 'Verwende Logto-Benutzer-ID als Name ID',
    transient: 'Transient',
    transient_description: 'Verwende einmalige Benutzer-ID als Name ID',
    unspecified: 'Nicht spezifiziert',
    unspecified_description: 'Verwende Logto-Benutzer-ID als Name ID',
    email_address: 'E-Mail-Adresse',
    email_address_description: 'Verwende E-Mail-Adresse als Name ID',
  },
  saml_idp_authentication: {
    always_force_authn: 'Immer Authentifizierung erzwingen',
    always_force_authn_description:
      'Verlangen Sie von Benutzern, sich bei jedem Zugriff auf diese Anwendung erneut anzumelden, auch wenn sie bereits eine Logto-Sitzung haben.',
    always_force_authn_tip:
      'Wenn aktiviert, fordert Logto die Benutzer immer auf, sich für diese Anwendung erneut anzumelden. Wenn deaktiviert, wird eine vorhandene Logto-Sitzung wiederverwendet, es sei denn, der Dienstanbieter fordert eine frische Authentifizierung mit ForceAuthn an.',
  },
  saml_encryption_config: {
    encrypt_assertion: 'Verschlüssele SAML-Aussage',
    encrypt_assertion_description:
      'Durch Aktivieren dieser Option wird die SAML-Aussage verschlüsselt.',
    encrypt_then_sign: 'Verschlüsseln, dann signieren',
    encrypt_then_sign_description:
      'Durch Aktivieren dieser Option wird die SAML-Aussage verschlüsselt und dann signiert; andernfalls wird die SAML-Aussage signiert und dann verschlüsselt.',
    certificate: 'Zertifikat',
    certificate_tooltip:
      'Kopieren und fügen Sie das x509-Zertifikat ein, das Sie von Ihrem Dienstanbieter erhalten, um die SAML-Aussage zu verschlüsseln.',
    certificate_placeholder:
      '-----BEGIN CERTIFICATE-----\nMIICYDCCAcmgAwIBA...\n-----END CERTIFICATE-----\n',
    certificate_missing_error: 'Zertifikat ist erforderlich.',
    certificate_invalid_format_error:
      'Ungültiges Zertifikatsformat entdeckt. Bitte überprüfen Sie das Format des Zertifikats und versuchen Sie es erneut.',
  },
  saml_app_attribute_mapping: {
    name: 'Attributzuordnungen',
    title: 'Basis-Attributzuordnungen',
    description:
      'Fügen Sie Attributzuordnungen hinzu, um Benutzerprofile von Logto zu Ihrer Anwendung zu synchronisieren.',
    col_logto_claims: 'Wert von Logto',
    col_sp_claims: 'Wertname Ihrer Anwendung',
    add_button: 'Weitere hinzufügen',
    static_attributes_title: 'Statische Attribute',
    static_attributes_description:
      'Fügen Sie feste Attribute hinzu, die in jeder SAML-Aussage gesendet werden, z. B. konstante Werte, die Ihre Anwendung benötigt.',
  },
  concurrent_device_limit,
};

export default Object.freeze(application_details);
