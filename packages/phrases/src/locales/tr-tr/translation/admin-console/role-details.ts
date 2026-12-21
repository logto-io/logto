const role_details = {
  back_to_roles: 'Rollere Dön',
  identifier: 'Tanımlayıcı',
  delete_description:
    'Bunu yapmak, rolle ilişkili izinleri etkilenen kullanıcılardan kaldırır ve roller, kullanıcılar ve izinler arasındaki eşleştirmeyi siler.',
  m2m_delete_description:
    'Bu rolü sildiğinizde rol tüm makineden makineye uygulamalardan kaldırılır. Uygulamalar diğer rollerin sağladığı izinleri korur.',
  role_deleted: '{{name}} başarıyla silindi.',
  general_tab: 'Genel',
  users_tab: 'Kullanıcılar',
  m2m_apps_tab: 'Makine-makine uygulamaları',
  permissions_tab: 'İzinler',
  settings: 'Ayarlar',
  settings_description:
    "Roller, kullanıcılara atanabilen izinlerin bir gruplamasıdır. Ayrıca, farklı API'ler için tanımlanan izinleri biriktirmek için bir yol sağladıkları için, izinleri kullanıcılara bireysel olarak atamaktan daha verimli bir şekilde eklemek, kaldırmak veya ayarlamak için bir yoldur.",
  field_name: 'Adı',
  field_description: 'Açıklama',
  field_is_default: 'Varsayılan rol',
  field_is_default_description:
    "Bu rolü yeni kullanıcılar için varsayılan rol olarak ayarla. Birden çok varsayılan rol belirlenebilir. Bu ayrıca Yönetim API'si aracılığıyla oluşturulan kullanıcılar için varsayılan rolleri etkiler.",
  type_m2m_role_tag: 'Makineden makinaya rol',
  type_user_role_tag: 'Kullanıcı rolü',
  m2m_role_notification:
    'Bu makineye makine rolünü ilgili API kaynaklarına erişim sağlamak için bir makineye makine uygulamasına atayın. <a>Henüz yapmadıysanız önce bir makineye makine uygulaması oluşturun.</a>',
  permission: {
    assign_button: 'İzinleri Ata',
    assign_title: 'İzinleri Ata',
    assign_subtitle:
      'Bu role izinler atanır. Rol, eklenen izinleri alır ve bu role sahip kullanıcılar bu izinleri devralır.',
    assign_m2m_subtitle:
      'Bu makineden makineye role izinler atayın. Birden fazla role atanan uygulamalar tüm bu rollerin birleşik izinlerini alır.',
    assign_form_field: 'İzinleri Ata',
    added_text: '{{count, number}} izin eklendi',
    added_text_other: '{{count, number}} izinler eklendi',
    api_permission_count: '{{count, number}} izin',
    api_permission_count_other: '{{count, number}} izinler',
    confirm_assign: 'İzinleri Ata',
    permission_assigned: 'Seçilen izinler bu role başarıyla atandı',
    deletion_description:
      'Bu izin kaldırılırsa, bu role sahip etkilenen kullanıcı sahip olduğu erişimi kaybeder.',
    m2m_deletion_description:
      'Bu izin kaldırılırsa, bu rol artık atanan makineden makineye uygulamalara bu izni vermeyecektir. Bu izni başka bir rolden alan uygulamalar izni korumaya devam eder.',
    permission_deleted: 'İzin "{{name}}" bu rol için başarıyla kaldırıldı',
    empty: 'Mevcut izin yok',
    management_api_full_access_group: 'Tam erişim',
    management_api_read_only_group: 'Salt okunur',
    management_api_write_group: 'Yazma',
    management_api_other_group: 'Diğer',
    select_all_read_only_scopes: 'Tüm salt okunur kapsamları seç',
    deselect_all_read_only_scopes: 'Tüm salt okunur kapsamların seçimini kaldır',
  },
  users: {
    assign_button: 'Kullanıcıları Ata',
    name_column: 'Kullanıcı',
    app_column: 'Uygulama',
    latest_sign_in_column: 'Son giriş',
    delete_description: 'Bu rol için yetkilendirme kaybeder ancak kullanıcı havuzunuzda kalır.',
    deleted: '{{name}} bu rolden başarıyla kaldırıldı',
    assign_title: '{{name}} için kullanıcıları ata',
    assign_subtitle:
      'Ad, e-posta, telefon veya kullanıcı kimliği arayarak uygun kullanıcıları bulun.',
    assign_field: 'Kullanıcıları Ata',
    confirm_assign: 'Kullanıcıları Ata',
    assigned_toast_text: 'Seçilen kullanıcılar bu role başarıyla atandı',
    empty: 'Mevcut kullanıcı yok',
  },
  applications: {
    assign_button: 'Makineden makinaya uygulamaları ata',
    name_column: 'Uygulama',
    app_column: 'Makineden makinaya uygulama',
    description_column: 'Açıklama',
    delete_description:
      'Bunu yaparsanız, uygulama havuzunuzda kalır, ancak bu role ait yetkileri kaybeder.',
    deleted: '{{name}} bu rolden başarıyla kaldırıldı',
    assign_title: '{{name}} için makineden makinaya uygulamaları ata',
    assign_subtitle:
      'Ad, açıklama veya uygulama kimliği arayarak uygun makineden makineye uygulamaları bulun. Birden fazla role atanan uygulamalar tüm bu rollerin birleşik izinlerini alır.',
    assign_field: 'Makineden makinaya uygulamaları ata',
    confirm_assign: 'Makineden makinaya uygulamaları ata',
    assigned_toast_text: 'Seçilen uygulamalar bu role başarıyla atandı',
    empty: 'Mevcut uygulama yok',
  },
};

export default Object.freeze(role_details);
