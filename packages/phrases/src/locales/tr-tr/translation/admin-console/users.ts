const users = {
  page_title: 'Kullanıcı Yönetimi',
  title: 'Kullanıcı Yönetimi',
  subtitle:
    'Kullanıcı oluşturma, kullanıcı bilgilerini düzenleme, kullanıcı kayıtlarını görüntüleme, parola sıfırlama ve kullanıcıları silme dahil olmak üzere kullanıcı kimliklerini yönetin.',
  create: 'Kullanıcı ekle',
  create_subtitle: 'Devam etmek için en az bir alanı sağlayın.',
  error_missing_identifier:
    'Bir kullanıcı oluşturmak için en az bir tanımlayıcı sağlamanız gerekir.',
  user_name: 'Kullanıcı',
  application_name: 'Uygulamadan',
  latest_sign_in: 'En son oturum açma',
  create_form_username: 'Kullanıcı Adı',
  create_form_password: 'Şifre',
  create_form_name: 'Ad Soyad',
  placeholder_name: 'Ali Veli',
  placeholder_email: 'aveli@example.com',
  placeholder_username: 'user123',
  placeholder_phone: '+90 212 345 67 89',
  unnamed: 'İsimsiz',
  search: 'İsim, email, telefon veya kullanıcı adına göre arama',
  check_user_detail: 'Kullanıcı detaylarını kontrol et',
  placeholder_title: 'Kullanıcı yönetimi',
  placeholder_description:
    'Her kullanıcının temel verileri, sosyal kimlikleri ve özel verilerini içeren bir profil vardır.',
  dev_tenant_data_retention_notice:
    'Geliştirme tenantlarında 90 günden eski kullanıcı hesapları otomatik olarak silinir. <a>Daha fazla bilgi edinin</a>',
  retention: {
    unlinked_notice:
      'Geliştirme tenantlarında 90 günden eski kullanıcı hesapları otomatik olarak silinir. Bu tenantı bir Pro veya Enterprise tenantına bağlayın, ardından saklamak istediğiniz test kullanıcılarını seçin. <a>Daha fazla bilgi edinin</a>',
    linked_notice:
      'Logto Cloud, bu geliştirme tenantında saklanmak üzere işaretlenenler hariç 90 günden eski hesapları siler. <a>Daha fazla bilgi edinin</a>',
    retained: 'Saklanıyor',
    counter: '{{total}}/{{limit}} kullanıcı saklanıyor',
    retain: 'Kullanıcıyı sakla',
    stop: 'Saklamayı durdur',
    stop_title: '{{name}} hesabını saklamayı durdurmak istiyor musunuz?',
    stop_warning:
      'Logto Cloud, bir sonraki planlı temizlik sırasında bu hesap 90 günden eskiyse hesabı siler.',
    limit_reached:
      '{{limit}} kullanıcı sınırına ulaştınız. Önce başka bir kullanıcıyı saklamayı durdurun.',
    saved: 'Kullanıcı saklanıyor.',
    stopped: 'Kullanıcı artık saklanmıyor.',
    unlinked: 'Bu kiracı artık bir üretim kiracısına bağlı değil.',
  },
};

export default Object.freeze(users);
