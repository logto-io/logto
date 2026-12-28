const users = {
  page_title: 'Benutzerverwaltung',
  title: 'Benutzerverwaltung',
  subtitle:
    'Verwalten von Benutzeridentitäten, einschließlich des Anlegens von Benutzern, Bearbeiten von Benutzerinformationen, Anzeigen von Benutzer-Logs, Zurücksetzen von Passwörtern und Löschen von Benutzern.',
  create: 'Benutzer hinzufügen',
  create_subtitle: 'Um fortzufahren, geben Sie bitte mindestens eines der folgenden Felder an.',
  error_missing_identifier:
    'Sie müssen mindestens einen Identifikator eingeben, um einen Benutzer anzulegen',
  user_name: 'Benutzername',
  application_name: 'Anwendungsname',
  latest_sign_in: 'Letzte Anmeldung',
  create_form_username: 'Benutzername',
  create_form_password: 'Passwort',
  create_form_name: 'Name',
  placeholder_name: 'Max Mustermann',
  placeholder_email: 'max@example.com',
  placeholder_username: 'user123',
  placeholder_phone: '+49 (0)123 456789',
  unnamed: 'Unbenannt',
  search: 'Suche nach Name, E-Mail, Telefon oder Benutzername',
  check_user_detail: 'Benutzerdetails überprüfen',
  placeholder_title: 'Benutzerverwaltung',
  placeholder_description:
    'Jeder Benutzer hat ein Profil mit allen Benutzerinformationen. Es besteht aus grundlegenden Daten, sozialen Identitäten und benutzerdefinierten Daten.',
  dev_tenant_data_retention_notice:
    'In Entwicklungs-Tenants werden Benutzerkonten, die älter als 90 Tage sind, automatisch gelöscht. <a>Mehr erfahren</a>',
  retention: {
    unlinked_notice:
      'In Entwicklungs-Tenants werden Benutzerkonten, die älter als 90 Tage sind, automatisch gelöscht. Verknüpfe diesen Tenant mit einem Pro- oder Enterprise-Tenant und wähle dann aus, welche Testbenutzer du behalten möchtest. <a>Mehr erfahren</a>',
    linked_notice:
      'Logto Cloud löscht in diesem Entwicklungs-Tenant alle Konten, die älter als 90 Tage sind, sofern sie nicht zur Aufbewahrung markiert sind. <a>Mehr erfahren</a>',
    retained: 'Aufbewahrt',
    counter: '{{total}} von {{limit}} aufbewahrt',
    retain: 'Benutzer aufbewahren',
    stop: 'Aufbewahrung beenden',
    stop_title: 'Aufbewahrung von {{name}} beenden?',
    stop_warning:
      'Logto Cloud löscht dieses Konto bei der nächsten planmäßigen Bereinigung, wenn es dann älter als 90 Tage ist.',
    limit_reached:
      'Alle {{limit}} Plätze sind belegt. Beende zuerst die Aufbewahrung eines anderen Benutzers.',
    saved: 'Der Benutzer wird aufbewahrt.',
    stopped: 'Der Benutzer wird nicht mehr aufbewahrt.',
    unlinked: 'Dieser Mandant ist nicht mehr mit einem Produktionsmandanten verknüpft.',
  },
};

export default Object.freeze(users);
