const connector_details = {
  page_title: 'Szczegóły konektora',
  back_to_connectors: 'Powrót do konektorów',
  check_readme: 'Sprawdź README',
  settings: 'Ustawienia ogólne',
  settings_description:
    'Integracja z dostawcami zewnętrznymi w celu szybkiego logowania społecznościowego i łączenia kont społecznościowych',
  setting_description_with_token_storage_supported:
    'Integracja z dostawcami zewnętrznymi w celu szybkiego logowania społecznościowego, łączenia kont społecznościowych i dostępu do API.',
  email_connector_settings_description:
    'Zintegruj się ze swoim dostawcą usług e-mail, aby umożliwić użytkownikom końcowym rejestrację i logowanie bez hasła za pośrednictwem e-maila.',
  email_sync: {
    label: 'Wyłącz synchronizację adresów e-mail',
    description:
      'Włącz tę opcję, aby przestać synchronizować adres e-mail od dostawcy z profilem użytkownika.',
    tips: {
      'amazon-universal':
        'Amazon nie informuje, czy pole „email” zostało zweryfikowane. Po wyłączeniu synchronizacji adres pozostaje wyłącznie w „rawData”.',
      'azuread-universal':
        'Microsoft Graph nie informuje, czy atrybut „mail” został zweryfikowany. Administrator katalogu może ustawić dowolny adres. Po wyłączeniu synchronizacji adres pozostaje wyłącznie w „rawData”.',
      'dingtalk-web':
        'DingTalk nie informuje, czy pole „email” zostało zweryfikowane. Po wyłączeniu synchronizacji adres pozostaje wyłącznie w „rawData”.',
      'facebook-universal':
        'Facebook nie informuje, czy pole „email” zostało zweryfikowane. Po wyłączeniu synchronizacji adres pozostaje wyłącznie w „rawData”.',
      'feishu-web':
        'Feishu nie informuje, czy pole „email” zostało zweryfikowane. Administrator dzierżawy importuje ten adres jako dane kontaktowe. Po wyłączeniu synchronizacji adres pozostaje wyłącznie w „rawData”.',
      'naver-universal':
        'Naver nie informuje, czy pole „email” zostało zweryfikowane. Użytkownik może podać adres zewnętrzny. Po wyłączeniu synchronizacji adres pozostaje wyłącznie w „rawData”.',
      'wecom-universal':
        'WeCom nie informuje, czy pole „email” zostało zweryfikowane. Adres może się zmienić w wyniku działania administratora lub synchronizacji kontaktów. Po wyłączeniu synchronizacji adres pozostaje wyłącznie w „rawData”.',
      oauth2:
        'OAuth 2.0 nie określa standardowego sposobu wskazania, czy adres przypisany do pola „email” z punktu końcowego informacji o użytkowniku został zweryfikowany. Po wyłączeniu synchronizacji adres pozostaje wyłącznie w „rawData”.',
      saml: 'SAML nie określa standardowego sposobu wskazania, czy atrybut przypisany do pola „email” w mapowaniu profilu (Profile Mapping) został zweryfikowany. Po wyłączeniu synchronizacji adres nie znajdzie się w synchronizowanym profilu.',
    },
  },
  email_sync_warning:
    'Synchronizacja adresów e-mail jest włączona. Logto może łączyć konta na podstawie adresu e-mail. Upewnij się, że dostawca sprawdza, czy adresy e-mail należą do użytkowników.',
  parameter_configuration: 'Konfiguracja parametru',
  test_connection: 'Test',
  save_error_empty_config: 'Proszę wprowadzić konfigurację',
  send: 'Wyślij',
  send_error_invalid_format: 'Nieprawidłowy format danych wejściowych',
  edit_config_label: 'Wprowadź swoje dane JSON tutaj',
  test_email_sender: 'Wypróbuj konektor e-mail',
  test_sms_sender: 'Wypróbuj konektor SMS',
  test_email_placeholder: 'jan.kowalski@example.com',
  test_sms_placeholder: '+48 123-456-789',
  test_message_sent: 'Wiadomość testowa została wysłana',
  test_sender_description:
    'Logto używa szablonu "Ogólny" do testów. Otrzymasz wiadomość, jeśli twój konektor jest prawidłowo skonfigurowany.',
  options_change_email: 'Zmień konektor e-mail',
  options_change_sms: 'Zmień konektor SMS',
  connector_deleted: 'Konektor został pomyślnie usunięty',
  type_email: 'Konektor e-mail',
  type_sms: 'Konektor SMS',
  type_social: 'Konektor społecznościowy',
  in_used_social_deletion_description:
    'Ten konektor jest używany w Twoim procesie logowania. Usunięcie spowoduje usunięcie doświadczenia logowania <name/> w ustawieniach doświadczenia logowania. Będziesz musiał go ponownie skonfigurować, jeśli zdecydujesz się go dodać z powrotem.',
  in_used_passwordless_deletion_description:
    'Ten {{name}} jest używany w Twoim procesie logowania. Usunięcie spowoduje, że Twoje doświadczenie logowania nie będzie działać poprawnie, dopóki nie rozwiążesz konfliktu. Będziesz musiał go ponownie skonfigurować, jeśli zdecydujesz się go dodać z powrotem.',
  deletion_description:
    'Usuwasz ten konektor. Nie można tego cofnąć, będziesz musiał go ponownie skonfigurować, jeśli zdecydujesz się go ponownie dodać.',
  logto_email: {
    total_email_sent: 'Wysłano łącznie emaili: {{value, number}}',
    total_email_sent_tip:
      'Logto wykorzystuje SendGrid do bezpiecznej i stabilnej wysyłki wbudowanych wiadomości e-mail. Jest to całkowicie darmowe do użytku. <a>Więcej informacji</a>',
    hosted_email_usage: {
      daily: 'Dziennie <value>{{usage, number}}</value> / {{limit, number}}',
      daily_unlimited: 'Dziennie <value>{{usage, number}}</value>',
      monthly: 'Miesięcznie <value>{{usage, number}}</value> / {{limit, number}}',
      monthly_unlimited: 'Miesięcznie <value>{{usage, number}}</value>',
      tip: 'Plany Free i Development obejmują dzienne i miesięczne limity wbudowanej usługi e-mail.',
      email: 'Wbudowana poczta',
      count_only: 'Bez opłat za przekroczenie limitu',
      billing_starts:
        'Opłaty za nadwyżkę obowiązują od pierwszego cyklu zaczynającego się {{date}} lub później.',
      rate: '{{rate}} za 1000 dodatkowych e-maili',
      overage: 'Nadwyżka: {{cost}}',
      banner: {
        low_balance:
          'Pakiet e-maili jest na wyczerpaniu. <wallet>Doładuj saldo</wallet>, aby nadal wysyłać wiadomości.',
        insufficient_balance:
          'Wysyłanie przez wbudowaną pocztę zostało wstrzymane. <wallet>Doładuj saldo</wallet>, aby wysłać więcej wiadomości.',
        spend_limit:
          'Wysyłanie przez wbudowaną pocztę zostało wstrzymane. <wallet>Sprawdź dzienny limit wydatków na e-maile</wallet>.',
        approaching_both:
          'Pakiet e-maili jest na wyczerpaniu. <wallet>Doładuj saldo i zwiększ dzienny limit wydatków na e-maile</wallet>, aby nadal wysyłać wiadomości po wyczerpaniu pakietu.',
        blocked_by_both:
          'Wysyłanie przez wbudowaną pocztę zostało wstrzymane. <wallet>Doładuj saldo i zwiększ dzienny limit wydatków na e-maile</wallet>, aby wznowić wysyłanie.',
        approaching:
          'Zbliżasz się do limitu wysyłki wbudowanej usługi e-mail Logto. <provider>Podłącz własnego dostawcę poczty e-mail</provider> lub <upgrade>ulepsz swój plan</upgrade>, aby nadal korzystać z wbudowanej usługi e-mail Logto.',
        reached:
          'Osiągnięto limit wysyłki wbudowanej usługi e-mail Logto, co może przerwać e-maile logowania. <provider>Podłącz własnego dostawcę poczty e-mail</provider> lub <upgrade>ulepsz swój plan</upgrade>, aby nadal korzystać z wbudowanej usługi e-mail Logto.',
      },
    },
    email_template_title: 'Szablon e-maila',
    template_description:
      'Wbudowany e-mail używa domyślnych szablonów dla bezproblemowej dostawy wiadomości weryfikacyjnych. Nie wymaga to konfiguracji, a podstawowe informacje o marce można dostosować.',
    template_description_link_text: 'Wyświetl szablony',
    description_action_text: 'Wyświetl szablony',
    from_email_field: 'Adres e-mail nadawcy',
    sender_name_field: 'Nazwa nadawcy',
    sender_name_tip:
      'Dostosuj nazwę nadawcy dla wiadomości e-mail. Jeśli pozostawisz to pole puste, domyślnie użyta zostanie nazwa "Verification".',
    sender_name_placeholder: 'Nazwa nadawcy',
    company_information_field: 'Informacje o firmie',
    company_information_description:
      'Wyświetlaj nazwę firmy, adres lub kod pocztowy na dole wiadomości e-mail, aby zwiększyć autentyczność.',
    company_information_placeholder: 'Podstawowe informacje o Twojej firmie',
    email_logo_field: 'Logo e-mail',
    email_logo_tip:
      'Wyświetl logo swojej marki na górze wiadomości e-mail. Użyj tego samego obrazu zarówno dla trybu jasnego, jak i ciemnego.',
    urls_not_allowed: 'Nie dozwolone adresy URL',
    test_notes: 'Logto używa szablonu "Ogólny" do testów.',
  },
  google_one_tap: {
    title: 'Google One Tap',
    description:
      'Google One Tap to bezpieczny i łatwy sposób, by użytkownicy mogli zalogować się na Twoją stronę.',
    enable_google_one_tap: 'Włącz Google One Tap',
    enable_google_one_tap_description:
      'Włącz Google One Tap w swoim doświadczeniu logowania: Pozwól użytkownikom szybko się zarejestrować lub zalogować za pomocą ich konta Google, jeśli są już zalogowani na swoim urządzeniu.',
    configure_google_one_tap: 'Skonfiguruj Google One Tap',
    auto_select: 'Automatyczny wybór poświadczenia, jeśli to możliwe',
    close_on_tap_outside: 'Anuluj monit, jeśli użytkownik kliknie/tapnie na zewnątrz',
    itp_support: 'Włącz <a>ulepszony UX One Tap dla przeglądarek ITP</a>',
  },
  sign_in_experience: {
    in_use: 'Włączone dla logowania ',
    not_in_use: 'Wyłączone dla logowania ',
  },
  email_logs: {
    title: 'Dzienniki e-mail',
    time: 'Czas',
    recipient: 'Odbiorca',
    recipient_placeholder: 'Szukaj po pełnym adresie odbiorcy',
    template_type: 'Typ szablonu',
    status: 'Status',
    status_sent: 'Wysłano',
    status_failed: 'Niepowodzenie',
    language_tag: 'Język',
    provider_message_id: 'ID wiadomości dostawcy',
    previous_page: 'Poprzednia',
    next_page: 'Następna',
  },
};

export default Object.freeze(connector_details);
