const user = {
  id_already_in_use: 'Bu kullanıcı kimliği zaten kullanımda.',
  username_already_in_use: 'Bu kullanıcı adı zaten kullanımda.',
  username_starts_with_number: 'Kullanıcı adı bir sayı ile başlayamaz.',
  username_invalid_charset_hard: 'Kullanıcı adı yalnızca harfler, sayılar ve alt çizgi içerebilir.',
  username_too_short: 'Kullanıcı adı çok kısa.',
  username_too_long: 'Kullanıcı adı çok uzun.',
  username_uppercase_not_allowed: 'Kullanıcı adı büyük harf içeremez.',
  username_lowercase_not_allowed: 'Kullanıcı adı küçük harf içeremez.',
  username_numbers_not_allowed: 'Kullanıcı adı rakam içeremez.',
  username_underscore_not_allowed: 'Kullanıcı adı alt çizgi içeremez.',
  email_already_in_use: 'Bu e-posta mevcut bir hesapla ilişkilendirilmiştir.',
  phone_already_in_use: 'Bu telefon numarası mevcut bir hesapla ilişkilendirilmiştir.',
  invalid_email: 'Geçersiz e-posta adresi.',
  invalid_phone: 'Geçersiz telefon numarası.',
  email_not_exist: 'E-posta adresi henüz kaydedilmedi.',
  phone_not_exist: 'Telefon numarası henüz kaydedilmedi',
  identity_not_exist: 'Sosyal platform hesabı henüz kaydedilmedi.',
  sso_identity_not_exist: 'Kurumsal SSO hesabı henüz kaydedilmedi.',
  identity_already_in_use: 'Sosyal platform hesabı kaydedildi.',
  social_account_exists_in_profile: 'Bu sosyal hesap zaten ilişkilendirilmiş.',
  social_provider_already_linked:
    'Bu sağlayıcıya ait başka bir hesap zaten bağlı. O hesapla veya başka bir yöntemle oturum açın.',
  cannot_delete_self: 'Kendinizi silemezsiniz.',
  sign_up_method_not_enabled: 'Bu kayıt yöntemi etkin değil.',
  sign_in_method_not_enabled: 'Bu oturum açma yöntemi etkin değil.',
  same_password: 'Yeni şifre, eski şifrenizle aynı olamaz.',
  password_required_in_profile: 'Oturum açmadan önce bir şifre belirlemeniz gerekiyor.',
  new_password_required_in_profile: 'Yeni bir şifre belirlemeniz gerekiyor.',
  password_exists_in_profile: 'Şifre profilinizde zaten mevcut.',
  username_required_in_profile: 'Oturum açmadan önce bir kullanıcı adı belirlemeniz gerekiyor.',
  username_exists_in_profile: 'Kullanıcı adı profilinizde zaten mevcut.',
  email_required_in_profile: 'Oturum açmadan önce bir e-posta adresi eklemeniz gerekiyor.',
  email_exists_in_profile: 'Profiliniz zaten bir e-posta adresi ile ilişkilendirilmiştir.',
  phone_required_in_profile: 'Oturum açmadan önce bir telefon numarası eklemeniz gerekiyor.',
  phone_exists_in_profile: 'Profiliniz zaten bir telefon numarası ile ilişkilendirilmiştir.',
  email_or_phone_required_in_profile:
    'Oturum açmadan önce bir e-posta adresi veya telefon numarası eklemeniz gerekiyor.',
  suspended: 'Bu hesap askıya alındı.',
  user_not_exist: '{{identifier}} kimliğine sahip kullanıcı mevcut değil.',
  missing_profile: 'Oturum açmadan önce ek bilgi sağlamanız gerekiyor.',
  role_exists: '{{roleId}} rol kimliği bu kullanıcıya zaten eklenmiştir.',
  invalid_role_type: 'Geçersiz rol türü, makine-makine rolü kullanıcıya atanamaz.',
  suggest_mfa: "Daha iyi hesap güvenliği için MFA'yı hesabınıza bağlamanızı öneririz.",
  missing_mfa: 'Oturum açmadan önce ekstra MFA bağlamanız gerekiyor.',
  totp_already_in_use: 'TOTP zaten kullanımda.',
  backup_code_already_in_use: 'Yedek kod zaten kullanımda.',
  email_mfa_already_in_use: 'E-posta doğrulama kodu MFA zaten kullanımda.',
  phone_mfa_already_in_use: 'SMS doğrulama kodu MFA zaten kullanımda.',
  email_mfa_requires_primary_email:
    'E-posta doğrulama kodu MFA kullanmak için kullanıcının birincil e-posta adresi olmalıdır.',
  phone_mfa_requires_primary_phone:
    'SMS doğrulama kodu MFA kullanmak için kullanıcının birincil telefon numarası olmalıdır.',
  password_algorithm_required: 'Şifre algoritması gereklidir.',
  password_and_digest: 'Düz metin şifresini ve şifre özetini aynı anda belirleyemezsiniz.',
  personal_access_token_name_exists: 'Kişisel erişim belirteci adı zaten mevcut.',
  personal_access_token_limit_exceeded:
    'En fazla {{limit}} etkin kişisel erişim belirtecine sahip olabilirsiniz.',
  personal_access_token_invalid_expiration:
    'Son kullanma zamanı gelecekte olmalı ve şu andan itibaren en fazla {{maxDays}} gün sonra olmalıdır.',
  totp_secret_invalid: 'Geçersiz TOTP sırrı sağlandı.',
  wrong_backup_code_format: 'Yedek kod biçimi geçersiz.',
  username_required: 'Kullanıcı adı gerekli bir tanımlayıcıdır, boş bırakılamaz.',
  email_or_phone_required:
    'E-posta adresi veya telefon numarası gerekli bir tanımlayıcıdır, en az bir tanesi gereklidir.',
  last_sign_in_method_required:
    'Hesabınızda kullanılabilir en az bir oturum açma yöntemi bulundurmanız gerekir.',
  email_required: 'E-posta adresi gerekli bir tanımlayıcıdır, boş bırakılamaz.',
  phone_required: 'Telefon numarası gerekli bir tanımlayıcıdır, boş bırakılamaz.',
  enterprise_sso_identity_not_exists:
    'Kullanıcının belirtilen SSO bağlantı kimliği ile bağlantılı bir kurumsal kimliği yoktur: {{ ssoConnectorId }}.',
  identity_not_exists_in_current_user:
    'Belirtilen kimlik mevcut kullanıcı hesabında mevcut değil. Lütfen devam etmeden önce kimliği ekleyin.',
  passkey_preferred: 'Oturum açma sürecini basitleştirmek için bir passkey oluşturun.',
  retention_requires_dev_tenant:
    'Kullanıcıları yalnızca geliştirme kiracılarında saklayabilirsiniz.',
  retention_limit_exceeded:
    'Her geliştirme kiracısında en fazla {{limit}} kullanıcı saklayabilirsiniz.',
};

export default Object.freeze(user);
