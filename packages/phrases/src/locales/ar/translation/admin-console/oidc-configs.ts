const oidc_configs = {
  sessions_card_title: 'جلسات Logto',
  sessions_card_description:
    'خصّص سياسة الجلسات المخزنة في خادم تفويض Logto. تسجّل حالة المصادقة العامة للمستخدم لتمكين تسجيل الدخول الأحادي (SSO) والسماح بإعادة المصادقة الصامتة عبر التطبيقات.',
  session_max_ttl_in_days: 'الحد الأقصى لمدة صلاحية الجلسة (TTL) بالأيام',
  session_max_ttl_in_days_tip:
    'حد زمني مطلق لعمر الجلسة يبدأ من وقت إنشائها. بغض النظر عن النشاط، تنتهي الجلسة عند انقضاء هذه المدة الثابتة.',
  cloud_private_key_rotation_notice:
    'في Logto Cloud، تصبح عملية تدوير المفتاح الخاص فعالة بعد فترة سماح مدتها 4 ساعات.',
  conformance_card_title: 'التوافق مع معيار OIDC',
  conformance_card_description:
    'اختر ما إذا كانت رموز الهوية واستجابات userinfo تلتزم بمعيار OIDC بدقة.',
  updated_at_in_seconds: 'إرجاع `updated_at` بالثواني',
  updated_at_in_seconds_description:
    'إرجاع `updated_at` بعدد الثواني المنقضية منذ بداية حقبة Unix وفقًا لمتطلبات OIDC. عندما يكون هذا الإعداد معطّلًا، يستخدم Logto تنسيقه السابق بالملّي ثانية. يؤثر تغيير هذا الإعداد أيضًا في تطبيقات SAML التي تربط `updated_at` بإحدى السمات.',
  demo_apps_card_title: 'التطبيقات التجريبية المدمجة',
  enable_demo_apps: 'تفعيل التطبيقات التجريبية',
  demo_apps_description:
    'اسمح للمستخدمين بتجربة تسجيل الدخول في المعاينة المباشرة واختبار تدفق تفويض الجهاز. يؤدي إيقاف هذا الخيار إلى تعطيل صفحتَي العرض التجريبي وعميلَي OIDC المرتبطين بهما.',
  demo_apps_disabled_tip: 'التطبيقات التجريبية معطّلة لهذا المستأجر.',
  demo_apps_settings: 'الانتقال إلى الإعدادات',
  demo_apps_disabled: 'المعاينة المباشرة غير متاحة لأن التطبيقات التجريبية معطّلة لهذا المستأجر.',
};

export default Object.freeze(oidc_configs);
