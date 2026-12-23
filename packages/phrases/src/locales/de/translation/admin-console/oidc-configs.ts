const oidc_configs = {
  sessions_card_title: 'Logto-Sitzungen',
  sessions_card_description:
    'Passen Sie die vom Logto-Autorisierungsserver gespeicherte Sitzungsrichtlinie an. Sie zeichnet den globalen Authentifizierungsstatus des Benutzers auf, um SSO zu ermöglichen und eine stille erneute Authentifizierung über Apps hinweg zu unterstützen.',
  session_max_ttl_in_days: 'Sitzung maximale Lebensdauer (TTL) in Tagen',
  session_max_ttl_in_days_tip:
    'Eine absolute Lebensdauergrenze ab Erstellung der Sitzung. Unabhängig von Aktivitäten endet die Sitzung, sobald diese feste Dauer abläuft.',
  cloud_private_key_rotation_notice:
    'In Logto Cloud wird die Rotation privater Schlüssel nach einer Kulanzzeit von 4 Stunden wirksam.',
  conformance_card_title: 'OIDC-Konformität',
  conformance_card_description:
    'Wählen Sie aus, ob ID-Token und Userinfo-Antworten den OIDC-Standard exakt einhalten sollen.',
  updated_at_in_seconds: '`updated_at` in Sekunden zurückgeben',
  updated_at_in_seconds_description:
    'Geben Sie `updated_at` gemäß OIDC in Sekunden seit Beginn der Unix-Epoche zurück. Ist diese Einstellung deaktiviert, verwendet Logto sein bisheriges Millisekundenformat. Eine Änderung dieser Einstellung wirkt sich auch auf SAML-Apps aus, die `updated_at` einem Attribut zuordnen.',
  demo_apps_card_title: 'Integrierte Demo-Apps',
  enable_demo_apps: 'Demo-Apps aktivieren',
  demo_apps_description:
    'Nutzer können die Anmeldung in der Live-Vorschau ausprobieren und die Geräteautorisierung testen. Wenn Sie diese Option deaktivieren, werden beide Demoseiten und ihre OIDC-Clients deaktiviert.',
  demo_apps_disabled_tip: 'Demo-Apps sind für diesen Mandanten deaktiviert.',
  demo_apps_settings: 'Zu den Einstellungen',
  demo_apps_disabled:
    'Die Live-Vorschau ist nicht verfügbar, da Demo-Apps für diesen Mandanten deaktiviert sind.',
};

export default Object.freeze(oidc_configs);
