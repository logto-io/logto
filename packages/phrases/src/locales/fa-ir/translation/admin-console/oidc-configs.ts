const oidc_configs = {
  sessions_card_title: 'نشست‌های Logto',
  sessions_card_description:
    'سیاست نشست ذخیره‌شده توسط سرور مجوز Logto را سفارشی کنید. این سیاست وضعیت احراز هویت سراسری کاربر را ثبت می‌کند تا SSO را فعال و احراز هویت مجدد بی‌صدا در برنامه‌ها را ممکن سازد.',
  session_max_ttl_in_days: 'حداکثر زمان زنده ماندن نشست (TTL) به روز',
  session_max_ttl_in_days_tip:
    'محدودیت مطلق عمر از زمان ایجاد نشست. صرف‌نظر از فعالیت، نشست پس از گذشت این مدت ثابت پایان می‌یابد.',
  cloud_private_key_rotation_notice:
    'در Logto Cloud، چرخش کلید خصوصی پس از دوره مهلت ۴ ساعته اعمال می‌شود.',
  conformance_card_title: 'انطباق با OIDC',
  conformance_card_description:
    'انتخاب کنید که آیا توکن‌های شناسه و پاسخ‌های userinfo دقیقاً از استاندارد OIDC پیروی کنند یا خیر.',
  updated_at_in_seconds: 'بازگرداندن `updated_at` بر حسب ثانیه',
  updated_at_in_seconds_description:
    'طبق الزامات OIDC، مقدار `updated_at` را بر حسب تعداد ثانیه‌های سپری‌شده از مبدأ زمان یونیکس برگردانید. وقتی این تنظیم خاموش است، Logto از قالب قدیمی خود بر حسب میلی‌ثانیه استفاده می‌کند. تغییر این تنظیم بر برنامه‌های SAML که `updated_at` را نگاشت می‌کنند نیز اثر می‌گذارد.',
  demo_apps_card_title: 'برنامه‌های نمایشی داخلی',
  enable_demo_apps: 'فعال‌سازی برنامه‌های نمایشی',
  demo_apps_description:
    'به کاربران اجازه دهید تجربه ورود را در پیش‌نمایش زنده و جریان مجوزدهی دستگاه را آزمایش کنند. خاموش کردن این گزینه هر دو صفحه نمایشی و کلاینت‌های OIDC آن‌ها را غیرفعال می‌کند.',
  demo_apps_disabled_tip: 'برنامه‌های نمایشی برای این مستأجر غیرفعال هستند.',
  demo_apps_settings: 'رفتن به تنظیمات',
  demo_apps_disabled:
    'پیش‌نمایش زنده در دسترس نیست چون برنامه‌های نمایشی برای این مستأجر غیرفعال هستند.',
};

export default Object.freeze(oidc_configs);
