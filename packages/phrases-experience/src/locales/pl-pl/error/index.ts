import password_rejected from './password-rejected.js';

const error = {
  general_required: `{{types, list(type: disjunction;)}} jest wymagany`,
  general_invalid: `{{types, list(type: disjunction;)}} jest nieprawidłowe`,
  invalid_min_max_input: 'Wartość powinna być pomiędzy {{minValue}} a {{maxValue}}',
  invalid_min_max_length: 'Długość wartości powinna być pomiędzy {{minLength}} a {{maxLength}}',
  username_required: 'Nazwa użytkownika jest wymagana',
  password_required: 'Hasło jest wymagane',
  username_exists: 'Nazwa użytkownika już istnieje',
  username_should_not_start_with_number: 'Nazwa użytkownika nie powinna zaczynać się od liczby',
  username_invalid_charset:
    'Nazwa użytkownika powinna zawierać tylko litery, liczby lub podkreślenia.',
  username_too_short: 'Nazwa użytkownika musi mieć co najmniej {{min}} znaków.',
  username_too_long: 'Nazwa użytkownika może mieć maksymalnie {{max}} znaków.',
  username_uppercase_not_allowed: 'Duże litery nie są dozwolone w nazwach użytkowników.',
  username_lowercase_not_allowed: 'Małe litery nie są dozwolone w nazwach użytkowników.',
  username_numbers_not_allowed: 'Liczby nie są dozwolone w nazwach użytkowników.',
  username_underscore_not_allowed: 'Podkreślenia nie są dozwolone w nazwach użytkowników.',
  invalid_email: 'Nieprawidłowy adres e-mail',
  invalid_phone: 'Nieprawidłowy numer telefonu',
  phone_number_not_allowed: 'Ten numer telefonu nie może otrzymywać kodów weryfikacyjnych.',
  passwords_do_not_match: 'Hasła nie pasują do siebie.',
  invalid_passcode: 'Nieprawidłowy kod weryfikacyjny.',
  device_code_required: 'Kod jest wymagany.',
  invalid_device_code: 'Kod urządzenia jest nieprawidłowy.',
  device_flow_aborted: 'Żądanie logowania zostało przerwane.',
  invalid_connector_auth: 'Nieprawidłowa autoryzacja',
  invalid_connector_request: 'Nieprawidłowe dane konektora',
  unknown: 'Nieznany błąd.',
  invalid_session: 'Sesja nie znaleziona. Proszę wróć i zaloguj się ponownie.',
  timeout: 'Czas żądania upłynął.',
  password_rejected,
  sso_not_enabled: 'Pojedyncze logowanie nie jest włączony dla tego konta e-mail.',
  invalid_link: 'Nieprawidłowy link',
  invalid_link_description: 'Twój jednorazowy token mógł wygasnąć lub nie jest już ważny.',
  captcha_verification_failed: 'Weryfikacja captcha nie powiodła się.',
  send_verification_code_failed:
    'Nie udało się wysłać kodu weryfikacyjnego. Spróbuj ponownie później.',
  send_verification_code_failed_use_password:
    'Nie udało się wysłać kodu weryfikacyjnego. Zaloguj się zamiast tego za pomocą hasła.',
  terms_acceptance_required: 'Wymagana akceptacja warunków',
  terms_acceptance_required_description: 'Musisz zaakceptować warunki, aby kontynuować.',
  something_went_wrong: 'Coś poszło nie tak',
  account_suspended: 'Konto zawieszone',
  account_suspended_description:
    'To konto zostało zawieszone. Skontaktuj się z administratorem, aby uzyskać pomoc.',
  access_denied: 'Odmowa dostępu',
  application_access_denied:
    'Nie masz uprawnień do dostępu do tej aplikacji.\nSkontaktuj się z administratorem, aby uzyskać pomoc.',
  feature_not_enabled:
    'Nie masz uprawnień do dostępu do tej funkcji. Skontaktuj się z administratorem, aby uzyskać pomoc.',
  wallet_not_found:
    'Nie wykryto portfela Ethereum. Zainstaluj rozszerzenie portfela w przeglądarce i spróbuj ponownie.',
  wallet_not_supported:
    'Logowanie portfelem jest obsługiwane tylko w przeglądarce z zainstalowanym rozszerzeniem portfela.',
  wallet_request_rejected: 'Żądanie portfela zostało odrzucone. Spróbuj ponownie.',
  wallet_unsupported_chain:
    'Twój portfel jest połączony z nieobsługiwaną siecią. Przełącz sieć i spróbuj ponownie.',
  wallet_signature_invalid: 'Podpis portfela jest nieprawidłowy lub wygasł. Spróbuj ponownie.',
  organization_access_denied: 'Odmowa dostępu do organizacji',
  organization_membership_required:
    'Nie jesteś członkiem tej organizacji.\nSkontaktuj się z administratorem lub przełącz się na inne konto.',
};

export default Object.freeze(error);
