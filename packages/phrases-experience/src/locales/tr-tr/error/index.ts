import password_rejected from './password-rejected.js';

const error = {
  general_required: '{{types, list(type: disjunction;)}} gerekli',
  general_invalid: '{{types, list(type: disjunction;)}} geçersiz',
  invalid_min_max_input: 'Girdi değeri {{minValue}} ile {{maxValue}} arasında olmalı',
  invalid_min_max_length:
    'Girdi değerinin uzunluğu {{minLength}} ile {{maxLength}} arasında olmalı',
  username_required: 'Kullanıcı adı gerekli.',
  password_required: 'Şifre gerekli.',
  username_exists: 'Kullanıcı adı mevcut.',
  username_should_not_start_with_number: 'Kullanıcı adı sayı ile başlayamaz.',
  username_invalid_charset: 'Kullanıcı adı yalnızca harf,sayı veya alt çizgi içermeli.',
  username_too_short: 'Kullanıcı adı en az {{min}} karakter uzunluğunda olmalıdır.',
  username_too_long: 'Kullanıcı adı en fazla {{max}} karakter uzunluğunda olmalıdır.',
  username_uppercase_not_allowed: 'Kullanıcı adlarında büyük harflere izin verilmiyor.',
  username_lowercase_not_allowed: 'Kullanıcı adlarında küçük harflere izin verilmiyor.',
  username_numbers_not_allowed: 'Kullanıcı adlarında rakamlara izin verilmiyor.',
  username_underscore_not_allowed: 'Kullanıcı adlarında alt çizgilere izin verilmiyor.',
  invalid_email: 'E-posta adresi geçersiz',
  invalid_phone: 'Telefon numarası geçersiz',
  phone_number_not_allowed: 'Bu telefon numarasının doğrulama kodu almasına izin verilmiyor.',
  passwords_do_not_match: 'Şifreler eşleşmiyor',
  invalid_passcode: 'Doğrulama kodu geçersiz.',
  device_code_required: 'Kod gerekli.',
  invalid_device_code: 'Cihaz kodu geçersiz.',
  device_flow_aborted: 'Oturum açma isteği kesildi.',
  invalid_connector_auth: 'Yetki geçersiz',
  invalid_connector_request: 'Bağlayıcı veri geçersiz',
  unknown: 'Bilinmeyen hata.',
  invalid_session: 'Oturum bulunamadı. Lütfen geri dönüp tekrar giriş yapınız.',
  timeout: 'Oturum zaman aşımına uğradı. Lütfen geri dönüp tekrar giriş yapınız.',
  password_rejected,
  sso_not_enabled: 'Bu e-posta hesabı için tek oturum açma etkin değil.',
  invalid_link: 'Geçersiz bağlantı',
  invalid_link_description:
    'Tek kullanımlık belirtecin süresi dolmuş olabilir veya artık geçerli değil.',
  captcha_verification_failed: 'Captcha doğrulama hatası.',
  send_verification_code_failed: 'Doğrulama kodu gönderilemedi. Lütfen daha sonra tekrar dene.',
  send_verification_code_failed_use_password:
    'Doğrulama kodu gönderilemedi. Lütfen bunun yerine şifrenle giriş yap.',
  terms_acceptance_required: 'Şartların kabulü gerekli',
  terms_acceptance_required_description: 'Devam etmek için şartları kabul etmelisiniz.',
  something_went_wrong: 'Bir şeyler yanlış gitti',
  account_suspended: 'Hesap askıya alındı',
  account_suspended_description:
    'Bu hesap askıya alındı. Yardım için lütfen yöneticiyle iletişime geçin.',
  access_denied: 'Erişim reddedildi',
  application_access_denied:
    'Bu uygulamaya erişim izniniz yok.\nYardım için lütfen yöneticinizle iletişime geçin.',
  feature_not_enabled:
    'Bu özelliğe erişim izniniz yok. Yardım için lütfen yöneticinizle iletişime geçin.',
  wallet_not_found:
    'Ethereum cüzdanı bulunamadı. Tarayıcınıza bir cüzdan uzantısı yükleyip tekrar deneyin.',
  wallet_not_supported:
    'Cüzdanla oturum açma yalnızca cüzdan uzantısı yüklü bir tarayıcıda desteklenir.',
  wallet_request_rejected: 'Cüzdan isteği reddedildi. Lütfen tekrar deneyin.',
  wallet_unsupported_chain:
    'Cüzdanınız desteklenmeyen bir ağa bağlı. Ağı değiştirip tekrar deneyin.',
  wallet_signature_invalid: 'Cüzdan imzası geçersiz veya süresi dolmuş. Lütfen tekrar deneyin.',
  organization_access_denied: 'Organizasyon erişimi reddedildi',
  organization_membership_required:
    'Bu organizasyonun üyesi değilsiniz.\nLütfen yöneticinizle iletişime geçin veya başka bir hesaba geçin.',
};

export default Object.freeze(error);
