const tenants = {
  title: 'Ayarlar',
  description: 'Kiracı ayarlarını verimli bir şekilde yönetin ve alan adınızı özelleştirin.',
  oss_description:
    'Hesap güvenliğinizi sağlamak için hesap ayarlarınızı burada değiştirin ve kişisel bilgilerinizi yönetin.',
  tabs: {
    settings: 'Ayarlar',
    members: 'Üyeler',
    domains: 'Alan adları',
    oidc_configs: 'OIDC yapılandırmaları',
    subscription: 'Plan ve faturalandırma',
    billing_history: 'Fatura geçmişi',
    license: 'Lisans',
  },
  messaging: {
    title: 'Mesaj kredileri',
    sms_today: 'Bugünkü SMS harcaması',
    last_top_up: 'Son yükleme',
    edit_limit: 'Limiti düzenle',
    ready: 'Hazır',
    paused: 'SMS gönderimi duraklatıldı. Günlük limitiniz $0.',
    limit_reached: 'Günlük SMS limitine ulaşıldı.',
    limit_too_low:
      'Günlük limitiniz {{price}} tutarındaki bir SMS’i karşılamıyor. Limiti en az {{minimum}} olarak ayarlayın.',
    reset: 'Sıfırlanma saati: {{time}}',
    available_today: 'Bugün kullanılabilir: {{amount}}',
    balance_only: 'Yalnızca mevcut bakiyeniz kadar harcama yapabilirsiniz.',
    balance: 'Cüzdan bakiyesi',
    balance_description:
      'Yerleşik SMS hizmeti için ön ödemeli krediler. Satın alınan kredilerin süresi dolmaz.',
    top_up: 'Bakiye yükle',
    amount: 'Eklenecek kredi (USD)',
    checkout: 'Ödemeye devam et',
    amount_error: '{{min}} ile {{max}} arasında, en fazla iki ondalık basamaklı bir tutar girin.',
    checkout_pending: 'Ödeme hâlâ işleniyor olabilir. Ödeme onaylandığında bakiyeniz güncellenir.',
    spend_limits: 'Günlük harcama limitleri',
    spend_limits_description:
      'Her limit UTC gece yarısında sıfırlanır ve yalnızca kendi kanalını durdurur.',
    sms_limit: 'Günlük SMS limiti (USD)',
    email_limit: 'Günlük e-posta kota aşımı limiti (USD)',
    unlimited: 'Limitsiz',
    spent_today: 'Bugünkü harcama: {{amount}}',
    limit_error: 'En fazla iki ondalık basamaklı, negatif olmayan bir tutar girin.',
    countries: 'SMS gönderimine izin verilen ülkeler',
    countries_description:
      'Yalnızca seçili ülkelere SMS gönderebilirsiniz. Gönderim için kabul edilen her SMS için Twilio Verify ücretini ve operatörün iletim maliyetini ek ücret olmadan ödersiniz. Bir kod doğrulanmazsa Twilio Verify ücreti iade edilir. Operatörün iletim maliyeti iade edilmez.',
    country: 'Ülke veya bölge',
    rate: 'Birim ücret (USD)',
    unsupported: 'Desteklenmiyor',
    view_pricing: 'Desteklenen ülkeleri ve fiyatları görüntüle',
    pricing: 'SMS kapsamı ve fiyatları',
    pricing_description:
      'Pro ve Enterprise planlarında SMS gönderilebilir. Gönderim için kabul edilen her SMS için Twilio Verify ücretini ve operatörün iletim maliyetini ek ücret olmadan ödersiniz. Bir kod doğrulanmazsa Twilio Verify ücreti iade edilir. Kurulumdan sonra hedef ülkeleri etkinleştirin.',
    minimum_top_up: 'Minimum yükleme: {{minimum}}.',
    search_countries: 'Ülke, bölge veya telefon koduna göre ara',
    enabled_count: 'Etkin: {{total}}',
    enabled_count_unsaved: 'Etkin: {{total}} (kaydedilmedi)',
    no_matching_country: 'Eşleşen ülke veya bölge yok',
    no_longer_supported: '{{country}} artık desteklenmiyor. Kaydetmeden önce kaldırın.',
    no_countries: 'SMS göndermeden önce en az bir ülkeyi etkinleştirin.',
    empty_balance: 'Cüzdanınız boş. SMS göndermek için bakiye yükleyin.',
    low_balance:
      'Bakiyeniz $5 tutarının altında. SMS gönderiminde kesinti yaşamamak için bakiye yükleyin.',
    manage: 'Mesajlaşmayı yönet',
    history: 'Bakiye yükleme geçmişi',
    credited: 'Eklenen krediler',
    invoice: 'Faturayı görüntüle',
    logs: 'Teslimat günlükleri',
    cost: 'Maliyet (USD)',
    error: 'Hata',
    upsell_title: 'Logto SMS Service',
    upsell_description:
      'Sağlayıcı yapılandırmadan doğrulama SMS’i gönderin. Pro ve Enterprise planlarında ön ödemeli kredilerle kullanılabilir.',
  },
  license: {
    purchase_title: 'SELF-HOSTED PLANLAR',
    purchase_description:
      'Self-hosted Pro ve Kurumsal planlar, kendi örneğinizde Logto markasını gizleme, kendi arayüzünüzü kullanma, konsolda iş birliği ve sınırsız SAML uygulaması gibi ücretli özellikleri açar. Lisans anahtarınızı almak için bir plan satın alın.',
    buy_license_button: 'Lisans satın al',
    install_title: 'LİSANS KURULUMU',
    install_description:
      'Self-hosted plan satın aldıktan sonra aldığınız lisans anahtarını yapıştırın.',
    install_button: 'Lisansı kur',
    key_field: 'Lisans anahtarı',
    key_field_cloud_description:
      "Anahtar örneğinizde doğrulanır ve lisans yenilendiğinde Logto'ya gönderilir. Elinizdeki anahtarın süresi dolduysa Logto Cloud'dan yeni bir anahtar alın.",
    key_placeholder: 'Lisans anahtarınızı buraya yapıştırın',
    installed_toast: 'Lisans başarıyla kuruldu.',
    details_title: 'LİSANS',
    details_description: 'Bu örneğe kurulu lisans ve neleri kapsadığı.',
    plan_field: 'Plan',
    environment_field: 'Ortam',
    environment_production: 'Üretim',
    environment_non_production: 'Üretim dışı',
    expires_at_field: 'Bitiş tarihi',
    installed_at_field: 'Kurulum tarihi',
    last_refreshed_at_field: 'Son yenileme tarihi',
    grace_ends_at_field: 'Ek süre bitiş tarihi',
    refresh_expired_description:
      'Lisans anahtarının süresi {{expiresAt}} tarihinde doldu. Logto anahtarı yenilemeyi denerken lisanslı özellikler {{graceEndsAt}} tarihine kadar kullanılabilir.',
    refresh_refused_description:
      'Lisans {{reason}} olduğu için lisans yenileme reddedildi. Lisanslı özellikler {{graceEndsAt}} tarihine kadar kullanılabilir.',
    refusal_reason_canceled: 'iptal edildi',
    refusal_reason_unpaid: 'ödenmedi',
    refusal_reason_expired: 'süresi doldu',
    refusal_reason_revoked: 'geri alındı',
    refusal_reason_unknown: 'kullanılamıyor',
    grace_expired_cloud_description:
      "Lisansın ek süresi {{graceEndsAt}} tarihinde sona erdi. Bu örnek OSS varsayılanlarına döndü. Logto Cloud'dan yeni bir lisans anahtarı alın ve yeniden kurun.",
    get_fresh_key_button: 'Yeni lisans anahtarı al',
    replace_button: 'Lisansı değiştir',
    usage_banner_description:
      'Bu dağıtımın kullanımı, kendi barındırılan planının kullanım limitlerini aşıyor:',
    usage_banner_metric: '{{metric}}: {{value}} (limit {{limit}})',
    usage_banner_action:
      'Planınızı yükseltmek veya kullanımınızı azaltmak için 30 gün içinde bizimle iletişime geçin.',
    usage_metric_mau: 'Aylık aktif kullanıcılar',
    usage_metric_access_tokens: 'Aylık erişim belirteçleri',
    usage_metric_production_deployments: 'Üretim dağıtımları',
    build_integrity_field: 'Derleme',
    build_integrity_official: 'Resmi',
    build_integrity_unofficial: 'Resmi olmayan',
    build_integrity_modified: 'Değiştirilmiş',
    build_integrity_unofficial_description:
      'Bu dağıtım resmi bir Logto sürüm derlemesi çalıştırmıyor. Logto Destek, değiştirilmiş koddan kaynaklanan sorunlarda yardımcı olamayabilir. Kendi Sunucunuzda Barındırılan Abonelik Koşulları kapsamında lisans doğrulamasına müdahale edilmesine izin verilmez.',
    build_integrity_modified_description:
      'Bu Logto sürüm derlemesindeki bazı dosyalar değiştirilmiş. Logto Destek, değiştirilmiş koddan kaynaklanan sorunlarda yardımcı olamayabilir. Kendi Sunucunuzda Barındırılan Abonelik Koşulları kapsamında lisans doğrulamasına müdahale edilmesine izin verilmez.',
    build_integrity_terms_action: 'Koşulları görüntüle',
  },
  members: {
    card_title: 'Kiracıları Logto Cloud ile daha güvenli yönetin',
    card_description:
      'Tek bir yönetici hesabını paylaşmadan kiracınıza yöneticiler veya iş birlikçileri ekleyin.',
    card_action: 'Logto Cloud’u keşfedin',
    self_hosted_card_title: 'Kiracıları self-hosted planlarla daha güvenli yönetin',
    self_hosted_card_description:
      'Tek bir yönetici hesabını paylaşmadan kiracınıza yöneticiler veya iş birlikçileri ekleyin.',
    self_hosted_card_action: 'Self-hosted planları keşfedin',
  },
  settings: {
    title: 'AYARLAR',
    description: 'Kiracı adını ayarlayın ve verilerinizin barındırıldığı bölgeyi görüntüleyin.',
    tenant_id: 'Kiracı Kimliği',
    tenant_name: 'Kiracı Adı',
    tenant_instance: 'Örnek seçin',
    tenant_instance_description:
      "Kiracınızın nerede barındırılacağını seçin. Genel paylaşımlı altyapı için Logto Cloud'u veya özel kaynaklar için özel bir örneği seçin.",
    tenant_region: 'Veriler barındırılan bölge',
    tenant_region_description:
      'Kiracı kaynaklarınızın (kullanıcılar, uygulamalar vb.) barındırıldığı fiziksel konum. Bu, oluşturulduktan sonra değiştirilemez.',
    tenant_region_tip:
      'Kiracı kaynaklarınız {{region}} bölgesinde barındırılır. <a>Daha fazla bilgi</a>',
    environment_tag_development: 'Geliş',
    environment_tag_production: 'Prod',
    tenant_type: 'Kiracı türü',
    development_description:
      "Yalnızca test amacıyla ve üretimde kullanılmamalıdır. Abonelik gerekli değildir. Tüm pro özelliklere sahiptir ancak giriş banner'ı gibi bazı sınırlamaları bulunmaktadır.",
    production_description:
      'Son kullanıcılar tarafından kullanılan uygulamalar için tasarlanmıştır ve ücretli abonelik gerektirebilir.',
    tenant_info_saved: 'Kiracı bilgileri başarıyla kaydedildi.',
    tenant_mfa: 'Çok faktörlü kimlik doğrulama',
    tenant_mfa_description:
      'Üyelerinizin bu kiracıya erişmek için çok faktörlü kimlik doğrulamayı yapılandırmasını zorunlu kılın.',
    oss_description: 'Üyelerin bu örnekte Konsol’a nasıl eriştiğini yönetin.',
    tenant_mfa_confirm_title: 'Tüm üyeler için MFA zorunlu olsun mu?',
    tenant_mfa_confirm_description:
      'Bu üyeler henüz MFA yapılandırmadı. Oturumları açık kalır ve bir sonraki girişlerinde yapılandırmaları istenir:',
    tenant_mfa_confirm_self:
      'Siz de henüz MFA yapılandırmadınız. Bir sonraki girişinizden önce hesap ayarlarınızdan yapılandırın.',
    tenant_mfa_confirm_button: 'MFA’yı zorunlu kıl',
    tenant_mfa_setup_required:
      'Bu kiracı çok faktörlü kimlik doğrulama gerektiriyor. Şimdi yapılandırın, aksi halde bir sonraki girişinizde istenecek.',
    tenant_mfa_setup_action: 'MFA yapılandır',
    enterprise_sso: 'Enterprise SSO',
    enterprise_sso_description:
      'Ücretli planlarda kullanılabilir. Tüm üyelerin kuruluşunuzun kimlik sağlayıcısını kullanarak Logto Cloud Konsoluna giriş yapabilmesi için Enterprise SSO etkinleştirmek üzere bizimle iletişime geçin.',
  },
  full_env_tag: {
    development: 'Geliştirme',
    production: 'Prod',
  },
  view_only: {
    tag: 'Yalnızca görüntüleme',
    notification:
      'Bu kiracıya yalnızca görüntüleme erişiminiz var. Değişiklik yapmanız gerekiyorsa bir kiracı yöneticisine başvurun.',
    hidden: 'Görüntüleyicilerden gizli',
  },
  linked_tenant: {
    development: 'Bağlı geliştirme kiracısı',
    production: 'Bağlı üretim kiracısı',
    not_linked: 'Bağlı değil',
    unlinked_dev_description:
      'Pro veya Enterprise kiracınızın ayarlarında bu kiracıyı geliştirme kiracısı olarak bağlayın. Ardından 90 günden uzun süre saklamak istediğiniz en fazla 10 test kullanıcısını seçebilirsiniz.',
    placeholder: 'Bir geliştirme kiracısı seçin',
    description:
      'Bağlı geliştirme kiracısında en fazla 10 test kullanıcısını 90 günden uzun süre saklayabilirsiniz.',
    dev_description:
      'Bu kiracı bir üretim kiracısına bağlıdır ve en fazla 10 test kullanıcısını 90 günden uzun süre saklayabilir.',
    free_description: 'Bir geliştirme kiracısını bağlamak için Pro veya Enterprise planı gerekir.',
    link: 'Kiracıyı bağla',
    unlink: 'Bağlantıyı kaldır',
    no_tenants:
      'Kullanılabilir kiracı yok. Henüz bağlanmamış bir geliştirme kiracısının yöneticisi olmanız gerekir.',
    unlink_title: '{{devTenant}} ile {{tenant}} arasındaki bağlantı kaldırılsın mı?',
    unlink_warning:
      'Logto Cloud bir sonraki planlı temizlikte {{tenant}} içindeki 90 günden eski tüm kullanıcı hesaplarını silecek.',
    convert:
      '{{devTenant}}, {{tenant}} ile bağlantılı geliştirme kiracısıdır. Dönüştürme başarıyla tamamlandığında bağlantı otomatik olarak kaldırılır ve tüm kullanıcılar {{devTenant}} içinde kalır.',
    cancel: 'Ücretsiz plana geçtiğinizde geliştirme kiracınızla bağlantı hemen kaldırılır.',
    delete_dev: 'Bu kiracıyı sildiğinizde {{tenant}} ile bağlantısı otomatik olarak kaldırılır.',
    delete_production:
      'Bu kiracıyı sildiğinizde geliştirme kiracısıyla bağlantısı otomatik olarak kaldırılır.',
  },
  deletion_card: {
    title: 'SİL',
    tenant_deletion: 'Kiracıyı Sil',
    tenant_deletion_description:
      'Kiracının silinmesi, tüm ilişkili kullanıcı verilerinin ve yapılandırmalarının kalıcı olarak silinmesine neden olur. Lütfen dikkatli bir şekilde devam edin.',
    tenant_deletion_button: 'Kiracıyı Sil',
  },
  leave_tenant_card: {
    title: 'AYRIL',
    leave_tenant: 'Kiracıyı Ayrıl',
    leave_tenant_description:
      'Kiracıda kalan tüm kaynaklarınız kalır, ancak artık bu kiracıya erişiminiz olmaz.',
    last_admin_note:
      'Bu kiracıdan ayrılmak için, en az bir başka üyenin Yönetici rolüne sahip olduğundan emin olun.',
  },
  create_modal: {
    title: 'Kiracı Oluştur',
    subtitle: 'İzolasyonlu kaynaklara ve kullanıcılara sahip yeni bir kiracı oluşturun.',
    tenant_id: 'Kiracı Kimliği',
    tenant_usage_purpose: 'Bu kiracıyı ne için kullanmak istiyorsunuz?',
    development_description:
      'Yalnızca test amacıyla ve üretimde kullanılmamalıdır. Abonelik gerekli değildir.',
    development_description_for_private_regions:
      'Yalnızca test amacıyla ve üretimde kullanılmamalıdır.',
    development_hint:
      'Tüm pro özelliklere sahiptir ancak giriş bannerı gibi bazı sınırlamaları bulunmaktadır.',
    production_description:
      'Son kullanıcılar tarafından kullanılmak üzere tasarlanmıştır ve ücretli bir abonelik gerekebilir.',
    available_plan: 'Mevcut plan:',
    create_button: 'Kiracı oluştur',
    tenant_name_placeholder: 'Benim kiracım',
    tenant_created: 'Kiracı başarıyla oluşturuldu.',
    invitation_failed:
      'Bazı davetler gönderilemedi. Lütfen daha sonra Ayarlar -> Üyeler üzerinden tekrar deneyin.',
    tenant_type_description: 'Bu, oluşturulduktan sonra değiştirilemez.',
    tenant_id_invalid:
      'Kiracı kimliği yalnızca küçük harfler, sayılar ve kısa çizgiler içerebilir ve {{max}} karakteri aşmamalıdır.',
    tenant_id_placeholder: 'Kiracı kimliğiniz',
    tenant_id_tip:
      'Kiracı kimliğini özelleştirin. Boş bırakılırsa, Logto varsayılan bir kimlik oluşturur. Kiracı kimliği oluşturulduktan sonra değiştirilemez.',
  },
  dev_tenant_migration: {
    title:
      'Pro özelliklerimizi ücretsiz olarak deneyebilirsiniz, yeni "Geliştirme kiracısı" oluşturarak!',
    affect_title: 'Bunu denemenin sizin için bir etkisi var mı?',
    hint_1:
      'Eski <strong>ortam etiketlerini</strong> iki yeni kiracı türü ile değiştiriyoruz: <strong>“Gelişme”</strong> ve <strong>“Prod”</strong>.',
    hint_2:
      'Sorunsuz bir geçiş ve kesintisiz işlevsellik sağlamak için, tüm erken oluşturulan kiracılarınız önceki aboneliğinizle birlikte <strong>Prod</strong> kiracı türüne yükseltilecektir.',
    hint_3: 'Endişelenmeyin, diğer tüm ayarlarınız aynı kalacak.',
    about_tenant_type: 'Kiracı türü hakkında',
  },
  delete_modal: {
    title: 'Kiracıyı Sil',
    description_line1:
      'Kiracınız "<span>{{name}}</span>" ve ortam ek etiketi "<span>{{tag}}</span>" ile kalıcı olarak silmek istediğinize emin misiniz? Bu işlem geri alınamaz ve tüm veri ve kiracı bilgilerinizin kalıcı olarak silinmesine neden olacaktır.',
    messaging_credits:
      'Hâlâ {{balance}} USD mesaj krediniz var. Silme işleminden sonra bu kredileri kullanamaz ve faturaları konsolda görüntüleyemezsiniz. Otomatik iade yapılmaz. İade talebi için kiracıyı silmeden önce <supportLink>destek ekibiyle iletişime geçin</supportLink>. Önce <invoiceLink>faturalarınızı kaydedin</invoiceLink>.',
    description_line2:
      'Kiracıyı silmeden önce size yardımcı olabiliriz. <span><a>E-posta yoluyla bizimle iletişime geçin</a></span>',
    description_line3: '"{{name}}" kiracı adını doğrulamak için devam edin',
    delete_button: 'Kalıcı olarak sil',
    cannot_delete_title: 'Bu kiracı silinemez',
    cannot_delete_description:
      'Üzgünüm, şu anda bu kiracıyı silemezsiniz. Ücretsiz aboneliğinizde olmadığınızdan ve tüm faturalarınızın ödendiğinden emin olun.',
  },
  leave_tenant_modal: {
    description: 'Bu kiracıdan ayrılmak istediğinize emin misiniz?',
    leave_button: 'Ayrıl',
  },
  tenant_landing_page: {
    title: 'Henüz bir kiracı oluşturmadınız',
    description:
      'Logto ile projenizi yapılandırmaya başlamak için lütfen yeni bir kiracı oluşturun. Hesabınızdan çıkış yapmanız veya hesabınızı silmeniz gerekiyorsa, sağ üst köşedeki avatar düğmesine tıklayın.',
    create_tenant_button: 'Kiracı oluştur',
  },
  status: {
    mau_exceeded: 'MAU Sınırı Aşıldı',
    token_exceeded: 'Jeton sınırı aşıldı',
    suspended: 'Askıya Alındı',
    overdue: 'Geçmişte',
  },
  tenant_suspended_page: {
    title: 'Kiracı Askıya Alındı. Erişimi geri yüklemek için bizimle iletişime geçin.',
    description_1:
      'Üzülerek bildirmekten üzüntü duyoyruz, kiracı hesabınız şu anda geçici olarak askıya alınmıştır. Bunun nedeni, MAU sınırlarını aşmak, gecikmiş ödemeler veya diğer izinsiz işlemler gibi yanlış kullanımdır.',
    description_2:
      'Daha fazla açıklama, endişeleriniz veya işlevselliği tamamen geri yüklemek ve kiracılarınızı engellemek isterseniz, lütfen derhal bizimle iletişime geçmekten çekinmeyin.',
  },
  production_tenant_notification: {
    text: 'Ücretsiz test için bir geliştirme kiracısındasınız. Yayına geçmek için bir üretim kiracısı oluşturun.',
    action: 'Kiracı oluştur',
  },
};

export default Object.freeze(tenants);
