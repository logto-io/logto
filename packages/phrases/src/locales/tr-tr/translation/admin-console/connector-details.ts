const connector_details = {
  page_title: 'Bağdaştırıcı ayrıntıları',
  back_to_connectors: 'Bağdaştırıcılara geri dön',
  check_readme: 'READMEye bak',
  settings: 'Genel ayarlar',
  settings_description:
    'Hızlı sosyal giriş ve sosyal hesap bağlantısı için üçüncü taraf sağlayıcılarla entegre edin',
  setting_description_with_token_storage_supported:
    'Hızlı sosyal giriş, sosyal hesap bağlantısı ve API erişimi için üçüncü taraf sağlayıcılarla entegre edin.',
  email_connector_settings_description:
    'E-posta ile kayıt ve giriş özelliklerini etkinleştirmek için e-posta gönderim sağlayıcınızla entegre olun.',
  email_sync: {
    label: 'E-posta senkronizasyonunu devre dışı bırak',
    description:
      'Sağlayıcıdan gelen e-posta adresinin kullanıcı profiliyle senkronize edilmesini durdurmak için bu seçeneği açın.',
    tips: {
      'amazon-universal':
        'Amazon, “email” alanının doğrulanıp doğrulanmadığını bildirmez. Senkronizasyon kapalıyken adres yalnızca “rawData” içinde kalır.',
      'azuread-universal':
        'Microsoft Graph, “mail” özniteliğinin doğrulanıp doğrulanmadığını bildirmez. Dizin yöneticisi herhangi bir adres belirleyebilir. Senkronizasyon kapalıyken adres yalnızca “rawData” içinde kalır.',
      'dingtalk-web':
        'DingTalk, “email” alanının doğrulanıp doğrulanmadığını bildirmez. Senkronizasyon kapalıyken adres yalnızca “rawData” içinde kalır.',
      'facebook-universal':
        'Facebook, “email” alanının doğrulanıp doğrulanmadığını bildirmez. Senkronizasyon kapalıyken adres yalnızca “rawData” içinde kalır.',
      'feishu-web':
        'Feishu, “email” alanının doğrulanıp doğrulanmadığını bildirmez. Kiracı yöneticisi bu adresi iletişim bilgisi olarak içe aktarır. Senkronizasyon kapalıyken adres yalnızca “rawData” içinde kalır.',
      'naver-universal':
        'Naver, “email” alanının doğrulanıp doğrulanmadığını bildirmez. Kullanıcı harici bir adres belirleyebilir. Senkronizasyon kapalıyken adres yalnızca “rawData” içinde kalır.',
      'wecom-universal':
        'WeCom, “email” alanının doğrulanıp doğrulanmadığını bildirmez. Adres, bir yönetici tarafından veya kişi senkronizasyonu sırasında değiştirilebilir. Senkronizasyon kapalıyken adres yalnızca “rawData” içinde kalır.',
      oauth2:
        'OAuth 2.0, kullanıcı bilgileri uç noktasından “email” alanına eşlenen adresin doğrulanıp doğrulanmadığını belirtmek için standart bir yöntem tanımlamaz. Senkronizasyon kapalıyken adres yalnızca “rawData” içinde kalır.',
      saml: 'SAML, profil eşlemesinde (Profile Mapping) “email” alanına eşlenen özniteliğin doğrulanıp doğrulanmadığını belirtmek için standart bir yöntem tanımlamaz. Senkronizasyon kapatıldığında adres senkronize edilen profile dahil edilmez.',
    },
  },
  email_sync_warning:
    'E-posta senkronizasyonu açık. Logto, e-posta adresine göre hesapları birbirine bağlayabilir. Sağlayıcının e-posta adreslerinin kullanıcılara ait olduğunu doğruladığından emin olun.',
  parameter_configuration: 'Parametre yapılandırması',
  test_connection: 'Bağlantıyı test et',
  save_error_empty_config: 'Lütfen yapılandırmayı girin',
  send: 'Gönder',
  send_error_invalid_format: 'Geçersiz giriş',
  edit_config_label: 'Json girin',
  test_email_sender: 'Eposta bağdaştırıcınızı test edin',
  test_sms_sender: 'SMS bağdaştırıcınızı test edin',
  test_email_placeholder: 'john.doe@example.com',
  test_sms_placeholder: '+90 555 123 45 67',
  test_message_sent: 'Test mesajı gönderildi',
  test_sender_description:
    'Logto testler için "Generic" şablonunu kullanır. Bağlantınız doğru şekilde yapılandırılmışsa bir mesaj alacaksınız.',
  options_change_email: 'Eposta bağdaştırıcınızı değiştirin',
  options_change_sms: 'SMS bağdaştırıcınızı değiştirin',
  connector_deleted: 'Bağdaştırıcı başarıyla silindi',
  type_email: 'Eposta bağdaştırıcısı',
  type_sms: 'SMS bağdaştırıcısı',
  type_social: 'Sosyal bağdaştırıcı',
  in_used_social_deletion_description:
    'Bu bağdaştırıcı, giriş deneyiminizde kullanımda. Silerek, <name/> giriş deneyiminiz, giriş deneyimi ayarlarında silinecektir. Geri eklemeye karar verirseniz yeniden yapılandırmanız gerekecektir.',
  in_used_passwordless_deletion_description:
    'Bu {{name}} giriş deneyiminizde kullanımda. Silerek, giriş deneyiminiz çözülünceye kadar doğru çalışmayacaktır. Geri eklemeye karar verirseniz yeniden yapılandırmanız gerekecektir.',
  deletion_description:
    'Bu bağdaştırıcıyı kaldırıyorsunuz. Geri alınamaz ve geri eklemeye karar verirseniz yeniden yapılandırmanız gerekecektir.',
  logto_email: {
    total_email_sent: 'Toplam e-posta gönderildi: {{value, number}}',
    total_email_sent_tip:
      'Logto dahili e-posta için güvenli ve stabil SendGrid kullanır. Tamamen ücretsizdir. <a>Daha fazla bilgi edinin</a>',
    hosted_email_usage: {
      daily: 'Günlük <value>{{usage, number}}</value> / {{limit, number}}',
      daily_unlimited: 'Günlük <value>{{usage, number}}</value>',
      monthly: 'Aylık <value>{{usage, number}}</value> / {{limit, number}}',
      monthly_unlimited: 'Aylık <value>{{usage, number}}</value>',
      tip: 'Free ve Development planları, günlük ve aylık yerleşik e-posta hizmeti limitleri içerir.',
      email: 'Yerleşik e-posta',
      count_only: 'Aşım ücreti yok',
      billing_starts:
        'Aşım ücretleri {{date}} tarihinde veya sonrasında başlayan ilk fatura döneminde geçerli olur.',
      rate: 'Her 1.000 ek e-posta için {{rate}}',
      overage: 'Aşım: {{cost}}',
      banner: {
        low_balance:
          'E-posta kotanız tükenmek üzere. Göndermeye devam etmek için <wallet>bakiye yükleyin</wallet>.',
        insufficient_balance:
          'Yerleşik e-posta gönderimi durdu. Ek e-posta göndermek için <wallet>bakiye yükleyin</wallet>.',
        spend_limit:
          'Yerleşik e-posta gönderimi durdu. <wallet>Günlük e-posta harcama sınırını kontrol edin</wallet>.',
        approaching_both:
          'E-posta kotanız tükenmek üzere. Kotanız tükendiğinde gönderime devam etmek için <wallet>bakiye yükleyin ve günlük e-posta harcama sınırını artırın</wallet>.',
        blocked_by_both:
          'Yerleşik e-posta gönderimi durdu. Gönderime devam etmek için <wallet>bakiye yükleyin ve günlük e-posta harcama sınırını artırın</wallet>.',
        approaching:
          'Logto yerleşik e-posta hizmeti gönderim sınırınıza yaklaşıyorsunuz. Logto yerleşik e-posta hizmetini kullanmaya devam etmek için <provider>kendi e-posta sağlayıcınızı bağlayın</provider> veya <upgrade>planınızı yükseltin</upgrade>.',
        reached:
          'Logto yerleşik e-posta hizmeti gönderim sınırınıza ulaştınız, bu da oturum açma e-postalarını kesintiye uğratabilir. Logto yerleşik e-posta hizmetini kullanmaya devam etmek için <provider>kendi e-posta sağlayıcınızı bağlayın</provider> veya <upgrade>planınızı yükseltin</upgrade>.',
      },
    },
    email_template_title: 'E-posta Şablonu',
    template_description:
      'Yerleşik e-posta, doğrulama e-postalarının sorunsuz teslimi için varsayılan şablonları kullanır. Herhangi bir yapılandırma gerektirmez ve temel marka bilgilerini özelleştirebilirsiniz.',
    template_description_link_text: 'Şablonları görüntüle',
    description_action_text: 'Şablonları görüntüle',
    from_email_field: 'Kimden e-posta',
    sender_name_field: 'Gönderen adı',
    sender_name_tip:
      'E-postalar için gönderen adını özelleştirin. Boş bırakılırsa, varsayılan ad olarak "Verification" kullanılacaktır.',
    sender_name_placeholder: 'Gönderen adınızı girin',
    company_information_field: 'Şirket bilgileri',
    company_information_description:
      'E-postaların alt kısmında şirket adınızı, adresinizi veya posta kodunuzu görüntüleyin.',
    company_information_placeholder: 'Şirketinizin temel bilgileri',
    email_logo_field: 'Eposta logosu',
    email_logo_tip:
      'Marka logonuzu e-postaların en üstüne yerleştirin. Hem açık mod hem de koyu mod için aynı resmi kullanın.',
    urls_not_allowed: 'URLler izin verilmez',
    test_notes: 'Logto testler için "Generic" şablonunu kullanır.',
  },
  google_one_tap: {
    title: 'Google One Tap',
    description:
      'Google One Tap , kullanıcıların web sitenize güvenli ve kolay bir şekilde giriş yapmalarını sağlar.',
    enable_google_one_tap: "Google One Tap'i Etkinleştir",
    enable_google_one_tap_description:
      "Giriş deneyiminizde Google One Tap'i etkinleştirin: Kullanıcıların cihazlarında zaten oturum açmışlarsa Google hesaplarıyla hızlıca kayıt olmalarını veya giriş yapmalarını sağlayın.",
    configure_google_one_tap: "Google One Tap'i Yapılandır",
    auto_select: 'Mümkünse kimlik bilgilerini otomatik seç',
    close_on_tap_outside: 'Kullanıcı dışarıya tıklarsa istemi iptal et',
    itp_support: "<a>ITP tarayıcılarda Yükseltilmiş One Tap UX'i</a> etkinleştir",
  },
  sign_in_experience: {
    in_use: 'Oturum açma için etkin',
    not_in_use: 'Oturum açma için devre dışı',
  },
  email_logs: {
    title: 'E-posta kayıtları',
    time: 'Zaman',
    recipient: 'Alıcı',
    recipient_placeholder: 'Alıcının tam adresiyle ara',
    template_type: 'Şablon türü',
    status: 'Durum',
    status_sent: 'Gönderildi',
    status_failed: 'Başarısız',
    language_tag: 'Dil',
    provider_message_id: 'Sağlayıcı mesaj kimliği',
    previous_page: 'Önceki',
    next_page: 'Sonraki',
  },
};

export default Object.freeze(connector_details);
