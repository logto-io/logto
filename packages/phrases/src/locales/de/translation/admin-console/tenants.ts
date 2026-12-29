const tenants = {
  title: 'Einstellungen',
  description: 'Effizientes Verwalten von Mandanteneinstellungen und Anpassen Ihrer Domain.',
  oss_description:
    'Ändern Sie hier Ihre Kontoeinstellungen und verwalten Sie Ihre persönlichen Informationen, um die Sicherheit Ihres Kontos zu gewährleisten.',
  tabs: {
    settings: 'Einstellungen',
    members: 'Mitglieder',
    domains: 'Domänen',
    oidc_configs: 'OIDC-Konfigurationen',
    subscription: 'Plan und Abrechnung',
    billing_history: 'Abrechnungshistorie',
    license: 'Lizenz',
  },
  messaging: {
    title: 'Nachrichtenguthaben',
    sms_today: 'SMS heute',
    last_top_up: 'Letzte Aufladung',
    edit_limit: 'Limit bearbeiten',
    ready: 'Bereit',
    paused: 'SMS-Versand pausiert. Dein Tageslimit beträgt $0.',
    limit_reached: 'SMS-Tageslimit erreicht.',
    limit_too_low:
      'Ihr Tageslimit reicht nicht für eine SMS zum Preis von {{price}}. Legen Sie es auf mindestens {{minimum}} fest.',
    reset: 'Zurücksetzung um {{time}}',
    available_today: 'Heute verfügbar: {{amount}}',
    balance_only: 'Du kannst nur dein verfügbares Guthaben ausgeben.',
    balance: 'Wallet-Guthaben',
    balance_description:
      'Prepaid-Guthaben für den integrierten SMS-Dienst. Bezahltes Guthaben verfällt nicht.',
    top_up: 'Aufladen',
    amount: 'Guthaben hinzufügen (USD)',
    checkout: 'Weiter zur Zahlung',
    amount_error:
      'Gib einen Betrag zwischen {{min}} und {{max}} mit bis zu zwei Nachkommastellen ein.',
    checkout_pending:
      'Die Zahlung wird möglicherweise noch verarbeitet. Dein Guthaben wird aktualisiert, sobald die Zahlung bestätigt ist.',
    spend_limits: 'Tägliche Ausgabenlimits',
    spend_limits_description:
      'Jedes Limit wird um Mitternacht UTC zurückgesetzt und stoppt nur den jeweiligen Kanal.',
    sms_limit: 'Tägliches SMS-Limit (USD)',
    email_limit: 'Tägliches Limit für E-Mail-Mehrverbrauch (USD)',
    unlimited: 'Kein Limit',
    spent_today: 'Heute ausgegeben: {{amount}}',
    limit_error: 'Gib einen nicht negativen Betrag mit bis zu zwei Nachkommastellen ein.',
    countries: 'Für SMS zugelassene Länder',
    countries_description:
      'Du kannst SMS nur in ausgewählte Länder senden. Für jede zum Versand angenommene SMS zahlst du die Gebühr für Twilio Verify und die Zustellkosten des Mobilfunkanbieters ohne Aufschlag. Wird ein Code nicht verifiziert, wird die Gebühr für Twilio Verify erstattet. Die Zustellkosten des Mobilfunkanbieters werden nicht erstattet.',
    country: 'Land oder Region',
    rate: 'Tarif (USD)',
    unsupported: 'Nicht unterstützt',
    view_pricing: 'Unterstützte Länder und Preise anzeigen',
    pricing: 'SMS-Abdeckung und Preise',
    pricing_description:
      'Mit Pro und Enterprise kannst du SMS senden. Für jede zum Versand angenommene SMS zahlst du die Gebühr für Twilio Verify und die Zustellkosten des Mobilfunkanbieters ohne Aufschlag. Wird ein Code nicht verifiziert, wird die Gebühr für Twilio Verify erstattet. Aktiviere nach der Einrichtung die Zielländer.',
    minimum_top_up: 'Mindestaufladung: {{minimum}}.',
    search_countries: 'Nach Land, Region oder Vorwahl suchen',
    enabled_count: '{{total}} aktiviert',
    enabled_count_unsaved: '{{total}} aktiviert (nicht gespeichert)',
    no_matching_country: 'Kein passendes Land und keine passende Region gefunden',
    no_longer_supported:
      '{{country}} wird nicht mehr unterstützt. Bitte vor dem Speichern entfernen.',
    no_countries: 'Aktiviere mindestens ein Land, bevor du SMS sendest.',
    empty_balance: 'Deine Wallet ist leer. Lade Guthaben auf, um SMS zu senden.',
    low_balance:
      'Dein Guthaben liegt unter $5. Lade es auf, um Unterbrechungen beim SMS-Versand zu vermeiden.',
    manage: 'Nachrichten verwalten',
    history: 'Aufladeverlauf',
    credited: 'Hinzugefügtes Guthaben',
    invoice: 'Rechnung anzeigen',
    logs: 'Zustellprotokolle',
    cost: 'Kosten (USD)',
    error: 'Fehler',
    upsell_title: 'Logto SMS Service',
    upsell_description:
      'Sende Verifizierungs-SMS, ohne einen Anbieter zu konfigurieren. Verfügbar mit Pro und Enterprise mit Prepaid-Guthaben.',
  },
  license: {
    purchase_title: 'SELF-HOSTED-PLÄNE',
    purchase_description:
      'Self-Hosted Pro und Enterprise schalten kostenpflichtige Funktionen auf deiner eigenen Instanz frei, etwa das Ausblenden des Logto-Brandings, eine eigene UI, Zusammenarbeit in der Konsole und unbegrenzte SAML-Anwendungen. Kaufe einen Plan, um deinen Lizenzschlüssel zu erhalten.',
    buy_license_button: 'Lizenz kaufen',
    install_title: 'LIZENZ INSTALLIEREN',
    install_description:
      'Füge den Lizenzschlüssel ein, den du nach dem Kauf eines Self-Hosted-Plans erhalten hast.',
    install_button: 'Lizenz installieren',
    key_field: 'Lizenzschlüssel',
    key_field_cloud_description:
      'Der Schlüssel wird auf deiner Instanz geprüft und beim Aktualisieren der Lizenz an Logto gesendet. Hol dir in Logto Cloud einen neuen Schlüssel, wenn der vorhandene abgelaufen ist.',
    key_placeholder: 'Füge hier deinen Lizenzschlüssel ein',
    installed_toast: 'Lizenz erfolgreich installiert.',
    details_title: 'LIZENZ',
    details_description: 'Die auf dieser Instanz installierte Lizenz und was sie freischaltet.',
    plan_field: 'Plan',
    environment_field: 'Umgebung',
    environment_production: 'Produktion',
    environment_non_production: 'Nicht-Produktion',
    expires_at_field: 'Läuft ab am',
    installed_at_field: 'Installiert am',
    last_refreshed_at_field: 'Zuletzt aktualisiert am',
    grace_ends_at_field: 'Kulanzzeit endet am',
    refresh_expired_description:
      'Der Lizenzschlüssel ist am {{expiresAt}} abgelaufen. Lizenzierte Funktionen bleiben bis {{graceEndsAt}} verfügbar, während Logto versucht, ihn zu aktualisieren.',
    refresh_refused_description:
      'Die Lizenzaktualisierung wurde abgelehnt, weil die Lizenz {{reason}} ist. Lizenzierte Funktionen bleiben bis {{graceEndsAt}} verfügbar.',
    refusal_reason_canceled: 'gekündigt',
    refusal_reason_unpaid: 'unbezahlt',
    refusal_reason_expired: 'abgelaufen',
    refusal_reason_revoked: 'widerrufen',
    refusal_reason_unknown: 'nicht verfügbar',
    grace_expired_cloud_description:
      'Die Kulanzzeit der Lizenz endete am {{graceEndsAt}}. Diese Bereitstellung verwendet wieder die OSS-Standards. Hol dir in Logto Cloud einen neuen Lizenzschlüssel und installiere ihn erneut.',
    get_fresh_key_button: 'Neuen Lizenzschlüssel abrufen',
    replace_button: 'Lizenz ersetzen',
    usage_banner_description:
      'Diese Bereitstellung überschreitet die Nutzungslimits ihres Self-Hosted-Plans:',
    usage_banner_metric: '{{metric}}: {{value}} (Limit {{limit}})',
    usage_banner_action:
      'Kontaktiere uns innerhalb von 30 Tagen, um deinen Plan zu upgraden oder deine Nutzung zu reduzieren.',
    usage_metric_mau: 'Monatlich aktive Nutzer',
    usage_metric_access_tokens: 'Monatliche Zugriffstoken',
    usage_metric_production_deployments: 'Produktionsbereitstellungen',
    build_integrity_field: 'Build',
    build_integrity_official: 'Offiziell',
    build_integrity_unofficial: 'Inoffiziell',
    build_integrity_modified: 'Geändert',
    build_integrity_unofficial_description:
      'Diese Bereitstellung verwendet keinen offiziellen Logto-Release-Build. Der Logto-Support kann bei Problemen durch geänderten Code möglicherweise nicht helfen. Manipulationen an der Lizenzprüfung sind gemäß den Self-Hosted-Abonnementbedingungen nicht zulässig.',
    build_integrity_modified_description:
      'Einige Dateien in diesem Logto-Release-Build wurden geändert. Der Logto-Support kann bei Problemen durch geänderten Code möglicherweise nicht helfen. Manipulationen an der Lizenzprüfung sind gemäß den Self-Hosted-Abonnementbedingungen nicht zulässig.',
    build_integrity_terms_action: 'Bedingungen anzeigen',
  },
  members: {
    card_title: 'Verwalten Sie Mandanten sicherer mit Logto Cloud',
    card_description:
      'Fügen Sie Ihrem Mandanten Admins oder Mitwirkende hinzu, ohne ein einzelnes Admin-Konto gemeinsam zu nutzen.',
    card_action: 'Logto Cloud entdecken',
    self_hosted_card_title: 'Verwalten Sie Mandanten sicherer mit Self-Hosted-Plänen',
    self_hosted_card_description:
      'Fügen Sie Ihrem Mandanten Admins oder Mitwirkende hinzu, ohne ein einzelnes Admin-Konto gemeinsam zu nutzen.',
    self_hosted_card_action: 'Self-Hosted-Pläne entdecken',
  },
  settings: {
    title: 'EINSTELLUNGEN',
    description:
      'Legen Sie den Mandantennamen fest und überprüfen Sie Ihre gehostete Datenregion und den Mandantentyp.',
    tenant_id: 'Mieter-ID',
    tenant_name: 'Mietername',
    tenant_instance: 'Wähle deine Instanz aus',
    tenant_instance_description:
      'Wählen Sie, wo Ihr Mandant gehostet wird. Wählen Sie Logto Cloud für eine öffentliche geteilte Infrastruktur oder eine private Instanz für dedizierte Ressourcen.',
    tenant_region: 'Gehostete Region der Daten',
    tenant_region_description:
      'Der physische Ort, an dem Ihre Mandantenressourcen (Benutzer, Apps, usw.) gehostet werden. Dies kann nach Erstellung nicht mehr geändert werden.',
    tenant_region_tip:
      'Ihre Mandantenressourcen werden in {{region}} gehostet. <a>Mehr erfahren</a>',
    environment_tag_development: 'Entw',
    environment_tag_production: 'Prod',
    tenant_type: 'Mandantentyp',
    development_description:
      'Nur für Tests und sollte nicht in der Produktion verwendet werden. Es ist kein Abonnement erforderlich. Es verfügt über alle Pro-Funktionen, hat jedoch Einschränkungen wie ein Anmeldebanner.',
    production_description:
      'Vorgesehen für Apps, die von Endbenutzern verwendet werden und möglicherweise ein kostenpflichtiges Abonnement erfordern.',
    tenant_info_saved: 'Mieterinformationen erfolgreich gespeichert.',
    tenant_mfa: 'Multi-Faktor-Authentifizierung',
    tenant_mfa_description:
      'Verlangen Sie von Ihren Mitgliedern, dass sie die Multi-Faktor-Authentifizierung einrichten, um auf diesen Mandanten zuzugreifen.',
    oss_description: 'Verwalten Sie, wie Mitglieder auf die Konsole dieser Instanz zugreifen.',
    tenant_mfa_confirm_title: 'MFA für alle Mitglieder verlangen?',
    tenant_mfa_confirm_description:
      'Diese Mitglieder haben MFA noch nicht eingerichtet. Sie bleiben angemeldet und werden bei ihrer nächsten Anmeldung aufgefordert, MFA einzurichten:',
    tenant_mfa_confirm_self:
      'Sie haben MFA ebenfalls noch nicht eingerichtet. Richten Sie es vor Ihrer nächsten Anmeldung in Ihren Kontoeinstellungen ein.',
    tenant_mfa_confirm_button: 'MFA verlangen',
    tenant_mfa_setup_required:
      'Dieser Mandant verlangt Multi-Faktor-Authentifizierung. Richten Sie sie jetzt ein, sonst werden Sie bei Ihrer nächsten Anmeldung dazu aufgefordert.',
    tenant_mfa_setup_action: 'MFA einrichten',
    enterprise_sso: 'Enterprise SSO',
    enterprise_sso_description:
      'Verfügbar in kostenpflichtigen Plänen. Kontaktieren Sie uns, um Enterprise SSO zu aktivieren, damit alle Mitglieder sich mit dem Identitätsanbieter Ihrer Organisation bei der Logto Cloud Console anmelden können.',
  },
  full_env_tag: {
    development: 'Entwicklung',
    production: 'Produktion',
  },
  view_only: {
    tag: 'Nur Ansicht',
    notification:
      'Sie haben nur Ansichtszugriff auf diesen Mieter. Wenden Sie sich an einen Mieter-Administrator, wenn Sie Änderungen vornehmen müssen.',
    hidden: 'Für Betrachter ausgeblendet',
  },
  linked_tenant: {
    development: 'Zugehöriger Entwicklungsmandant',
    production: 'Verknüpfter Produktionsmandant',
    not_linked: 'Nicht verknüpft',
    unlinked_dev_description:
      'Verknüpfe diesen Mandanten in den Einstellungen deines Pro- oder Enterprise-Mandanten als zugehörigen Entwicklungsmandanten. Danach kannst du bis zu 10 Testnutzer auswählen, die du länger als 90 Tage behalten möchtest.',
    placeholder: 'Entwicklungsmandanten auswählen',
    description:
      'Im zugehörigen Entwicklungsmandanten kannst du bis zu 10 Testnutzer länger als 90 Tage behalten.',
    dev_description:
      'Dieser Mandant ist mit einem Produktionsmandanten verknüpft und kann bis zu 10 Testnutzer länger als 90 Tage behalten.',
    free_description:
      'Zum Verknüpfen eines Entwicklungsmandanten ist ein Pro- oder Enterprise-Abo erforderlich.',
    link: 'Mandanten verknüpfen',
    unlink: 'Verknüpfung aufheben',
    no_tenants:
      'Keine Mandanten verfügbar. Du musst Admin eines noch nicht verknüpften Entwicklungsmandanten sein.',
    unlink_title: 'Verknüpfung zwischen {{devTenant}} und {{tenant}} aufheben?',
    unlink_warning:
      'Bei der nächsten planmäßigen Bereinigung löscht Logto Cloud alle Nutzerkonten in {{tenant}}, die älter als 90 Tage sind.',
    convert:
      '{{devTenant}} ist der zugehörige Entwicklungsmandant von {{tenant}}. Nach erfolgreicher Umstellung wird die Verknüpfung automatisch aufgehoben. Alle Nutzer bleiben in {{devTenant}} erhalten.',
    cancel:
      'Beim Wechsel zum kostenlosen Plan wird die Verknüpfung mit deinem Entwicklungsmandanten sofort aufgehoben.',
    delete_dev:
      'Beim Löschen dieses Mandanten wird die Verknüpfung mit {{tenant}} automatisch aufgehoben.',
    delete_production:
      'Beim Löschen dieses Mandanten wird die Verknüpfung mit dem Entwicklungsmandanten automatisch aufgehoben.',
  },
  deletion_card: {
    title: 'LÖSCHEN',
    tenant_deletion: 'Mieter löschen',
    tenant_deletion_description:
      'Das Löschen des Mandanten führt zur dauerhaften Entfernung aller zugehörigen Benutzerdaten und Konfigurationen. Bitte gehen Sie vorsichtig vor.',
    tenant_deletion_button: 'Mieter löschen',
  },
  leave_tenant_card: {
    title: 'VERLASSEN',
    leave_tenant: 'Mieter verlassen',
    leave_tenant_description:
      'Alle Ressourcen im Mandanten bleiben erhalten, aber Sie haben keinen Zugriff mehr auf diesen Mandanten.',
    last_admin_note:
      'Um diesen Mandanten zu verlassen, stellen Sie sicher, dass mindestens ein weiteres Mitglied die Admin-Rolle hat.',
  },
  create_modal: {
    title: 'Mieter erstellen',
    subtitle: 'Erstellen Sie einen neuen Mandanten, der isolierte Ressourcen und Benutzer hat.',
    tenant_id: 'Mieter-ID',
    tenant_usage_purpose: 'Wofür möchten Sie diesen Mieter verwenden?',
    development_description:
      'Nur für Tests und sollte nicht in der Produktion verwendet werden. Es ist kein Abonnement erforderlich.',
    development_description_for_private_regions:
      'Nur für Tests und sollte nicht in der Produktion verwendet werden.',
    development_hint:
      'Es verfügt über alle Pro-Funktionen, hat jedoch Einschränkungen wie ein Anmeldebanner.',
    production_description:
      'Für die Nutzung durch Endbenutzer und möglicherweise ein kostenpflichtiges Abonnement.',
    available_plan: 'Verfügbare Pläne:',
    create_button: 'Mieter erstellen',
    tenant_name_placeholder: 'Mein Mieter',
    tenant_created: 'Mieter erfolgreich erstellt.',
    invitation_failed:
      'Einige Einladungen konnten nicht gesendet werden. Bitte versuchen Sie es später erneut unter Einstellungen -> Mitglieder.',
    tenant_type_description: 'Dies kann nach Erstellung nicht geändert werden.',
    tenant_id_invalid:
      'Die Mandanten-ID darf nur Kleinbuchstaben, Zahlen und Bindestriche enthalten und darf {{max}} Zeichen nicht überschreiten.',
    tenant_id_placeholder: 'Ihre Mandanten-ID',
    tenant_id_tip:
      'Passen Sie die Mandanten-ID an. Wenn leer gelassen, generiert Logto eine Standard-ID. Die Mandanten-ID kann nach der Erstellung nicht geändert werden.',
  },
  dev_tenant_migration: {
    title:
      'Sie können jetzt unsere Pro-Funktionen kostenlos testen, indem Sie einen neuen "Entwicklungsmieter" erstellen!',
    affect_title: 'Wie betrifft das Sie?',
    hint_1:
      'Wir ersetzen die alten <strong> Umgebungstags </strong> durch zwei neue Mandantentypen: <strong> "Entwicklung" </strong> und <strong> "Produktion" </strong>.',
    hint_2:
      'Um einen reibungslosen Übergang und unterbrechungsfreie Funktionalität zu gewährleisten, werden alle früher erstellten Mandanten zum Mandantentyp <strong> Produktion </strong> mit Ihrem vorherigen Abonnement erhöht.',
    hint_3: 'Keine Sorge, all Ihre anderen Einstellungen bleiben gleich.',
    about_tenant_type: 'Über den Mandantentyp',
  },
  delete_modal: {
    title: 'Mieter löschen',
    description_line1:
      'Sind Sie sicher, dass Sie Ihren Mandanten "<span>{{name}}</span>" mit dem Umgebungssuffixtag "<span>{{tag}}</span>" löschen möchten? Diese Aktion kann nicht rückgängig gemacht werden und führt zur dauerhaften Löschung all Ihrer Daten und Mandanteninformationen.',
    messaging_credits:
      'Sie haben noch {{balance}} USD Nachrichtenguthaben. Nach dem Löschen können Sie dieses Guthaben nicht mehr nutzen und Rechnungen nicht mehr in der Console ansehen. Erstattungen erfolgen nicht automatisch. <supportLink>Wenden Sie sich dafür an den Support</supportLink>, bevor Sie den Mandanten löschen. <invoiceLink>Speichern Sie zuerst Ihre Rechnungen</invoiceLink>.',
    description_line2:
      'Bevor Sie einen Mandanten löschen, können wir Ihnen vielleicht helfen. <span><a>Kontaktieren Sie uns per E-Mail</a></span>',
    description_line3:
      'Wenn Sie fortfahren möchten, geben Sie bitte den Mieter-Namen "<span>{{name}}</span>" zur Bestätigung ein.',
    delete_button: 'Dauerhaft löschen',
    cannot_delete_title: 'Diesen Mandanten kann nicht gelöscht werden',
    cannot_delete_description:
      'Entschuldigung, diesen Mandanten können Sie derzeit nicht löschen. Stellen Sie sicher, dass Sie sich im kostenlosen Tarif befinden und alle ausstehenden Rechnungen bezahlt haben.',
  },
  leave_tenant_modal: {
    description: 'Sind Sie sicher, dass Sie diesen Mandanten verlassen möchten?',
    leave_button: 'Verlassen',
  },
  tenant_landing_page: {
    title: 'Du hast noch keinen Mandanten erstellt',
    description:
      'Um Ihr Projekt mit Logto zu konfigurieren, erstellen Sie bitte einen neuen Mandanten. Wenn Sie sich abmelden oder Ihr Konto löschen möchten, klicken Sie einfach auf die Avatar-Taste in der oberen rechten Ecke.',
    create_tenant_button: 'Mandanten erstellen',
  },
  status: {
    mau_exceeded: 'MAU überschritten',
    token_exceeded: 'Token überschritten',
    suspended: 'Gesperrt',
    overdue: 'Überfällig',
  },
  tenant_suspended_page: {
    title: 'Mieter gesperrt. Kontaktieren Sie uns, um den Zugriff wiederherzustellen.',
    description_1:
      'Es tut uns leid, Ihnen mitteilen zu müssen, dass Ihr Mieterkonto vorübergehend gesperrt wurde, da es unsachgemäß genutzt wurde. Dies umfasst die Überschreitung der MAU-Grenzen, überfällige Zahlungen oder andere unbefugte Aktionen.',
    description_2:
      'Wenn Sie weitere Informationen wünschen, Bedenken haben oder die volle Funktionalität wiederherstellen und Ihre Mieter entsperren möchten, zögern Sie nicht, uns umgehend zu kontaktieren.',
  },
  production_tenant_notification: {
    text: 'Sie befinden sich in einem Entwicklungsmieter für kostenlose Tests. Erstellen Sie einen Produktionsmandanten, um live zu gehen.',
    action: 'Mieter erstellen',
  },
};

export default Object.freeze(tenants);
