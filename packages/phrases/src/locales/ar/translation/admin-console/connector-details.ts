const connector_details = {
  page_title: 'تفاصيل الموصل',
  back_to_connectors: 'العودة إلى الموصلات',
  check_readme: 'تحقق من README',
  settings: 'الإعدادات العامة',
  settings_description:
    'دمج موفري الطرف الثالث لتسهيل تسجيل الدخول السريع بالوسائل الاجتماعية وربط الحسابات الاجتماعية',
  setting_description_with_token_storage_supported:
    'دمج موفري الطرف الثالث لتسهيل تسجيل الدخول السريع بالوسائل الاجتماعية وربط الحسابات الاجتماعية والوصول إلى API.',
  email_connector_settings_description:
    'التكامل مع موفر توصيل البريد الإلكتروني الخاص بك لتمكين تسجيل الدخول والتسجيل بالبريد الإلكتروني بدون كلمة مرور للمستخدمين النهائيين.',
  email_sync: {
    label: 'تعطيل مزامنة البريد الإلكتروني',
    description:
      'فعّل هذا الخيار لإيقاف مزامنة عنوان البريد الإلكتروني الوارد من موفّر الخدمة مع الملف الشخصي للمستخدم.',
    tips: {
      'amazon-universal':
        'لا يوضح Amazon ما إذا تم التحقق من عنوان البريد في الحقل «email». عند تعطيل المزامنة، يبقى العنوان في «rawData» فقط.',
      'azuread-universal':
        'لا يوضح Microsoft Graph ما إذا تم التحقق من العنوان في السمة «mail». يمكن لمسؤول الدليل تعيين أي عنوان. عند تعطيل المزامنة، يبقى العنوان في «rawData» فقط.',
      'dingtalk-web':
        'لا يوضح DingTalk ما إذا تم التحقق من عنوان البريد في الحقل «email». عند تعطيل المزامنة، يبقى العنوان في «rawData» فقط.',
      'facebook-universal':
        'لا يوضح Facebook ما إذا تم التحقق من عنوان البريد في الحقل «email». عند تعطيل المزامنة، يبقى العنوان في «rawData» فقط.',
      'feishu-web':
        'لا يوضح Feishu ما إذا تم التحقق من العنوان في الحقل «email». يستورد مسؤول المستأجر هذا العنوان ضمن معلومات الاتصال. عند تعطيل المزامنة، يبقى العنوان في «rawData» فقط.',
      'naver-universal':
        'لا يوضح Naver ما إذا تم التحقق من العنوان في الحقل «email». يمكن للمستخدم تحديد عنوان خارجي. عند تعطيل المزامنة، يبقى العنوان في «rawData» فقط.',
      'wecom-universal':
        'لا يوضح WeCom ما إذا تم التحقق من العنوان في الحقل «email». يمكن للمسؤول تغييره، وقد يتغير عند مزامنة جهات الاتصال. عند تعطيل المزامنة، يبقى العنوان في «rawData» فقط.',
      oauth2:
        'لا يحدد OAuth 2.0 طريقة قياسية لبيان ما إذا تم التحقق من العنوان المعيّن للحقل «email» من نقطة نهاية معلومات المستخدم. عند تعطيل المزامنة، يبقى العنوان في «rawData» فقط.',
      saml: 'لا يحدد SAML طريقة قياسية لبيان ما إذا تم التحقق من السمة المرتبطة بالحقل «email» في تعيين حقول الملف الشخصي (Profile Mapping). عند تعطيل المزامنة، يُستبعد العنوان من الملف الشخصي المتزامن.',
    },
  },
  email_sync_warning:
    'مزامنة البريد الإلكتروني مفعّلة. قد يربط Logto الحسابات بناءً على عنوان البريد الإلكتروني. تأكد من أن موفّر الخدمة يتحقق من ملكية المستخدمين لعناوين بريدهم الإلكتروني.',
  parameter_configuration: 'تكوين المعلمة',
  test_connection: 'اختبار',
  save_error_empty_config: 'يرجى إدخال التكوين',
  send: 'إرسال',
  send_error_invalid_format: 'إدخال غير صالح',
  edit_config_label: 'أدخل JSON الخاص بك هنا',
  test_email_sender: 'اختبار موصل البريد الإلكتروني الخاص بك',
  test_sms_sender: 'اختبار موصل الرسائل القصيرة الخاص بك',
  test_email_placeholder: 'john.doe@example.com',
  test_sms_placeholder: '+1 555-123-4567',
  test_message_sent: 'تم إرسال رسالة الاختبار',
  test_sender_description:
    'يستخدم Logto القالب "العام" للفحص. ستتلقى رسالة إذا تم تكوين الموصل الخاص بك بشكل صحيح.',
  options_change_email: 'تغيير موصل البريد الإلكتروني',
  options_change_sms: 'تغيير موصل الرسائل القصيرة',
  connector_deleted: 'تم حذف الموصل بنجاح',
  type_email: 'موصل البريد الإلكتروني',
  type_sms: 'موصل الرسائل القصيرة',
  type_social: 'موصل اجتماعي',
  in_used_social_deletion_description:
    'هذا الموصل قيد الاستخدام في تجربة تسجيل الدخول الخاصة بك. عن طريق الحذف ، سيتم حذف تجربة تسجيل الدخول <name/> في إعدادات تجربة تسجيل الدخول. ستحتاج إلى إعادة تكوينه إذا قررت إضافته مرة أخرى.',
  in_used_passwordless_deletion_description:
    'هذا {{name}} قيد الاستخدام في تجربة تسجيل الدخول الخاصة بك. عن طريق الحذف ، لن تعمل تجربة تسجيل الدخول الخاصة بك بشكل صحيح حتى تحل الصراع. ستحتاج إلى إعادة تكوينه إذا قررت إضافته مرة أخرى.',
  deletion_description:
    'أنت تقوم بإزالة هذا الموصل. لا يمكن التراجع عنها ، وستحتاج إلى إعادة تكوينه إذا قررت إضافته مرة أخرى.',
  logto_email: {
    total_email_sent: 'إجمالي البريد الإلكتروني المرسل: {{value, number}}',
    total_email_sent_tip:
      'يستخدم Logto SendGrid للبريد الإلكتروني المدمج الآمن والمستقر. إنه مجاني تمامًا للاستخدام. <a>تعرف على المزيد</a>',
    hosted_email_usage: {
      daily: 'يومي <value>{{usage, number}}</value> / {{limit, number}}',
      daily_unlimited: 'يومي <value>{{usage, number}}</value>',
      monthly: 'شهري <value>{{usage, number}}</value> / {{limit, number}}',
      monthly_unlimited: 'شهري <value>{{usage, number}}</value>',
      tip: 'تتضمن خطتا Free و Development حدودًا يومية وشهرية لخدمة البريد الإلكتروني المدمجة.',
      email: 'البريد الإلكتروني المدمج',
      count_only: 'لا رسوم على التجاوز',
      billing_starts: 'تُحتسب رسوم التجاوز بدءًا من أول دورة فوترة تبدأ في {{date}} أو بعده.',
      rate: '{{rate}} لكل ١٬٠٠٠ رسالة إضافية',
      overage: 'رسوم التجاوز: {{cost}}',
      banner: {
        low_balance:
          'أوشكت حصة البريد الإلكتروني على النفاد. <wallet>اشحن رصيدك</wallet> لمواصلة الإرسال.',
        insufficient_balance:
          'توقف إرسال البريد الإلكتروني المدمج. <wallet>اشحن رصيدك</wallet> لإرسال رسائل إضافية.',
        spend_limit:
          'توقف إرسال البريد الإلكتروني المدمج. <wallet>راجع حد الإنفاق اليومي للبريد الإلكتروني</wallet>.',
        approaching:
          'أنت تقترب من حد إرسال خدمة البريد الإلكتروني المدمجة من Logto. <provider>قم بتوصيل مزود البريد الإلكتروني الخاص بك</provider> أو <upgrade>قم بترقية خطتك</upgrade> لمواصلة استخدام خدمة البريد الإلكتروني المدمجة من Logto.',
        reached:
          'لقد وصلت إلى حد إرسال خدمة البريد الإلكتروني المدمجة من Logto، مما قد يعطل رسائل تسجيل الدخول. <provider>قم بتوصيل مزود البريد الإلكتروني الخاص بك</provider> أو <upgrade>قم بترقية خطتك</upgrade> لمواصلة استخدام خدمة البريد الإلكتروني المدمجة من Logto.',
      },
    },
    email_template_title: 'قالب البريد الإلكتروني',
    template_description:
      'يستخدم البريد الإلكتروني المدمج قوالب افتراضية لتسليم سلس لرسائل التحقق. لا يلزم أي تكوين ، ويمكنك تخصيص معلومات العلامة التجارية الأساسية.',
    template_description_link_text: 'عرض القوالب',
    description_action_text: 'عرض القوالب',
    from_email_field: 'عنوان البريد الإلكتروني المرسل',
    sender_name_field: 'اسم المرسل',
    sender_name_tip:
      'قم بتخصيص اسم المرسل للرسائل الإلكترونية. إذا تركته فارغًا ، سيتم استخدام "التحقق" كاسم افتراضي.',
    sender_name_placeholder: 'اسم المرسل الخاص بك',
    company_information_field: 'معلومات الشركة',
    company_information_description:
      'عرض اسم الشركة أو العنوان أو الرمز البريدي في أسفل الرسائل الإلكترونية لتعزيز المصداقية.',
    company_information_placeholder: 'معلومات الشركة الأساسية',
    email_logo_field: 'شعار البريد الإلكتروني',
    email_logo_tip:
      'عرض شعار العلامة التجارية الخاصة بك في أعلى الرسائل الإلكترونية. استخدم نفس الصورة لكل من وضع الضوء الفاتح ووضع الضوء الداكن.',
    urls_not_allowed: 'غير مسموح بالروابط',
    test_notes: 'يستخدم Logto القالب "العام" للفحص.',
  },
  google_one_tap: {
    title: 'Google One Tap',
    description:
      'Google One Tap هو طريقة آمنة وسهلة للمستخدمين لتسجيل الدخول إلى موقع الويب الخاص بك.',
    enable_google_one_tap: 'تمكين Google One Tap',
    enable_google_one_tap_description:
      'تمكين Google One Tap في تجربة تسجيل الدخول الخاصة بك: اسمح للمستخدمين بالتسجيل أو تسجيل الدخول بسرعة باستخدام حساب Google الخاص بهم إذا كانوا قد قاموا بتسجيل الدخول بالفعل على جهازهم.',
    configure_google_one_tap: 'تكوين Google One Tap',
    auto_select: 'تحديد الاعتمادية تلقائيًا إذا أمكن',
    close_on_tap_outside: 'إلغاء الإشعار إذا قام المستخدم بالنقر / الضغط خارجه',
    itp_support: 'تمكين <a>تجربة مستخدم محسنة لـ One Tap على متصفحات ITP</a>',
  },
  sign_in_experience: {
    in_use: 'ممكّن لتسجيل الدخول',
    not_in_use: 'معطّل لتسجيل الدخول',
  },
  email_logs: {
    title: 'سجلات البريد الإلكتروني',
    time: 'الوقت',
    recipient: 'المستلم',
    recipient_placeholder: 'البحث بعنوان المستلم الكامل',
    template_type: 'نوع القالب',
    status: 'الحالة',
    status_sent: 'تم الإرسال',
    status_failed: 'فشل',
    language_tag: 'اللغة',
    provider_message_id: 'معرّف الرسالة لدى المزوّد',
    previous_page: 'السابق',
    next_page: 'التالي',
  },
};

export default Object.freeze(connector_details);
