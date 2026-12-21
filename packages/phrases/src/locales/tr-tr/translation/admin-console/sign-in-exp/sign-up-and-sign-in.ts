const sign_up_and_sign_in = {
  identifiers_email: 'E-posta adresi',
  identifiers_phone: 'Telefon numarası',
  identifiers_username: 'Kullanıcı adı',
  identifiers_email_or_sms: 'E-posta adresi veya telefon numarası',
  identifiers_none: 'Geçersiz',
  and: 've',
  or: 'veya',
  sign_up: {
    title: 'KAYDOL',
    sign_up_identifier: 'Kayıt tanımlayıcı',
    identifier_description:
      'Yeni bir hesap oluştururken seçilen tüm kayıt tanımlayıcılar gereklidir.',
    sign_up_authentication: 'Kaydolma doğrulama ayarları',
    verification_tip:
      'Kullanıcılar, kaydolma sırasında bir doğrulama kodu girerek yapılandırdığınız e-posta veya telefon numarasını doğrulamalıdır.',
    authentication_description:
      'Seçilen tüm işlemler, kullanıcıların akışı tamamlamaları zorunlu olacaktır.',
    set_a_password_option: 'Şifrenizi oluşturun',
    verify_at_sign_up_option: 'Kaydolduğunuzda doğrulayın',
    social_only_creation_description: '(Bu sadece sosyal hesap yaratımı için geçerlidir)',
    collect_user_profile: 'Kullanıcı profili topla',
    add_profile_fields: 'Profil alanları ekle',
    profile_fields_hint: {
      not_in_list: 'Listede yok mu?',
      set_up: 'Ayarla',
      go_to: 'diğer profil alanlarını şimdi.',
    },
  },
  sign_in: {
    title: 'OTURUM AÇIN',
    sign_in_identifier_and_auth: 'Oturum açma tanımlayıcısı ve doğrulama ayarları',
    description: 'Kullanıcılar mevcut seçeneklerden herhangi biriyle oturum açabilir.',
    add_sign_in_method: 'Oturum açma yöntemi ekle',
    add_sign_up_method: 'Kayıt yöntemi ekle',
    password_auth: 'Şifre',
    verification_code_auth: 'Doğrulama kodu',
    auth_swap_tip:
      'Akışta ilk olarak hangisinin göründüğünü belirlemek için seçeneklerin yerlerini değiştirin.',
    require_auth_factor: 'En az bir doğrulama faktörü seçmeniz gerekiyor.',
    forgot_password: 'Parolamı unuttum',
    forgot_password_description:
      'Kullanıcılar, mevcut olan herhangi bir doğrulama yöntemi kullanarak şifrelerini sıfırlayabilir.',
    add_verification_method: 'Doğrulama yöntemi ekle',
    email_verification_code: 'E-posta doğrulama kodu',
    phone_verification_code: 'Telefon doğrulama kodu',
  },
  social_sign_in: {
    title: 'SOSYAL MEDYA İLE OTURUM AÇIN',
    social_sign_in: 'Sosyal medya ile oturum açın',
    description:
      'Kullanıcı, sosyal bağlantı noktası aracılığıyla kaydolurken belirlediğiniz zorunlu tanımlayıcıya bağlı olarak bir tanımlayıcı sağlaması istenebilir.',
    add_social_connector: 'Sosyal Bağlantı Noktası Ekle',
    set_up_hint: {
      not_in_list: 'Listede değil mi?',
      set_up_more: 'Daha fazlasını kur',
      go_to: 'şimdi farklı sosyal bağlantı noktalarına.',
    },
    settings_title: 'Sosyal oturum açma deneyimi',
    automatic_account_linking: 'Aynı tanımlayıcıya sahip hesapları otomatik olarak bağla',
    automatic_account_linking_tip:
      'Etkinleştirildiğinde, bir kullanıcı yeni bir sosyal kimlikle oturum açarsa ve aynı tanımlayıcıya sahip (örneğin, e-posta adresi) tam olarak bir mevcut hesap varsa, Logto sosyal kimliği otomatik olarak o hesaba bağlayacaktır. Kullanıcıya hesapları bağlamak isteyip istemediği sorulmaz.',
    required_sign_up_identifiers: 'Kullanıcılardan eksik kayıt tanımlayıcıyı sağlamalarını isteyin',
    required_sign_up_identifiers_tip:
      'Etkinleştirildiğinde, sosyal sağlayıcılar aracılığıyla oturum açan kullanıcıların, oturum açmayı tamamlamadan önce eksik olan zorunlu kayıt tanımlayıcılarını (örneğin e-posta) doldurmaları gerekmektedir.\n\nDevre dışı bırakıldığında, kullanıcılar eksik tanımlayıcıları sağlamadan devam edebilirler, hatta sosyal hesap bu tanımlayıcıları senkronize etmemiş olsa bile.',
  },
  passkey_sign_in: {
    title: 'PASSKEY İLE OTURUM AÇMA',
    passkey_sign_in: 'Passkey ile oturum açma',
    enable_passkey_sign_in_description:
      'Kullanıcıların biyometri veya güvenlik anahtarı vb. kullanarak Passkey (WebAuthn) aracılığıyla uygulamaya hızlı ve güvenli bir şekilde erişmesini sağlayın.',
    prompts: 'Passkey istemleri',
    show_passkey_button: 'Oturum açma sayfasında "Passkey ile devam et" düğmesini göster',
    show_passkey_button_tip:
      '"Passkey ile devam et" düğmesini devre dışı bırakmak, oturum açma akışını tanımlayıcı öncelikli yapar ve bir sonraki adımda şifre ve Passkey seçeneklerini gösterir.',
    allow_autofill:
      "Tanımlayıcı alanlarında kayıtlı Passkey'lerin istemini ve otomatik doldurmasını izin ver",
  },
  tip: {
    set_a_password: 'Kullanıcı adınıza benzersiz bir şifre belirlemek şarttır.',
    verify_at_sign_up:
      'Şu anda yalnızca doğrulanmış e-postayı destekliyoruz. Doğrulama yapılmazsa kullanıcı kitleniz düşük kaliteli e-posta adreslerini içerebilir.',
    password_auth:
      'Bu, kaydolma işlemi sırasında bir şifre belirleme seçeneğini etkinleştirdiğiniz için önemlidir.',
    verification_code_auth:
      'Bu, yalnızca doğrulama kodu sağlama seçeneğini etkinleştirdiğiniz için önemlidir. Kayıt işlemi sırasında şifre oluşturma izni verildiğinde kutuyu kaldırabilirsiniz.',
    email_mfa_enabled:
      'E-posta doğrulama kodu zaten MFA için etkin, bu yüzden güvenlik için birincil oturum açma yöntemi olarak tekrar kullanılamaz.',
    phone_mfa_enabled:
      'Telefon doğrulama kodu zaten MFA için etkin, bu yüzden güvenlik için birincil oturum açma yöntemi olarak tekrar kullanılamaz.',
    delete_sign_in_method: 'Bu, {{identifier}} gerekliliğini belirlediğiniz için önemlidir.',
    password_disabled_notification:
      'Kullanıcı adı ile kaydolma için "Şifrenizi oluşturun" seçeneği devre dışı bırakıldı, bu da kullanıcıların oturum açmasını engelleyebilir. Kaydetmeye devam etmek için onaylayın.',
  },
  advanced_options: {
    title: 'GELİŞMİŞ SEÇENEKLER',
    enable_single_sign_on: 'Kurumsal Tek Oturum Açmayı Etkinleştir (SSO)',
    enable_single_sign_on_description:
      'Kullanıcıların kurumsal kimlikleriyle Tek Oturum Açmayı etkinleştirin.',
    single_sign_on_hint: {
      prefix: 'Şuraya git: ',
      link: '"Kurumsal Tek Oturum Açma"',
      suffix: 'bölümüne daha fazla kurumsal bağlantı noktası kurmak için.',
    },
    show_last_sign_in_method: 'Son giriş yöntemini göster',
    show_last_sign_in_method_description:
      'Her uygulama için bu tarayıcıda en son kullanılan giriş yöntemini işaretle.',
    show_sso_branding_before_email_match:
      'E-posta alan adı eşleşmeden önce SSO bağlayıcı adlarını ve logolarını göster',
    show_sso_branding_before_email_match_description:
      'Açık olduğunda, SSO bağlayıcı adları ve logoları bir e-posta alan adı eşleşmeden önce ortak oturum açma yapılandırmasına dahil edilir. Kapalı olduğunda, yalnızca eşleşmeden sonra gösterilir.',
    enable_user_registration: 'Kullanıcı Kaydını Etkinleştir',
    enable_user_registration_description:
      'Kullanıcı kaydını etkinleştir veya devre dışı bırak. Devre dışı bırakıldığında, kullanıcılar yönetici konsolunda hala eklenilebilir, ancak kullanıcılar artık oturum açma arayüzü üzerinden hesap oluşturamaz.',
    unknown_session_redirect_url: "Bilinmeyen oturum yönlendirme URL'si",
    unknown_session_redirect_url_tip:
      "Bazen oturumun süresi dolduğunda veya kullanıcı oturum açma bağlantısını yer imlerine eklediğinde ya da paylaştığında Logto, kullanıcının oturumunu oturum açma sayfasında tanımayabilir. Varsayılan olarak, “bilinmeyen oturum” 404 hatası görünür. Kullanıcı deneyimini geliştirmek için, kullanıcıları uygulamanıza geri yönlendirmek ve kimlik doğrulamasını yeniden başlatmak için bir geri dönüş URL'si ayarlayın.",
  },
  username_policy: {
    title: 'Kullanıcı adı politikası',
    description:
      'Uzunluk, izin verilen karakterler ve büyük/küçük harf duyarlılığı dahil olmak üzere kullanıcı adı gereksinimlerini özelleştirin.',
    manage_button: 'Yönet',
    modal_title: 'Kullanıcı adı politikası',
    modal_description: 'Son kullanıcılarınız için kullanıcı adı gereksinimlerini özelleştirin.',
    length: {
      title: 'Kullanıcı adı uzunluğu',
      minimum: 'Minimum',
      maximum: 'Maksimum',
      min_greater_than_max: 'Minimum uzunluk, maksimum uzunluktan büyük olamaz.',
    },
    allowed_chars: {
      title: 'İzin verilen karakter türleri',
      uppercase: 'Büyük harfler (A-Z)',
      lowercase: 'Küçük harfler (a-z)',
      numbers: 'Sayılar (0-9)',
      underscore: 'Alt çizgiler (_)',
      no_valid_leading_char:
        'Yalnızca sayılara izin verilmez. Büyük harfler, küçük harfler veya alt çizgilerden en az birini etkinleştirin.',
      no_char_selected: 'En az bir karakter türü seçin.',
    },
    case_sensitive: {
      title: 'Büyük/küçük harfe duyarlı kullanıcı adları',
      description:
        'Büyük ve küçük harfleri farklı olarak değerlendirin. ‘user123’ ve ‘User123’ farklı kullanıcı adları olarak değerlendirilir.',
    },
    case_conflicts: {
      title: 'Mevcut kullanıcı adı çakışmaları algılandı',
      description:
        'Büyük/küçük harf duyarlılığı kapatılırsa bazı kullanıcı adları çakışır. Kaydetmeden önce aşağıdaki {{count}} çakışan grubu çözün.',
      sample_title: 'Çakışan kullanıcı adları',
    },
  },
};

export default Object.freeze(sign_up_and_sign_in);
