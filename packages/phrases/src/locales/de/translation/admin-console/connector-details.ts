const connector_details = {
  page_title: 'Verbindungsdetails',
  back_to_connectors: 'Zurück zu Connectoren',
  check_readme: 'Zur README',
  settings: 'Allgemeine Einstellungen',
  settings_description:
    'Integrieren Sie Drittanbieter für schnelles Sozialeinloggen und Verknüpfen von sozialen Konten',
  setting_description_with_token_storage_supported:
    'Integrieren Sie Drittanbieter für schnelles Sozialeinloggen, Verknüpfen von sozialen Konten und API-Zugriff.',
  email_connector_settings_description:
    'Integriere deinen E-Mail-Anbieter, um eine passwortlose E-Mail-Registrierung und -Anmeldung für Endbenutzer zu ermöglichen.',
  email_sync: {
    label: 'E-Mail-Synchronisierung deaktivieren',
    description:
      'Aktivieren Sie diese Option, damit die E-Mail-Adresse des Anbieters nicht mit dem Benutzerprofil synchronisiert wird.',
    tips: {
      'amazon-universal':
        'Amazon gibt nicht an, ob das Feld „email“ verifiziert wurde. Bei deaktivierter Synchronisierung bleibt die Adresse nur in „rawData“ erhalten.',
      'azuread-universal':
        'Microsoft Graph gibt nicht an, ob das Attribut „mail“ verifiziert wurde. Ein Verzeichnisadministrator kann eine beliebige Adresse eintragen. Bei deaktivierter Synchronisierung bleibt die Adresse nur in „rawData“ erhalten.',
      'dingtalk-web':
        'DingTalk gibt nicht an, ob das Feld „email“ verifiziert wurde. Bei deaktivierter Synchronisierung bleibt die Adresse nur in „rawData“ erhalten.',
      'facebook-universal':
        'Facebook gibt nicht an, ob das Feld „email“ verifiziert wurde. Bei deaktivierter Synchronisierung bleibt die Adresse nur in „rawData“ erhalten.',
      'feishu-web':
        'Feishu meldet keinen Verifizierungsstatus für „email“. Ein Mandantenadministrator importiert die Adresse als Kontaktinformation. Bei deaktivierter Synchronisierung bleibt die Adresse nur in „rawData“ erhalten.',
      'naver-universal':
        'Naver meldet keinen Verifizierungsstatus für „email“. Nutzer können eine externe Adresse angeben. Bei deaktivierter Synchronisierung bleibt die Adresse nur in „rawData“ erhalten.',
      'wecom-universal':
        'WeCom meldet keinen Verifizierungsstatus für „email“. Ein Administrator oder die Kontaktsynchronisierung kann die Adresse ändern. Bei deaktivierter Synchronisierung bleibt die Adresse nur in „rawData“ erhalten.',
      oauth2:
        'OAuth 2.0 sieht keine Standardangabe dazu vor, ob die vom Benutzerinfo-Endpunkt dem Feld „email“ zugeordnete Adresse verifiziert wurde. Bei deaktivierter Synchronisierung bleibt die Adresse nur in „rawData“ erhalten.',
      saml: 'SAML sieht keine Standardangabe dazu vor, ob das in der Profilzuordnung (Profile Mapping) mit „email“ verknüpfte Attribut verifiziert wurde. Bei deaktivierter Synchronisierung entfällt die Adresse im synchronisierten Profil.',
    },
  },
  email_sync_warning:
    'Die E-Mail-Synchronisierung ist aktiviert. Logto kann Konten anhand der E-Mail-Adresse verknüpfen. Stellen Sie sicher, dass der Anbieter prüft, ob die E-Mail-Adressen den jeweiligen Nutzern gehören.',
  parameter_configuration: 'Parameter-Konfiguration',
  test_connection: 'Testen',
  save_error_empty_config: 'Bitte fülle die Konfiguration aus',
  send: 'Senden',
  send_error_invalid_format: 'Ungültige Eingabe',
  edit_config_label: 'Gib deine JSON-Konfiguration ein',
  test_email_sender: 'Teste den E-Mail Connector',
  test_sms_sender: 'Teste den SMS Connector',
  test_email_placeholder: 'john.doe@example.com',
  test_sms_placeholder: '+49 151 12345678',
  test_message_sent: 'Testnachricht wurde gesendet',
  test_sender_description:
    'Logto verwendet die "Generic"-Vorlage zum Testen. Du erhältst eine Nachricht, wenn dein Connector richtig konfiguriert ist.',
  options_change_email: 'E-Mail Connector bearbeiten',
  options_change_sms: 'SMS Connector bearbeiten',
  connector_deleted: 'Der Connector wurde erfolgreich gelöscht',
  type_email: 'E-Mail Connector',
  type_sms: 'SMS Connector',
  type_social: 'Social Connector',
  in_used_social_deletion_description:
    'Dieser Connector wird in Ihrem Anmeldeerlebnis verwendet. Durch das Löschen wird das Anmeldeerlebnis in den Anmeldeerlebniseinstellungen gelöscht. Wenn Sie ihn wieder hinzufügen möchten, müssen Sie ihn erneut konfigurieren.',
  in_used_passwordless_deletion_description:
    'Dieser {{name}} wird in Ihrem Anmeldeerlebnis verwendet. Wenn Sie ihn löschen, funktioniert Ihr Anmeldeerlebnis nicht ordnungsgemäß, bis Sie das Problem gelöst haben. Wenn Sie ihn wieder hinzufügen möchten, müssen Sie ihn erneut konfigurieren.',
  deletion_description:
    'Sie entfernen diesen Connector. Dies kann nicht rückgängig gemacht werden, und Sie müssen ihn erneut konfigurieren, wenn Sie ihn wieder hinzufügen möchten.',
  logto_email: {
    total_email_sent: 'Gesamtanzahl gesendeter E-Mails: {{value, number}}',
    total_email_sent_tip:
      'Logto verwendet SendGrid für sicheren und stabilen integrierten E-Mail-Versand. Es ist komplett kostenlos. <a>Weitere Informationen</a>',
    hosted_email_usage: {
      daily: 'Täglich <value>{{usage, number}}</value> / {{limit, number}}',
      daily_unlimited: 'Täglich <value>{{usage, number}}</value>',
      monthly: 'Monatlich <value>{{usage, number}}</value> / {{limit, number}}',
      monthly_unlimited: 'Monatlich <value>{{usage, number}}</value>',
      tip: 'Die Tarife Free und Development enthalten tägliche und monatliche Limits für den integrierten E-Mail-Dienst.',
      email: 'Integrierter E-Mail-Dienst',
      count_only: 'Keine Zusatzkosten',
      billing_starts:
        'Mehrverbrauch wird ab dem ersten Abrechnungszeitraum berechnet, der am {{date}} oder später beginnt.',
      rate: '{{rate}} pro 1.000 zusätzliche E-Mails',
      overage: 'Mehrverbrauch: {{cost}}',
      banner: {
        low_balance:
          'Ihr E-Mail-Kontingent ist fast aufgebraucht. <wallet>Laden Sie Guthaben auf</wallet>, um weiter E-Mails zu senden.',
        insufficient_balance:
          'Der integrierte E-Mail-Versand wurde gestoppt. <wallet>Laden Sie Guthaben auf</wallet>, um weitere E-Mails zu senden.',
        spend_limit:
          'Der integrierte E-Mail-Versand wurde gestoppt. <wallet>Prüfen Sie das tägliche Ausgabenlimit für E-Mails</wallet>.',
        approaching_both:
          'Ihr E-Mail-Kontingent ist fast aufgebraucht. <wallet>Laden Sie Guthaben auf und erhöhen Sie das tägliche Ausgabenlimit für E-Mails</wallet>, um danach weiter E-Mails zu senden.',
        blocked_by_both:
          'Der integrierte E-Mail-Versand wurde gestoppt. <wallet>Laden Sie Guthaben auf und erhöhen Sie das tägliche Ausgabenlimit für E-Mails</wallet>, um den Versand fortzusetzen.',
        approaching:
          'Sie nähern sich dem Sendelimit Ihres integrierten Logto-E-Mail-Dienstes. <provider>Verbinden Sie Ihren eigenen E-Mail-Anbieter</provider> oder <upgrade>aktualisieren Sie Ihren Tarif</upgrade>, um den integrierten Logto-E-Mail-Dienst weiter zu nutzen.',
        reached:
          'Sie haben das Sendelimit Ihres integrierten Logto-E-Mail-Dienstes erreicht, was Anmelde-E-Mails unterbrechen kann. <provider>Verbinden Sie Ihren eigenen E-Mail-Anbieter</provider> oder <upgrade>aktualisieren Sie Ihren Tarif</upgrade>, um den integrierten Logto-E-Mail-Dienst weiter zu nutzen.',
      },
    },
    email_template_title: 'E-Mail-Vorlage',
    template_description:
      'Der integrierte E-Mail-Versand verwendet Standardvorlagen für eine nahtlose Zustellung von Verifizierungs-E-Mails. Es ist keine Konfiguration erforderlich, und Sie können grundlegende Markeninformationen anpassen.',
    template_description_link_text: 'Vorlagen anzeigen',
    description_action_text: 'Vorlagen anzeigen',
    from_email_field: 'Absender-E-Mail',
    sender_name_field: 'Sender name',
    sender_name_tip:
      'Passen Sie den Absendernamen für E-Mails an. Wenn es leer gelassen wird, wird "Verification" als Standardname verwendet.',
    sender_name_placeholder: 'Ihr Absendername',
    company_information_field: 'Firmeninformationen',
    company_information_description:
      'Zeigen Sie den Firmennamen, die Adresse oder die Postleitzahl am Ende der E-Mails an, um die Authentizität zu erhöhen.',
    company_information_placeholder: 'Die grundlegenden Informationen Ihres Unternehmens',
    email_logo_field: 'E-Mail-Logo',
    email_logo_tip:
      'Zeigen Sie Ihr Markenlogo oben in den E-Mails an. Verwenden Sie dasselbe Bild für den Lichtmodus und den Dunkelmodus.',
    urls_not_allowed: 'URLs sind nicht erlaubt',
    test_notes: 'Logto verwendet die "Generic"-Vorlage zum Testen.',
  },
  google_one_tap: {
    title: 'Google One Tap',
    description:
      'Google One Tap ist eine sichere und einfache Möglichkeit für Benutzer, sich auf Ihrer Website anzumelden.',
    enable_google_one_tap: 'Google One Tap aktivieren',
    enable_google_one_tap_description:
      'Aktivieren Sie Google One Tap in Ihrem Anmeldeerlebnis: Lassen Sie Benutzer sich schnell mit ihrem Google-Konto registrieren oder anmelden, wenn sie bereits auf ihrem Gerät angemeldet sind.',
    configure_google_one_tap: 'Google One Tap konfigurieren',
    auto_select: 'Anmeldeinformationen automatisch auswählen, wenn möglich',
    close_on_tap_outside: 'Aufforderung abbrechen, wenn Benutzer außerhalb klicken/tippen',
    itp_support: '<a>Erweiterten One Tap UX auf ITP-Browsern</a> aktivieren',
  },
  sign_in_experience: {
    in_use: 'Aktiviert für die Anmeldung',
    not_in_use: 'Deaktiviert für die Anmeldung',
  },
  email_logs: {
    title: 'E-Mail-Logs',
    time: 'Zeit',
    recipient: 'Empfänger',
    recipient_placeholder: 'Nach vollständiger Empfängeradresse suchen',
    template_type: 'Vorlagentyp',
    status: 'Status',
    status_sent: 'Gesendet',
    status_failed: 'Fehlgeschlagen',
    language_tag: 'Sprache',
    provider_message_id: 'Nachrichten-ID des Anbieters',
    previous_page: 'Zurück',
    next_page: 'Weiter',
  },
};

export default Object.freeze(connector_details);
