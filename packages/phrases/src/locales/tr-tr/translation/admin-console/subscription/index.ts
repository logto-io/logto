import quota_item from './quota-item.js';
import quota_table from './quota-table.js';
import usage from './usage.js';

const subscription = {
  comparison: {
    monthly_pricing: 'Aylık fiyatlar',
    free: 'Ücretsiz',
    pro: 'Pro',
    enterprise: 'Kurumsal',
  },
  free_plan: 'Ücretsiz plan',
  free_plan_description:
    'Yan projeler ve başlangıç Logto denemeleri için. Kredi kartı gerektirmez.',
  pro_plan: 'Pro plan',
  pro_plan_description: "Endişesiz bir şekilde Logto'dan faydalanan işletmeler için.",
  enterprise: 'Kurumsal plan',
  enterprise_description: 'Büyük ekipler ve kurumsal gereksinimleri olan işletmeler için.',
  admin_plan: 'Yönetici planı',
  dev_plan: 'Geliştirme planı',
  self_hosted_pro_plan: 'Self-hosted Pro plan',
  self_hosted_enterprise_plan: 'Self-hosted Kurumsal plan',
  current_plan: 'Mevcut Plan',
  current_plan_description:
    'İşte mevcut planınız. Plan kullanımınızı kolayca görebilir, önümüzdeki faturanızı kontrol edebilir ve ihtiyaç duydukça planınızda değişiklikler yapabilirsiniz.',
  plan_usage: 'Plan kullanımı',
  plan_cycle: 'Plan döngüsü: {{period}}. Kullanım {{renewDate}} tarihinde yenilenir.',
  next_bill: 'Yaklaşan faturanız',
  next_bill_hint: 'Hesaplama hakkında daha fazla bilgi için lütfen bu <a>makaleye</a> başvurun.',
  next_bill_tip:
    'Burada gösterilen fiyatlar vergiler hariçtir ve güncellemelerde hafif bir gecikmeye tabi olabilir. Vergi tutarı, verdiğiniz bilgilere ve yerel düzenleyici gereksinimlerinize göre hesaplanacak ve faturalarınızda gösterilecektir.',
  manage_payment: 'Ödemeleri düzenle',
  overfill_quota_warning:
    'Kota sınırınıza ulaştınız. Herhangi bir sorunu önlemek için planı yükseltin.',
  upgrade_pro: "Pro'ya yükselt",
  update_payment: 'Ödemeyi Güncelle',
  payment_error:
    'Ödeme hatası tespit edildi. Önceki döngü için ${{price, number}} işlenemedi. Logto hizmeti askıya alınmasını önlemek için ödemeleri güncelleyin.',
  downgrade: 'Düşür',
  current: 'Mevcut',
  upgrade: 'Yükselt',
  quota_table,
  billing_history: {
    invoice_column: 'Faturalar',
    status_column: 'Durum',
    amount_column: 'Miktar',
    invoice_created_date_column: 'Fatura oluşturma tarihi',
    invoice_status: {
      void: 'İptal Edildi',
      paid: 'Ödendi',
      open: 'Açık',
      uncollectible: 'Gecikmiş',
    },
  },
  quota_item,
  cancel_feedback_modal: {
    title: 'Gittiğinizi görmek üzücü',
    description:
      "Aboneliğiniz iptal edildi. Geri bildiriminiz Logto'yu daha iyi hale getirmemize yardımcı oluyor. Her yanıtı okuyoruz.",
    before_cancel_title: 'İptal etmeden önce',
    before_cancel_description:
      "Geri bildiriminiz Logto'yu daha iyi hale getirmemize yardımcı oluyor. Her yanıtı okuyoruz.",
    what_made_you_cancel: 'İptal etmenize ne sebep oldu?',
    how_to_reconsider: 'Yeniden düşünmeniz için ne yapabiliriz?',
  },
  downgrade_modal: {
    messaging_credits:
      '{{balance}} tutarındaki mesajlaşma bakiyenizin süresi dolmaz. Pro planına tekrar geçtiğinizde bakiyenizi kullanabilirsiniz. Otomatik iade yapılmaz. İade talebi için destek ekibiyle iletişime geçin.',
    title: 'Emin misiniz, düşürmek istediğinize?',
    description:
      "Eğer <targetName/>'e geçmeyi seçerseniz, önceki <currentName/> içindeki kotalara ve özelliklere artık erişiminiz olmayacağını unutmayın.",
    before: 'Önce: <name/>',
    after: 'Sonra: <name />',
    downgrade: 'Düşür',
  },
  not_eligible_modal: {
    downgrade_title: 'Düşürme için uygun değilsiniz',
    downgrade_description:
      '<name/> planına düşürmeden önce aşağıdaki kriterleri sağladığınızdan emin olun.',
    downgrade_help_tip:
      'Düşürme konusunda yardıma mı ihtiyacınız var? <a>Bizimle iletişime geçin</a>.',
    upgrade_title: 'Saygıdeğer erken benimseyenlerimiz için dostane hatırlatma',
    upgrade_description:
      "Şu anda <name /> tarafından izin verilenden daha fazlasını kullanıyorsunuz. Logto artık resmi olarak kullanılabilir durumda ve her plana özel özellikler sunuyor. <name />'e yükseltmeyi düşünmeden önce, yükseltme öncesinde aşağıdaki kriterleri karşıladığınızdan emin olun.",
    upgrade_pro_tip: " Ya da Pro plan'a geçmeyi düşünün.",
    upgrade_help_tip:
      'Yükseltme konusunda yardıma mı ihtiyacınız var? <a>Bizimle iletişime geçin</a>.',
    a_maximum_of: '<item/> için maksimum',
  },
  billing_customer_modal: {
    title: 'Bir fatura hesabı seçin',
    description:
      'Mevcut bir fatura hesabı seçin veya yeni bir hesap oluşturun. Ödeme bilgilerini bir sonraki sayfada değiştirebilirsiniz.',
    account: 'Fatura hesabı',
    new_account: 'Yeni fatura hesabı',
    default_account: 'Varsayılan',
  },
  upgrade_success: "Başarıyla <name/>'e yükseltildi",
  downgrade_success: "Başarıyla <name/>'e düşürüldü",
  subscription_check_pending:
    'Ödemeniz alındı. Aboneliğinizi ayarlamak beklenenden daha uzun sürüyor.',
  no_subscription: 'Abonelik bulunamadı',
  usage,
  token_usage_notification: {
    exceeded:
      "Kota sınırınızın %100'ünü aştınız. Kullanıcılar artık düzgün bir şekilde giriş yapamayacak. Herhangi bir sorunu önlemek için lütfen hemen yükseltin.",
    close_to_limit:
      "Token kullanım sınırınıza yaklaştınız. Kullanımınız %100'ü aşarsa Logto token vermeyi durduracak. Herhangi bir sorun yaşamamak için Ücretsiz planı yükseltin.",
    dev_plan_exceeded: "Bu tenant, Logto'nun varlık limit politikası gereği token limitine ulaştı.",
  },
};

export default Object.freeze(subscription);
