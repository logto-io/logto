const oidc_configs = {
  sessions_card_title: 'Logto oturumları',
  sessions_card_description:
    'Logto yetkilendirme sunucusunda saklanan oturum politikasını özelleştirin. Kullanıcının genel kimlik doğrulama durumunu kaydeder; böylece SSO etkinleşir ve uygulamalar arasında sessiz yeniden kimlik doğrulama sağlanır.',
  session_max_ttl_in_days: 'Oturum için gün cinsinden azami yaşam süresi (TTL)',
  session_max_ttl_in_days_tip:
    'Oturum oluşturulduğu andan itibaren mutlak bir ömür sınırıdır. Etkinlikten bağımsız olarak bu sabit süre dolduğunda oturum sona erer.',
  cloud_private_key_rotation_notice:
    'Logto Cloud’da özel anahtar döndürme, 4 saatlik bekleme süresinden sonra geçerli olur.',
  conformance_card_title: 'OIDC uyumluluğu',
  conformance_card_description:
    'Kimlik belirteçlerinin ve userinfo yanıtlarının OIDC standardına tam olarak uyup uymayacağını seçin.',
  updated_at_in_seconds: '`updated_at` değerini saniye cinsinden döndür',
  updated_at_in_seconds_description:
    '`updated_at` değerini OIDC gereği Unix zamanının başlangıcından bu yana geçen saniye sayısı olarak döndürün. Bu ayar kapalıyken Logto, milisaniye cinsinden değer döndüren eski biçimini kullanır. Bu ayarın değiştirilmesi, `updated_at` değerini bir öznitelikle eşleyen SAML uygulamalarını da etkiler.',
  demo_apps_card_title: 'Yerleşik demo uygulamaları',
  enable_demo_apps: 'Demo uygulamalarını etkinleştir',
  demo_apps_description:
    'Kullanıcıların canlı önizlemede oturum açmayı denemesine ve cihaz yetkilendirme akışını test etmesine izin verin. Bu ayarı kapattığınızda her iki demo sayfası ve OIDC istemcileri devre dışı kalır.',
  demo_apps_disabled_tip: 'Bu kiracı için demo uygulamaları devre dışı.',
  demo_apps_settings: 'Ayarlara git',
  demo_apps_disabled:
    'Bu kiracı için demo uygulamaları devre dışı olduğundan canlı önizleme kullanılamıyor.',
};

export default Object.freeze(oidc_configs);
