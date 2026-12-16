const oidc_configs = {
  sessions_card_title: 'Sesje Logto',
  sessions_card_description:
    'Dostosuj politykę sesji przechowywaną przez serwer autoryzacji Logto. Rejestruje ona globalny stan uwierzytelnienia użytkownika, aby umożliwić SSO i cichą ponowną autoryzację między aplikacjami.',
  session_max_ttl_in_days: 'Maksymalny czas życia sesji (TTL) w dniach',
  session_max_ttl_in_days_tip:
    'Bezwzględny limit czasu życia liczony od utworzenia sesji. Niezależnie od aktywności sesja kończy się po upływie tego stałego czasu.',
  cloud_private_key_rotation_notice:
    'W Logto Cloud rotacja klucza prywatnego zaczyna obowiązywać po 4-godzinnym okresie karencji.',
  conformance_card_title: 'Zgodność z OIDC',
  conformance_card_description:
    'Wybierz, czy tokeny ID i odpowiedzi userinfo mają być w pełni zgodne ze standardem OIDC.',
  updated_at_in_seconds: 'Zwracaj `updated_at` w sekundach',
  updated_at_in_seconds_description:
    'Zwracaj `updated_at` jako liczbę sekund od początku epoki Uniksa, zgodnie z wymaganiami OIDC. Gdy to ustawienie jest wyłączone, Logto używa poprzedniego formatu w milisekundach. Zmiana tego ustawienia wpływa również na aplikacje SAML, które mapują `updated_at`.',
};

export default Object.freeze(oidc_configs);
